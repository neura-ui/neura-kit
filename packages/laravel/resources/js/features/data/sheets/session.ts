/**
 * A workbook being worked on: what is picked in it, what each command does,
 * and the way back. It draws nothing.
 */

import { type Area, areaOf, areaSize, type Cell, cellKey, growOver, inArea, keyColumn, keyRow, MOST_COLUMNS, overlap, sameArea } from './address';
import { Axis } from './axis';
import {
  type Book, type CellCondition, type CellRule, type CellStyle, changeCells, changeLines, clearArea, type Clip, clipOf, COLUMN_WIDTH, copySheet, emptySheet, fillArea, filledKeys, filteredRows, follow, freeName, growTo, keysOf, LEAST, linesAdded, linesRemoved, mergeArea, moveArea, moveSheet, overStyle, putClip, readBook, removeLines, removeSheet, renameSheet, roomFor, ROW_HEIGHT, rowsFrom, saveBook, type Sheet, type Shift, shownRows, type Side, sortArea, splitArea, typeCell, usedArea, withSheet,
} from './book';
import { Calculator, regionOf } from './calc';
import { shiftFormula } from './formula';
import type { Pasted } from './exchange';
import { display, editText, moreDecimals } from './format';
import { type Look, lineHeight, linesIn, typeOf, widthOf } from './grid';
import { dressed, type SheetTable, tableStyle, usualTable } from './table';
import { compare, isError, type Scalar, toNumber } from './value';

interface Step {
  book: Book;
  index: number;
  active: Cell;
  ranges: Area[];
}
export interface Changed {
  /** What the cells hold is no longer the same: the app is told. */
  book: boolean;
  /** Lines of the open sheet came in or went: where an area of it is now. */
  follow?: (area: Area) => Area | null;
}
export type Direction = 'up' | 'down' | 'left' | 'right';

const MOST_STEPS = 200;
/** Beyond this, a look or a value put on whole rows or columns stops where the sheet does. */
const MANY = 200_000;

const NO_TABLE = usualTable({ top: -1, left: -1, bottom: -1, right: -1 });

export class Session {
  book: Book;
  index = 0;
  /** The cell that is written in, and the areas picked: the last one is the one that grows. */
  active: Cell = { row: 0, column: 0 };
  ranges: Area[] = [areaOf({ row: 0, column: 0 })];
  /** The far corner of the last area, as the arrows move it with Shift. */
  head: Cell = { row: 0, column: 0 };
  calculator: Calculator;
  /** Grows with each change of what is shown. */
  version = 0;
  showFormulas = false;
  readonly locale: string;
  private back: Step[] = [];
  private forth: Step[] = [];
  private listeners = new Set<(changed: Changed) => void>();
  private looks = new Map<number, Look | null>();
  private axes: { rows: Axis; columns: Axis } | null = null;
  private left: Array<Set<number> | undefined> = [];
  private scales: Array<{ low: number; high: number } | null> = [];
  /** Which cell the last Tab started from: Enter goes back under it. */
  private tabbed: number | null = null;

  constructor(value: unknown, options: { locale?: string; sheetName?: string } = {}) {
    this.locale = options.locale ?? 'en';
    this.book = readBook(value, options.sheetName);
    this.calculator = new Calculator(this.book, { locale: this.locale });
    this.keepInside();
  }

  get sheet(): Sheet {
    return this.book.sheets[this.index];
  }
  get range(): Area {
    return this.ranges[this.ranges.length - 1];
  }

  listen(listener: (changed: Changed) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  private tell(book: boolean, follow?: Changed['follow']): void {
    for (const listener of this.listeners) listener({ book, follow });
  }

  /* ------------------------------------------------------------------ the book */

  /** Another book, from the app: nothing to undo in it. */
  load(value: unknown, sheetName?: string): void {
    const id = this.sheet.id;
    this.back = [];
    this.forth = [];
    this.put(readBook(value, sheetName));
    const same = this.book.sheets.findIndex((sheet) => sheet.id === id);
    this.index = same >= 0 ? same : Math.min(this.index, this.book.sheets.length - 1);
    this.keepInside();
    this.tell(false);
  }
  save(): Record<string, unknown> {
    return saveBook(this.book, (sheet, row, column) => this.calculator.value(sheet, row, column));
  }

  private put(book: Book): void {
    this.book = book;
    this.calculator = new Calculator(book, { locale: this.locale });
    this.redraw();
  }
  /** What is shown is worked out again. */
  redraw(): void {
    this.version += 1;
    this.looks.clear();
    this.axes = null;
    this.left = [];
    this.scales = [];
  }

  /** A change that can be taken back. */
  commit(book: Book, more: Partial<Pick<Step, 'index' | 'active' | 'ranges'>> & Pick<Changed, 'follow'> = {}): void {
    if (book === this.book) return;
    this.back.push({ book: this.book, index: this.index, active: this.active, ranges: this.ranges });
    if (this.back.length > MOST_STEPS) this.back.shift();
    this.forth = [];
    this.put(book);
    if (more.index !== undefined) this.index = more.index;
    if (more.active) this.active = more.active;
    if (more.ranges) this.ranges = more.ranges;
    this.keepInside();
    this.tell(true, more.follow);
  }
  private change(sheet: Sheet, more: Partial<Pick<Step, 'active' | 'ranges'>> = {}): void {
    if (sheet !== this.sheet) this.commit(withSheet(this.book, this.index, sheet), more);
  }
  private keepInside(): void {
    const { rows, columns } = this.sheet;
    const cell = (at: Cell): Cell => ({ row: Math.min(at.row, rows - 1), column: Math.min(at.column, columns - 1) });
    this.active = cell(this.active);
    this.ranges = this.ranges.map((area) => growOver({ top: Math.min(area.top, rows - 1), left: Math.min(area.left, columns - 1), bottom: Math.min(area.bottom, rows - 1), right: Math.min(area.right, columns - 1) }, this.sheet.merges));
    if (!this.ranges.some((area) => inArea(area, this.active.row, this.active.column))) this.ranges = [growOver(areaOf(this.active), this.sheet.merges)];
    this.head = { row: this.range.bottom, column: this.range.right };
  }

  get canUndo(): boolean {
    return this.back.length > 0;
  }
  get canRedo(): boolean {
    return this.forth.length > 0;
  }
  undo(): void {
    this.go(this.back, this.forth);
  }
  redo(): void {
    this.go(this.forth, this.back);
  }
  private go(from: Step[], to: Step[]): void {
    const step = from.pop();
    if (!step) return;
    to.push({ book: this.book, index: this.index, active: this.active, ranges: this.ranges });
    this.put(step.book);
    this.index = Math.min(step.index, step.book.sheets.length - 1);
    this.active = step.active;
    this.ranges = step.ranges;
    this.keepInside();
    this.tell(true);
  }

  /* ------------------------------------------------------------------ what shows */

  value(row: number, column: number): Scalar {
    return this.calculator.value(this.index, row, column);
  }
  style(row = this.active.row, column = this.active.column): CellStyle {
    return this.sheet.cells.get(cellKey(row, column))?.style ?? {};
  }
  /** The same with what its table gives it: what the tools show as on. */
  worn(row = this.active.row, column = this.active.column): CellStyle {
    const table = this.tableAt(row, column);
    return (table && dressed(tableStyle(table, row, column), this.style(row, column))) ?? this.style(row, column);
  }
  /** The table of a cell, when it is in one. */
  tableAt(row = this.active.row, column = this.active.column): SheetTable | undefined {
    return this.sheet.tables.find((table) => inArea(table.area, row, column));
  }
  /** The text of a cell, as it shows. */
  shown(row: number, column: number): string {
    return display(this.value(row, column), this.style(row, column).format, this.locale);
  }
  /** What the editor of a cell starts with. */
  written(row: number, column: number): string {
    const cell = this.sheet.cells.get(cellKey(row, column));
    if (cell?.formula) return cell.formula;
    return cell?.value === undefined ? '' : editText(cell.value, cell.style?.format ?? '', this.locale);
  }
  ruleAt(row: number, column: number): CellRule | undefined {
    return this.sheet.rules.filter((rule) => inArea(rule.area, row, column)).pop();
  }

  look(row: number, column: number): Look | null {
    const key = cellKey(row, column);
    let look = this.looks.get(key);
    if (look === undefined) {
      look = this.lookOf(row, column, key);
      if (this.looks.size > 50_000) this.looks.clear();
      this.looks.set(key, look);
    }
    return look;
  }
  private lookOf(row: number, column: number, key: number): Look | null {
    const { sheet } = this;
    const cell = sheet.cells.get(key);
    const value = this.value(row, column);
    const rule = sheet.rules.length ? this.ruleAt(row, column) : undefined;
    const filter = sheet.filter && row === sheet.filter.area.top && column >= sheet.filter.area.left && column <= sheet.filter.area.right ? (sheet.filter.hidden[column]?.length ? 'used' : 'on') : undefined;
    const table = sheet.tables.length ? this.tableAt(row, column) : undefined;
    const worn = table ? dressed(tableStyle(table, row, column), cell?.style) : cell?.style;
    const style = sheet.conditions.length ? this.conditioned(worn, value, row, column) : worn;
    if (!cell && value === null && !rule && !filter && !style) return null;
    const formula = this.showFormulas && cell?.formula;
    const box = rule?.type === 'checkbox' && (value === null || typeof value === 'boolean') && !formula;
    const reason = isError(value) && value.reason ? `${value.code} ${value.reason}` : undefined;
    return {
      text: box ? (value ? 'TRUE' : 'FALSE') : formula || display(value, style?.format, this.locale),
      kind: formula ? 'text' : isError(value) ? 'error' : typeof value === 'number' ? 'number' : typeof value === 'boolean' ? 'boolean' : 'text',
      style: formula ? { ...style, wrap: style?.wrap ?? 'clip' } : style,
      tip: [cell?.note, reason].filter(Boolean).join('\n\n') || undefined,
      note: Boolean(cell?.note), list: rule?.type === 'list', box, filter, head: Boolean(filter) || table?.area.top === row,
    };
  }

  private conditioned(style: CellStyle | undefined, value: Scalar, row: number, column: number): CellStyle | undefined {
    let next = style;
    this.sheet.conditions.forEach((condition, at) => {
      if (!inArea(condition.area, row, column)) return;
      if (condition.when === 'scale') {
        if (typeof value === 'number') next = { ...next, fill: this.shade(condition, at, value) };
      } else if (meets(condition, value, display(value, style?.format, this.locale), this.locale)) next = { ...next, ...condition.style };
    });
    return next;
  }
  private shade(condition: CellCondition, at: number, value: number): string {
    const scale = (this.scales[at] ??= (() => {
      let [low, high] = [Infinity, -Infinity];
      for (const key of filledKeys(this.sheet, condition.area)) {
        const one = this.value(keyRow(key), keyColumn(key));
        if (typeof one === 'number') [low, high] = [Math.min(low, one), Math.max(high, one)];
      }
      return { low, high };
    })());
    const colors = condition.colors?.length ? condition.colors : ['#ffffff', '#57bb8a'];
    const part = scale.high > scale.low ? (value - scale.low) / (scale.high - scale.low) : 1;
    const place = part * (colors.length - 1);
    const from = Math.min(colors.length - 1, Math.floor(place));
    const to = Math.min(colors.length - 1, from + 1);
    return mix(colors[from], colors[to], place - from);
  }

  /** The rows and the columns, their sizes, what a filter hides and what long texts need. */
  get rows(): Axis {
    return (this.axes ??= this.measure()).rows;
  }
  get columns(): Axis {
    return (this.axes ??= this.measure()).columns;
  }
  private measure(): { rows: Axis; columns: Axis } {
    const { sheet } = this;
    const sizes = (given: Record<number, number>) => new Map(Object.entries(given).map(([line, size]) => [Number(line), size]));
    const columns = new Axis(sheet.columns, COLUMN_WIDTH, sizes(sheet.widths));
    const heights = sizes(sheet.heights);
    const needed = new Map<number, number>();
    for (const [key, cell] of sheet.cells) {
      const { style } = cell;
      const row = keyRow(key);
      if (heights.has(row) || (style?.wrap !== 'wrap' && (style?.size ?? 0) <= 14 && !(typeof cell.value === 'string' && cell.value.includes('\n')))) continue;
      const height = this.heightOf(row, keyColumn(key), columns);
      if (height > ROW_HEIGHT) needed.set(row, Math.max(height, needed.get(row) ?? 0));
    }
    for (const [row, height] of needed) heights.set(row, height);
    for (const row of this.filtered) heights.set(row, 0);
    return { rows: new Axis(sheet.rows, ROW_HEIGHT, heights), columns };
  }
  /** The rows the filter leaves out: what is done to the cells picked is not done to those, that nobody sees. */
  private get filtered(): Set<number> {
    return this.filteredIn(this.index);
  }
  private filteredIn(index: number): Set<number> {
    const sheet = this.book.sheets[index];
    return (this.left[index] ??= filteredRows(sheet, (row, column) => display(this.calculator.value(index, row, column), sheet.cells.get(cellKey(row, column))?.style?.format, this.locale)));
  }
  private heightOf(row: number, column: number, columns: Axis): number {
    const merge = this.sheet.merges.find((area) => inArea(area, row, column));
    // Over several rows, it has the room of them all.
    if (merge && merge.bottom > merge.top) return 0;
    const style = this.style(row, column);
    const text = this.shown(row, column);
    if (!text) return 0;
    const count = style.wrap === 'wrap' ? linesIn(text, Math.max(10, (merge ? columns.start(merge.right + 1) - columns.start(merge.left) : columns.size(column)) - 7), style) : text.split('\n').length;
    return count * lineHeight(style) + 6;
  }

  /* ------------------------------------------------------------------ picking */

  /** Pick one area, or one more with `add`. The cell written in is the one it starts from. */
  select(area: Area, active: Cell = { row: area.top, column: area.left }, add = false): void {
    const whole = growOver(area, this.sheet.merges);
    this.ranges = add ? [...this.ranges, whole] : [whole];
    this.active = this.cornerOf(active);
    this.head = { row: active.row === whole.bottom ? whole.top : whole.bottom, column: active.column === whole.right ? whole.left : whole.right };
    this.tabbed = null;
    this.tell(false);
  }
  /** A cell inside a merged one is its first. */
  cornerOf(cell: Cell): Cell {
    const merge = this.sheet.merges.find((area) => inArea(area, cell.row, cell.column));
    return merge ? { row: merge.top, column: merge.left } : cell;
  }
  selectCell(cell: Cell, add = false): void {
    this.select(areaOf(cell), cell, add);
  }
  /** Make the last area go from the cell written in to this one. */
  extend(to: Cell): void {
    this.head = to;
    this.ranges = [...this.ranges.slice(0, -1), growOver(areaOf(this.active, to), this.sheet.merges)];
    this.tell(false);
  }
  selectLines(axis: 'row' | 'column', from: number, to: number, add = false): void {
    const { rows, columns } = this.sheet;
    const [first, last] = [Math.min(from, to), Math.max(from, to)];
    const area = axis === 'row' ? { top: first, bottom: last, left: 0, right: columns - 1 } : { left: first, right: last, top: 0, bottom: rows - 1 };
    this.ranges = add ? [...this.ranges, area] : [area];
    this.active = axis === 'row' ? { row: from, column: 0 } : { row: 0, column: from };
    this.head = axis === 'row' ? { row: to, column: columns - 1 } : { row: rows - 1, column: to };
    this.tabbed = null;
    this.tell(false);
  }
  /** Everything around the cell; then, asked again, the whole sheet. */
  selectAll(whole = false): void {
    const { rows, columns } = this.sheet;
    const around = regionOf(this.sheet, this.calculator, this.index, this.active.row, this.active.column);
    const all = { top: 0, left: 0, bottom: rows - 1, right: columns - 1 };
    const area = whole || areaSize(around) === 1 || sameArea(around, this.range) ? all : around;
    this.ranges = [area];
    this.head = { row: area.bottom, column: area.right };
    this.tell(false);
  }

  private filled(row: number, column: number): boolean {
    return this.value(row, column) !== null;
  }
  /** The next cell one way: one further, or with `jump` to the end of what is written. */
  step(from: Cell, way: Direction, jump = false): Cell {
    const down = way === 'up' || way === 'down';
    const by = way === 'up' || way === 'left' ? -1 : 1;
    const lines = down ? this.rows : this.columns;
    const merge = this.sheet.merges.find((area) => inArea(area, from.row, from.column));
    const start = merge ? { up: merge.top, down: merge.bottom, left: merge.left, right: merge.right }[way] : down ? from.row : from.column;
    const place = (line: number): Cell => (down ? { row: line, column: from.column } : { row: from.row, column: line });
    const next = lines.next(start, by);
    if (!jump) return place(next);

    // Past all that is written, there is only the edge.
    const used = usedArea(this.sheet, true);
    const end = lines.size(by < 0 ? 0 : lines.count - 1) ? (by < 0 ? 0 : lines.count - 1) : lines.next(by < 0 ? 0 : lines.count - 1, by < 0 ? 1 : -1);
    const last = used ? (by < 0 ? 0 : (down ? used.bottom : used.right) + 1) : start;
    const holds = (line: number) => { const cell = place(line); return this.filled(cell.row, cell.column); };
    let line = next;
    if (line === start) return place(start);
    if (holds(start) && holds(line)) {
      for (let to = lines.next(line, by); to !== line && holds(to); to = lines.next(line, by)) line = to;
      return place(line);
    }
    while (!holds(line)) {
      const to = lines.next(line, by);
      if (to === line || (by > 0 ? line > last : line < 0)) return place(end);
      line = to;
    }
    return place(line);
  }
  move(way: Direction, options: { extend?: boolean; jump?: boolean; by?: number } = {}): void {
    let cell = options.extend ? this.head : this.active;
    for (let left = options.by ?? 1; left > 0; left -= 1) cell = this.step(cell, way, options.jump);
    if (options.extend) this.extend(cell);
    else this.selectCell(this.cornerOf(cell));
  }
  /** Enter and Tab: inside what is picked when it holds several cells, else one further. */
  advance(way: Direction): void {
    const { range } = this;
    const one = this.sheet.merges.some((merge) => sameArea(merge, range)) || areaSize(range) === 1;
    if (this.ranges.length === 1 && one) {
      const from = way === 'right' ? (this.tabbed ?? this.active.column) : null;
      if ((way === 'down' || way === 'up') && this.tabbed !== null) this.active = { ...this.active, column: this.tabbed };
      this.move(way);
      this.tabbed = from;
      return;
    }
    const down = way === 'up' || way === 'down';
    const by = way === 'up' || way === 'left' ? -1 : 1;
    let { row, column } = this.active;
    let at = this.ranges.findIndex((area) => inArea(area, row, column));
    for (let turns = 0; turns < 100_000; turns += 1) {
      const area = this.ranges[at];
      if (down) row += by;
      else column += by;
      if (down && (row > area.bottom || row < area.top)) {
        row = by > 0 ? area.top : area.bottom;
        column += by;
      } else if (!down && (column > area.right || column < area.left)) {
        column = by > 0 ? area.left : area.right;
        row += by;
      }
      if (row > area.bottom || column > area.right || row < area.top || column < area.left) {
        at = (at + by + this.ranges.length) % this.ranges.length;
        const next = this.ranges[at];
        [row, column] = by > 0 ? [next.top, next.left] : [next.bottom, next.right];
      }
      const corner = this.cornerOf({ row, column });
      if (this.rows.size(row) && this.columns.size(column) && corner.row === row && corner.column === column) break;
    }
    this.active = { row, column };
    this.tell(false);
  }

  /** What is picked holds: for the foot of the sheet. */
  summary(): { count: number; numbers: number; sum: number; average: number; min: number; max: number } | null {
    if (this.ranges.length === 1 && areaSize(this.range) === 1) return null;
    const seen = new Set<number>();
    let [count, numbers, sum, min, max] = [0, 0, 0, Infinity, -Infinity];
    const add = (row: number, column: number) => {
      const key = cellKey(row, column);
      if (seen.has(key) || !this.rows.size(row)) return;
      seen.add(key);
      const value = this.value(row, column);
      if (value === null) return;
      count += 1;
      if (typeof value !== 'number') return;
      numbers += 1;
      sum += value;
      [min, max] = [Math.min(min, value), Math.max(max, value)];
    };
    for (const area of this.ranges) {
      if (areaSize(area) <= MANY) for (const key of keysOf(area)) add(keyRow(key), keyColumn(key));
      else for (const key of filledKeys(this.sheet, area)) add(keyRow(key), keyColumn(key));
    }
    return count > 1 ? { count, numbers, sum: Number(sum.toPrecision(15)), average: numbers ? sum / numbers : 0, min, max } : null;
  }

  /* ------------------------------------------------------------------ writing */

  /** The keys of what is picked, whole columns of a long sheet kept to what it holds. */
  private keys(areas = this.ranges): Set<number> {
    const { filtered } = this;
    const keys = new Set<number>();
    for (const area of areas) for (const key of areaSize(area) <= MANY ? keysOf(area) : filledKeys(this.sheet, area)) if (!filtered.has(keyRow(key))) keys.add(key);
    return keys;
  }

  /** What was typed, in the cell written in, or in all those picked. */
  type(text: string, everywhere = false): void {
    const { row, column } = this.active;
    const typed = changeCells(this.sheet, [cellKey(row, column)], (cell) => typeCell(cell, text, this.locale));
    if (!everywhere) return this.change(this.grown(typed, text));
    const clip = clipOf(typed, areaOf(this.active));
    // A filter put on since may have hidden the active cell itself.
    let sheet = this.filtered.has(row) ? this.sheet : typed;
    for (const area of this.ranges) if (areaSize(area) <= MANY && shownRows(area, this.filtered)) sheet = keepStyles(this.sheet, putClip(sheet, clip, area, 'all', undefined, this.filtered), area);
    this.change(sheet);
  }
  /** Written right under a table, or beside its header, a cell is one more of it: a new row works out what the one above does. */
  private grown(sheet: Sheet, text: string): Sheet {
    const { row, column } = this.active;
    if (!text || text.startsWith('=') || !sheet.tables.length || this.tableAt(row, column)) return sheet;
    const under = sheet.tables.find(({ area, total }) => !total && row === area.bottom + 1 && column >= area.left && column <= area.right);
    const beside = under ? undefined : sheet.tables.find(({ area }) => row === area.top && column === area.right + 1);
    const table = under ?? beside;
    if (!table) return sheet;
    const { area } = table;
    const wide: Area = under ? { ...area, bottom: row } : { ...area, right: column };
    if (sheet.tables.some((other) => other !== table && overlap(other.area, wide))) return sheet;
    const next = { ...sheet, tables: sheet.tables.map((one) => (one === table ? { ...one, area: wide } : one)) };
    if (!under || area.bottom === area.top) return next;
    const cells = new Map(sheet.cells);
    for (let at = area.left; at <= area.right; at += 1) {
      const above = sheet.cells.get(cellKey(area.bottom, at));
      const own = sheet.cells.get(cellKey(row, at));
      if (!above?.formula && !above?.style) continue;
      const empty = own?.value === undefined && !own?.formula;
      cells.set(cellKey(row, at), { ...own, ...(empty && above.formula ? { formula: shiftFormula(above.formula, 1, 0) } : {}), ...(above.style || own?.style ? { style: { ...above.style, ...own?.style } } : {}) });
    }
    const longer = <T extends { area: Area }>(list: T[]): T[] => list.map((one) => (one.area.bottom === area.bottom && one.area.top > area.top - 1 && one.area.left <= area.right && one.area.right >= area.left ? { ...one, area: { ...one.area, bottom: row } } : one));
    return { ...next, cells, rules: longer(sheet.rules), conditions: longer(sheet.conditions), filter: sheet.filter && longer([sheet.filter])[0] };
  }
  setValue(cell: Cell, value: string | number | boolean): void {
    this.change(changeCells(this.sheet, [cellKey(cell.row, cell.column)], (old) => ({ ...old, formula: undefined, value })));
  }
  setNote(note: string): void {
    this.change(changeCells(this.sheet, [cellKey(this.active.row, this.active.column)], (cell) => ({ ...cell, note: note.trim() || undefined })));
  }
  clear(what: 'content' | 'style' | 'all' = 'content'): void {
    let { sheet } = this;
    for (const area of this.ranges) if (filledKeys(sheet, area).some((key) => !this.filtered.has(keyRow(key)))) sheet = clearArea(sheet, area, what, this.filtered);
    // Emptied, a ticked box is one that is not.
    this.change(sheet);
  }

  setStyle(change: { [K in keyof CellStyle]?: CellStyle[K] | null }): void {
    // Not bold in a header that is: said, where nothing said would leave it to the table.
    const thin = (row: number, column: number) => change.bold === null && Object.keys(change).length === 1 && this.sheet.tables.length > 0 && Boolean(tableStyle(this.tableAt(row, column) ?? NO_TABLE, row, column)?.bold);
    this.change(changeCells(this.sheet, this.keys(), (cell, row, column) => ({ ...cell, style: thin(row, column) ? { ...overStyle(cell.style, change), bold: false } : overStyle(cell.style, change) })));
  }
  /** The table the cells picked are in, or the one they would make: the header is its first row. */
  get tableHere(): { table: SheetTable; own: boolean } {
    const own = this.tableAt();
    if (own) return { table: own, own: true };
    const area = this.region();
    const last = Array.from({ length: area.right - area.left + 1 }, (_, at) => this.sheet.cells.get(cellKey(area.bottom, area.left + at))?.formula ?? '');
    return { table: { ...usualTable(area), total: area.bottom - area.top > 1 && last.some((formula) => /^=\s*(SUM|SOMME|SUBTOTAL|AVERAGE|MOYENNE)\s*\(/i.test(formula)) }, own: false };
  }
  /** A look for the table of the cells picked. The first one takes the place of what was painted by hand. */
  setTable(change: Partial<Omit<SheetTable, 'area'>> | null): void {
    const { table, own } = this.tableHere;
    const others = this.sheet.tables.filter((other) => other !== table && !overlap(other.area, table.area));
    if (!change) return this.change({ ...this.sheet, tables: others });
    const next = { ...table, ...change };
    if (own) return this.change({ ...this.sheet, tables: [...others, next] });
    const { area } = table;
    const sheet = changeCells(this.sheet, filledKeys(this.sheet, area), (cell, row) => ({ ...cell, style: overStyle(cell.style, { fill: null, borders: null, ...(row === area.top || (next.total && row === area.bottom) ? { bold: null, color: null } : {}) }) }));
    this.change({ ...sheet, tables: [...others, next] });
  }
  toggleStyle(name: 'bold' | 'italic' | 'underline' | 'strike'): void {
    this.setStyle({ [name]: this.worn()[name] ? null : true });
  }
  decimals(by: 1 | -1): void {
    const { row, column } = this.active;
    this.setStyle({ format: moreDecimals(this.style().format ?? '', by, this.shown(row, column)) });
  }
  /** The lines around and between the cells picked. */
  setBorders(where: 'all' | 'inner' | 'outer' | 'horizontal' | 'vertical' | Side | 'none', line = 'thin #000000'): void {
    const areas = this.ranges.filter((area) => areaSize(area) <= MANY);
    let { sheet } = this;
    for (const area of areas) {
      const sides = (row: number, column: number): Partial<Record<Side, boolean>> => {
        const edge = { top: row === area.top, bottom: row === area.bottom, left: column === area.left, right: column === area.right };
        const pick = (outer: boolean, across: boolean, down: boolean) => ({ top: edge.top ? outer : across, bottom: edge.bottom ? outer : across, left: edge.left ? outer : down, right: edge.right ? outer : down });
        switch (where) {
          case 'all': return pick(true, true, true);
          case 'inner': return pick(false, true, true);
          case 'outer': return pick(true, false, false);
          case 'horizontal': return pick(false, true, false);
          case 'vertical': return pick(false, false, true);
          case 'none': return {};
          default: return { [where]: edge[where] };
        }
      };
      sheet = changeCells(sheet, this.keys([area]), (cell, row, column) => {
        const wanted = sides(row, column);
        const borders = where === 'none' ? {} : { ...cell.style?.borders };
        for (const side of ['top', 'right', 'bottom', 'left'] as const) if (wanted[side]) borders[side] = line;
        return { ...cell, style: overStyle(cell.style, { borders }) };
      });
      // The cells beside held the same line.
      if (where === 'none') for (const [side, row, column, across] of [['bottom', area.top - 1, area.left, true], ['top', area.bottom + 1, area.left, true], ['right', area.top, area.left - 1, false], ['left', area.top, area.right + 1, false]] as const) {
        const beside = across ? { top: row, bottom: row, left: area.left, right: area.right } : { left: column, right: column, top: area.top, bottom: area.bottom };
        if (row >= 0 && column >= 0) sheet = changeCells(sheet, filledKeys(sheet, beside).filter((key) => !this.filtered.has(keyRow(key))), (cell) => ({ ...cell, style: overStyle(cell.style, { borders: { ...cell.style?.borders, [side]: undefined } }) }));
      }
    }
    this.change(sheet);
  }

  get merged(): boolean {
    return this.sheet.merges.some((merge) => overlap(merge, this.range));
  }
  merge(how: 'all' | 'rows' | 'columns' | 'none' = this.merged ? 'none' : 'all'): void {
    const { range } = this;
    if (areaSize(range) > MANY) return;
    const { filtered } = this;
    // Made one with rows that do not show, what those hold would go.
    if ((how === 'all' || how === 'columns') && shownRows(range, filtered) <= range.bottom - range.top) return;
    let sheet = splitArea(this.sheet, range, filtered);
    if (how === 'all') sheet = mergeArea(sheet, range);
    if (how === 'rows') for (let row = range.top; row <= range.bottom; row += 1) if (!filtered.has(row)) sheet = mergeArea(sheet, { ...range, top: row, bottom: row });
    if (how === 'columns') for (let column = range.left; column <= range.right; column += 1) sheet = mergeArea(sheet, { ...range, left: column, right: column });
    this.change(sheet);
  }

  /* ------------------------------------------------------------------ rows and columns */

  insertLines(axis: 'row' | 'column', side: 'before' | 'after', count?: number): void {
    const { range } = this;
    const [first, last] = axis === 'row' ? [range.top, range.bottom] : [range.left, range.right];
    const amount = count ?? last - first + 1;
    const at = side === 'before' ? first : last + 1;
    const full = axis === 'row' ? { left: 0, right: this.sheet.columns - 1 } : { top: 0, bottom: this.sheet.rows - 1 };
    const area = axis === 'row' ? { ...range, ...full, top: at, bottom: at + amount - 1 } : { ...range, ...full, left: at, right: at + amount - 1 };
    this.commit(changeLines(this.book, this.index, axis, at, amount), { ranges: [area], active: { row: area.top, column: area.left }, follow: this.following(axis, linesAdded(at, amount)) });
  }
  private following(axis: 'row' | 'column', shift: Shift): Changed['follow'] {
    return (area) => follow(area, axis, shift);
  }
  deleteLines(axis: 'row' | 'column'): void {
    const { range, active } = this;
    const runs: Array<[number, number]> = [];
    let [from, last] = axis === 'row' ? [range.top, range.bottom] : [range.left, range.right];
    const first = from;
    if (axis === 'row') for (const row of [...this.filtered].filter((row) => row >= range.top && row <= range.bottom).sort((a, b) => a - b)) {
      if (row > from) runs.push([from, row - 1]);
      from = row + 1;
    }
    if (from <= last) runs.push([from, last]);
    const cell = axis === 'row' ? { row: first, column: active.column } : { row: active.row, column: first };
    this.commit(removeLines(this.book, this.index, axis, runs), { ranges: [areaOf(cell)], active: cell, follow: this.following(axis, linesRemoved(runs)) });
    // Rows that do not show may have come where it was.
    if (this.filtered.has(this.active.row)) this.selectCell({ row: this.rows.next(this.active.row, 1), column: this.active.column });
  }
  /** The lines picked, when whole ones are; else the one of the cell. */
  private linesPicked(axis: 'row' | 'column'): number[] {
    const { filtered } = this;
    const lines = new Set<number>();
    for (const area of this.ranges) for (let line = axis === 'row' ? area.top : area.left; line <= (axis === 'row' ? area.bottom : area.right) && lines.size < 20_000; line += 1) if (axis === 'column' || !filtered.has(line)) lines.add(line);
    return [...lines];
  }
  resizeLines(axis: 'row' | 'column', lines: number[], size: number | null): void {
    const name = axis === 'row' ? 'heights' : 'widths';
    const sizes = { ...this.sheet[name] };
    for (const line of lines) {
      if (size === null) delete sizes[line];
      else sizes[line] = size === 0 ? 0 : Math.max(axis === 'row' ? LEAST.height : LEAST.width, Math.round(size));
    }
    this.change({ ...this.sheet, [name]: sizes });
  }
  hideLines(axis: 'row' | 'column'): void {
    const lines = this.linesPicked(axis);
    if (lines.length < (axis === 'row' ? this.sheet.rows : this.sheet.columns)) this.resizeLines(axis, lines, 0);
  }
  /** The hidden lines among those picked, and just beside them. */
  hiddenLines(axis: 'row' | 'column'): number[] {
    const sizes = this.sheet[axis === 'row' ? 'heights' : 'widths'];
    const [first, last] = axis === 'row' ? [this.range.top, this.range.bottom] : [this.range.left, this.range.right];
    const found: number[] = [];
    let [from, to] = [first, last];
    while (sizes[from - 1] === 0) from -= 1;
    while (sizes[to + 1] === 0) to += 1;
    for (const line of Object.keys(sizes).map(Number)) if (sizes[line] === 0 && line >= from && line <= to) found.push(line);
    return found;
  }
  showLines(axis: 'row' | 'column'): void {
    this.resizeLines(axis, this.hiddenLines(axis), null);
  }
  /** As wide, or as high, as what the lines hold. */
  fitLines(axis: 'row' | 'column', lines = this.linesPicked(axis)): void {
    if (axis === 'row') return this.resizeLines('row', lines, null);
    const widths = { ...this.sheet.widths };
    for (const column of lines) {
      let width = 0;
      for (const key of filledKeys(this.sheet, { top: 0, bottom: this.sheet.rows - 1, left: column, right: column })) {
        const look = this.look(keyRow(key), column);
        // A cell over several columns says nothing of one.
        if (this.sheet.merges.some((merge) => merge.right > merge.left && inArea(merge, keyRow(key), column))) continue;
        if (look?.text && !look.box) width = Math.max(width, ...look.text.split('\n').map((line) => widthOf(line, typeOf(look)) + (look.list || look.filter ? 18 : 0)));
      }
      if (width) widths[column] = Math.min(600, Math.max(LEAST.width, Math.ceil(width) + 12));
      else delete widths[column];
    }
    this.change({ ...this.sheet, widths });
  }
  freeze(rows: number, columns: number): void {
    this.change({ ...this.sheet, frozen: { rows: Math.min(rows, this.sheet.rows - 1), columns: Math.min(columns, this.sheet.columns - 1) } });
  }

  /* ------------------------------------------------------------------ copied, moved, filled */

  /** The area picked as other programs read it; hidden rows are not in it. */
  taken(area = this.range): { rows: string[][]; cells: Array<Array<Pasted | null>>; clip: Clip | null } {
    const used = usedArea(this.sheet);
    const kept = areaSize(area) > MANY && used ? { ...area, bottom: Math.min(area.bottom, used.bottom), right: Math.min(area.right, used.right) } : area;
    const rows: string[][] = [];
    const cells: Array<Array<Pasted | null>> = [];
    let hidden = false;
    for (let row = kept.top; row <= kept.bottom; row += 1) {
      if (!this.rows.size(row)) {
        hidden = true;
        continue;
      }
      const line: string[] = [];
      const looks: Array<Pasted | null> = [];
      for (let column = kept.left; column <= kept.right; column += 1) {
        const merge = this.sheet.merges.find((one) => inArea(one, row, column));
        const covered = merge && (merge.top !== row || merge.left !== column);
        const text = covered ? '' : this.shown(row, column);
        line.push(text);
        looks.push(covered ? null : { text, style: this.look(row, column)?.style, ...(merge ? { rows: merge.bottom - merge.top + 1, columns: merge.right - merge.left + 1 } : {}) });
      }
      rows.push(line);
      cells.push(looks);
    }
    return { rows, cells, clip: hidden ? null : this.clip(kept) };
  }
  /** What an area holds now, to be put down later: what its cells come to does not change with the book. */
  clip(area: Area): Clip {
    const { calculator, index } = this;
    return { ...clipOf(this.sheet, area), worked: (row, column) => calculator.value(index, row, column) };
  }
  paste(clip: Clip, what: 'all' | 'values' | 'style' = 'all'): void {
    const { range, filtered } = this;
    const { rows, columns } = roomFor(clip.area, range, filtered);
    if (!rows.length) return;
    this.change(putClip(this.sheet, clip, range, what, clip.worked, filtered), { ranges: [{ top: rows[0], left: range.left, bottom: rows[rows.length - 1], right: range.left + columns - 1 }], active: { row: rows[0], column: range.left } });
  }
  /** Texts from another program, each read as if it was typed. */
  pasteCells(rows: Array<Array<Pasted | null>>): void {
    const { filtered } = this;
    const { left } = this.range;
    const width = Math.min(MOST_COLUMNS - left, rows.reduce((most, row) => Math.max(most, row.length), 0));
    // One text in several cells picked goes in all of them.
    if (rows.length === 1 && width === 1 && areaSize(this.range) > 1 && rows[0][0]) return this.type(rows[0][0].text, true);
    const places = rowsFrom(this.range.top, rows.length, filtered);
    if (!width || !places.length) return;
    const target = { top: places[0], left, bottom: places[places.length - 1], right: left + width - 1 };
    const from = new Map(places.map((row, at) => [row, rows[at]]));
    let sheet = splitArea(growTo(this.sheet, target.bottom + 1, target.right + 1), target, filtered);
    sheet = changeCells(sheet, places.flatMap((row) => Array.from({ length: width }, (_, c) => cellKey(row, left + c))), (cell, row, column) => {
      const given = from.get(row)![column - left];
      const typed = typeCell({ ...cell, style: given?.style ? overStyle(cell.style, given.style) : cell.style }, given?.text ?? '', this.locale);
      return typed;
    });
    places.forEach((top, r) => rows[r].forEach((given, c) => {
      const [high, wide] = [given?.rows ?? 1, given?.columns ?? 1];
      // Parted by rows that do not show, it stays the first of them.
      if ((high > 1 || wide > 1) && places[r + high - 1] === top + high - 1) sheet = mergeArea(sheet, { top, left: left + c, bottom: top + high - 1, right: Math.min(MOST_COLUMNS - 1, left + c + wide - 1) });
    }));
    this.change(sheet, { ranges: [target], active: { row: target.top, column: left } });
  }
  moveCells(from: number, area: Area, top: number, left: number): void {
    const hidden = { from: this.filteredIn(from), to: this.filtered };
    const rows = rowsFrom(top, shownRows(area, hidden.from), hidden.to);
    if (!rows.length || (from === this.index && area.top === top && area.left === left)) return;
    const target = { top: rows[0], left, bottom: rows[rows.length - 1], right: left + area.right - area.left };
    this.commit(moveArea(this.book, from, area, this.index, top, left, hidden), { ranges: [target], active: { row: target.top, column: left } });
  }
  fill(to: Area): void {
    this.change(fillArea(this.sheet, this.range, to, this.locale, this.filtered), { ranges: [to] });
  }
  /** What the first cells of the area hold, in all of it: Ctrl D and Ctrl R. */
  spread(way: 'down' | 'right'): void {
    const { range, sheet, filtered } = this;
    const down = way === 'down';
    const [start, end] = down ? (['top', 'bottom'] as const) : (['left', 'right'] as const);
    const line = (from: number, by: 1 | -1) => { let at = from; while (down && filtered.has(at)) at += by; return at; };
    const put = (from: Area, to: Area) => this.change(putClip(sheet, clipOf(sheet, from), to, 'all', undefined, filtered));
    // One row, or one column: it takes after the cell before it. So does one merged cell.
    const merged = sheet.merges.some((merge) => sameArea(merge, range));
    const first = line(range[start], 1);
    if (merged || (down ? shownRows(range, filtered) < 2 : range.left === range.right)) {
      const before = line(range[start] - 1, -1);
      if (before < 0) return;
      return put(merged ? areaOf(this.cornerOf({ row: range.top, column: range.left, [down ? 'row' : 'column']: before })) : { ...range, [start]: before, [end]: before }, range);
    }
    // With all that is merged in it, as many times as there is room.
    const source = growOver({ ...range, [start]: first, [end]: first }, sheet.merges);
    const rest = { ...range, [start]: source[end] + 1 };
    if ((down ? shownRows(rest, filtered) : rest.right - rest.left + 1) > source[end] - source[start]) put(source, rest);
  }

  /* ------------------------------------------------------------------ data */

  region(): Area {
    const table = areaSize(this.range) > 1 ? undefined : this.tableAt();
    // The totals stay under what they add up.
    if (table) return table.total ? { ...table.area, bottom: Math.max(table.area.top, table.area.bottom - 1) } : table.area;
    return areaSize(this.range) > 1 ? this.range : regionOf(this.sheet, this.calculator, this.index, this.active.row, this.active.column);
  }
  /** Whether the first row of an area names its columns: words over something else, or over the frozen edge. */
  private headed(area: Area): boolean {
    if (area.bottom === area.top) return false;
    if (this.sheet.frozen.rows === area.top + 1 || this.sheet.tables.some((table) => table.area.top === area.top && overlap(table.area, area))) return true;
    let differs = false;
    for (let column = area.left; column <= area.right; column += 1) {
      const [first, second] = [this.value(area.top, column), this.value(area.top + 1, column)];
      if (first !== null && typeof first !== 'string') return false;
      if (first !== null && second !== null && typeof second !== 'string') differs = true;
    }
    return differs;
  }
  sort(ascending: boolean, column = this.active.column, area = this.region()): void {
    if (this.sheet.merges.some((merge) => overlap(merge, area))) return;
    const under = this.sheet.filter && sameArea(this.sheet.filter.area, area) ? true : this.headed(area);
    const rows = under ? { ...area, top: area.top + 1 } : area;
    this.change(sortArea(this.sheet, rows, column, ascending, (row, at) => this.value(row, at)));
  }
  toggleFilter(): void {
    const area = this.sheet.filter ? null : this.region();
    this.change({ ...this.sheet, filter: area && { area, hidden: {} } });
  }
  /** What a filter's column holds, as it shows, in order. */
  filterValues(column: number): Array<{ text: string; count: number; shown: boolean }> {
    const { filter } = this.sheet;
    if (!filter) return [];
    const found = new Map<string, { count: number; value: Scalar }>();
    for (let row = filter.area.top + 1; row <= filter.area.bottom; row += 1) {
      const text = this.shown(row, column);
      const known = found.get(text);
      if (known) known.count += 1;
      else found.set(text, { count: 1, value: this.value(row, column) });
    }
    const hidden = new Set(filter.hidden[column] ?? []);
    return [...found].sort(([, a], [, b]) => compare(a.value, b.value)).map(([text, { count }]) => ({ text, count, shown: !hidden.has(text) }));
  }
  setFilter(column: number, hidden: string[]): void {
    const { filter } = this.sheet;
    if (filter) this.change({ ...this.sheet, filter: { ...filter, hidden: { ...filter.hidden, [column]: hidden } } });
  }
  /** Rows that say the same as one above go; answers how many. */
  removeDuplicates(): number {
    const area = this.region();
    const seen = new Set<string>();
    const kept: number[] = [];
    let gone = 0;
    const first = this.headed(area) ? area.top + 1 : area.top;
    const rows = rowsFrom(first, shownRows({ ...area, top: first }, this.filtered), this.filtered);
    for (const row of rows) {
      const key = JSON.stringify(Array.from({ length: area.right - area.left + 1 }, (_, at) => { const value = this.value(row, area.left + at); return isError(value) ? value.code : typeof value === 'string' ? value.toLowerCase() : value; }));
      if (seen.has(key)) gone += 1;
      else {
        seen.add(key);
        kept.push(row);
      }
    }
    if (!gone) return 0;
    const from = this.sheet;
    const sources = new Map(rows.map((row, at) => [row, kept[at]]));
    this.change(changeCells(from, rows.flatMap((row) => [...keysOf({ ...area, top: row, bottom: row })]), (cell, row, column) => {
      const source = sources.get(row);
      if (source === undefined) return null;
      if (source === row) return cell;
      const moved = from.cells.get(cellKey(source, column));
      return moved?.formula ? { ...moved, formula: shiftFormula(moved.formula, row - source, 0) } : (moved ?? null);
    }));
    return gone;
  }
  /** One column's texts parted into those beside it. */
  splitText(separator: string): void {
    const { range } = this;
    const area = { ...range, right: range.left };
    const rows: Array<Array<Pasted | null>> = [];
    for (let row = area.top; row <= Math.min(area.bottom, usedArea(this.sheet)?.bottom ?? 0); row += 1) if (!this.filtered.has(row)) rows.push(this.shown(row, area.left).split(separator).map((text) => ({ text: text.trim() })));
    if (!rows.some((row) => row.length > 1)) return;
    this.pasteCells(rows);
  }

  setRule(rule: Omit<CellRule, 'area'> | null): void {
    const { range } = this;
    const rules = this.sheet.rules.filter((other) => !sameArea(other.area, range) && !(rule === null && overlap(other.area, range)));
    let sheet: Sheet = { ...this.sheet, rules: rule ? [...rules, { ...rule, area: range }] : rules };
    if (rule?.type === 'checkbox' && areaSize(range) <= MANY) sheet = changeCells(sheet, this.keys([range]), (cell) => (typeof cell.value === 'boolean' || cell.formula ? cell : { ...cell, value: false }));
    this.change(sheet);
  }
  /** Tick the boxes picked, or none of them when the first is. */
  toggleBoxes(at = this.active): boolean {
    if (this.ruleAt(at.row, at.column)?.type !== 'checkbox') return false;
    const on = this.value(at.row, at.column) !== true;
    const keys = inArea(this.range, at.row, at.column) ? [...this.keys()].filter((key) => this.ruleAt(keyRow(key), keyColumn(key))?.type === 'checkbox') : [cellKey(at.row, at.column)];
    this.change(changeCells(this.sheet, keys, (cell) => (cell.formula ? cell : { ...cell, value: on })));
    return true;
  }
  setConditions(conditions: CellCondition[]): void {
    this.change({ ...this.sheet, conditions });
  }

  /* ------------------------------------------------------------------ looked for */

  find(query: string, options: { exact?: boolean; formulas?: boolean } = {}): Cell[] {
    if (!query) return [];
    const plain = (text: string) => (options.exact ? text : text.toLowerCase());
    const wanted = plain(query);
    const found: Cell[] = [];
    for (const key of [...this.sheet.cells.keys()].sort((a, b) => a - b)) {
      const [row, column] = [keyRow(key), keyColumn(key)];
      if (this.rows.size(row) && plain(options.formulas ? this.written(row, column) : this.shown(row, column)).includes(wanted)) found.push({ row, column });
    }
    return found;
  }
  /** What is written changed in these cells; a value worked out by a formula is not written. */
  replace(cells: Cell[], query: string, by: string, exact = false): number {
    let changed = 0;
    const pattern = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), exact ? 'g' : 'gi');
    const sheet = changeCells(this.sheet, cells.map(({ row, column }) => cellKey(row, column)), (cell, row, column) => {
      const from = this.written(row, column);
      const to = from.replace(pattern, () => by);
      if (from === to) return cell;
      changed += 1;
      return typeCell(cell, to, this.locale);
    });
    if (changed) this.change(sheet);
    return changed;
  }

  /* ------------------------------------------------------------------ sheets */

  open(index: number): void {
    if (index === this.index || !this.book.sheets[index]) return;
    this.index = index;
    this.redraw();
    this.active = { row: 0, column: 0 };
    this.ranges = [growOver(areaOf(this.active), this.sheet.merges)];
    this.head = this.active;
    this.tell(false);
  }
  private first(index: number): Partial<Pick<Step, 'index' | 'active' | 'ranges'>> {
    return { index, active: { row: 0, column: 0 }, ranges: [areaOf({ row: 0, column: 0 })] };
  }
  /** Nothing is written yet, in the only sheet. */
  get blank(): boolean {
    return this.book.sheets.length === 1 && !this.sheet.cells.size;
  }
  /** A ready-made workbook, in place of this one, or its sheets after the one that is open. */
  useBook(value: unknown, how: 'replace' | 'add'): void {
    const given = readBook(value);
    if (how === 'replace') return this.commit(given, this.first(0));
    // One by one, for the formulas to follow the names that had to change.
    let next: Book = { sheets: [...this.book.sheets] };
    const names = given.sheets.reduce<Book>((book, sheet, at) => {
      const name = freeName({ sheets: [...next.sheets, ...book.sheets.filter((_, other) => other !== at)] }, sheet.name);
      return name === sheet.name ? book : renameSheet(book, at, name);
    }, given);
    next = { sheets: [...next.sheets.slice(0, this.index + 1), ...names.sheets, ...next.sheets.slice(this.index + 1)] };
    this.commit(next, this.first(this.index + 1));
  }
  addSheet(name: string): void {
    const sheets = [...this.book.sheets];
    sheets.splice(this.index + 1, 0, emptySheet(freeName(this.book, name)));
    this.commit({ sheets }, this.first(this.index + 1));
  }
  renameSheet(index: number, name: string): void {
    this.commit(renameSheet(this.book, index, name));
  }
  removeSheet(index: number): void {
    this.commit(removeSheet(this.book, index), this.first(Math.max(0, index <= this.index ? this.index - 1 : this.index)));
  }
  copySheet(index: number, name: string): void {
    this.commit(copySheet(this.book, index, name), this.first(index + 1));
  }
  moveSheet(from: number, to: number): void {
    if (to >= 0 && to < this.book.sheets.length && to !== from) this.commit(moveSheet(this.book, from, to), { index: to });
  }
  colorSheet(index: number, color: string | null): void {
    this.commit(withSheet(this.book, index, { ...this.book.sheets[index], color: color ?? undefined }));
  }
}

/** The looks an area had, put back on what was typed over it, but for a format the typing asks for. */
function keepStyles(before: Sheet, after: Sheet, area: Area): Sheet {
  return changeCells(after, keysOf(area), (cell, row, column) => {
    const style = before.cells.get(cellKey(row, column))?.style;
    return { ...cell, style: cell.style?.format && !style?.format ? overStyle(style, { format: cell.style.format }) : style };
  });
}

/** Whether what a cell holds is what a condition looks for. */
export function meets(condition: CellCondition, value: Scalar, shown: string, locale: string): boolean {
  if (condition.when === 'empty') return value === null || value === '';
  if (condition.when === 'filled') return value !== null && value !== '';
  if (value === null || isError(value)) return false;
  const wanted = condition.value ?? '';
  if (condition.when === 'contains') return wanted !== '' && shown.toLowerCase().includes(wanted.toLowerCase());
  const read = (text: string): Scalar => typeCell({}, text, locale).value ?? null;
  if (condition.when === 'equal') return compare(value, read(wanted)) === 0;
  if (typeof value !== 'number') return false;
  const limit = (text: string): number => { const number = toNumber(read(text)); return typeof number === 'number' && text.trim() !== '' ? number : NaN; };
  if (condition.when === 'greater') return value > limit(wanted);
  if (condition.when === 'less') return value < limit(wanted);
  if (condition.when === 'between') return value >= Math.min(limit(wanted), limit(condition.and ?? '')) && value <= Math.max(limit(wanted), limit(condition.and ?? ''));
  return false;
}

/** A colour between two others. */
export function mix(from: string, to: string, part: number): string {
  const read = (color: string) => { const full = color.length < 6 ? `#${[...color.slice(1, 4)].map((one) => one + one).join('')}` : color; return [1, 3, 5].map((at) => parseInt(full.slice(at, at + 2), 16)); };
  const [a, b] = [read(from), read(to)];
  return `#${a.map((one, at) => Math.round(one + (b[at] - one) * part).toString(16).padStart(2, '0')).join('')}`;
}
