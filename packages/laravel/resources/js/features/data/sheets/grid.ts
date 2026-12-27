/**
 * The cells on the screen. Only those in view are drawn, so that a sheet of a
 * million rows costs no more than a small one. The frozen rows and columns
 * keep their place beside the ones that scroll: four panes, each over the part
 * of the sheet it shows.
 */

import { el, icon } from '../../office/dom';
import { type Area, type Cell, columnName, inArea, overlap, sameArea } from './address';
import type { Axis } from './axis';
import type { CellStyle, Side } from './book';

/** What a cell looks like, worked out by the sheet. */
export interface Look {
  text: string;
  kind: 'text' | 'number' | 'boolean' | 'error';
  style?: CellStyle;
  /** What it says when the pointer is over it: a note, why a formula fails. */
  tip?: string;
  note?: boolean;
  list?: boolean;
  box?: boolean;
  /** On a header: the first row of a table, or that of the filter. */
  head?: boolean;
  /** Its column's filter: there, or in use. */
  filter?: 'on' | 'used';
}
export interface GridState {
  rows: Axis;
  columns: Axis;
  frozen: { rows: number; columns: number };
  merges: Area[];
  look(row: number, column: number): Look | null;
  active: Cell;
  ranges: Area[];
  /** Outlines over the cells: what a formula points at, what was copied, where a fill goes. */
  marks: Array<{ area: Area; color?: string; kind: 'place' | 'copied' | 'fill' | 'found' }>;
  lines: boolean;
  handle: boolean;
  /** Changes with what the cells hold. */
  version: number;
  label: string;
  /** What a screen reader calls a cell's own buttons; its address follows. */
  words?: { box: string; list: string; filter: string };
}
export interface Hit {
  zone: 'cells' | 'rows' | 'columns' | 'corner';
  row: number;
  column: number;
  /** The line whose edge is under the pointer, in the names of the rows or columns. */
  edge: number | null;
}
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export const HEAD = { height: 25, width: 46 };
const NEAR = 5;
/** Elements cannot be taller than this in every browser: a longer sheet scrolls faster than its bar. */
const TALLEST = 15_000_000;
/** Beyond this from where the cells were first placed, browsers round what they draw. */
const FAR = 1_000_000;
const PIXELS = 96 / 72;
export const SIZE = 10;

let pen: CanvasRenderingContext2D | null | undefined;
const known = new Map<string, number>();
/** The font of the page around the sheets: that of a cell with none of its own. */
let face = 'sans-serif';
export const pageFont = (): string => face;
/** Read again before a sheet is measured: whether it is another one. */
export function readPageFont(element: HTMLElement): boolean {
  const found = getComputedStyle(element).fontFamily || 'sans-serif';
  if (found === face) return false;
  face = found;
  return true;
}
/** A font that has just been loaded: what was measured without it is not kept. */
export const forgetWidths = (): void => known.clear();
/** The style of a text as it is drawn, and measured: a header is a little lighter than a bold cell. */
export type TypeStyle = CellStyle & { head?: boolean };
export const typeOf = (look: Look | null | undefined): TypeStyle => (look?.head && !look.style?.font ? { ...look.style, head: true } : (look?.style ?? {}));
export const fontOf = (style: TypeStyle = {}): string => `${style.italic ? 'italic ' : ''}${style.bold ? (style.head ? '600 ' : 'bold ') : ''}${((style.size ?? SIZE) * PIXELS).toFixed(2)}px ${style.font ?? face}`;
/** The width of a text, in pixels. */
export function widthOf(text: string, style?: TypeStyle): number {
  if (!text) return 0;
  const font = fontOf(style);
  // Drawn, all figures have one width, so that they stand in columns: a canvas is not told so.
  text = text.replace(/\d/g, '0');
  const key = `${font}|${text}`;
  let width = known.get(key);
  if (width === undefined) {
    if (pen === undefined) pen = document.createElement('canvas').getContext?.('2d') ?? null;
    if (pen) pen.font = font;
    width = pen ? pen.measureText(text).width : text.length * (style?.size ?? SIZE) * 0.72;
    if (known.size > 20000) known.clear();
    known.set(key, width);
  }
  return width;
}
export const lineHeight = (style?: CellStyle): number => Math.ceil((style?.size ?? SIZE) * PIXELS * 1.25);
/** How many lines a text takes in a width. */
export function linesIn(text: string, width: number, style?: CellStyle): number {
  let count = 0;
  for (const line of text.split('\n')) {
    count += 1;
    let used = 0;
    for (const word of line.split(/(?<=\s)/)) {
      const wide = widthOf(word, style);
      if (used && used + widthOf(word.trimEnd(), style) > width) {
        count += 1;
        used = 0;
      }
      if (wide > width) {
        count += Math.ceil(wide / width) - 1;
        used = wide % width;
      } else used += wide;
    }
  }
  return count;
}

/** The colour of a text: what it was given, else one that reads on the fill. Plain black follows the theme. */
function inkOf(style: CellStyle): string {
  if (style.color && (style.fill || style.color !== '#000000')) return style.color;
  // Let through, a shade leaves the text its own ink, on a light sheet and on a dark one.
  if (!style.fill || style.fill.length === 9) return '';
  const [red, green, blue] = [1, 3, 5].map((at) => parseInt(style.fill!.slice(at, at + 2), 16));
  return red * 0.299 + green * 0.587 + blue * 0.114 > 140 ? '#202124' : '#ffffff';
}

interface Pane {
  element: HTMLElement;
  cells: HTMLElement;
  over: HTMLElement;
  /** The rows drawn, and in them the cells, by where they are. */
  rows: Map<number, HTMLElement>;
  drawn: Map<string, HTMLElement>;
}

export class Grid {
  readonly element: HTMLElement;
  /** Over the panes, for what follows a cell: its editor. */
  readonly over: HTMLElement;
  private state!: GridState;
  private room: HTMLElement;
  private view: HTMLElement;
  private panes: Pane[][];
  private heads: { columns: HTMLElement[]; rows: HTMLElement[]; corner: HTMLElement };
  private base = { left: 0, top: 0 };
  private version = -1;
  private waiting = 0;
  private watch: ResizeObserver | null = null;
  private onScroll: () => void;
  private fixed: { width: number; height: number } | null;

  /** `fixed`: the size of a picture, which nothing measures. */
  constructor(onScroll: () => void, fixed: { width: number; height: number } | null = null) {
    this.onScroll = onScroll;
    this.fixed = fixed;
    const pane = (): Pane => {
      const cells = el('div', { class: 'nk-sheets-cells' });
      const over = el('div', { class: 'nk-sheets-over' });
      return { element: el('div', { class: 'nk-sheets-pane' }, cells, over), cells, over, rows: new Map(), drawn: new Map() };
    };
    this.panes = [[pane(), pane()], [pane(), pane()]];
    const strip = (kind: string) => el('div', { class: `nk-sheets-heads is-${kind}`, 'aria-hidden': 'true' }, el('div'));
    this.heads = { columns: [strip('columns'), strip('columns')], rows: [strip('rows'), strip('rows')], corner: el('div', { class: 'nk-sheets-corner', 'aria-hidden': 'true' }) };
    this.over = el('div', { class: 'nk-sheets-float' });
    this.view = el('div', { class: 'nk-sheets-view' }, ...this.panes.flat().map(({ element }) => element), ...this.heads.columns, ...this.heads.rows, this.heads.corner, this.over);
    this.room = el('div', { class: 'nk-sheets-room' }, this.view);
    this.element = el('div', { class: 'nk-sheets-scroll', role: 'grid', 'aria-multiselectable': 'true' }, this.room);
    this.element.addEventListener('scroll', () => this.later(), { passive: true });
    if (!fixed && typeof ResizeObserver !== 'undefined') {
      this.watch = new ResizeObserver(() => this.paint());
      this.watch.observe(this.element);
    }
  }

  destroy(): void {
    this.watch?.disconnect();
    cancelAnimationFrame(this.waiting);
  }

  private later(): void {
    cancelAnimationFrame(this.waiting);
    this.waiting = requestAnimationFrame(() => this.paint());
  }

  /** Where the names of the rows end: wider for a million. */
  get side(): number {
    return Math.max(HEAD.width, 18 + String(this.state.rows.count).length * 7.5);
  }
  private get size(): { width: number; height: number } {
    if (this.fixed) return this.fixed;
    // Without a layout, as in a test, a common screen.
    return { width: this.element.clientWidth || 1000, height: this.element.clientHeight || 600 };
  }
  /** How far the cells go for what the bar went. */
  private get rate(): { left: number; top: number } {
    const { width, height } = this.size;
    const real = { width: this.side + this.state.columns.total + 60, height: HEAD.height + this.state.rows.total + 60 };
    const most = { width: Math.min(real.width, TALLEST), height: Math.min(real.height, TALLEST) };
    return { left: Math.max(1, real.width - width) / Math.max(1, most.width - width), top: Math.max(1, real.height - height) / Math.max(1, most.height - height) };
  }
  get scroll(): { left: number; top: number } {
    const { left, top } = this.rate;
    return { left: this.element.scrollLeft * left, top: this.element.scrollTop * top };
  }
  scrollTo(left: number, top: number): void {
    const rate = this.rate;
    this.element.scrollLeft = left / rate.left;
    this.element.scrollTop = top / rate.top;
    this.later();
  }
  /** How many rows fill the view, for Page Down. */
  get page(): number {
    const { rows, frozen } = this.state;
    const from = this.scroll.top + rows.start(frozen.rows);
    return Math.max(1, rows.at(from + this.size.height - HEAD.height - rows.start(frozen.rows)) - rows.at(from) - 1);
  }

  /** What shows of the rows, or of the columns, that scroll: the first and the last line. */
  private span(axis: Axis, frozen: number, from: number, room: number): [number, number] {
    const start = axis.start(frozen);
    return [Math.max(frozen, axis.at(from + start)), Math.min(axis.count - 1, axis.at(from + room) + 1)];
  }

  update(state: GridState): void {
    this.state = state;
    this.paint();
  }

  paint(): void {
    const { state } = this;
    if (!state) return;
    const { rows, columns, frozen } = state;
    const { side } = this;
    const { width, height } = this.size;
    const { left, top } = this.scroll;
    this.element.setAttribute('aria-label', state.label);
    this.element.setAttribute('aria-rowcount', String(rows.count));
    this.element.setAttribute('aria-colcount', String(columns.count));
    this.room.style.width = `${Math.min(TALLEST, side + columns.total + 60)}px`;
    this.room.style.height = `${Math.min(TALLEST, HEAD.height + rows.total + 60)}px`;
    this.view.style.width = `${width}px`;
    this.view.style.height = `${height}px`;

    const still = { width: columns.start(frozen.columns), height: rows.start(frozen.rows) };
    const across: Array<[number, number]> = [[0, frozen.columns - 1], this.span(columns, frozen.columns, left, width - side)];
    const down: Array<[number, number]> = [[0, frozen.rows - 1], this.span(rows, frozen.rows, top, height - HEAD.height)];

    // Cells are placed from a point near them, and the pane is moved: a scroll moves four elements.
    const near = { left: columns.start(across[1][0]), top: rows.start(down[1][0]) };
    const moved = Math.abs(near.left - this.base.left) > FAR || Math.abs(near.top - this.base.top) > FAR;
    if (moved) this.base = near;
    const fresh = moved || this.version !== state.version;
    this.version = state.version;

    for (const y of [0, 1]) for (const x of [0, 1]) {
      const pane = this.panes[y][x];
      const base = { left: x ? this.base.left : 0, top: y ? this.base.top : 0 };
      const at = { left: x ? still.width : 0, top: y ? still.height : 0 };
      const shift = { left: base.left - (x ? left : 0), top: base.top - (y ? top : 0) };
      const { element } = pane;
      const shown = down[y][1] >= down[y][0] && across[x][1] >= across[x][0];
      element.hidden = !shown;
      if (fresh) {
        pane.cells.textContent = '';
        pane.rows.clear();
        pane.drawn.clear();
      }
      if (!shown) continue;
      element.style.left = `${side + at.left}px`;
      element.style.top = `${HEAD.height + at.top}px`;
      element.style.width = x ? `${Math.max(0, width - side - at.left)}px` : `${still.width}px`;
      element.style.height = y ? `${Math.max(0, height - HEAD.height - at.top)}px` : `${still.height}px`;
      const move = `translate(${shift.left - at.left}px, ${shift.top - at.top}px)`;
      pane.cells.style.transform = move;
      pane.over.style.transform = move;
      this.paintCells(pane, down[y], across[x], base);
      this.paintOver(pane, down[y], across[x], base);
    }

    const [stillColumns, freeColumns] = this.heads.columns;
    const [stillRows, freeRows] = this.heads.rows;
    this.paintHeads(stillColumns, 'column', across[0], side, still.width, 0);
    this.paintHeads(freeColumns, 'column', across[1], side + still.width, width - side - still.width, left + still.width);
    this.paintHeads(stillRows, 'row', down[0], HEAD.height, still.height, 0);
    this.paintHeads(freeRows, 'row', down[1], HEAD.height + still.height, height - HEAD.height - still.height, top + still.height);
    this.heads.corner.style.width = `${side}px`;
    this.heads.corner.style.height = `${HEAD.height}px`;
    this.view.style.setProperty('--nk-still-left', `${side + still.width}px`);
    this.view.style.setProperty('--nk-still-top', `${HEAD.height + still.height}px`);
    this.view.toggleAttribute('data-still-columns', frozen.columns > 0);
    this.view.toggleAttribute('data-still-rows', frozen.rows > 0);
    this.view.toggleAttribute('data-moved-left', left > 0);
    this.view.toggleAttribute('data-moved-top', top > 0);
    this.onScroll();
  }

  private paintHeads(strip: HTMLElement, axis: 'row' | 'column', [first, last]: [number, number], at: number, room: number, from: number): void {
    strip.hidden = last < first;
    if (strip.hidden) return;
    const lines = axis === 'row' ? this.state.rows : this.state.columns;
    const [start, long, place] = axis === 'row' ? (['top', 'height', 'Y'] as const) : (['left', 'width', 'X'] as const);
    strip.style[start] = `${at}px`;
    strip.style[long] = `${Math.max(0, room)}px`;
    strip.style[axis === 'row' ? 'width' : 'height'] = `${axis === 'row' ? this.side : HEAD.height}px`;
    const base = lines.start(first);
    const list = strip.firstElementChild as HTMLElement;
    list.style.transform = `translate${place}(${base - from}px)`;
    const { ranges, active } = this.state;
    const all = (area: Area) => (axis === 'row' ? area.left === 0 && area.right === this.state.columns.count - 1 : area.top === 0 && area.bottom === this.state.rows.count - 1);
    const made: HTMLElement[] = [];
    for (let line = first; line <= last; line += 1) {
      const size = lines.size(line);
      if (!size) continue;
      const over = ranges.filter((area) => (axis === 'row' ? line >= area.top && line <= area.bottom : line >= area.left && line <= area.right));
      const state = over.some(all) ? 'all' : over.length || active[axis] === line ? 'some' : null;
      // A line hidden just before is said by a double edge.
      const gap = line > 0 && !lines.size(line - 1);
      made.push(el('div', { class: 'nk-sheets-head', 'data-picked': state, 'data-gap': gap || null, style: { [start]: `${lines.start(line) - base}px`, [long]: `${size}px` }, text: axis === 'row' ? String(line + 1) : columnName(line) }));
    }
    list.replaceChildren(...made);
  }

  private mergeAt(row: number, column: number): Area | undefined {
    return this.state.merges.find((area) => inArea(area, row, column));
  }

  /** The place of cells in the sheet, without their names. */
  box(area: Area): Box {
    const { rows, columns } = this.state;
    const [left, top] = [columns.start(area.left), rows.start(area.top)];
    return { left, top, width: columns.start(area.right + 1) - left, height: rows.start(area.bottom + 1) - top };
  }

  private paintCells(pane: Pane, [top, bottom]: [number, number], [left, right]: [number, number], base: { left: number; top: number }): void {
    const { state } = this;
    const wanted = new Set<string>();
    const merges = state.merges.filter((area) => overlap(area, { top, left, bottom, right }));
    const covered = (row: number, column: number) => merges.find((area) => inArea(area, row, column));

    for (let row = top; row <= bottom; row += 1) {
      if (!state.rows.size(row)) continue;
      const draw = (column: number) => {
        if (!state.columns.size(column)) return;
        const merge = covered(row, column);
        // A merged cell is drawn once, from the first of its rows and columns that this pane shows.
        if (merge && (row !== Math.max(merge.top, top) || column !== Math.max(merge.left, left))) return;
        const [r, c] = merge ? [merge.top, merge.left] : [row, column];
        const key = `${r}:${c}`;
        wanted.add(key);
        if (pane.drawn.has(key)) return;
        const look = state.look(r, c);
        if (!look && !merge) return void wanted.delete(key);
        const element = this.cell(r, c, merge, look, base);
        let line = pane.rows.get(row);
        if (!line) {
          line = el('div', { role: 'row', 'aria-rowindex': row + 1, class: 'nk-sheets-line' });
          pane.rows.set(row, line);
          pane.cells.append(line);
        }
        line.append(element);
        pane.drawn.set(key, element);
      };
      // A text that starts before the view may run into it.
      if (left > 0) for (let column = left - 1; column >= Math.max(0, left - 40); column -= 1) {
        const look = state.look(row, column);
        if (look?.text) {
          if (look.kind === 'text' && !covered(row, column)) draw(column);
          break;
        }
      }
      for (let column = left; column <= right; column += 1) draw(column);
      for (let column = right + 1; column < Math.min(state.columns.count, right + 20); column += 1) {
        const look = state.look(row, column);
        if (look?.text) {
          if (look.kind === 'text' && (look.style?.align === 'right' || look.style?.align === 'center')) draw(column);
          break;
        }
      }
    }
    for (const [key, element] of pane.drawn) if (!wanted.has(key)) {
      element.remove();
      pane.drawn.delete(key);
    }
    for (const [row, line] of pane.rows) if (!line.firstElementChild) {
      line.remove();
      pane.rows.delete(row);
    }

    // The lines of the sheet, under the cells.
    const lines = state.lines ? this.lines([top, bottom], [left, right], base, merges) : [];
    pane.cells.querySelector(':scope > .nk-sheets-lines')?.remove();
    pane.cells.prepend(el('div', { class: 'nk-sheets-lines', 'aria-hidden': 'true' }, ...lines));
  }

  private lines([top, bottom]: [number, number], [left, right]: [number, number], base: { left: number; top: number }, merges: Area[]): HTMLElement[] {
    const { rows, columns } = this.state;
    const made: HTMLElement[] = [];
    const box = { left: columns.start(left) - base.left, top: rows.start(top) - base.top, right: columns.start(right + 1) - base.left, bottom: rows.start(bottom + 1) - base.top };
    for (let row = top; row <= bottom; row += 1) if (rows.size(row)) made.push(el('i', { style: { left: `${box.left}px`, top: `${rows.start(row + 1) - base.top - 1}px`, width: `${box.right - box.left}px`, height: '1px' } }));
    for (let column = left; column <= right; column += 1) if (columns.size(column)) made.push(el('i', { style: { left: `${columns.start(column + 1) - base.left - 1}px`, top: `${box.top}px`, width: '1px', height: `${box.bottom - box.top}px` } }));
    // A merged cell has no lines in it.
    for (const merge of merges) {
      const place = this.box(merge);
      made.push(el('b', { style: { left: `${place.left - base.left}px`, top: `${place.top - base.top}px`, width: `${place.width - 1}px`, height: `${place.height - 1}px` } }));
    }
    return made;
  }

  private cell(row: number, column: number, merge: Area | undefined, look: Look | null, base: { left: number; top: number }): HTMLElement {
    const { state } = this;
    const place = this.box(merge ?? { top: row, left: column, bottom: row, right: column });
    const at = { left: place.left - base.left, top: place.top - base.top };
    const style = typeOf(look);
    const named = (what: 'box' | 'list' | 'filter') => (state.words ? `${state.words[what]} ${columnName(column)}${row + 1}` : null);
    const element = el('div', {
      class: 'nk-sheets-cell', role: 'gridcell', 'aria-colindex': column + 1, 'data-kind': look?.kind, 'data-cell': `${columnName(column)}${row + 1}`,
      'aria-colspan': merge && merge.right > merge.left ? merge.right - merge.left + 1 : null, 'aria-rowspan': merge && merge.bottom > merge.top ? merge.bottom - merge.top + 1 : null,
      title: look?.tip, style: { left: `${at.left}px`, top: `${at.top}px`, width: `${place.width}px`, height: `${place.height}px` },
    });
    if (style.fill || style.borders) {
      const back = el('span', { class: 'nk-sheets-fill' });
      if (style.fill) back.style.background = style.fill;
      for (const side of ['top', 'right', 'bottom', 'left'] as Side[]) {
        const [weight, color] = style.borders?.[side]?.split(' ') ?? [];
        if (weight) back.style.setProperty(`border-${side}`, `${weight === 'medium' ? 2 : weight === 'thick' || weight === 'double' ? 3 : 1}px ${weight === 'dashed' ? 'dashed' : weight === 'double' ? 'double' : 'solid'} ${color === '#000000' ? 'var(--nk-sheet-ink)' : color}`);
      }
      element.append(back);
    }
    if (!look) return element;

    if (look.box) element.append(el('span', { class: 'nk-sheets-box', 'data-box': '', 'data-on': look.text === 'TRUE' || null, role: 'checkbox', 'aria-label': named('box'), 'aria-checked': String(look.text === 'TRUE') }, icon('check')));
    else if (look.text) {
      const align = style.align ?? (look.kind === 'number' ? 'right' : look.kind === 'text' ? 'left' : 'center');
      const inner = place.width - 1 - 6 - (look.list || look.filter ? 18 : 0);
      const wrap = style.wrap ?? 'overflow';
      let { text } = look;
      let [before, after] = [0, 0];
      if (look.kind !== 'text') {
        // A number cut short would be another number.
        if (wrap !== 'wrap' && widthOf(text, style) > inner + 3) text = '#'.repeat(Math.max(1, Math.floor(inner / Math.max(1, widthOf('#', style)))));
      } else if (wrap === 'overflow' && !merge && !text.includes('\n')) {
        // A long text runs over the empty cells beside it.
        const more = widthOf(text, style) + 4 - inner;
        const run = (by: 1 | -1, need: number): number => {
          let got = 0;
          for (let next = column + by; got < need && next >= 0 && next < state.columns.count; next += by) {
            if (state.look(row, next)?.text || state.look(row, next)?.box || this.mergeAt(row, next)) break;
            got += state.columns.size(next);
          }
          return got;
        };
        if (more > 0) {
          if (align !== 'right') after = run(1, align === 'center' ? more / 2 : more);
          if (align !== 'left') before = run(-1, align === 'center' ? more / 2 : more);
        }
      }
      const span = el('span', { class: 'nk-sheets-text', text });
      Object.assign(span.style, {
        left: `${-before}px`, right: `${-after}px`,
        fontWeight: style.bold ? (style.head ? 'var(--font-weight-semibold, 600)' : '700') : '', fontStyle: style.italic ? 'italic' : '',
        textDecoration: [style.underline && 'underline', style.strike && 'line-through'].filter(Boolean).join(' '),
        color: inkOf(style), textAlign: align,
        fontSize: style.size ? `${(style.size * PIXELS).toFixed(2)}px` : '', fontFamily: style.font ?? '',
        whiteSpace: wrap === 'wrap' ? 'pre-wrap' : 'pre', lineHeight: `${lineHeight(style)}px`,
        justifyContent: { left: 'flex-start', center: 'center', right: 'flex-end' }[align],
        alignItems: { top: 'flex-start', middle: 'center', bottom: 'flex-end' }[style.valign ?? 'bottom'],
      });
      if (before) span.style.paddingLeft = '0';
      const words = el('span', { text });
      span.replaceChildren(words);
      element.append(span);
    }
    if (look.list) element.append(el('button', { type: 'button', class: 'nk-sheets-more', tabindex: '-1', 'aria-label': named('list'), 'data-list': '' }, icon('down')));
    // In the ink of its header: its own grey is lost on a dark one.
    if (look.filter) element.append(el('button', { type: 'button', class: 'nk-sheets-more', tabindex: '-1', 'aria-label': named('filter'), 'data-filter': look.filter, style: { color: look.filter === 'on' ? inkOf(style) : '' } }, icon(look.filter === 'used' ? 'filter' : 'down')));
    if (look.note) element.append(el('i', { class: 'nk-sheets-note' }));
    return element;
  }

  /** One cell, or one merged cell: its outline says enough. */
  private alone(area: Area): boolean {
    return (area.top === area.bottom && area.left === area.right) || this.state.merges.some((merge) => sameArea(merge, area));
  }

  private paintOver(pane: Pane, [top, bottom]: [number, number], [left, right]: [number, number], base: { left: number; top: number }): void {
    const { state } = this;
    const view = { top, left, bottom, right };
    const made: HTMLElement[] = [];
    // An area of the whole sheet is drawn as far as the view goes, and a little more.
    const cut = (area: Area): Area => ({ top: Math.max(area.top, top - 2), left: Math.max(area.left, left - 2), bottom: Math.min(area.bottom, bottom + 2), right: Math.min(area.right, right + 2) });
    const put = (area: Area, className: string, more: Record<string, string> = {}): HTMLElement | null => {
      if (!overlap(area, view)) return null;
      const box = this.box(cut(area));
      const element = el('div', { class: className, style: { left: `${box.left - base.left - 1}px`, top: `${box.top - base.top - 1}px`, width: `${box.width + 1}px`, height: `${box.height + 1}px`, ...more } });
      made.push(element);
      return element;
    };
    for (const mark of state.marks) put(mark.area, `nk-sheets-mark is-${mark.kind}`, mark.color ? { '--nk-mark': mark.color } : {});
    const single = state.ranges.length === 1;
    for (const range of state.ranges) {
      const element = put(range, `nk-sheets-range${single ? '' : ' is-many'}${single && this.alone(range) ? ' is-one' : ''}`);
      if (!element || !single || !state.handle) continue;
      for (const side of ['top', 'right', 'bottom', 'left']) element.append(el('i', { 'data-move': side }));
      if (range.bottom <= bottom && range.right <= right) element.append(el('i', { class: 'nk-sheets-handle', 'data-handle': '' }));
    }
    put(this.mergeAt(state.active.row, state.active.column) ?? { top: state.active.row, left: state.active.column, bottom: state.active.row, right: state.active.column }, 'nk-sheets-active');
    pane.over.replaceChildren(...made);
  }

  /** Where cells show in the window over the panes, scrolled as they are now. */
  place(area: Area): Box {
    const { frozen } = this.state;
    const box = this.box(area);
    const { left, top } = this.scroll;
    return { ...box, left: box.left + this.side - (area.left < frozen.columns ? 0 : left), top: box.top + HEAD.height - (area.top < frozen.rows ? 0 : top) };
  }

  /** Scroll as little as it takes to show a cell. */
  reveal(row: number, column: number): void {
    const { rows, columns, frozen } = this.state;
    const { width, height } = this.size;
    let { left, top } = this.scroll;
    if (column >= frozen.columns) {
      const [start, end] = [columns.start(column), columns.start(column + 1)];
      if (start < left + columns.start(frozen.columns)) left = start - columns.start(frozen.columns);
      else if (end > left + width - this.side - 14) left = Math.min(end - width + this.side + 14, start - columns.start(frozen.columns));
    }
    if (row >= frozen.rows) {
      const [start, end] = [rows.start(row), rows.start(row + 1)];
      if (start < top + rows.start(frozen.rows)) top = start - rows.start(frozen.rows);
      else if (end > top + height - HEAD.height - 14) top = Math.min(end - height + HEAD.height + 14, start - rows.start(frozen.rows));
    }
    const now = this.scroll;
    if (left !== now.left || top !== now.top) this.scrollTo(Math.max(0, left), Math.max(0, top));
  }

  /** What is under a point of the window. */
  hit(clientX: number, clientY: number): Hit {
    const { rows, columns, frozen } = this.state;
    const box = this.element.getBoundingClientRect();
    const [x, y] = [clientX - box.left - this.side, clientY - box.top - HEAD.height];
    const { left, top } = this.scroll;
    const across = Math.max(0, x < columns.start(frozen.columns) ? x : x + left);
    const down = Math.max(0, y < rows.start(frozen.rows) ? y : y + top);
    const [row, column] = [rows.at(down), columns.at(across)];
    const zone = x < 0 && y < 0 ? 'corner' : y < 0 ? 'columns' : x < 0 ? 'rows' : 'cells';
    const near = (axis: Axis, line: number, offset: number): number | null => {
      if (axis.start(line + 1) - offset <= NEAR) return line;
      if (offset - axis.start(line) > NEAR || line === 0) return null;
      const before = axis.next(line, -1);
      // Beside a hidden line, its own edge: pulling it shows it again.
      return before === line ? null : axis.size(line - 1) ? before : line - 1;
    };
    return { zone, row, column, edge: zone === 'columns' ? near(columns, column, across) : zone === 'rows' ? near(rows, row, down) : null };
  }
}
