/** The deck shown: full screen, slide after slide, with what comes on each. */

import { copyStyles, el, icon, type Say } from '../../office/dom';
import { type Deck, RATIOS, type Slide } from './deck';
import { drawSlide, titleOf } from './draw';

const LEAVING = 600;

export class Show {
  readonly element: HTMLElement;
  private slides: Slide[];
  private at = 0;
  /** How many of the slide's groups of motions have played. */
  private step = 0;
  private stage: HTMLElement;
  private count: HTMLElement;
  private bar: HTMLElement;
  private stop = new AbortController();
  private typed = '';
  private started = Date.now();
  private clock = 0;
  private quiet = 0;
  private speaker: Window | null = null;
  private deck: Deck;
  private say: Say;
  private done: (slide: Slide) => void;

  constructor(host: HTMLElement, deck: Deck, from: Slide, say: Say, done: (slide: Slide) => void) {
    this.deck = deck;
    this.say = say;
    this.done = done;
    this.slides = deck.slides.filter((slide) => !slide.hidden || slide === from);
    this.at = Math.max(0, this.slides.indexOf(from));
    this.stage = el('div', { class: 'nk-show-stage' });
    this.count = el('span', { class: 'nk-show-count' });
    const tool = (name: 'left' | 'right' | 'note' | 'full' | 'close', label: string, run: () => void) => el('button', { type: 'button', class: 'nk-show-tool', 'aria-label': label, title: label, on: { click: (event) => { event.stopPropagation(); run(); } } }, icon(name));
    this.bar = el('div', { class: 'nk-show-bar', on: { click: (event) => event.stopPropagation() } }, tool('left', say('previous'), () => this.go(-1)), this.count, tool('right', say('next'), () => this.go(1)), tool('note', say('speakerView'), () => this.openSpeaker()), tool('full', say('fullScreen'), () => this.fill()), tool('close', say('endShow'), () => this.close()));
    this.element = el('div', { class: 'nk-show', role: 'dialog', 'aria-modal': 'true', 'aria-label': say('show'), tabindex: '-1' }, this.stage, this.bar, el('div', { class: 'sr-only', 'aria-live': 'polite' }));
    host.append(this.element);
    this.listen();
    this.show('none');
    this.element.focus();
    this.fill(true);
  }
  private fill(yes = document.fullscreenElement !== this.element): void {
    void (yes ? this.element.requestFullscreen?.() : document.exitFullscreen())?.catch(() => undefined);
  }

  get slide(): Slide {
    return this.slides[this.at];
  }

  /** The motions that play together, one group for each press. */
  private groups(slide = this.slide): Array<NonNullable<Slide['motions']>> {
    const groups: Array<NonNullable<Slide['motions']>> = [[]];
    for (const motion of slide.motions ?? []) {
      if (motion.when === 'click') groups.push([motion]);
      else groups[groups.length - 1].push(motion);
    }
    return groups;
  }
  private get still(): boolean {
    return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  private show(transition: string, back = false): void {
    const { slide } = this;
    const node = drawSlide(this.deck, slide);
    const sheet = el('div', { class: 'nk-show-sheet' }, node);
    const old = this.stage.lastElementChild as HTMLElement | null;
    const groups = this.groups();
    this.step = back ? groups.length - 1 : 0;
    // Gone back to, a slide is as it was left: all has come.
    for (const { item } of back ? [] : groups.flat()) node.querySelector(`[data-id="${CSS.escape(item)}"]`)?.setAttribute('data-waiting', '');
    this.stage.append(sheet);
    this.fit();
    if (old && transition !== 'none' && !this.still) {
      sheet.dataset.enter = transition;
      old.dataset.leave = transition;
      if (back) {
        sheet.dataset.back = '';
        old.dataset.back = '';
      }
      window.setTimeout(() => old.remove(), LEAVING);
    } else old?.remove();
    if (!back) this.play(groups[0]);
    this.count.textContent = `${this.at + 1} / ${this.slides.length}`;
    this.element.style.setProperty('--nk-show-part', String((this.at + 1) / this.slides.length));
    this.element.lastElementChild!.textContent = this.say('slideOf', { slide: this.at + 1, count: this.slides.length }) + (titleOf(slide) ? `: ${titleOf(slide)}` : '');
    this.drawSpeaker();
  }
  private play(motions: NonNullable<Slide['motions']>): void {
    let after = 0;
    for (const { item, kind, when } of motions) {
      const node = this.stage.lastElementChild?.querySelector<HTMLElement>(`[data-id="${CSS.escape(item)}"]`);
      if (!node) continue;
      if (when === 'after') after += 450;
      node.removeAttribute('data-waiting');
      if (this.still) continue;
      node.style.setProperty('--nk-after', `${after}ms`);
      node.dataset.motion = kind;
    }
  }

  go(by: 1 | -1): void {
    const groups = this.groups();
    if (by > 0 && this.step + 1 < groups.length) {
      this.step += 1;
      this.play(groups[this.step]);
      return this.drawSpeaker();
    }
    const to = this.at + by;
    if (to >= this.slides.length) return this.close();
    if (to < 0) return;
    const transition = (by > 0 ? this.slides[to] : this.slide).transition ?? 'none';
    this.at = to;
    this.show(transition, by < 0);
  }
  open(at: number): void {
    const to = Math.max(0, Math.min(at, this.slides.length - 1));
    if (to === this.at) return;
    this.at = to;
    this.show(this.slide.transition ?? 'none');
  }

  private fit(): void {
    const { width, height } = RATIOS[this.deck.ratio];
    const [wide, high] = [this.element.clientWidth || window.innerWidth, this.element.clientHeight || window.innerHeight];
    this.element.style.setProperty('--nk-show-scale', String(Math.min(wide / width, high / height)));
    this.element.style.setProperty('--nk-show-width', `${width}px`);
    this.element.style.setProperty('--nk-show-height', `${height}px`);
  }

  private listen(): void {
    const { signal } = this.stop;
    const { element } = this;
    window.addEventListener('resize', () => this.fit(), { signal });
    let full = false;
    document.addEventListener('fullscreenchange', () => {
      if (document.fullscreenElement === element) {
        full = true;
        // Until then, a deck that is itself on the whole screen keeps the focus from what is outside it.
        if (!element.contains(document.activeElement)) element.focus();
      }
      // Escape is the browser's in full screen: leaving it ends the show. Opening
      // the speaker's window leaves it too, and there the show goes on.
      else if (full && (!this.speaker || this.speaker.closed)) this.close();
      this.fit();
    }, { signal });
    element.addEventListener('click', (event) => {
      const link = (event.target as HTMLElement).closest('a');
      const inside = link?.getAttribute('href')?.match(/^#(.+)$/)?.[1];
      if (inside) {
        event.preventDefault();
        const to = this.slides.findIndex((slide) => slide.id === inside);
        return this.open(to >= 0 ? to : (Number(inside) || this.at + 1) - 1);
      }
      if (link) return;
      const box = element.getBoundingClientRect();
      this.go((event as PointerEvent).pointerType === 'touch' && event.clientX < box.left + box.width * 0.3 ? -1 : 1);
    }, { signal });
    element.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      this.go(-1);
    }, { signal });
    let start: PointerEvent | null = null;
    element.addEventListener('pointerdown', (event) => (start = event), { signal });
    element.addEventListener('pointerup', (event) => {
      if (start?.pointerType === 'touch' && Math.abs(event.clientX - start.clientX) > 60) this.go(event.clientX < start.clientX ? 1 : -1);
    }, { signal });
    element.addEventListener('pointermove', () => {
      element.toggleAttribute('data-awake', true);
      window.clearTimeout(this.quiet);
      this.quiet = window.setTimeout(() => element.removeAttribute('data-awake'), 2200);
    }, { signal });
    element.addEventListener('keydown', (event) => this.key(event), { signal });
  }
  private key(event: KeyboardEvent): void {
    const { key } = event;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    event.stopPropagation();
    if (/^\d$/.test(key)) {
      this.typed += key;
      return;
    }
    const number = Number(this.typed);
    this.typed = '';
    const onTool = (event.target as HTMLElement).closest('.nk-show-bar button');
    if (key === 'Enter' && number) this.open(number - 1);
    else if (onTool && (key === 'Enter' || key === ' ' || key === 'Tab')) return;
    else if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter', 'n'].includes(key)) this.go(1);
    else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace', 'p'].includes(key)) this.go(-1);
    else if (key === 'Home') this.open(0);
    else if (key === 'End') this.open(this.slides.length - 1);
    else if (key === 'b' || key === '.') this.element.toggleAttribute('data-dark');
    else if (key === 's') this.openSpeaker();
    else if (key === 'f') this.fill();
    else if (key === 'Escape') this.close();
    else return;
    event.preventDefault();
  }

  /* ------------------------------------------------------------------ for whoever speaks */

  /** A window of its own: the notes, what comes next, and the time. */
  private openSpeaker(): void {
    if (this.speaker && !this.speaker.closed) return this.speaker.focus();
    const speaker = window.open('', '', 'popup,width=960,height=600');
    if (!speaker) return;
    this.speaker = speaker;
    const page = speaker.document;
    page.title = this.say('speakerView');
    page.documentElement.className = document.documentElement.className;
    void copyStyles(page);
    page.body.className = 'nk-speaker nk-office';
    page.addEventListener('keydown', (event) => this.key(event));
    window.clearInterval(this.clock);
    this.clock = window.setInterval(() => this.tick(), 1000);
    this.drawSpeaker();
  }
  private tick(): void {
    if (!this.speaker || this.speaker.closed) return window.clearInterval(this.clock);
    const seconds = Math.floor((Date.now() - this.started) / 1000);
    const time = this.speaker.document.querySelector('.nk-speaker-time');
    if (time) time.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  }
  private drawSpeaker(): void {
    if (!this.speaker || this.speaker.closed) return;
    const page = this.speaker.document;
    const small = (slide: Slide | undefined, label: string, width: number) => {
      const frame = el('div', { class: 'nk-speaker-frame' });
      const { width: wide, height } = RATIOS[this.deck.ratio];
      Object.assign(frame.style, { width: `${width}px`, height: `${(width * height) / wide}px` });
      if (slide) {
        const node = drawSlide(this.deck, slide);
        node.style.transform = `scale(${width / wide})`;
        frame.append(node);
      } else frame.append(el('p', { text: this.say('lastSlide') }));
      return el('figure', {}, el('figcaption', { text: label }), frame);
    };
    const button = (label: string, by: 1 | -1) => el('button', { type: 'button', class: 'nk-editor-btn nk-editor-btn-ghost', text: label, on: { click: () => this.go(by) } });
    const parts = el('main', {},
      el('section', {}, small(this.slide, this.say('slideOf', { slide: this.at + 1, count: this.slides.length }), 440), small(this.slides[this.at + 1], this.say('next'), 260)),
      el('aside', {}, el('div', { class: 'nk-speaker-time', text: '0:00' }), el('div', { class: 'nk-speaker-notes', text: this.slide.notes ?? this.say('noNotes') }), el('div', { class: 'nk-speaker-tools' }, button(this.say('previous'), -1), button(this.say('next'), 1))));
    page.body.replaceChildren(page.adoptNode(parts));
    this.tick();
  }

  close(): void {
    if (this.stop.signal.aborted) return;
    this.stop.abort();
    window.clearInterval(this.clock);
    window.clearTimeout(this.quiet);
    this.speaker?.close();
    if (document.fullscreenElement === this.element) void document.exitFullscreen().catch(() => undefined);
    this.element.remove();
    this.done(this.slide);
  }
}
