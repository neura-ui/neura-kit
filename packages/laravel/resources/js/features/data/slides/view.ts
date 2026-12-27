/**
 * A deck on the page: the strip of slides, the slide being worked on, the
 * notes, the keys and the clipboard. Its menus and tools are in `tools.ts`;
 * what each command does is in `session.ts`.
 *
 * No framework in it: the same class is what every version of the kit runs.
 */

import type { Held } from '../../office/held';
import type { Gallery, Templates } from '../../gallery/gallery';
import { copyStyles, el, pickFile, type Say, sayer } from '../../office/dom';
import { Popups } from '../../office/menus';
import { type Item, isEmpty, newId, RATIOS, readDeck, type Slide } from './deck';
import { drawSlide } from './draw';
import type { Box, Point } from './geometry';
import { Show } from './present';
import { Session } from './session';
import { lineBox, type Placing, Stage } from './stage';
import { Strip } from './strip';
import { common, type LookChange, type ParagraphChange, readText, saveText, type TextLook } from './text';
import { Tools } from './tools';
import { Writer } from './writer';

export interface SlidesOptions {
  words: Record<string, string>;
  editable?: boolean;
  menubar?: boolean;
  toolbar?: boolean;
  strip?: boolean;
  notes?: boolean;
  title?: string;
  label?: string;
  /** The language of the ready-made decks. */
  locale?: string;
  /** Which ready-made decks are offered: all, none, some by their id, the app's own. */
  templates?: Templates;
  /** How long after the last change the app is told, in milliseconds. */
  debounce?: number;
  /** The deck, after a change. */
  onChange?: (value: Record<string, unknown>) => void;
  onSelect?: (detail: { slide: number; id: string; items: string[] }) => void;
  /** Another name, given by the visitor. */
  onTitle?: (title: string) => void;
}
type Copied = { kind: 'items' | 'slides' | 'text'; content: unknown };
type Look = Pick<Item, 'look' | 'align' | 'valign' | 'leading' | 'fill' | 'stroke' | 'weight' | 'dash' | 'radius' | 'opacity' | 'shadow'>;

/** A picture taken from the visitor's files is held in the deck: no larger than a screen needs. */
const WIDEST = 1600;
const MARK = 'data-nk-slides';

export class Slides implements Held {
  readonly id = `slides-${newId()}`;
  readonly session: Session;
  readonly say: Say;
  readonly popups: Popups;
  readonly options: SlidesOptions;
  readonly host: HTMLElement;
  readonly stage: Stage;
  readonly strip: Strip;
  readonly writer: Writer;
  readonly tools: Tools;
  readonly notes: HTMLTextAreaElement;
  /** The look a brush carries to the next thing pressed, and whether it stays after. */
  painter: { look: Look; stays: boolean } | null = null;
  /** The templates window, from the moment it is asked for. */
  private gallery: Gallery | 'asked' | null = null;
  show: Show | null = null;
  private stop = new AbortController();
  private timer = 0;
  private last = '';
  /** Our own last copy, for a browser that lets no page read the clipboard. */
  private kept: { html: string; plain: string } | null = null;

  constructor(host: HTMLElement, value: unknown, options: SlidesOptions) {
    this.host = host;
    this.options = options;
    this.say = sayer(options.words);
    this.session = new Session(value);
    this.popups = new Popups(host, this.say, () => this.focus());
    this.writer = new Writer(this);
    this.stage = new Stage(this);
    this.strip = new Strip(this);
    this.notes = el('textarea', { class: 'nk-slides-notes', rows: '2', placeholder: this.editable ? this.say('notesHint') : '', 'aria-label': this.say('notes') });
    this.notes.readOnly = !this.editable;
    this.tools = new Tools(this);
    if (options.strip === false) host.dataset.noStrip = '';
    if (options.notes === false) host.dataset.noNotes = '';

    host.append(...[
      this.tools.chrome,
      el('div', { class: 'nk-slides-body' }, this.strip.element, el('div', { class: 'nk-slides-main' }, el('div', { class: 'nk-slides-room' }, this.stage.element, this.tools.floating), this.notes, this.tools.foot), this.tools.panel),
    ].filter((one) => one !== null));

    this.session.listen(({ deck }) => {
      this.refresh();
      if (deck) this.changed();
      this.told();
    });
    this.listen();
    this.refresh();
    this.last = this.place1();
  }

  get editable(): boolean {
    return this.options.editable !== false;
  }
  /** The name now: the visitor may have changed it. */
  get title(): string | null {
    return this.tools?.head?.title ?? this.options.title ?? null;
  }
  renamed(title: string): void {
    if (!this.options.label) this.host.setAttribute('aria-label', title);
    this.options.onTitle?.(title);
  }

  destroy(): void {
    // It listens to the document while a text is written.
    this.writer.stop();
    this.flush();
    this.stop.abort();
    if (this.gallery !== 'asked') this.gallery?.close();
    this.show?.close();
    this.popups.destroy();
    this.stage.destroy();
    this.strip.destroy();
    this.tools.destroy();
  }

  /* ------------------------------------------------------------------ the app's side */

  load(value: unknown): void {
    this.writer.stop();
    this.session.load(value);
  }
  save(): Record<string, unknown> {
    return this.session.save();
  }
  private changed(): void {
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.send(), this.options.debounce ?? 300);
  }
  /** Tell the app now what it would be told in a moment. */
  flush(): void {
    this.send();
  }
  private send(): void {
    if (!this.timer) return;
    window.clearTimeout(this.timer);
    this.timer = 0;
    this.options.onChange?.(this.session.save());
  }
  private place1(): string {
    return JSON.stringify([this.session.slide.id, this.session.chosen]);
  }
  private told(): void {
    const now = this.place1();
    if (now === this.last) return;
    this.last = now;
    const { session } = this;
    this.options.onSelect?.({ slide: session.index, id: session.slide.id, items: [...session.chosen] });
  }

  focus(): void {
    if (this.writer.at) this.writer.focus();
    else this.stage.element.focus({ preventScroll: true });
  }
  refresh(): void {
    const { session } = this;
    if (this.writer.at && !session.find(this.writer.at.id)) this.writer.stop();
    this.host.style.setProperty('--nk-deck-wide', String(session.size.width));
    this.stage.refresh();
    if (!session.draft) this.strip.refresh();
    const notes = session.slide.notes ?? '';
    if (this.notes.value !== notes) this.notes.value = notes;
    this.tools.refresh();
  }
  open(index: number, how: 'one' | 'add' | 'to' = 'one'): void {
    this.writer.stop();
    this.session.open(index, how);
  }

  /* ------------------------------------------------------------------ what is put on the slide */

  /** The next press on the slide puts this there; null: it picks again. */
  place(placing: Placing | null): void {
    this.writer.stop();
    this.stage.placing = placing;
    this.painter = null;
    this.refresh();
    if (placing) this.focus();
  }
  put(placing: Placing, where: { at: Point } | { box: Box; from: Point; to: Point }): void {
    this.stage.placing = null;
    const { width, height } = this.session.size;
    const usual = placing.type === 'text' ? { width: 420, height: 56 } : placing.type === 'line' ? { width: 260, height: 0 } : { width: 240, height: ['ellipse', 'star', 'diamond', 'heart', 'plus', 'pentagon'].includes(placing.shape) ? 240 : 160 };
    let box: Box;
    if ('box' in where) box = where.box;
    else {
      const x = placing.type === 'text' ? where.at.x : where.at.x - usual.width / 2;
      box = { x: Math.max(0, Math.min(x, width - usual.width)), y: Math.max(0, Math.min(where.at.y - usual.height / 2, height - usual.height)), ...usual };
    }
    if (placing.type === 'line') {
      const line = 'box' in where ? lineBox(where.from, where.to) : lineBox({ x: box.x, y: box.y }, { x: box.x + box.width, y: box.y });
      return this.session.add([{ id: newId(), type: 'line', ...line, stroke: 'text', weight: 3, ...(placing.end === 'arrow' ? { end: 'arrow' as const } : {}) }]);
    }
    if (placing.type === 'shape') return this.session.add([{ id: newId(), type: 'shape', shape: placing.shape, ...box, fill: 'accent', text: readText(''), look: { size: 24 } }]);
    const item: Item = { id: newId(), type: 'text', ...box, height: Math.max(box.height, 48), text: readText(''), look: { size: 28 }, leading: 1.35 };
    this.session.add([item]);
    this.writer.start(item.id);
  }
  addTable(rows: number, columns: number): void {
    const { width, height } = this.session.size;
    const size = { width: Math.min(width - 160, columns * 220), height: Math.min(height - 220, rows * 56) };
    this.session.add([{ id: newId(), type: 'table', x: (width - size.width) / 2, y: (height - size.height) / 2 + 30, ...size, cells: Array.from({ length: rows }, () => Array.from({ length: columns }, () => readText(''))), rows: Array(rows).fill(1), columns: Array(columns).fill(1), header: true, look: { size: 22 } }]);
  }

  /** A picture from the visitor's files, no heavier than it need be. */
  async picked(): Promise<string | null> {
    const file = await pickFile('image/*', 'address');
    if (!file) return null;
    const image = new Image();
    image.src = file.content;
    await image.decode().catch(() => undefined);
    return lighter(image, file.content);
  }
  async pickImage(into?: string): Promise<void> {
    const file = await pickFile('image/*', 'address');
    if (file) await this.addImage(file.content, file.name.replace(/\.\w+$/, ''), into);
  }
  /** A picture on the slide: in the empty place there is for one, or as large as half of it. */
  async addImage(address: string, alt = '', into?: string): Promise<void> {
    const { session } = this;
    const image = new Image();
    // Another site's picture is only shown: nothing asks to read it.
    image.src = address;
    const drawn = await image.decode().then(() => true, () => false);
    if (!drawn && !image.naturalWidth && !address.startsWith('data:image/svg')) return this.tools.tell(this.say('noImage'));
    const src = address.startsWith('data:') ? lighter(image, address) : address;
    const empty = into ?? session.slide.items.find((item) => item.role === 'picture' && isEmpty(item))?.id;
    const named = /^(image|img|screenshot|capture|photo)?[\s_-]*\d*$/i.test(alt) ? {} : { alt };
    if (empty && session.find(empty)) {
      session.update((item) => ({ ...item, src, ...named }), { ids: [empty] });
      return session.choose([empty]);
    }
    const [wide, high] = [image.naturalWidth || 400, image.naturalHeight || 300];
    const { width, height } = session.size;
    const part = Math.min(1, (width * 0.55) / wide, (height * 0.6) / high);
    session.add([{ id: newId(), type: 'image', src, ...named, width: wide * part, height: high * part, x: (width - wide * part) / 2, y: (height - high * part) / 2 }]);
  }

  /* ------------------------------------------------------------------ looks */

  /** The look of the words where the caret is, or of what is picked: what the tools show. */
  get look(): TextLook {
    const { writer, session } = this;
    const item = writer.item ?? session.items.find((one) => one.text || one.cells);
    if (!item) return {};
    const own = writer.at ? writer.now : common(item.text ?? item.cells![0][0]);
    return { size: item.type === 'table' ? 22 : 28, ...item.look, ...own };
  }
  setLook(change: LookChange): void {
    if (this.writer.at) this.writer.look(change);
    else this.session.setLook(change);
  }
  toggle(name: 'bold' | 'italic' | 'underline' | 'strike'): void {
    this.setLook({ [name]: !this.look[name] });
  }
  setParagraphs(change: ParagraphChange): void {
    if (this.writer.at) this.writer.shape(change);
    else this.session.setParagraphs(change);
  }
  /** What is picked, changed in one step. */
  set(change: Partial<Item>): void {
    this.session.update((item) => ({ ...item, ...change }));
  }
  copyLook(stays = false): void {
    if (this.painter && !stays) this.painter = null;
    else {
      const { items } = this.session;
      if (items.length !== 1) return;
      const { look, align, valign, leading, fill, stroke, weight, dash, radius, opacity, shadow } = items[0];
      this.painter = { look: { look, align, valign, leading, fill, stroke, weight, dash, radius, opacity, shadow }, stays };
    }
    this.host.toggleAttribute('data-painting', this.painter !== null);
    this.tools.refresh();
  }
  paint(id: string): void {
    const { painter } = this;
    if (!painter) return;
    if (!painter.stays) this.painter = null;
    this.host.toggleAttribute('data-painting', this.painter !== null);
    this.session.choose([id]);
    this.session.update((item) => {
      const { look, align, valign, leading, ...rest } = painter.look;
      return item.type === 'image' ? { ...item, ...rest, fill: undefined } : { ...item, ...rest, ...(item.type === 'line' ? {} : { look, align, valign, leading }) };
    });
  }

  /* ------------------------------------------------------------------ the show, paper */

  present(from: Slide = this.session.slide): void {
    if (this.show) return;
    this.writer.stop();
    this.popups.close(false);
    this.show = new Show(document.body, this.session.deck, from, this.say, (slide) => {
      this.show = null;
      const at = this.session.deck.slides.findIndex((one) => one.id === slide.id);
      if (at >= 0) this.open(at);
      this.strip.element.focus({ preventScroll: true });
    });
  }
  async print(): Promise<void> {
    const { deck } = this.session;
    const { width, height } = RATIOS[deck.ratio];
    const frame = el('iframe', { style: { position: 'fixed', width: `${width}px`, height: `${height}px`, border: '0', left: '-9999px' }, 'aria-hidden': 'true' });
    document.body.append(frame);
    const page = frame.contentDocument!;
    page.title = this.title ?? this.say('title');
    await copyStyles(page);
    page.documentElement.classList.remove('dark');
    page.head.append(Object.assign(page.createElement('style'), { textContent: `@page{size:${width}px ${height}px;margin:0}html,body{margin:0;background:none}.nk-deck-slide{break-after:page;break-inside:avoid;position:relative!important}*{print-color-adjust:exact;-webkit-print-color-adjust:exact}` }));
    page.body.append(...deck.slides.filter((slide) => !slide.hidden).map((slide) => page.adoptNode(drawSlide(deck, slide))));
    await Promise.all(Array.from(page.images).map((image) => image.decode().catch(() => undefined)));
    frame.contentWindow!.onafterprint = () => frame.remove();
    frame.contentWindow!.focus();
    frame.contentWindow!.print();
  }

  /* ------------------------------------------------------------------ the clipboard */

  /** What a copy takes, and what it is in plain words. */
  private taken(): { copied: Copied; plain: string } | null {
    const { session, writer } = this;
    writer.follow();
    if (writer.at) return writer.picked ? { copied: { kind: 'text', content: saveText(writer.taken.text) }, plain: writer.taken.plain } : null;
    if (!this.strip.element.contains(document.activeElement) && session.chosen.length) return { copied: { kind: 'items', content: session.takeItems() }, plain: session.items.map((item) => session.nameOf(item)).filter(Boolean).join('\n') };
    if (this.strip.element.contains(document.activeElement)) return { copied: { kind: 'slides', content: session.takeSlides() }, plain: '' };
    return null;
  }
  private drop1(): void {
    if (this.writer.at) this.writer.remove();
    else if (this.strip.element.contains(document.activeElement)) this.session.removeSlides();
    else this.session.remove();
  }
  private onCopy(event: ClipboardEvent, cut: boolean): void {
    if (this.foreign(event.target)) return;
    const taken = this.taken();
    if (!taken || !event.clipboardData) return;
    event.preventDefault();
    this.kept = { html: wrap(taken.copied, taken.plain), plain: taken.plain };
    event.clipboardData.setData('text/plain', taken.plain);
    event.clipboardData.setData('text/html', this.kept.html);
    if (cut && this.editable) this.drop1();
  }
  private onPaste(event: ClipboardEvent): void {
    if (this.foreign(event.target) || !this.editable || !event.clipboardData) return;
    event.preventDefault();
    const { clipboardData: data } = event;
    const image = Array.from(data.files).find((file) => file.type.startsWith('image/'));
    this.paste(data.getData('text/html'), data.getData('text/plain'), image);
  }
  paste(html: string, plain: string, image?: File): void {
    const { session, writer } = this;
    const copied = unwrap(html);
    if (copied?.kind === 'slides' && Array.isArray(copied.content) && !writer.at) return session.insertSlides(copied.content);
    if (copied?.kind === 'items' && Array.isArray(copied.content) && !writer.at) {
      const same = copied.content.some((item) => session.slide.items.some((one) => one.id === item?.id));
      return session.insertItems(copied.content, same ? 24 : 0);
    }
    if (writer.at) return copied?.kind === 'text' ? writer.insert(readText(copied.content)) : plain ? writer.type(plain) : undefined;
    if (image) return void readImage(image).then((address) => (address ? this.addImage(address) : undefined));
    const text = copied?.kind === 'text' ? readText(copied.content) : plain.trim() ? readText(plain.trimEnd()) : null;
    if (!text) return;
    const { width, height } = session.size;
    const long = Math.min(width - 160, Math.max(320, Math.min(60, Math.max(...plain.split('\n').map((line) => line.length))) * 15));
    const high = Math.min(height - 80, Math.max(56, text.length * 40));
    session.add([{ id: newId(), type: 'text', x: (width - long) / 2, y: (height - high) / 2, width: long, height: high, text, look: { size: 28 }, leading: 1.35 }]);
  }
  /** From a menu: the browser may keep the clipboard to itself. */
  async clip(what: 'cut' | 'copy' | 'paste'): Promise<void> {
    this.focus();
    const refused = () => this.tools.tell(this.say('pasteBlocked'));
    if (what === 'paste') {
      const own = () => (this.kept ? this.paste(this.kept.html, this.kept.plain) : refused());
      if (!navigator.clipboard?.read) return own();
      try {
        const found: Record<string, Blob> = {};
        for (const item of await navigator.clipboard.read()) for (const kind of item.types) found[kind.startsWith('image/') ? 'image' : kind] = await item.getType(kind);
        this.paste((await found['text/html']?.text()) ?? '', (await found['text/plain']?.text()) ?? '', found.image ? new File([found.image], '', { type: found.image.type }) : undefined);
      } catch {
        own();
      }
      return;
    }
    if (!document.execCommand(what)) refused();
  }

  /* ------------------------------------------------------------------ the keys */

  /** A field of the tools, or the notes: the keys and the clipboard are its own. */
  private foreign(target: EventTarget | null): boolean {
    return target instanceof HTMLElement && !this.writer.has(target) && target.matches('input, textarea, select, .nk-editor-dialog *');
  }
  private listen(): void {
    const { signal } = this.stop;
    const { host } = this;
    host.addEventListener('keydown', (event) => this.key(event), { signal });
    host.addEventListener('copy', (event) => this.onCopy(event, false), { signal });
    host.addEventListener('cut', (event) => this.onCopy(event, true), { signal });
    host.addEventListener('paste', (event) => this.onPaste(event), { signal });
    if (this.editable) {
      this.notes.addEventListener('input', () => this.session.setNotes(this.notes.value), { signal });
      const { element } = this.stage;
      element.addEventListener('dragover', (event) => {
        if (!event.dataTransfer?.types.includes('Files')) return;
        event.preventDefault();
        element.toggleAttribute('data-over', true);
      }, { signal });
      element.addEventListener('dragleave', () => element.removeAttribute('data-over'), { signal });
      element.addEventListener('drop', (event) => {
        element.removeAttribute('data-over');
        const file = Array.from(event.dataTransfer?.files ?? []).find((one) => one.type.startsWith('image/'));
        if (!file) return;
        event.preventDefault();
        const into = (event.target as HTMLElement).closest<HTMLElement>('.nk-deck-item.is-image')?.dataset.id;
        void readImage(file).then((address) => (address ? this.addImage(address, file.name.replace(/\.\w+$/, ''), into) : undefined));
      }, { signal });
    }
    // A link to another slide opens it.
    this.stage.element.addEventListener('click', (event) => {
      const to = (event.target as HTMLElement).closest('a[href^="#"]')?.getAttribute('href')?.slice(1);
      if (!to) return;
      event.preventDefault();
      const at = this.session.deck.slides.findIndex((slide) => slide.id === to);
      this.open(at >= 0 ? at : Number(to) - 1 || 0);
    }, { signal });
  }

  private key(event: KeyboardEvent): void {
    if (event.defaultPrevented) return;
    const { session, writer, editable, popups } = this;
    const command = event.ctrlKey || event.metaKey;
    const letter = event.key.toLowerCase();
    const done = (run: () => void) => {
      event.preventDefault();
      event.stopPropagation();
      run();
    };
    if ((command && event.key === 'Enter') || event.key === 'F5') return done(() => this.present(event.shiftKey || event.key === 'Enter' ? session.slide : session.deck.slides[0]));
    if (command && (letter === 'f' || letter === 'h') && !event.shiftKey && !event.altKey) return done(() => this.tools.openFind(letter === 'h' && editable));
    if (this.foreign(event.target)) return;
    if (event.key === 'PageDown' || event.key === 'PageUp') return done(() => this.open(session.index + (event.key === 'PageDown' ? 1 : -1)));
    const onStage = this.stage.element.contains(event.target as Node);
    if (!editable) {
      const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
      if (onStage && by) done(() => this.open(session.index + by));
      return;
    }
    if (writer.at && writer.has(event.target as Node) && writer.key(event)) return;

    if (command) {
      if (letter === 'z') return done(() => (event.shiftKey ? session.redo() : session.undo()));
      if (letter === 'y') return done(() => session.redo());
      if (letter === 'm' && !event.shiftKey) return done(() => this.newSlide());
      if (letter === 'd' && !event.shiftKey) return done(() => (this.strip.element.contains(document.activeElement) ? session.duplicateSlides() : session.chosen.length ? (writer.stop(), session.duplicate()) : session.duplicateSlides()));
      if (!session.chosen.length && letter !== 'a') return;
      const mark = ({ b: 'bold', i: 'italic', u: 'underline' } as const)[letter as 'b'];
      if (mark && !event.shiftKey) return done(() => this.toggle(mark));
      if (letter === 'k') return done(() => this.tools.openLink());
      if (event.shiftKey) {
        const align = ({ l: 'left', e: 'center', r: 'right', j: 'justify' } as const)[letter as 'l'];
        if (align) return done(() => this.setParagraphs({ align }));
        const list = ({ Digit7: 'number', Digit8: 'bullet' } as const)[event.code as 'Digit7'];
        if (list) return done(() => this.toggleList(list));
        if (event.key === '>' || event.key === '<') return done(() => this.setLook({ size: Math.max(6, (this.look.size ?? 28) + (event.key === '>' ? 2 : -2)) }));
      }
      if (writer.at) return;
      if (letter === 'a') return done(() => session.choose(session.slide.items.map((item) => item.id)));
      if (letter === 'g') return done(() => (event.shiftKey ? session.ungroup() : session.canGroup && session.group()));
      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') return done(() => session.order(event.key === 'ArrowUp' ? (event.shiftKey ? 'front' : 'forward') : event.shiftKey ? 'back' : 'backward'));
      return;
    }
    if (event.key === 'Escape') {
      if (writer.at) return done(() => { writer.stop(); this.focus(); });
      if (this.stage.placing || this.painter) return done(() => { this.painter = null; this.host.removeAttribute('data-painting'); this.place(null); });
      if (session.chosen.length) return done(() => session.choose([]));
      return;
    }
    if (writer.at || !onStage || popups.open) return;
    if (event.key === 'Tab') {
      const { items } = session.slide;
      const by = event.shiftKey ? -1 : 1;
      const at = session.chosen.length ? items.findIndex((item) => item.id === session.chosen[by > 0 ? session.chosen.length - 1 : 0]) + by : by > 0 ? 0 : items.length - 1;
      // Past the last one, the focus goes on through the page.
      if (at < 0 || at >= items.length) return session.choose([]);
      return done(() => session.choose([items[at].id]));
    }
    if (this.stage.placing && event.key === 'Enter') {
      const { width, height } = session.size;
      const { placing } = this.stage;
      return done(() => this.put(placing, { at: { x: width / 2, y: height / 2 } }));
    }
    if (!session.chosen.length) {
      const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
      if (by) done(() => this.open(session.index + by));
      return;
    }
    const step = event.shiftKey ? 1 : 8;
    const move = { ArrowRight: [step, 0], ArrowLeft: [-step, 0], ArrowDown: [0, step], ArrowUp: [0, -step] }[event.key];
    if (move) return done(() => session.nudge(move[0], move[1]));
    if (event.key === 'Delete' || event.key === 'Backspace') return done(() => session.remove());
    const { item } = session;
    if (!item || (!item.text && !item.cells)) return;
    if (event.key === 'Enter' || event.key === 'F2') return done(() => this.writer.start(item.id, null, 'end'));
    // Typed over a picked thing, the words take the place of its own.
    if (event.key.length === 1 && !event.altKey && item.text && isEmptyText(item)) done(() => { this.writer.start(item.id, null, 'end'); this.writer.type(event.key); });
  }
  /** The ready-made decks, over the page. */
  async openTemplates(): Promise<void> {
    if (this.gallery) return;
    this.gallery = 'asked';
    const [{ chosen, Gallery }, { decks }] = await Promise.all([import('../../gallery/gallery'), import('../../gallery/decks')]);
    const { session, say, options } = this;
    this.writer.stop();
    const ready = chosen(options.templates, decks(options.locale ?? 'en'));
    if (!ready.length || !this.host.isConnected || this.stop.signal.aborted) return void (this.gallery = null);
    const use = (how: 'replace' | 'add') => ({ id }: { id: string }) => session.useDeck(ready.find((one) => one.id === id)!.value, how);
    this.gallery = new Gallery({
      host: document.fullscreenElement === this.host ? this.host : document.body,
      title: say('templates'), close: say('close'), size: RATIOS['16:9'],
      templates: ready.map(({ value, ...one }) => {
        const deck = readDeck(value);
        return { ...one, size: RATIOS[deck.ratio], pages: () => deck.slides.map((slide) => drawSlide(deck, slide)) };
      }),
      actions: session.blank ? [{ label: say('templateUse'), run: use('replace') }] : [{ label: say('templateAdd'), run: use('add') }, { label: say('templateReplace'), run: use('replace') }],
      onClose: () => {
        this.gallery = null;
        if (!this.stop.signal.aborted) this.focus();
      },
    });
  }
  /** Whether there are any to offer. */
  get hasTemplates(): boolean {
    const { templates } = this.options;
    return this.editable && templates !== false && !(Array.isArray(templates) && !templates.length);
  }
  newSlide(): void {
    this.writer.stop();
    this.session.addSlide();
  }
  get list(): 'bullet' | 'number' | undefined {
    const item = this.writer.item ?? this.session.items.find((one) => one.text);
    return this.writer.at ? this.writer.paragraph.list : item?.text?.[0].list;
  }
  toggleList(list: 'bullet' | 'number'): void {
    this.setParagraphs({ list: this.list === list ? null : list });
  }
}

const isEmptyText = (item: Item): boolean => (item.text ?? []).every((paragraph) => paragraph.runs.every((run) => !run.text));
const readImage = (file: File): Promise<string | null> => new Promise((resolve) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => resolve(null);
  reader.readAsDataURL(file);
});
/** Drawn again no wider than needed. A drawing keeps its lines, an animation its frames. */
function lighter(image: HTMLImageElement, address: string): string {
  const { naturalWidth: wide, naturalHeight: high } = image;
  const part = Math.min(1, WIDEST / Math.max(wide, high, 1));
  if (/^data:image\/(svg|gif)/i.test(address) || (part === 1 && address.length < 700_000)) return address;
  const canvas = el('canvas', { width: Math.round(wide * part), height: Math.round(high * part) });
  const context = canvas.getContext('2d');
  if (!context) return address;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const smaller = canvas.toDataURL(/^data:image\/jpe?g/i.test(address) ? 'image/jpeg' : 'image/webp', 0.86);
  return smaller.length > 32 && smaller.length < address.length ? smaller : address;
}
/** Our own copy, carried in the page the clipboard holds. */
function wrap(copied: Copied, plain: string): string {
  const box = el('div', { [MARK]: encodeURIComponent(JSON.stringify(copied)) });
  box.append(...plain.split('\n').flatMap((line, at) => (at ? [el('br'), line] : [line])));
  return box.outerHTML;
}
function unwrap(html: string): Copied | null {
  if (!html.includes(MARK)) return null;
  try {
    const copied = JSON.parse(decodeURIComponent(new DOMParser().parseFromString(html, 'text/html').querySelector(`[${MARK}]`)!.getAttribute(MARK)!)) as Copied;
    return ['items', 'slides', 'text'].includes(copied.kind) ? copied : null;
  } catch {
    return null;
  }
}
