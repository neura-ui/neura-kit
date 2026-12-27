/** What is around the slide: the menus, the toolbar, the pickers, the search and the foot. */

import { foldTools } from '../../../shared/fold-tools';
import { el, FONTS, icon, type IconName, keys, type Say } from '../../office/dom';
import { fullScreen, Head } from '../../office/head';
import { joined, type MenuItem, type MenuList, pressTool, toolButton, toolGroup, toolLine, toolMenu } from '../../office/menus';
import { type Item, LAYOUTS, type LayoutName, layoutNames, MOST, placesOf, RATIOS, type Transition, TRANSITIONS } from './deck';
import { inkOn, titleOf } from './draw';
import { Panel } from './panels';
import type { Found } from './session';
import { pathOf, SHAPES, type ShapeName } from './shapes';
import type { Placing } from './stage';
import { isLink, TOKENS } from './text';
import type { Slides } from './view';

export const named = (group: string, name: string): string => `${group}${name[0].toUpperCase()}${name.slice(1)}`;
const SIZES = [12, 14, 18, 20, 24, 28, 32, 40, 48, 60, 72, 96, 120];
const ZOOMS = [0.5, 0.75, 1, 1.5, 2];

interface Group {
  element: HTMLElement;
  when: () => boolean;
}

export class Tools {
  readonly chrome: HTMLElement | null;
  /** The name, the menus and the button that shows the deck. */
  readonly head: Head | null;
  readonly foot: HTMLElement;
  readonly floating: HTMLElement;
  readonly panel: HTMLElement;
  readonly side: Panel;
  private slides: Slides;
  private say: Say;
  private bar: HTMLElement | null = null;
  private more: HTMLButtonElement | null = null;
  private groups: Group[] = [];
  private shown = '';
  private pressed: Array<[HTMLElement, () => boolean]> = [];
  private disabled: Array<[HTMLButtonElement, () => boolean]> = [];
  private said: Array<() => void> = [];
  private search: HTMLElement;
  private searched = { query: '', by: '', exact: false, at: 0 };
  /** Looks again for what is searched, once the deck changed. */
  private searching: () => void = () => {};
  private notice: HTMLElement;
  private noticeTimer = 0;
  private watch: ResizeObserver | null = null;

  constructor(slides: Slides) {
    this.slides = slides;
    this.say = slides.say;
    const { options } = slides;
    this.head = options.menubar === false ? null : this.drawHead();
    this.bar = options.toolbar === false || !slides.editable ? null : this.drawToolbar();
    this.chrome = this.head || this.bar ? el('div', { class: 'nk-native-chrome nk-office-chrome' }, this.head?.element, this.bar) : null;
    this.foot = this.drawFoot();
    this.search = el('div', { class: 'nk-find', role: 'dialog', 'aria-label': this.say('findReplace'), hidden: true });
    this.notice = el('p', { class: 'nk-editor-notice', role: 'status', hidden: true });
    this.floating = el('div', { class: 'nk-office-floating' }, this.search, this.notice);
    this.side = new Panel(slides);
    this.panel = this.side.element;
    if (this.bar && typeof ResizeObserver !== 'undefined') {
      this.watch = new ResizeObserver(() => this.fold());
      this.watch.observe(this.bar);
    }
  }
  destroy(): void {
    this.watch?.disconnect();
    window.clearTimeout(this.noticeTimer);
  }
  /** Something the visitor should know, for a few seconds. */
  tell(message: string): void {
    this.notice.textContent = message;
    this.notice.hidden = false;
    window.clearTimeout(this.noticeTimer);
    this.noticeTimer = window.setTimeout(() => (this.notice.hidden = true), 6000);
  }
  private fold(): void {
    if (!this.bar || !this.more) return;
    const folded = foldTools(this.bar);
    this.more.hidden = !folded;
    if (!folded) this.bar.removeAttribute('data-open');
  }

  refresh(): void {
    for (const [tool, on] of this.pressed) tool.setAttribute('aria-pressed', String(on()));
    for (const [tool, off] of this.disabled) tool.disabled = off();
    for (const say of this.said) say();
    this.searching();
    // The tools of what is picked, and no others.
    const groups = this.groups.filter(({ when }) => when());
    const now = groups.map((group) => this.groups.indexOf(group)).join();
    if (this.bar && now !== this.shown) {
      this.shown = now;
      this.bar.replaceChildren(...groups.flatMap(({ element }, at) => (at ? [toolLine(), element] : [element])), this.more!);
      this.fold();
    }
    if (!this.slides.session.draft) this.side.refresh();
  }

  /* ------------------------------------------------------------------ the toolbar */

  private get items(): Item[] {
    return this.slides.session.items;
  }
  private on(tool: HTMLButtonElement, state: () => boolean): HTMLButtonElement {
    this.pressed.push([tool, state]);
    return tool;
  }
  private off(tool: HTMLButtonElement, state: () => boolean): HTMLButtonElement {
    this.disabled.push([tool, state]);
    return tool;
  }
  /** Whether the strip offers this tool now: it has those of what is picked. */
  private has(label: string): boolean {
    return Array.from(this.bar?.querySelectorAll('.nk-tool') ?? []).some((tool) => tool.getAttribute('aria-label') === label);
  }
  private saying(className: string, text: () => string): HTMLElement {
    const place = el('span', { class: className });
    this.said.push(() => {
      const now = text();
      if (place.textContent !== now) place.textContent = now;
    });
    return place;
  }
  /** A tool whose drawing says what is on. */
  private iconMenu(name: () => IconName, label: string, open: (button: HTMLButtonElement) => void): HTMLButtonElement {
    const place = el('span', { class: 'nk-office-icon' });
    let drawn = '';
    this.said.push(() => {
      const now = name();
      if (now !== drawn) place.replaceChildren(icon(now));
      drawn = now;
    });
    return toolMenu(place, label, open);
  }
  private menuOf(items: () => MenuList): (button: HTMLButtonElement) => void {
    return (button) => this.slides.popups.menu(button, items());
  }
  private textTool(text: string, label: string, run: (button: HTMLButtonElement) => void, title = label): HTMLButtonElement {
    const button = el('button', { type: 'button', class: 'nk-tool nk-office-text is-wide', title, 'aria-label': label, 'aria-haspopup': 'true', text });
    button.addEventListener('pointerdown', (event) => event.preventDefault());
    button.addEventListener('click', () => run(button));
    return button;
  }
  /** The colours of the theme, then the others. */
  colors(anchor: HTMLElement, current: string | undefined, none: string | null, pick: (color: string | null) => void): void {
    const { theme } = this.slides.session.deck;
    this.slides.popups.colors(anchor, current, none, pick, TOKENS.map((token) => ({ value: token, color: theme.colors[token], label: this.say(named('color', token)) })));
  }
  private ink(name: IconName, label: string, now: () => string | undefined, none: string | null, pick: (color: string | null) => void): HTMLButtonElement {
    const swatch = el('span', { class: 'nk-office-swatch' });
    const button = toolButton(name, label, () => this.colors(button, now(), none, pick));
    button.classList.add('nk-office-ink');
    button.append(swatch);
    this.said.push(() => {
      const color = now();
      const { theme } = this.slides.session.deck;
      swatch.style.background = !color ? 'transparent' : (theme.colors[color as 'text'] ?? color);
    });
    return button;
  }

  private drawToolbar(): HTMLElement {
    const { slides, say } = this;
    const { session, popups, stage } = slides;
    const some = (test: (item: Item) => boolean) => () => this.items.some(test);
    const none = () => !session.chosen.length;
    const words = some((item) => item.type === 'text' || item.type === 'shape' || item.type === 'table');
    const placing = (type: Placing['type']) => () => stage.placing?.type === type;
    const paintLook = toolButton('paint', say('paintFormat'), () => slides.copyLook());
    paintLook.addEventListener('dblclick', () => slides.copyLook(true));
    this.more = toolButton('dots', say('moreTools'), () => this.more!.setAttribute('aria-expanded', String(this.bar!.toggleAttribute('data-open'))));
    this.more.classList.add('nk-tools-more');
    this.more.hidden = true;
    const drop = (label: string, run: (button: HTMLButtonElement) => void) => { const button = toolMenu('', label, run, 'is-only'); button.firstElementChild!.remove(); return button; };

    this.groups = [
      { when: () => true, element: joined(toolGroup(toolButton('more', say('newSlide'), () => slides.newSlide(), keys('Ctrl+M')), drop(say('newSlideWith'), (button) => this.openLayouts(button, (layout) => { slides.writer.stop(); session.addSlide(layout); }))), 'split') },
      { when: () => true, element: toolGroup(
        this.off(toolButton('undo', say('undo'), () => session.undo(), keys('Ctrl+Z')), () => !session.canUndo),
        this.off(toolButton('redo', say('redo'), () => session.redo(), keys('Ctrl+Y')), () => !session.canRedo),
        this.on(this.off(paintLook, () => this.items.length !== 1 && !slides.painter), () => slides.painter !== null),
      ) },
      { when: () => true, element: toolGroup(
        this.on(toolButton('pointer', say('select'), () => slides.place(null)), () => !stage.placing),
        this.on(toolButton('text', say('textBox'), () => slides.place({ type: 'text' })), placing('text')),
        this.iconMenu(() => 'image', say('image'), this.menuOf(() => this.images())),
        this.on(toolButton('shape', say('shape'), (button) => this.openShapes(button)), placing('shape')),
        this.on(this.iconMenu(() => 'line', say('line'), this.menuOf(() => this.lines())), placing('line')),
        toolButton('table', say('table'), (button) => this.openTables(button)),
      ) },
      { when: none, element: toolGroup(
        this.textTool(say('background'), say('background'), (button) => this.openBackground(button)),
        this.textTool(say('layout'), say('layout'), (button) => this.openLayouts(button, (layout) => session.setLayout(layout), session.slide.layout)),
        this.textTool(say('theme'), say('theme'), () => this.side.open('theme')),
        this.textTool(say('transition'), say('transition'), () => this.side.open('motion')),
      ) },
      { when: some((item) => item.type !== 'line'), element: toolGroup(
        this.ink('fill', say('fillColor'), () => this.items.find((item) => item.type !== 'image')?.fill, say('noFill'), (fill) => session.update((item) => (item.type === 'image' || item.type === 'line' ? item : { ...item, fill: fill ?? undefined }))),
      ) },
      { when: () => !none(), element: toolGroup(
        this.ink('pen', say('strokeColor'), () => this.items[0]?.stroke, say('noStroke'), (stroke) => session.update((item) => ({ ...item, stroke: stroke ?? (item.type === 'line' ? 'text' : undefined) }))),
        this.iconMenu(() => 'weight', say('strokeWeight'), this.menuOf(() => this.weights())),
      ) },
      { when: some((item) => item.type === 'line'), element: toolGroup(this.textTool(say('ends'), say('ends'), this.menuOf(() => this.ends()))) },
      { when: some((item) => item.type === 'image'), element: toolGroup(this.textTool(say('replaceImage'), say('replaceImage'), this.menuOf(() => this.images(session.items.find((item) => item.type === 'image')?.id)))) },
      { when: some((item) => item.type === 'table'), element: toolGroup(this.textTool(say('table'), say('table'), this.menuOf(() => this.cells()))) },
      { when: words, element: toolMenu(this.saying('nk-office-name', () => this.fontName()), say('font'), this.menuOf(() => this.fonts()), 'is-font') },
      { when: words, element: joined(toolGroup(toolButton('less', say('fontSmaller'), () => this.size(-2), keys('Ctrl+Shift+<')), this.sizeField(), toolButton('more', say('fontLarger'), () => this.size(2), keys('Ctrl+Shift+>'))), 'size') },
      { when: words, element: toolGroup(
        this.on(toolButton('bold', say('bold'), () => slides.toggle('bold'), keys('Ctrl+B')), () => Boolean(slides.look.bold)),
        this.on(toolButton('italic', say('italic'), () => slides.toggle('italic'), keys('Ctrl+I')), () => Boolean(slides.look.italic)),
        this.on(toolButton('underline', say('underline'), () => slides.toggle('underline'), keys('Ctrl+U')), () => Boolean(slides.look.underline)),
        this.ink('color', say('textColor'), () => slides.look.color ?? this.inkUnder, say('noColor'), (color) => slides.setLook({ color })),
        this.on(toolButton('link', say('link'), () => this.openLink(), keys('Ctrl+K')), () => Boolean(slides.look.link)),
      ) },
      { when: words, element: toolGroup(
        this.iconMenu(() => ({ left: 'alignLeft', center: 'alignCenter', right: 'alignRight', justify: 'alignJustify' } as const)[this.aligned], say('align'), this.menuOf(() => this.aligns())),
        this.iconMenu(() => this.valigned, say('valign'), this.menuOf(() => this.valigns())),
        this.iconMenu(() => 'spacing', say('lineSpacing'), this.menuOf(() => this.leadings())),
        this.on(toolButton('bullets', say('bulletList'), () => slides.toggleList('bullet'), keys('Ctrl+Shift+8')), () => slides.list === 'bullet'),
        this.on(toolButton('numbers', say('numberList'), () => slides.toggleList('number'), keys('Ctrl+Shift+7')), () => slides.list === 'number'),
      ) },
      { when: () => !none(), element: toolGroup(
        this.iconMenu(() => 'front', say('arrange'), this.menuOf(() => this.arrange())),
        this.on(toolButton('motion', say('motions'), () => this.side.open('motion')), () => this.side.kind === 'motion'),
        this.on(toolButton('sliders', say('formatOptions'), () => this.side.open('options')), () => this.side.kind === 'options'),
      ) },
    ];
    return el('div', { class: 'nk-native-toolbar', role: 'toolbar', 'aria-label': say('tools') }, this.more);
  }
  /** The colour words have when they are given none: what reads best on what is under them. */
  private get inkUnder(): string {
    const { deck, slide } = this.slides.session;
    const under = this.items[0]?.fill ?? slide.background;
    return under ? inkOn(deck.theme, under) : 'text';
  }
  private get aligned(): 'left' | 'center' | 'right' | 'justify' {
    const item = this.slides.writer.item ?? this.items.find((one) => one.text || one.cells);
    return (this.slides.writer.at ? this.slides.writer.paragraph.align : item?.text?.[0].align) ?? item?.align ?? (item?.type === 'shape' ? 'center' : 'left');
  }
  private get valigned(): 'top' | 'middle' | 'bottom' {
    const item = this.items.find((one) => one.text || one.cells);
    return item?.valign ?? (item?.type === 'text' ? 'top' : 'middle');
  }
  private fontName(): string {
    const { look, session } = this.slides;
    const { theme } = session.deck;
    const heading = this.items.some((item) => item.role === 'title' || item.role === 'number' || item.role === 'quote');
    const now = look.font ?? (heading ? theme.heading : theme.body);
    return FONTS.find(({ value }) => value === now)?.label ?? now.split(',')[0].replace(/['"]/g, '');
  }
  private size(by: number): void {
    this.slides.setLook({ size: Math.max(6, Math.min(400, (this.slides.look.size ?? 28) + by)) });
  }
  private sizeField(): HTMLElement {
    const { slides, say } = this;
    const { popups } = slides;
    const field = el('input', { class: 'nk-tool-value', type: 'text', inputmode: 'numeric', 'aria-label': say('fontSize'), title: say('fontSize') });
    const now = () => slides.look.size ?? 28;
    this.said.push(() => {
      if (document.activeElement !== field) field.value = String(Math.round(now() * 10) / 10);
    });
    const set = () => {
      const size = Number(field.value.replace(',', '.'));
      popups.close(false);
      slides.focus();
      if (size >= 4 && size <= 400) slides.setLook({ size });
    };
    field.addEventListener('focus', () => {
      field.select();
      popups.menu(field, SIZES.map((size) => ({ label: String(size), checked: size === now(), run: () => slides.setLook({ size }) })), { quiet: true });
    });
    field.addEventListener('keydown', (event) => {
      event.stopPropagation();
      if (event.key !== 'Enter' && event.key !== 'Escape') return;
      event.preventDefault();
      if (event.key === 'Enter') return set();
      popups.close(false);
      slides.focus();
    });
    return field;
  }

  /* ------------------------------------------------------------------ lists the menus and the tools share */

  private fonts(): MenuList {
    const { slides, say } = this;
    const { font } = slides.look;
    return [{ label: say('themeFont'), checked: !font, run: () => slides.setLook({ font: null }) }, '-', ...FONTS.map(({ label, value }) => ({ label, style: { 'font-family': value }, checked: font === value, run: () => slides.setLook({ font: value }) }))];
  }
  private aligns(): MenuList {
    const { aligned } = this;
    return ([['left', 'alignLeft', 'L'], ['center', 'alignCenter', 'E'], ['right', 'alignRight', 'R'], ['justify', 'alignJustify', 'J']] as const).map(([align, name, key]) => ({ label: this.say(name), icon: name, hint: keys(`Ctrl+Shift+${key}`), checked: aligned === align, run: () => this.slides.setParagraphs({ align }) }));
  }
  private valigns(): MenuList {
    const { valigned } = this;
    return (['top', 'middle', 'bottom'] as const).map((valign) => ({ label: this.say(valign), icon: valign, checked: valigned === valign, run: () => this.slides.set({ valign }) }));
  }
  private leadings(): MenuList {
    const now = this.items.find((item) => item.text || item.cells)?.leading ?? 1.3;
    return [1, 1.15, 1.3, 1.5, 2].map((leading) => ({ label: String(leading), checked: Math.abs(now - leading) < 0.06, run: () => this.slides.set({ leading }) }));
  }
  private weights(): MenuList {
    const { session } = this.slides;
    const [item] = this.items;
    const set = (change: Partial<Item>) => session.update((one) => ({ ...one, ...change, stroke: one.stroke ?? 'text' }));
    const now = item?.weight ?? (item?.type === 'line' ? 3 : 2);
    return [
      ...[1, 2, 3, 4, 6, 8, 12].map((weight): MenuItem => ({ label: `${weight} px`, checked: Boolean(item?.stroke) && now === weight, run: () => set({ weight }) })), '-',
      ...([undefined, 'dashed', 'dotted'] as const).map((dash): MenuItem => ({ label: this.say(dash ?? 'solid'), checked: Boolean(item?.stroke) && item?.dash === dash, run: () => set({ dash }) })),
    ];
  }
  private ends(): MenuList {
    const [line] = this.items.filter((item) => item.type === 'line');
    const side = (name: 'start' | 'end'): MenuItem => ({ label: this.say(named('line', name)), items: () => ([undefined, 'arrow', 'dot'] as const).map((end) => ({ label: this.say(named('end', end ?? 'none')), checked: line?.[name] === end, run: () => this.slides.session.update((item) => (item.type === 'line' ? { ...item, [name]: end } : item)) })) });
    return [side('start'), side('end')];
  }
  private images(into?: string): MenuList {
    return [{ label: this.say('imageFile'), icon: 'image', run: () => void this.slides.pickImage(into) }, { label: this.say('imageAddress'), icon: 'link', run: () => this.openAddress(into) }];
  }
  private lines(): MenuList {
    return [{ label: this.say('line'), icon: 'line', run: () => this.slides.place({ type: 'line', end: 'none' }) }, { label: this.say('arrow'), icon: 'right', run: () => this.slides.place({ type: 'line', end: 'arrow' }) }];
  }
  private arrange(): MenuList {
    const { session } = this.slides;
    const { items, say } = this;
    const several = items.length > 1;
    return [
      { label: say('order'), icon: 'front', items: () => ([['front', 'Ctrl+Shift+\u2191'], ['forward', 'Ctrl+\u2191'], ['backward', 'Ctrl+\u2193'], ['back', 'Ctrl+Shift+\u2193']] as const).map(([how, hint]) => ({ label: say(named('order', how)), hint: keys(hint), run: () => session.order(how) })) },
      { label: say(several ? 'alignItems' : 'alignSlide'), icon: 'alignLeft', items: () => [...(['left', 'center', 'right'] as const).map((side) => ({ label: say(named('align', side)), run: () => session.align(side) })), '-' as const, ...(['top', 'middle', 'bottom'] as const).map((side) => ({ label: say(side), icon: side, run: () => session.align(side) }))] },
      { label: say('distribute'), disabled: items.length < 3, items: () => [{ label: say('distributeX'), run: () => session.distribute('x') }, { label: say('distributeY'), run: () => session.distribute('y') }] },
      { label: say('rotation'), items: () => [{ label: say('rotateRight'), run: () => session.update((item) => ({ ...item, rotation: (((item.rotation ?? 0) + 90) % 360) || undefined })) }, { label: say('rotateLeft'), run: () => session.update((item) => ({ ...item, rotation: (((item.rotation ?? 0) + 270) % 360) || undefined })) }, { label: say('rotateNone'), run: () => session.update((item) => ({ ...item, rotation: undefined })) }] }, '-',
      { label: say('group'), icon: 'group', hint: keys('Ctrl+G'), disabled: !session.canGroup, run: () => session.group() },
      { label: say('ungroup'), hint: keys('Ctrl+Shift+G'), disabled: !session.canUngroup, run: () => session.ungroup() },
    ];
  }
  private cells(): MenuList {
    const { session, writer } = this.slides;
    const item = session.items.find((one) => one.type === 'table');
    if (!item?.cells) return [];
    const { say } = this;
    const [row, column] = (writer.at?.id === item.id && writer.at.cell) || [item.cells.length - 1, item.cells[0].length - 1];
    const full = { row: item.cells.length >= MOST.row, column: item.cells[0].length >= MOST.column };
    const change = (axis: 'row' | 'column', at: number, by: 1 | -1) => () => {
      writer.stop();
      session.changeTable(item.id, axis, at, by);
    };
    return [
      { label: say('rowAbove'), disabled: full.row, run: change('row', row, 1) }, { label: say('rowBelow'), disabled: full.row, run: change('row', row + 1, 1) },
      { label: say('columnBefore'), disabled: full.column, run: change('column', column, 1) }, { label: say('columnAfter'), disabled: full.column, run: change('column', column + 1, 1) }, '-',
      { label: say('removeRow'), disabled: item.cells.length < 2, run: change('row', row, -1) }, { label: say('removeColumn'), disabled: item.cells[0].length < 2, run: change('column', column, -1) }, '-',
      { label: say('evenRows'), run: () => session.update((one) => ({ ...one, rows: one.rows?.map(() => 1) }), { ids: [item.id] }) }, { label: say('evenColumns'), run: () => session.update((one) => ({ ...one, columns: one.columns?.map(() => 1) }), { ids: [item.id] }) }, '-',
      { label: say('headerRow'), checked: Boolean(item.header), run: () => session.update((one) => ({ ...one, header: !one.header || undefined }), { ids: [item.id] }) },
    ];
  }

  /* ------------------------------------------------------------------ pickers */

  /** The layouts, drawn by where their places are. */
  openLayouts(anchor: HTMLElement, pick: (layout: LayoutName) => void, current?: LayoutName): void {
    const { popups, session } = this.slides;
    const { height } = RATIOS[session.deck.ratio];
    const small = (name: LayoutName) => {
      const box = el('span', { class: 'nk-slides-sketch', 'data-ink': 'background' in LAYOUTS[name] ? '' : null });
      for (const place of placesOf(name)) box.append(el('span', { 'data-role': place.role, style: { left: `${place.x / 12.8}%`, top: `${(place.y / height) * 100}%`, width: `${place.width / 12.8}%`, height: `${(place.height / height) * 100}%`, 'justify-content': place.align === 'center' ? 'center' : 'flex-start' } }));
      return box;
    };
    popups.show(anchor, el('div', { role: 'dialog', class: 'nk-slides-picker is-layouts' }, ...layoutNames.map((name) => el('button', { type: 'button', class: 'nk-slides-pick', 'aria-pressed': String(name === current), 'data-first': name === current ? '' : null, on: { click: () => { popups.close(); pick(name); } } }, small(name), el('span', { text: this.say(named('layout', name)) })))), { label: this.say('layout') });
  }
  openShapes(anchor: HTMLElement): void {
    const { popups } = this.slides;
    popups.show(anchor, el('div', { role: 'dialog', class: 'nk-slides-picker is-shapes' }, ...(Object.keys(SHAPES) as ShapeName[]).map((shape) => {
      const label = this.say(named('shape', shape));
      const drawing = icon('shape');
      const high = ['ellipse', 'star', 'diamond', 'heart', 'plus', 'pentagon', 'hexagon', 'triangle'].includes(shape) ? 18 : 13;
      drawing.setAttribute('viewBox', `-3 ${high / 2 - 12} 24 24`);
      drawing.firstElementChild!.setAttribute('d', pathOf(shape, 18, high));
      return el('button', { type: 'button', class: 'nk-tool', title: label, 'aria-label': label, on: { click: () => { popups.close(); this.slides.place({ type: 'shape', shape }); } } }, drawing);
    })), { label: this.say('shape') });
  }
  /** How many rows and columns: as many as are passed over. */
  openTables(anchor: HTMLElement): void {
    const { popups } = this.slides;
    const [wide, high] = [8, 6];
    const count = el('p', { class: 'nk-office-caption', 'aria-live': 'polite', text: this.say('table') });
    const cells = Array.from({ length: wide * high }, (_, at) => {
      const [columns, rows] = [(at % wide) + 1, Math.floor(at / wide) + 1];
      const show = () => {
        cells.forEach((cell, one) => cell.toggleAttribute('data-on', one % wide < columns && Math.floor(one / wide) < rows));
        count.textContent = `${columns} × ${rows}`;
      };
      return el('button', { type: 'button', tabindex: at ? '-1' : '0', 'aria-label': this.say('tableSize', { columns, rows }), on: { pointerenter: show, focus: show, click: () => { popups.close(); this.slides.addTable(rows, columns); } } });
    });
    const grid = el('div', { class: 'nk-slides-cells', style: { 'grid-template-columns': `repeat(${wide}, 1.15rem)` } }, ...cells);
    grid.addEventListener('keydown', (event) => {
      const by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: wide, ArrowUp: -wide }[event.key];
      if (!by) return;
      event.preventDefault();
      event.stopPropagation();
      cells[cells.indexOf(document.activeElement as HTMLButtonElement) + by]?.focus();
    });
    popups.show(anchor, el('div', { role: 'dialog' }, count, grid), { label: this.say('table') });
  }
  openBackground(anchor: HTMLElement): void {
    const { session } = this.slides;
    this.slides.popups.menu(anchor, [
      { label: this.say('backgroundColor'), icon: 'palette', run: () => this.colors(anchor, session.slide.background, this.say('themeBackground'), (background) => session.setBackground({ background })) },
      { label: this.say('backgroundImage'), icon: 'image', run: () => void this.pickBackground() },
      { label: this.say('removeImage'), disabled: !session.slide.image, run: () => session.setBackground({ image: null }) }, '-',
      { label: this.say('backgroundAll'), run: () => session.setBackground({ background: session.slide.background ?? null, image: session.slide.image ?? null }, true) },
    ]);
  }
  private async pickBackground(): Promise<void> {
    const { slides } = this;
    const image = await slides.picked();
    if (image) slides.session.setBackground({ image });
  }

  /* ------------------------------------------------------------------ dialogs */

  private openAddress(into?: string): void {
    const field = el('input', { type: 'url', class: 'nk-editor-field', placeholder: 'https://', 'aria-label': this.say('imageAddress') });
    this.slides.popups.dialog(this.say('imageAddress'), [field], [{ label: this.say('add'), run: () => {
      const address = field.value.trim();
      if (!/^(https?:\/\/|\/)\S+$/i.test(address)) return false;
      void this.slides.addImage(address, '', into);
    } }]);
  }
  /** A page, or another slide. */
  openLink(): void {
    const { slides, say } = this;
    const { session, writer } = slides;
    if (!session.chosen.length) return;
    const alone = !writer.at && this.items.every((item) => !item.text);
    const now = (alone ? this.items[0].link : slides.look.link) ?? '';
    const address = el('input', { type: 'text', class: 'nk-editor-field', placeholder: 'https://', value: now.startsWith('#') ? '' : now, 'aria-label': say('linkAddress') });
    const slide = el('select', { class: 'nk-editor-field', 'aria-label': say('linkSlide') }, el('option', { value: '', text: '\u2014' }), ...session.deck.slides.map((one, at) => el('option', { value: `#${one.id}`, text: [at + 1, titleOf(one)].filter(Boolean).join('. ') })));
    slide.value = now.startsWith('#') ? now : '';
    const set = (link: string | null) => {
      if (alone) return session.update((item) => ({ ...item, link: link ?? undefined }));
      // With nothing picked, the whole of the word's link, or the whole text.
      if (writer.at && !writer.picked) writer.wide();
      slides.setLook({ link });
    };
    slides.popups.dialog(say('link'), [el('label', { class: 'nk-office-field' }, say('linkAddress'), address), el('label', { class: 'nk-office-field' }, say('linkSlide'), slide)], [
      ...(now ? [{ label: say('removeLink'), run: () => set(null) }] : []),
      { label: say('apply'), run: () => {
        const typed = address.value.trim();
        const link = slide.value || (typed && !/^([a-z][a-z0-9+.-]*:|\/|#)/i.test(typed) ? (/^[^\s@]+@[^\s@]+$/.test(typed) ? `mailto:${typed}` : `https://${typed}`) : typed);
        if (link && !isLink(link)) return false;
        set(link || null);
      } },
    ]);
  }
  openAlt(): void {
    const { session } = this.slides;
    const { item } = session;
    if (!item) return;
    const field = el('textarea', { class: 'nk-editor-field', rows: '3', 'aria-label': this.say('altText') });
    field.value = item.alt ?? '';
    this.slides.popups.dialog(this.say('altText'), [el('p', { class: 'nk-office-note', text: this.say('altHint') }), field], [{ label: this.say('apply'), run: () => session.update((one) => ({ ...one, alt: field.value.trim() || undefined })) }]);
  }

  /* ------------------------------------------------------------------ the menus */

  private drawHead(): Head {
    const { slides, say } = this;
    const { session, popups, editable, options, host } = slides;
    const only = (list: MenuList): MenuList => (editable ? list : []);
    const text = () => this.items.some((item) => item.text || item.cells);
    const menus = [
      { label: say('menuFile'), items: (): MenuList => [
        ...(this.head?.named ? [{ label: say('rename'), icon: 'pen' as const, run: () => this.head!.rename() }] : []),
        ...(slides.hasTemplates ? [{ label: say('templates'), icon: 'templates' as const, run: () => void slides.openTemplates() }] : []),
        ...only([{ label: say('ratio'), items: () => (['16:9', '4:3'] as const).map((ratio) => ({ label: ratio, checked: session.deck.ratio === ratio, run: () => session.setRatio(ratio) })) }, '-']),
        { label: say('print'), icon: 'print', run: () => void slides.print() },
      ] },
      ...(editable ? [{ label: say('menuEdit'), items: (): MenuList => [
        { label: say('undo'), icon: 'undo', hint: keys('Ctrl+Z'), disabled: !session.canUndo, run: () => session.undo() },
        { label: say('redo'), icon: 'redo', hint: keys('Ctrl+Y'), disabled: !session.canRedo, run: () => session.redo() }, '-',
        { label: say('cut'), hint: keys('Ctrl+X'), disabled: !session.chosen.length, run: () => void slides.clip('cut') },
        { label: say('copy'), icon: 'copy', hint: keys('Ctrl+C'), disabled: !session.chosen.length, run: () => void slides.clip('copy') },
        { label: say('paste'), hint: keys('Ctrl+V'), run: () => void slides.clip('paste') },
        { label: say('duplicate'), hint: keys('Ctrl+D'), run: () => (session.chosen.length ? session.duplicate() : session.duplicateSlides()) },
        { label: say('remove'), icon: 'trash', disabled: !session.chosen.length, run: () => { slides.writer.stop(); session.remove(); } }, '-',
        { label: say('selectAll'), hint: keys('Ctrl+A'), run: () => { slides.writer.stop(); session.choose(session.slide.items.map((item) => item.id)); } },
        { label: say('findReplace'), icon: 'search', hint: keys('Ctrl+H'), run: () => this.openFind(true) },
      ] }] : []),
      { label: say('menuView'), items: (): MenuList => [
        { label: say('present'), icon: 'play', hint: keys('Ctrl+Enter'), run: () => slides.present() },
        { label: say('presentStart'), run: () => slides.present(session.deck.slides[0]) }, '-',
        { label: say('slides'), checked: host.dataset.noStrip === undefined, run: () => this.toggleStrip() },
        { label: say('notes'), checked: host.dataset.noNotes === undefined, run: () => this.toggleNotes() },
        ...only([{ label: say('snap'), checked: slides.stage.snap, run: () => (slides.stage.snap = !slides.stage.snap) }]), '-',
        { label: say('zoom'), items: () => this.zooms() },
        { label: say('fullScreen'), icon: 'full', checked: document.fullscreenElement === host, run: () => fullScreen(host) },
      ] },
      ...(editable ? [
        { label: say('menuInsert'), items: (): MenuList => [
          { label: say('textBox'), icon: 'text', run: () => slides.place({ type: 'text' }) },
          { label: say('image'), icon: 'image', items: () => this.images() },
          { label: say('shape'), icon: 'shape', items: () => (Object.keys(SHAPES) as ShapeName[]).map((shape) => ({ label: say(named('shape', shape)), run: () => slides.place({ type: 'shape', shape }) })) },
          { label: say('line'), icon: 'line', items: () => this.lines() },
          { label: say('table'), icon: 'table', items: () => [[2, 2], [3, 3], [4, 3], [5, 4], [6, 5]].map(([rows, columns]) => ({ label: `${columns} × ${rows}`, run: () => slides.addTable(rows, columns) })) }, '-',
          { label: say('link'), icon: 'link', hint: keys('Ctrl+K'), disabled: !session.chosen.length, run: () => this.openLink() }, '-',
          { label: say('newSlide'), icon: 'more', hint: keys('Ctrl+M'), run: () => slides.newSlide() },
          { label: say('newSlideWith'), icon: 'layout', items: () => layoutNames.map((layout) => ({ label: say(named('layout', layout)), run: () => session.addSlide(layout) })) },
        ] },
        { label: say('menuFormat'), items: (): MenuList => [
          { label: say('text'), disabled: !text(), items: () => (['bold', 'italic', 'underline', 'strike'] as const).map((name) => ({ label: say(name), icon: name, checked: Boolean(slides.look[name]), run: () => slides.toggle(name) })) },
          { label: say('font'), disabled: !text(), items: () => this.fonts() },
          { label: say('align'), disabled: !text(), items: () => [...this.aligns(), '-', ...this.valigns()] },
          { label: say('lineSpacing'), disabled: !text(), items: () => this.leadings() },
          { label: say('lists'), disabled: !text(), items: () => [{ label: say('bulletList'), icon: 'bullets', checked: slides.list === 'bullet', run: () => slides.toggleList('bullet') }, { label: say('numberList'), icon: 'numbers', checked: slides.list === 'number', run: () => slides.toggleList('number') }] }, '-',
          { label: say('stroke'), disabled: !session.chosen.length, items: () => this.weights() },
          ...(this.bar ? ([['color', 'textColor'], ['fill', 'fillColor'], ['pen', 'strokeColor']] as const).map(([name, key]) => ({ label: say(key), icon: name, disabled: !this.has(say(key)), run: () => pressTool(this.bar, say(key)) })) : []),
          ...(this.items.some((item) => item.type === 'table') ? [{ label: say('table'), icon: 'table' as const, items: () => this.cells() }] : []),
          { label: say('altText'), disabled: this.items.length !== 1, run: () => this.openAlt() },
          { label: say('formatOptions'), icon: 'sliders', disabled: !session.chosen.length, run: () => this.side.open('options', true) },
        ] },
        { label: say('slide'), items: (): MenuList => [
          ...this.slideItems(), '-',
          { label: say('layout'), icon: 'layout', items: () => layoutNames.map((layout) => ({ label: say(named('layout', layout)), checked: session.slide.layout === layout, run: () => session.setLayout(layout) })) },
          { label: say('theme'), icon: 'palette', run: () => this.side.open('theme', true) },
          { label: say('transition'), icon: 'motion', items: () => this.transitions() },
          { label: say('motions'), run: () => this.side.open('motion', true) },
        ] },
        { label: say('arrange'), items: (): MenuList => (session.chosen.length ? this.arrange() : this.arrange().map((item) => (item === '-' ? item : { ...item, disabled: true }))) },
      ] : []),
    ];
    return new Head({
      icon: 'speaker', title: options.title, editable, host, say, popups, menus, onTitle: (title) => slides.renamed(title),
      templates: slides.hasTemplates ? () => void slides.openTemplates() : null,
      action: el('button', { type: 'button', class: 'nk-editor-btn nk-editor-btn-primary nk-slides-play', title: `${say('present')} (${keys('Ctrl+Enter')})`, on: { click: () => slides.present() } }, icon('play'), el('span', { text: say('present') })),
    });
  }
  private transitions(): MenuList {
    const { session } = this.slides;
    return TRANSITIONS.map((transition: Transition) => ({ label: this.say(named('transition', transition)), checked: (session.slide.transition ?? 'none') === transition, run: () => session.setTransition(transition) }));
  }
  private slideItems(): MenuList {
    const { session } = this.slides;
    const { say } = this;
    return [
      { label: say('newSlide'), icon: 'more', hint: keys('Ctrl+M'), run: () => this.slides.newSlide() },
      { label: say('duplicateSlide'), icon: 'copy', run: () => session.duplicateSlides() },
      { label: say(session.slide.hidden ? 'showSlide' : 'hideSlide'), icon: 'hidden', run: () => session.hideSlides() },
      { label: say('removeSlide'), icon: 'trash', run: () => session.removeSlides() },
    ];
  }
  openSlideContext(event: MouseEvent): void {
    const { session, popups } = this.slides;
    const { say } = this;
    const last = session.deck.slides.length;
    popups.menu({ x: event.clientX, y: event.clientY }, [
      ...this.slideItems(), '-',
      { label: say('moveFirst'), disabled: session.index === 0, run: () => session.moveSlides(0) },
      { label: say('moveLast'), disabled: session.index === last - 1, run: () => session.moveSlides(last) }, '-',
      { label: say('layout'), icon: 'layout', items: () => layoutNames.map((layout) => ({ label: say(named('layout', layout)), checked: session.slide.layout === layout, run: () => session.setLayout(layout) })) },
      { label: say('transition'), icon: 'motion', items: () => this.transitions() },
      { label: say('presentHere'), icon: 'play', run: () => this.slides.present() },
    ]);
  }
  openContext(event: MouseEvent, id: string | null): void {
    const { slides, say } = this;
    const { session, popups, writer } = slides;
    const at = { x: event.clientX, y: event.clientY };
    if (id && !session.chosen.includes(id)) {
      writer.stop();
      session.choose([id]);
    }
    const paste: MenuItem = { label: say('paste'), hint: keys('Ctrl+V'), run: () => void slides.clip('paste') };
    if (!id) {
      const anchor = slides.stage.element;
      return popups.menu(at, [paste, '-', { label: say('backgroundColor'), icon: 'palette', run: () => this.colors(anchor, session.slide.background, say('themeBackground'), (background) => session.setBackground({ background })) }, { label: say('layout'), icon: 'layout', items: () => layoutNames.map((layout) => ({ label: say(named('layout', layout)), checked: session.slide.layout === layout, run: () => session.setLayout(layout) })) }, { label: say('theme'), icon: 'palette', run: () => this.side.open('theme', true) }, { label: say('transition'), icon: 'motion', items: () => this.transitions() }]);
    }
    const table = this.items.some((item) => item.type === 'table');
    popups.menu(at, [
      { label: say('cut'), hint: keys('Ctrl+X'), run: () => void slides.clip('cut') }, { label: say('copy'), icon: 'copy', hint: keys('Ctrl+C'), run: () => void slides.clip('copy') }, paste,
      { label: say('duplicate'), hint: keys('Ctrl+D'), run: () => { writer.stop(); session.duplicate(); } },
      { label: say('remove'), icon: 'trash', hint: keys('Delete'), run: () => { writer.stop(); session.remove(); } }, '-',
      ...(table ? [{ label: say('table'), icon: 'table' as const, items: () => this.cells() }, '-' as const] : []),
      ...this.arrange(), '-',
      { label: say('link'), icon: 'link', hint: keys('Ctrl+K'), run: () => this.openLink() },
      ...(this.items.length === 1 ? [{ label: say('altText'), run: () => this.openAlt() }] : []),
      { label: say('motions'), icon: 'motion', run: () => this.side.open('motion', true) },
      { label: say('formatOptions'), icon: 'sliders', run: () => this.side.open('options', true) },
    ]);
  }

  /* ------------------------------------------------------------------ the foot */

  private toggleStrip(): void {
    const { host } = this.slides;
    if (host.dataset.noStrip === undefined) host.dataset.noStrip = '';
    else delete host.dataset.noStrip;
    this.refresh();
  }
  private toggleNotes(): void {
    const { host } = this.slides;
    if (host.dataset.noNotes === undefined) host.dataset.noNotes = '';
    else delete host.dataset.noNotes;
    this.refresh();
  }
  private zooms(): MenuList {
    const { stage } = this.slides;
    return [{ label: this.say('zoomFit'), checked: stage.zoom === 'fit', run: () => stage.setZoom('fit') }, '-', ...ZOOMS.map((zoom) => ({ label: `${zoom * 100} %`, checked: stage.zoom === zoom, run: () => stage.setZoom(zoom) }))];
  }
  private drawFoot(): HTMLElement {
    const { slides, say } = this;
    const { session, host } = slides;
    return el('div', { class: 'nk-slides-foot' },
      this.on(toolButton('layout', say('slides'), () => this.toggleStrip()), () => host.dataset.noStrip === undefined),
      this.on(toolButton('note', say('notes'), () => this.toggleNotes()), () => host.dataset.noNotes === undefined),
      el('span', { class: 'nk-slides-gap' }),
      this.off(toolButton('left', say('previous'), () => slides.open(session.index - 1)), () => session.index === 0),
      this.saying('nk-slides-count', () => `${session.index + 1} / ${session.deck.slides.length}`),
      this.off(toolButton('right', say('next'), () => slides.open(session.index + 1)), () => session.index === session.deck.slides.length - 1),
      el('span', { class: 'nk-slides-gap' }),
      toolMenu(this.saying('nk-slides-zoom', () => `${Math.round(slides.stage.scale * 100)} %`), say('zoom'), (button) => slides.popups.menu(button, this.zooms(), { align: 'end' })),
      toolButton('play', say('present'), () => slides.present(), keys('Ctrl+Enter')));
  }

  /* ------------------------------------------------------------------ the search */

  openFind(replace: boolean): void {
    const { slides, say, searched } = this;
    const { session } = slides;
    slides.writer.stop();
    slides.popups.close(false);
    let found: Found[] = [];
    let of = session.deck;
    const count = el('span', { class: 'nk-find-count', 'aria-live': 'polite' });
    const tally = () => {
      count.textContent = searched.query ? (found.length ? `${searched.at + 1} / ${found.length}` : say('nothingFound')) : '';
    };
    const look = () => {
      of = session.deck;
      found = session.search(searched.query, searched.exact);
      searched.at = Math.min(searched.at, Math.max(0, found.length - 1));
    };
    // The deck changes while the bar is open: what was found is no longer where it was.
    const again = this.searching = () => {
      if (of === session.deck || this.search.hidden) return;
      look();
      tally();
    };
    const show = () => {
      tally();
      const one = found[searched.at];
      if (!one) return;
      const at = session.deck.slides.findIndex((slide) => slide.id === one.slide);
      if (at !== session.index) slides.open(at);
      if (slides.editable) session.choose([one.item]);
    };
    const run = (first = true) => {
      look();
      const from = session.index;
      if (first) searched.at = Math.max(0, found.findIndex((one) => session.deck.slides.findIndex((slide) => slide.id === one.slide) >= from));
      show();
    };
    const go = (by: number) => {
      again();
      if (!found.length) return;
      searched.at = (searched.at + by + found.length) % found.length;
      show();
    };
    const query = el('input', { type: 'text', value: searched.query, placeholder: say('find'), 'aria-label': say('find'), autocomplete: 'off', spellcheck: 'false', on: { input: () => { searched.query = query.value; run(); } } });
    const by = el('input', { type: 'text', value: searched.by, placeholder: say('replaceWith'), 'aria-label': say('replaceWith'), autocomplete: 'off', spellcheck: 'false', on: { input: () => (searched.by = by.value) } });
    const exact = el('input', { type: 'checkbox', on: { change: () => { searched.exact = exact.checked; run(); } } });
    exact.checked = searched.exact;
    const change = (all: boolean) => {
      slides.writer.stop();
      again();
      const places = all ? found : found.slice(searched.at, searched.at + 1);
      session.replace(places, searched.by);
      if (all) this.tell(say('replaced', { count: places.length }));
      run(false);
    };
    const button = (label: string, act: () => void) => el('button', { type: 'button', class: 'nk-editor-btn nk-editor-btn-ghost', text: label, on: { click: act } });
    this.search.replaceChildren(
      el('div', { class: 'nk-find-row' }, el('label', { class: 'nk-find-field' }, icon('search'), query, count), toolButton('up', say('previous'), () => go(-1)), toolButton('down', say('next'), () => go(1)), toolButton('close', say('close'), () => this.closeFind())),
      ...(replace && slides.editable ? [el('div', { class: 'nk-find-row' }, el('label', { class: 'nk-find-field' }, icon('replace'), by), button(say('replace'), () => change(false)), button(say('replaceAll'), () => change(true)))] : []),
      el('div', { class: 'nk-find-options' }, el('label', {}, exact, say('exact'))),
    );
    this.search.onkeydown = (event) => {
      event.stopPropagation();
      if (event.key === 'Escape') this.closeFind();
      if (event.key !== 'Enter' || (event.target as HTMLElement).tagName !== 'INPUT') return;
      event.preventDefault();
      if (event.target === by) change(false);
      else go(event.shiftKey ? -1 : 1);
    };
    this.search.hidden = false;
    query.focus();
    query.select();
    if (searched.query) run();
  }
  closeFind(): void {
    this.search.hidden = true;
    this.slides.focus();
  }
}
