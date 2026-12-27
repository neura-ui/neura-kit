/**
 * The spreadsheet on the page: the grid, the cell being written, the pointer
 * and the keys. Its menus and tools are in `tools.ts`; what each command does
 * is in `session.ts`.
 *
 * No framework in it: the same class is what every version of the kit runs.
 */

import { fold } from '../../../shared/text';
import type { Gallery, Templates } from '../../gallery/gallery';
import type { Held } from '../../office/held';
import { el, type Say, sayer } from '../../office/dom';
import { Popups } from '../../office/menus';
import { type Area, areaName, areaOf, areaSize, type Cell, cellName, inArea, parseArea, sheetPrefix } from './address';
import { type Clip, stillHolds } from './book';
import { type Pasted, readRows, readTable, writeRows, writeTable } from './exchange';
import { placesIn, turnRef } from './formula';
import { allFunctions, FRENCH, FUNCTIONS, functionName, SPECIAL } from './functions';
import { fontOf, forgetWidths, Grid, type GridState, type Hit, lineHeight, readPageFont, typeOf, widthOf } from './grid';
import { drawBook, PICTURE } from './picture';
import { type Direction, Session } from './session';
import { Tools } from './tools';

export interface SheetsOptions {
  words: Record<string, string>;
  locale?: string;
  /** The sign prices are written with. */
  currency?: string;
  editable?: boolean;
  menubar?: boolean;
  toolbar?: boolean;
  formulaBar?: boolean;
  tabs?: boolean;
  title?: string;
  label?: string;
  /** How long after the last change the app is told, in milliseconds. */
  debounce?: number;
  /** The book, after a change. */
  onChange?: (value: Record<string, unknown>) => void;
  onSelect?: (detail: { sheet: string; cell: string; ranges: string[] }) => void;
  /** Another name, given by the visitor. */
  onTitle?: (title: string) => void;
  /** Which ready-made workbooks are offered: all, none, some by their id, the app's own. */
  templates?: Templates;
}

/** What a formula points at, each in its colour. */
const PLACES = ['#e8710a', '#7627bb', '#0b8043', '#c5221f', '#1967d2', '#b06000', '#a50e75', '#007b83'];
/** Offered first, when what is typed could be several. */
const COMMON = ['SUM', 'AVERAGE', 'COUNT', 'COUNTA', 'MAX', 'MIN', 'IF', 'SUMIF', 'COUNTIF', 'VLOOKUP', 'XLOOKUP', 'ROUND', 'IFERROR', 'TODAY', 'AND', 'OR'];
const ARROWS: Record<string, Direction> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };

interface Writing {
  cell: Cell;
  sheet: number;
  /** Started by typing: the arrows leave the cell. By F2 or a double click, they move in the text. */
  typed: boolean;
  /** The place being pointed at in a formula: where it is in the text, and its cells. */
  point: { start: number; end: number; from: Cell; to: Cell } | null;
}

export class Sheets implements Held {
  readonly session: Session;
  readonly say: Say;
  readonly popups: Popups;
  readonly options: SheetsOptions;
  readonly host: HTMLElement;
  readonly grid: Grid;
  readonly tools: Tools;
  /** Where the cell is written: it holds the focus even when nothing is, so that keys and the clipboard come to it. */
  readonly input: HTMLTextAreaElement;
  readonly bar: HTMLTextAreaElement;
  lines = true;
  /** The look a brush carries to the next cells picked, and whether it stays after. */
  painter: { clip: Clip; stays: boolean } | null = null;
  /** The cells found by the search, for the grid to show. */
  found: Cell[] = [];
  private nameBox: HTMLInputElement;
  private helper: HTMLElement;
  private live: HTMLElement;
  private writing: Writing | null = null;
  private helperItems: string[] = [];
  private helperIndex = 0;
  /** `sheet`: its id, for the tabs may be moved. */
  private copied: { clip: Clip | null; text: string; cut: boolean; sheet: string; area: Area } | null = null;
  /** Where that is, looked for once for each state of the book. */
  private origin: { of: object; version: number; at: number } | null = null;
  private filling: Area | null = null;
  /** The templates window, from the moment it is asked for. */
  private gallery: Gallery | 'asked' | null = null;
  private moving: { area: Area; by: { row: number; column: number } } | null = null;
  private stop = new AbortController();
  private timer = 0;
  private pulse = 0;

  constructor(host: HTMLElement, value: unknown, options: SheetsOptions) {
    this.host = host;
    this.options = options;
    this.say = sayer(options.words);
    this.session = new Session(value, { locale: options.locale, sheetName: `${this.say('sheet')} 1` });
    this.popups = new Popups(host, this.say, () => this.focus());

    this.input = el('textarea', { class: 'nk-sheets-input', rows: '1', spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off', 'aria-label': this.say('cell') });
    this.bar = el('textarea', { class: 'nk-sheets-formula', rows: '1', spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off', 'aria-label': this.say('formulaBar') });
    this.nameBox = el('input', { class: 'nk-sheets-name', type: 'text', spellcheck: 'false', autocomplete: 'off', 'aria-label': this.say('nameBox') });
    this.helper = el('div', { class: 'nk-editor-menu nk-sheets-helper', role: 'listbox', hidden: true });
    this.live = el('div', { class: 'sr-only', 'aria-live': 'polite' });
    this.grid = new Grid(() => this.placeInput());
    this.grid.over.append(this.input, this.helper);
    this.tools = new Tools(this);

    const bar = el('div', { class: 'nk-sheets-bar' }, this.nameBox, el('span', { class: 'nk-sheets-fx', 'aria-hidden': 'true', text: 'fx' }), this.bar);
    host.append(...[this.tools.chrome, options.formulaBar === false ? null : bar, el('div', { class: 'nk-sheets-stage' }, this.grid.element, this.tools.floating), this.tools.foot, this.live].filter((one) => one !== null));
    if (!this.editable) {
      this.input.readOnly = true;
      this.bar.readOnly = true;
    }

    this.session.listen(({ book, follow }) => {
      if (follow) this.keepCopied(follow);
      this.refresh();
      if (book) this.changed();
      else this.told();
    });
    this.listen();
    this.refresh();
    // The page's font may come after the sheet: columns and rows are measured again with it.
    document.fonts?.addEventListener('loadingdone', () => {
      forgetWidths();
      this.session.redraw();
      this.refresh();
    }, { signal: this.stop.signal });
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
  get isWriting(): boolean {
    return this.writing !== null;
  }

  destroy(): void {
    this.flush();
    this.stop.abort();
    if (this.gallery !== 'asked') this.gallery?.close();
    this.popups.destroy();
    this.grid.destroy();
    this.tools.destroy();
    window.clearInterval(this.pulse);
  }

  /* ------------------------------------------------------------------ the app's side */

  load(value: unknown): void {
    this.cancel();
    this.copied = null;
    this.session.load(value, `${this.say('sheet')} 1`);
  }
  private changed(): void {
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.send(), this.options.debounce ?? 300);
  }
  save(): Record<string, unknown> {
    return this.session.save();
  }
  /** Tell the app now what it would be told in a moment, what is being written included. */
  flush(): void {
    this.finish();
    this.send();
  }
  private send(): void {
    if (!this.timer) return;
    window.clearTimeout(this.timer);
    this.timer = 0;
    this.options.onChange?.(this.session.save());
  }
  private told(): void {
    const { active, ranges, sheet } = this.session;
    this.options.onSelect?.({ sheet: sheet.name, cell: cellName(active.row, active.column), ranges: ranges.map(areaName) });
  }

  focus(): void {
    this.input.focus({ preventScroll: true });
  }

  /* ------------------------------------------------------------------ drawn */

  /** The ready-made workbooks, over the page. */
  async openTemplates(): Promise<void> {
    if (this.gallery) return;
    this.gallery = 'asked';
    const [{ chosen, Gallery }, { books }] = await Promise.all([import('../../gallery/gallery'), import('../../gallery/books')]);
    const { session, say, options } = this;
    if (this.writing) this.finish();
    const ready = chosen(options.templates, books(session.locale, options.currency));
    if (!ready.length || !this.host.isConnected || this.stop.signal.aborted) return void (this.gallery = null);
    const use = (how: 'replace' | 'add') => ({ id }: { id: string }) => session.useBook(ready.find((one) => one.id === id)!.value, how);
    this.gallery = new Gallery({
      host: document.fullscreenElement === this.host ? this.host : document.body,
      title: say('templates'), close: say('close'), size: PICTURE,
      templates: ready.map(({ value, ...one }) => ({ ...one, pages: () => drawBook(value, session.locale) })),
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

  refresh(): void {
    const { session } = this;
    const { active, sheet } = session;
    if (readPageFont(this.host)) session.redraw();
    this.grid.update(this.state());
    this.placeInput();
    if (!this.writing) {
      const written = session.written(active.row, active.column);
      this.input.value = '';
      if (this.bar.value !== written) this.bar.value = written;
      this.sizeBar();
    }
    const { range } = session;
    if (document.activeElement !== this.nameBox) this.nameBox.value = areaSize(range) > 1 && !sheet.merges.some((merge) => areaName(merge) === areaName(range)) ? areaName(range) : cellName(active.row, active.column);
    this.tools.refresh();
  }
  /** Said to screen readers: the grid is drawn, not written, and the focus stays in one field. */
  private announce(): void {
    const { active, ranges, range } = this.session;
    const shown = this.session.shown(active.row, active.column);
    this.live.textContent = ranges.length === 1 && areaSize(range) > 1 && !this.session.sheet.merges.length ? this.say('picked', { area: areaName(range) }) : `${cellName(active.row, active.column)}: ${shown || this.say('emptyCell')}`;
  }

  private state(): GridState {
    const { session } = this;
    const { sheet } = session;
    const marks: GridState['marks'] = [];
    if (this.writing) {
      const text = this.input.value;
      if (text.startsWith('=')) this.places(text).forEach(({ area, color, index }) => index === session.index && marks.push({ area, color, kind: 'place' }));
    } else if (this.copied && this.copiedFrom() === session.index) marks.push({ area: this.copied.area, kind: 'copied' });
    if (this.filling) marks.push({ area: this.filling, kind: 'fill' });
    if (this.moving) {
      const { area, by } = this.moving;
      marks.push({ area: { top: area.top + by.row, bottom: area.bottom + by.row, left: area.left + by.column, right: area.right + by.column }, kind: 'fill' });
    }
    for (const { row, column } of this.found.slice(0, 500)) marks.push({ area: areaOf({ row, column }), kind: 'found' });
    return {
      words: { box: this.say('checkbox'), list: this.say('dropDown'), filter: this.say('filter') },
      rows: session.rows, columns: session.columns, frozen: sheet.frozen, merges: sheet.merges,
      look: (row, column) => session.look(row, column),
      active: session.active, ranges: this.writing ? [] : session.ranges, marks,
      lines: this.lines, handle: this.editable && !this.writing, version: session.version,
      label: `${this.options.label || this.title || this.say('title')} — ${sheet.name}`,
    };
  }
  /** The places in a formula, each with its colour: the same one twice has one. */
  private places(text: string): Array<{ start: number; end: number; area: Area; color: string; index: number }> {
    const colors = new Map<string, string>();
    return placesIn(text).map(({ start, end, sheet, area }) => {
      const index = sheet === null ? (this.writing?.sheet ?? this.session.index) : this.session.book.sheets.findIndex((one) => one.name.toLowerCase() === sheet.toLowerCase());
      const key = `${index}!${areaName(area)}`;
      if (!colors.has(key)) colors.set(key, PLACES[colors.size % PLACES.length]);
      return { start, end, area, index, color: colors.get(key)! };
    });
  }

  /* ------------------------------------------------------------------ the cell written in */

  private placeInput(): void {
    const { session, input } = this;
    const { active } = session;
    const away = this.writing && this.writing.sheet !== session.index;
    const cell = this.writing?.cell ?? active;
    const merge = session.sheet.merges.find((area) => inArea(area, cell.row, cell.column));
    const box = this.grid.place(merge ?? areaOf(cell));
    const style = typeOf(session.look(cell.row, cell.column));
    const room = { width: this.grid.element.clientWidth || 1000, height: this.grid.element.clientHeight || 600 };
    // Never out of the view: a field out of it makes the page scroll to it.
    const left = Math.max(0, Math.min(box.left, room.width - 40));
    const top = Math.max(0, Math.min(box.top, room.height - 20));
    input.toggleAttribute('data-writing', Boolean(this.writing));
    input.style.visibility = away ? 'hidden' : '';
    input.style.left = `${left - 1}px`;
    input.style.top = `${top - 1}px`;
    if (this.writing) {
      const text = input.value;
      const widest = Math.max(...text.split('\n').map((line) => widthOf(line, { ...style, size: style.size })));
      const width = Math.min(Math.max(box.width + 1, widest + 14), Math.max(box.width + 1, room.width - left - 4));
      const count = text.split('\n').reduce((sum, line) => sum + Math.max(1, Math.ceil(widthOf(line, style) / Math.max(20, width - 12))), 0);
      Object.assign(input.style, {
        width: `${width}px`, height: `${Math.min(Math.max(box.height + 1, count * lineHeight(style) + 8), Math.max(60, room.height - top - 4))}px`,
        font: fontOf(style), lineHeight: `${lineHeight(style)}px`, textAlign: text.startsWith('=') ? 'left' : (style.align ?? 'left'), color: style.color ?? '', background: style.fill?.length === 9 ? `linear-gradient(${style.fill}, ${style.fill}), var(--color-surface, #fff)` : (style.fill ?? ''),
      });
    } else Object.assign(input.style, { width: '1px', height: '1px', font: '', color: '', background: '' });
    if (!this.helper.hidden) this.placeHelper();
  }

  /** Start writing in the cell. `text`: what replaces what it holds. */
  write(text: string | null = null, from: 'cell' | 'bar' = 'cell'): void {
    if (!this.editable || this.writing) return;
    const { active } = this.session;
    this.copied = null;
    this.writing = { cell: active, sheet: this.session.index, typed: text !== null, point: null };
    const value = text ?? this.session.written(active.row, active.column);
    if (from === 'cell') {
      this.input.value = value;
      this.bar.value = value;
      this.focus();
      this.input.setSelectionRange(value.length, value.length);
    } else this.input.value = this.bar.value;
    this.grid.reveal(active.row, active.column);
    this.host.toggleAttribute('data-writing', true);
    this.help();
    this.refresh();
  }

  /** The field being written in: the cell, or the bar over the sheet. */
  private get field(): HTMLTextAreaElement {
    return document.activeElement === this.bar ? this.bar : this.input;
  }
  private wrote(): void {
    const { field } = this;
    if (field === this.bar) this.input.value = field.value;
    else this.bar.value = field.value;
    if (this.writing) this.writing.point = null;
    this.sizeBar();
    this.help();
    this.refresh();
  }
  /** Put a text in place of a part of what is being written. */
  private put(text: string, start: number, end: number, caret = start + text.length): void {
    const { field } = this;
    field.value = field.value.slice(0, start) + text + field.value.slice(end);
    field.setSelectionRange(caret, caret);
    if (field === this.bar) this.input.value = field.value;
    else this.bar.value = field.value;
    this.sizeBar();
  }
  private sizeBar(): void {
    const lines = Math.min(6, this.bar.value.split('\n').length);
    this.bar.rows = lines;
  }

  /** Leave the cell with what was written; `way`: where to go next. */
  finish(way: Direction | null = null, everywhere = false): void {
    const { writing } = this;
    if (!writing) return;
    let text = this.input.value;
    // An opening bracket left open is closed, as anyone would mean.
    if (text.startsWith('=')) {
      const outside = text.replace(/"(?:[^"]|"")*"?/g, '');
      const missing = outside.split('(').length - outside.split(')').length;
      if (missing > 0 && !(text.split('"').length % 2 === 0)) text += ')'.repeat(Math.min(missing, 20));
    }
    this.end();
    const { session } = this;
    if (session.index !== writing.sheet) session.open(writing.sheet);
    if (cellName(session.active.row, session.active.column) !== cellName(writing.cell.row, writing.cell.column)) session.selectCell(writing.cell);
    if (text !== session.written(writing.cell.row, writing.cell.column) || everywhere) session.type(text, everywhere);
    if (way) {
      session.advance(way);
      this.reveal();
    }
    this.refresh();
    this.announce();
  }
  cancel(): void {
    const { writing } = this;
    if (!writing) return;
    this.end();
    if (this.session.index !== writing.sheet) this.session.open(writing.sheet);
    this.refresh();
  }
  private end(): void {
    this.writing = null;
    this.input.value = '';
    this.helper.hidden = true;
    this.host.toggleAttribute('data-writing', false);
  }

  /* ------------------------------------------------------------------ pointing at cells from a formula */

  /** Where a place picked in the grid goes in the formula; null when the caret is not at one. */
  private spot(): { start: number; end: number } | null {
    const { writing, field } = this;
    if (!writing || !field.value.startsWith('=')) return null;
    if (writing.point) return writing.point;
    const at = field.selectionStart ?? field.value.length;
    const before = field.value.slice(0, at);
    // Inside a text between quotes, a click is a click.
    if ((before.split('"').length - 1) % 2) return null;
    return /[=(,;:+\-*/^&<>{]\s*$/.test(before) ? { start: at, end: field.selectionEnd ?? at } : null;
  }
  private pointAt(from: Cell, to: Cell): boolean {
    const spot = this.spot();
    const { writing, session } = this;
    if (!spot || !writing) return false;
    const area = areaOf(from, to);
    const merge = session.sheet.merges.find((one) => inArea(one, area.top, area.left) && inArea(one, area.bottom, area.right));
    const name = `${session.index === writing.sheet ? '' : sheetPrefix(session.sheet.name)}${merge ? cellName(merge.top, merge.left) : areaName(area)}`;
    this.put(name, spot.start, spot.end);
    writing.point = { start: spot.start, end: spot.start + name.length, from, to };
    this.help();
    this.refresh();
    return true;
  }

  /* ------------------------------------------------------------------ help with functions */

  private help(): void {
    const { field, writing } = this;
    const text = field.value;
    const before = text.slice(0, field.selectionStart ?? text.length);
    this.helper.hidden = true;
    this.helperItems = [];
    if (!writing || !text.startsWith('=') || writing.point) return;
    const typed = /[\p{L}_][\p{L}\p{N}_.]*$/u.exec(before)?.[0];
    const quoted = (before.split('"').length - 1) % 2 === 1;
    if (quoted) return;
    if (typed && !/[\w$:!']$/.test(before.slice(0, -typed.length))) {
      const wanted = fold(typed);
      const names = (this.options.locale ?? '').startsWith('fr') ? [...Object.keys(FRENCH).filter((name) => !/[\u00c0-\u00ff]/.test(name)), ...allFunctions()] : allFunctions();
      const rank = (name: string) => { const at = COMMON.indexOf(functionName(name)); return at < 0 ? COMMON.length : at; };
      const items = [...new Set(names)].filter((name) => fold(name).startsWith(wanted)).sort((a, b) => rank(a) - rank(b) || a.length - b.length || a.localeCompare(b)).slice(0, 8);
      if (items.length) {
        this.helperItems = items;
        this.helperIndex = 0;
        this.drawItems();
        return;
      }
    }
    // Inside a function's brackets: how it is written, and which argument is next.
    let depth = 0;
    let argument = 0;
    for (let at = before.length - 1; at > 0; at -= 1) {
      const sign = before[at];
      if (sign === ')') depth += 1;
      else if (sign === '(' && depth) depth -= 1;
      else if (sign === '(') {
        const name = /[\p{L}_][\p{L}\p{N}_.]*$/u.exec(before.slice(0, at))?.[0];
        if (!name) return;
        const english = functionName(name.toUpperCase());
        const usage = (FUNCTIONS[english] ?? SPECIAL[english])?.usage;
        if (usage) this.drawUsage(usage.replace(/^[^(]*/, name.toUpperCase()), argument);
        return;
      } else if ((sign === ',' || sign === ';') && !depth) argument += 1;
    }
  }
  private drawItems(): void {
    this.helper.replaceChildren(...this.helperItems.map((name, at) => {
      const usage = (FUNCTIONS[functionName(name)] ?? SPECIAL[functionName(name)])?.usage ?? '';
      const item = el('div', { class: 'nk-editor-menu-item', role: 'option', 'aria-selected': String(at === this.helperIndex) }, el('span', { text: name }), el('span', { class: 'nk-office-hint', text: usage.replace(/^[^(]*/, '') }));
      item.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        this.complete(name);
      });
      return item;
    }));
    this.helper.hidden = false;
    this.placeHelper();
  }
  private drawUsage(usage: string, argument: number): void {
    const open = usage.indexOf('(');
    const parts = usage.slice(open + 1, -1).split(', ');
    this.helper.replaceChildren(el('div', { class: 'nk-sheets-usage' }, usage.slice(0, open + 1), ...parts.flatMap((part, at) => [at ? ', ' : null, at === Math.min(argument, parts.length - 1) ? el('strong', { text: part }) : part]), ')'));
    this.helper.hidden = false;
    this.placeHelper();
  }
  private placeHelper(): void {
    const { helper, input } = this;
    const room = this.grid.element.clientHeight || 600;
    const top = input.offsetTop + input.offsetHeight + 4;
    const above = input.offsetTop - helper.offsetHeight - 4;
    helper.style.top = `${top + helper.offsetHeight > room && above > 0 ? above : top}px`;
    helper.style.left = `${Math.max(4, Math.min(input.offsetLeft, (this.grid.element.clientWidth || 1000) - helper.offsetWidth - 8))}px`;
  }
  private complete(name: string): void {
    const { field } = this;
    const at = field.selectionStart ?? field.value.length;
    const typed = /[\p{L}_][\p{L}\p{N}_.]*$/u.exec(field.value.slice(0, at))?.[0] ?? '';
    const open = field.value[at] === '(';
    this.put(`${name}(`, at - typed.length, at + (open ? 1 : 0));
    this.help();
    this.refresh();
  }

  /* ------------------------------------------------------------------ keys */

  private key(event: KeyboardEvent): void {
    // A key that composes an accent or a word is the keyboard's.
    if (event.isComposing || event.keyCode === 229) return;
    if (this.writing ? this.keyWriting(event) : this.keyPicking(event)) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  private keyWriting(event: KeyboardEvent): boolean {
    const { key, shiftKey } = event;
    const held = event.ctrlKey || event.metaKey;
    const writing = this.writing!;
    const items = this.helperItems.length > 0 && !this.helper.hidden;
    if (items && (key === 'ArrowDown' || key === 'ArrowUp')) {
      this.helperIndex = (this.helperIndex + (key === 'ArrowDown' ? 1 : -1) + this.helperItems.length) % this.helperItems.length;
      this.drawItems();
      return true;
    }
    if (items && (key === 'Tab' || key === 'Enter')) {
      this.complete(this.helperItems[this.helperIndex]);
      return true;
    }
    if (key === 'Escape') {
      if (items) {
        this.helper.hidden = true;
        return true;
      }
      this.cancel();
      this.focus();
      return true;
    }
    if (key === 'Enter' && (event.altKey || (held && !shiftKey && this.session.ranges.length === 1 && areaSize(this.session.range) === 1))) {
      const { field } = this;
      this.put('\n', field.selectionStart, field.selectionEnd);
      this.wrote();
      return true;
    }
    if (key === 'Enter' && held) {
      this.finish(null, true);
      this.focus();
      return true;
    }
    if (key === 'Enter' || key === 'Tab') {
      this.finish(key === 'Tab' ? (shiftKey ? 'left' : 'right') : shiftKey ? 'up' : 'down');
      this.focus();
      return true;
    }
    if (key === 'F4') {
      const { field } = this;
      const at = field.selectionStart ?? 0;
      const place = placesIn(field.value).find(({ start, end }) => at >= start && at <= end);
      if (place) {
        const next = turnRef(field.value.slice(place.start, place.end));
        this.put(next, place.start, place.end);
        this.wrote();
      }
      return true;
    }
    const way = ARROWS[key];
    if (way && !event.altKey && (writing.typed || writing.point)) {
      const spot = this.spot();
      if (spot) {
        const from = writing.point?.to ?? writing.cell;
        const to = this.session.step(from, way, held);
        this.pointAt(shiftKey && writing.point ? writing.point.from : to, to);
        this.grid.reveal(to.row, to.column);
        return true;
      }
      if (writing.typed && !shiftKey && !held && !this.input.value.startsWith('=') && document.activeElement === this.input) {
        this.finish(way);
        return true;
      }
    }
    return false;
  }

  private keyPicking(event: KeyboardEvent): boolean {
    const { session } = this;
    const { key, shiftKey, altKey } = event;
    const held = event.ctrlKey || event.metaKey;
    const way = ARROWS[key];
    const lower = key.toLowerCase();
    if (way && !altKey) {
      session.move(way, { extend: shiftKey, jump: held });
      this.reveal(shiftKey);
      return true;
    }
    if (key === 'Enter' || key === 'Tab') {
      if (key === 'Enter' && !shiftKey && !held && areaSize(session.range) === 1 && this.editable) this.write();
      else session.advance(key === 'Tab' ? (shiftKey ? 'left' : 'right') : shiftKey ? 'up' : 'down');
      this.reveal();
      return true;
    }
    if (key === 'Home' || key === 'End') {
      const to = held ? (key === 'Home' ? { row: 0, column: 0 } : this.lastCell()) : { row: (shiftKey ? session.head : session.active).row, column: key === 'Home' ? 0 : this.lastCell().column };
      if (shiftKey) session.extend(to);
      else session.selectCell(session.cornerOf(to));
      // The first cell may be a frozen one, that shows wherever the rest is.
      if (held && key === 'Home') this.grid.scrollTo(0, 0);
      this.reveal(shiftKey);
      return true;
    }
    if ((key === 'PageDown' || key === 'PageUp') && !held) {
      if (altKey) session.move(key === 'PageDown' ? 'right' : 'left', { extend: shiftKey, by: 8 });
      else session.move(key === 'PageDown' ? 'down' : 'up', { extend: shiftKey, by: this.grid.page });
      this.reveal(shiftKey);
      return true;
    }
    if (key === 'Escape') {
      if (!this.copied && !this.painter && !this.found.length) return false;
      this.copied = null;
      this.painter = null;
      this.tools.closeFind();
      this.refresh();
      return true;
    }
    if (held && !altKey) {
      if (lower === 'a') { session.selectAll(); return true; }
      if (lower === 'f') { this.tools.openFind(false); return true; }
      if (lower === 'h') { this.tools.openFind(true); return true; }
      if (key === ' ') { session.selectLines('column', session.range.left, session.range.right); return true; }
    }
    if (shiftKey && key === ' ' && !held) { session.selectLines('row', session.range.top, session.range.bottom); return true; }
    if (!this.editable) return false;
    if (held && !altKey) {
      if (lower === 'z') { if (shiftKey) session.redo(); else session.undo(); this.reveal(); return true; }
      if (lower === 'y') { session.redo(); this.reveal(); return true; }
      if (lower === 'b') { session.toggleStyle('bold'); return true; }
      if (lower === 'i') { session.toggleStyle('italic'); return true; }
      if (lower === 'u') { session.toggleStyle('underline'); return true; }
      if (lower === 'd') { session.spread('down'); return true; }
      if (lower === 'r') { session.spread('right'); return true; }
      if (key === '\\') { session.setStyle({ bold: null, italic: null, underline: null, strike: null, color: null, fill: null, size: null, font: null, align: null, valign: null, wrap: null, borders: null }); return true; }
      if (lower === 'v' && shiftKey) { this.plain = true; return false; }
      if (key === ';' || key === ':') { this.write(this.moment(key === ':' || shiftKey ? 'time' : 'day')); return true; }
    }
    if (altKey && shiftKey && key === '5') { session.toggleStyle('strike'); return true; }
    if (key === 'F2') { this.write(); return true; }
    if (key === 'Delete') { session.clear(); return true; }
    if (key === 'Backspace') { this.write(''); return true; }
    if (key === ' ' && !held && !shiftKey && session.toggleBoxes()) return true;
    return false;
  }
  /** Ctrl Shift V: the next paste takes the values alone. */
  private plain = false;

  private moment(what: 'day' | 'time'): string {
    const now = new Date();
    const two = (value: number) => String(value).padStart(2, '0');
    return what === 'day' ? `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}` : `${two(now.getHours())}:${two(now.getMinutes())}`;
  }
  private lastCell(): Cell {
    let last: Cell = { row: 0, column: 0 };
    for (const key of this.session.sheet.cells.keys()) last = { row: Math.max(last.row, Math.floor(key / 16384)), column: Math.max(last.column, key % 16384) };
    return last;
  }
  reveal(head = false): void {
    const { row, column } = head ? this.session.head : this.session.active;
    this.grid.reveal(row, column);
    this.announce();
  }

  /* ------------------------------------------------------------------ the clipboard */

  private copy(event: ClipboardEvent, cut: boolean): void {
    if (this.writing || !event.clipboardData) return;
    event.preventDefault();
    if (this.session.ranges.length > 1) return this.tools.tell(this.say('oneArea'));
    const { rows, cells, clip } = this.session.taken();
    const text = writeRows(rows, '\t').replace(/\r\n/g, '\n');
    event.clipboardData.setData('text/plain', text);
    event.clipboardData.setData('text/html', writeTable(cells));
    const areas = this.session.range;
    this.copied = { clip, text, cut: cut && this.editable && clip !== null, sheet: this.session.sheet.id, area: areas };
    this.refresh();
  }
  /** The sheet what was copied is still in, just as it was; -1 when it is not. */
  private copiedFrom(): number {
    const { copied, session } = this;
    if (!copied) return -1;
    if (this.origin?.of !== copied || this.origin.version !== session.version) {
      const { sheets } = session.book;
      const at = sheets.findIndex((sheet) => sheet.id === copied.sheet);
      this.origin = { of: copied, version: session.version, at: at >= 0 && (!copied.clip || stillHolds(sheets[at], copied.clip)) ? at : -1 };
    }
    return this.origin.at;
  }
  /** Lines came in or went around what was copied: it is known by its new place. */
  private keepCopied(follow: (area: Area) => Area | null): void {
    const { copied, session } = this;
    if (!copied || copied.sheet !== session.sheet.id) return;
    const { clip } = copied;
    const [area, held] = [follow(copied.area), clip && follow(clip.area)];
    if (area && !clip) copied.area = area;
    else if (area && held && stillHolds(session.sheet, clip!, held)) Object.assign(copied, { area, clip: session.clip(held) });
  }
  private paste(event: ClipboardEvent): void {
    if (this.writing || !event.clipboardData) return;
    event.preventDefault();
    this.pasteText(event.clipboardData.getData('text/plain'), event.clipboardData.getData('text/html'), this.plain ? 'values' : 'all');
    this.plain = false;
  }
  pasteText(text: string, html: string, what: 'all' | 'values' | 'style' = 'all'): void {
    if (!this.editable) return;
    const { copied, session } = this;
    const same = copied && copied.text === text.replace(/\r\n/g, '\n');
    const from = same && copied.cut && what === 'all' ? this.copiedFrom() : -1;
    // Changed since it was cut, it is put down as a copy: nothing is taken from where it is no more.
    if (from >= 0) {
      session.moveCells(from, copied!.area, session.range.top, session.range.left);
      this.copied = null;
    } else if (same && copied.clip) session.paste(copied.clip, what);
    else if (what !== 'style') {
      const table: Array<Array<Pasted | null>> | null = html ? readTable(html) : null;
      const rows = table ?? (text ? readRows(text.replace(/\r\n?/g, '\n'), '\t').map((row) => row.map((one) => ({ text: one }))) : null);
      if (rows) session.pasteCells(what === 'values' ? rows.map((row) => row.map((one) => one && { text: one.text })) : rows);
    }
    this.reveal();
  }
  /** Copy, cut and paste from a menu: the browser's own command, for what is picked. */
  clip(action: 'copy' | 'cut'): void {
    this.focus();
    document.execCommand(action);
  }
  async pasteFrom(what: 'all' | 'values' | 'style'): Promise<void> {
    // What was copied here needs no leave from the browser.
    if (this.copied) return this.pasteText(this.copied.text, '', what);
    if (what === 'style') return;
    try {
      const items = await navigator.clipboard.read();
      const read = async (type: string) => { const item = items.find((one) => one.types.includes(type)); return item ? (await item.getType(type)).text() : ''; };
      this.pasteText(await read('text/plain'), await read('text/html'), what);
    } catch {
      this.tools.tell(this.say('pasteBlocked'));
    }
  }
  paintFormat(stays = false): void {
    const { clip } = this.session.taken();
    this.painter = this.painter || !clip ? null : { clip, stays };
    this.refresh();
  }

  /* ------------------------------------------------------------------ the pointer */

  private down(event: PointerEvent): void {
    const target = event.target as HTMLElement;
    if (event.button !== 0 || target === this.input || this.helper.contains(target)) return;
    const { session } = this;
    const hit = this.grid.hit(event.clientX, event.clientY);
    const box = this.grid.element.getBoundingClientRect();
    // On the scroll bars.
    if (event.clientX - box.left > this.grid.element.clientWidth || event.clientY - box.top > this.grid.element.clientHeight) return;
    if (event.pointerType === 'touch') return;
    event.preventDefault();
    const add = event.ctrlKey || event.metaKey;

    if (this.writing) {
      const cell = { row: hit.row, column: hit.column };
      if (hit.zone === 'cells' && this.spot() && this.pointAt(event.shiftKey && this.writing.point ? this.writing.point.from : cell, cell)) {
        const { from } = this.writing.point!;
        return this.drag(event, (next) => this.pointAt(from, { row: next.row, column: next.column }), () => undefined);
      }
      this.finish();
    }
    this.focus();

    if (this.editable && target.closest('[data-handle]')) return this.startFill(event);
    if (this.editable && target.closest('[data-move]')) return this.startMove(event, hit);
    if (hit.zone === 'cells' && this.pressed(target, hit)) return;
    if (hit.edge !== null && this.editable && (hit.zone === 'columns' || hit.zone === 'rows')) return this.startResize(event, hit);
    if (hit.zone === 'corner') return session.selectAll(true);

    if (hit.zone === 'columns' || hit.zone === 'rows') {
      const axis = hit.zone === 'rows' ? 'row' : 'column';
      const from = event.shiftKey ? session.active[axis] : hit[axis];
      session.selectLines(axis, from, hit[axis], add);
      return this.drag(event, (next) => session.selectLines(axis, from, next[axis], false), () => this.painted());
    }
    const cell = { row: hit.row, column: hit.column };
    if (event.shiftKey) session.extend(cell);
    else session.selectCell(cell, add);
    this.drag(event, (next) => session.extend({ row: next.row, column: next.column }), () => this.painted());
  }
  /** A box, a list or a filter drawn in a cell; a tap on it does what it says. */
  private pressed(target: HTMLElement, hit: Hit): boolean {
    const { session } = this;
    const cell = session.cornerOf({ row: hit.row, column: hit.column });
    if (target.closest('[data-box]') && this.editable) {
      session.toggleBoxes(cell);
      return true;
    }
    const list = target.closest<HTMLElement>('[data-list]');
    const filter = target.closest<HTMLElement>('[data-filter]');
    if (!list && !filter) return false;
    const place = (list ?? filter)!.getBoundingClientRect();
    session.selectCell(cell);
    const point = { x: place.right, y: place.bottom };
    if (filter) this.tools.openFilter(point, cell.column);
    else this.tools.openList(point, cell);
    return true;
  }
  private painted(): void {
    const { painter } = this;
    if (!painter) return;
    this.session.paste(painter.clip, 'style');
    if (!painter.stays) this.painter = null;
    this.refresh();
  }

  /** Follow the pointer until it is let go, the sheet scrolling when it is near an edge. */
  private drag(start: PointerEvent, move: (hit: Hit, event: PointerEvent) => void, end: (moved: boolean) => void): void {
    const gone = new AbortController();
    let last = start;
    let moved = false;
    const go = () => move(this.grid.hit(last.clientX, last.clientY), last);
    const tick = () => {
      const box = this.grid.element.getBoundingClientRect();
      const { frozen } = this.session.sheet;
      const [left, top] = [box.left + this.grid.side + this.session.columns.start(frozen.columns), box.top + 25 + this.session.rows.start(frozen.rows)];
      const across = last.clientX > box.right - 20 ? 1 : last.clientX < left && this.grid.scroll.left > 0 ? -1 : 0;
      const down = last.clientY > box.bottom - 20 ? 1 : last.clientY < top && this.grid.scroll.top > 0 ? -1 : 0;
      if (!moved || (!across && !down)) return;
      this.grid.element.scrollBy(across * 24, down * 24);
      go();
    };
    window.clearInterval(this.pulse);
    this.pulse = window.setInterval(tick, 40);
    window.addEventListener('pointermove', (event) => {
      if (event.pointerId !== start.pointerId) return;
      if (!moved && Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY) < 4) return;
      moved = true;
      last = event;
      go();
    }, { signal: gone.signal });
    const stop = (event: PointerEvent) => {
      if (event.pointerId !== start.pointerId) return;
      window.clearInterval(this.pulse);
      gone.abort();
      end(moved);
    };
    window.addEventListener('pointerup', stop, { signal: gone.signal });
    window.addEventListener('pointercancel', stop, { signal: gone.signal });
    this.stop.signal.addEventListener('abort', () => gone.abort(), { signal: gone.signal });
  }

  private startFill(event: PointerEvent): void {
    const { range } = this.session;
    this.drag(
      event,
      ({ row, column }) => {
        const [down, across] = [row > range.bottom ? row - range.bottom : row < range.top ? row - range.top : 0, column > range.right ? column - range.right : column < range.left ? column - range.left : 0];
        const tall = Math.abs(this.session.rows.start(row) - this.session.rows.start(down > 0 ? range.bottom : range.top));
        const wide = Math.abs(this.session.columns.start(column) - this.session.columns.start(across > 0 ? range.right : range.left));
        this.filling = down && (tall >= wide || !across) ? { ...range, top: Math.min(range.top, row), bottom: Math.max(range.bottom, row) } : across ? { ...range, left: Math.min(range.left, column), right: Math.max(range.right, column) } : null;
        this.refresh();
      },
      () => {
        const { filling } = this;
        this.filling = null;
        if (filling) this.session.fill(filling);
        this.refresh();
      },
    );
  }
  private startMove(event: PointerEvent, start: Hit): void {
    const area = this.session.range;
    this.drag(
      event,
      ({ row, column }) => {
        this.moving = { area, by: { row: Math.max(-area.top, row - start.row), column: Math.max(-area.left, column - start.column) } };
        this.refresh();
      },
      () => {
        const { moving } = this;
        this.moving = null;
        if (moving && (moving.by.row || moving.by.column)) this.session.moveCells(this.session.index, area, area.top + moving.by.row, area.left + moving.by.column);
        this.refresh();
      },
    );
  }
  private startResize(event: PointerEvent, hit: Hit): void {
    const { session } = this;
    const axis = hit.zone === 'rows' ? 'row' : 'column';
    const line = hit.edge!;
    const lines = axis === 'row' ? session.rows : session.columns;
    const from = axis === 'row' ? event.clientY : event.clientX;
    const size = lines.size(line);
    const guide = el('div', { class: `nk-sheets-guide is-${axis}` });
    this.grid.over.append(guide);
    let next = size;
    const show = () => {
      const place = this.grid.place({ top: axis === 'row' ? line : 0, bottom: axis === 'row' ? line : 0, left: axis === 'row' ? 0 : line, right: axis === 'row' ? 0 : line });
      guide.style[axis === 'row' ? 'top' : 'left'] = `${(axis === 'row' ? place.top : place.left) + next - 1}px`;
    };
    show();
    this.drag(event, (_, { clientX, clientY }) => {
      next = Math.max(axis === 'row' ? 18 : 24, size + (axis === 'row' ? clientY : clientX) - from);
      show();
    }, (moved) => {
      guide.remove();
      if (!moved) return;
      // Whole lines picked take the same size together.
      const { range, sheet } = session;
      const picked = axis === 'row' ? range.left === 0 && range.right === sheet.columns - 1 && line >= range.top && line <= range.bottom : range.top === 0 && range.bottom === sheet.rows - 1 && line >= range.left && line <= range.right;
      const all = picked ? Array.from({ length: Math.min(20_000, axis === 'row' ? range.bottom - range.top + 1 : range.right - range.left + 1) }, (_, at) => (axis === 'row' ? range.top : range.left) + at) : [line];
      session.resizeLines(axis, all.filter((one) => lines.size(one) || one === line), next);
    });
  }

  private double(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    if (target === this.input || !this.editable) return;
    const hit = this.grid.hit(event.clientX, event.clientY);
    if (target.closest('[data-handle]')) return this.fillDown();
    if (target.closest('[data-box], [data-list], [data-filter]')) return;
    if (hit.edge !== null) this.session.fitLines(hit.zone === 'rows' ? 'row' : 'column', [hit.edge]);
    else if (hit.zone === 'cells') this.write();
  }
  /** Down to where the column beside stops. */
  private fillDown(): void {
    const { session } = this;
    const { range } = session;
    for (const column of [range.left - 1, range.right + 1]) {
      if (column < 0 || column >= session.sheet.columns || session.value(range.bottom + 1, column) === null) continue;
      let row = range.bottom + 1;
      while (row + 1 < session.sheet.rows && session.value(row + 1, column) !== null) row += 1;
      return session.fill({ ...range, bottom: row });
    }
  }

  private listen(): void {
    const { signal } = this.stop;
    const { element } = this.grid;
    const on = <K extends keyof HTMLElementEventMap>(target: HTMLElement, name: K, run: (event: HTMLElementEventMap[K]) => void) => target.addEventListener(name, run as EventListener, { signal });

    on(element, 'pointerdown', (event) => this.down(event));
    on(element, 'dblclick', (event) => this.double(event));
    on(element, 'pointermove', (event) => {
      const { zone, edge } = this.grid.hit(event.clientX, event.clientY);
      element.style.cursor = edge === null || !this.editable ? (this.painter && zone === 'cells' ? 'copy' : '') : zone === 'rows' ? 'row-resize' : 'col-resize';
    });
    // A finger scrolls; a tap picks, and a second one writes.
    on(element, 'click', (event) => {
      if ((event as PointerEvent).pointerType !== 'touch' || event.target === this.input) return;
      const hit = this.grid.hit(event.clientX, event.clientY);
      if (this.writing && hit.zone === 'cells' && this.pointAt({ row: hit.row, column: hit.column }, { row: hit.row, column: hit.column })) return;
      this.finish();
      if (hit.zone === 'corner') return this.session.selectAll(true);
      if (hit.zone !== 'cells') return this.session.selectLines(hit.zone === 'rows' ? 'row' : 'column', hit[hit.zone === 'rows' ? 'row' : 'column'], hit[hit.zone === 'rows' ? 'row' : 'column']);
      if (this.pressed(event.target as HTMLElement, hit)) return;
      const { active } = this.session;
      const again = active.row === hit.row && active.column === hit.column;
      this.session.selectCell({ row: hit.row, column: hit.column });
      this.painted();
      if (again) this.write();
    });
    on(element, 'contextmenu', (event) => {
      if (event.target === this.input && this.writing) return;
      event.preventDefault();
      this.finish();
      this.focus();
      this.tools.openContext(event, this.grid.hit(event.clientX, event.clientY));
    });

    for (const field of [this.input, this.bar]) {
      on(field, 'keydown', (event) => this.key(event));
      on(field, 'input', () => {
        if (field === this.input && !this.writing) {
          const text = this.input.value;
          if (!this.editable || !text || text === '\n') return void (this.input.value = '');
          this.write(text);
        } else this.wrote();
      });
      on(field, 'click', () => {
        if (this.writing) {
          this.writing.point = null;
          this.help();
        }
      });
    }
    on(this.input, 'compositionstart', () => !this.writing && this.write(''));
    on(this.input, 'copy', (event) => this.copy(event, false));
    on(this.input, 'cut', (event) => this.copy(event, true));
    on(this.input, 'paste', (event) => this.paste(event));
    on(this.bar, 'focus', () => this.editable && !this.writing && this.write(null, 'bar'));

    on(this.nameBox, 'focus', () => this.nameBox.select());
    on(this.nameBox, 'keydown', (event) => {
      event.stopPropagation();
      if (event.key === 'Enter') {
        // Its new line would go in the cell, that has the focus next.
        event.preventDefault();
        const area = parseArea(this.nameBox.value.trim());
        const { rows, columns } = this.session.sheet;
        if (area && area.top < rows && area.left < columns) this.session.select({ ...area, bottom: Math.min(area.bottom, rows - 1), right: Math.min(area.right, columns - 1) });
        this.focus();
        this.reveal();
      } else if (event.key === 'Escape') this.focus();
    });
    on(this.nameBox, 'blur', () => this.refresh());

    // Gone to another part of the page, what was being written is kept.
    on(this.host, 'focusout', (event) => {
      if (event.relatedTarget && this.host.contains(event.relatedTarget as Node)) return;
      if (!event.relatedTarget && document.activeElement === document.body && !document.hasFocus()) return;
      window.setTimeout(() => !this.host.contains(document.activeElement) && this.finish());
    });
    on(this.host, 'keydown', (event) => {
      // Ctrl Z after a button of the bar was used by the keyboard.
      if ((event.target as HTMLElement).closest('.nk-office-chrome, .nk-sheets-foot') && (event.ctrlKey || event.metaKey) && 'zyf'.includes(event.key.toLowerCase())) this.key(event);
    });
  }
}
