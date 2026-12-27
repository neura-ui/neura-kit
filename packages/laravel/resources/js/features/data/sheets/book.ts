/**
 * The workbook: its sheets, their cells, and every change that can be made to
 * them. A change answers a new book and leaves the one it was given as it was,
 * so that undoing is going back to an earlier one.
 */

import { type Area, areaName, type Cell, cellKey, cellName, columnIndex, columnName, growOver, inArea, keyColumn, keyRow, MOST_COLUMNS, MOST_ROWS, overlap, parseArea, parseCell } from './address';
import { isDateFormat, readTyped } from './format';
import { followLines, followSheet, type LineChange, rewrite, shiftFormula } from './formula';
import { sort } from './functions';
import { type SheetTable, TABLE_LOOKS, usualTable } from './table';
import { dateParts, isError, type Scalar, serial } from './value';

export type Side = 'top' | 'right' | 'bottom' | 'left';
export interface CellStyle {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  color?: string;
  fill?: string;
  /** In points. */
  size?: number;
  font?: string;
  align?: 'left' | 'center' | 'right';
  valign?: 'top' | 'middle' | 'bottom';
  /** A long text: over the empty cells beside, on several lines, or cut. */
  wrap?: 'overflow' | 'wrap' | 'clip';
  format?: string;
  /** `thin #000000`: how heavy, then which colour. */
  borders?: Partial<Record<Side, string>>;
}
export interface CellData {
  value?: number | string | boolean;
  /** With its `=`. */
  formula?: string;
  style?: CellStyle;
  note?: string;
}

/** What a cell may hold: one of a list, or a box to tick. */
export interface CellRule {
  area: Area;
  type: 'list' | 'checkbox';
  options?: string[];
}
/** A look a cell takes by what it holds. */
export interface CellCondition {
  area: Area;
  when: 'greater' | 'less' | 'between' | 'equal' | 'contains' | 'empty' | 'filled' | 'scale';
  value?: string;
  and?: string;
  style?: Pick<CellStyle, 'color' | 'fill' | 'bold' | 'italic'>;
  /** From the least to the most, for `scale`. */
  colors?: string[];
}
export interface SheetFilter {
  area: Area;
  /** By column, what is not shown, as the cells show it. */
  hidden: Record<number, string[]>;
}
export interface Sheet {
  id: string;
  name: string;
  rows: number;
  columns: number;
  cells: Map<number, CellData>;
  /** In pixels, for the lines that have a size of their own; zero for one that is hidden. */
  widths: Record<number, number>;
  heights: Record<number, number>;
  merges: Area[];
  frozen: { rows: number; columns: number };
  rules: CellRule[];
  conditions: CellCondition[];
  filter: SheetFilter | null;
  /** Those that wear a look of their own, none over another. */
  tables: SheetTable[];
  color?: string;
}
export interface Book {
  sheets: Sheet[];
}

export const COLUMN_WIDTH = 104;
export const ROW_HEIGHT = 26;
export const LEAST = { width: 24, height: 18 };
const MOST_LINE = 2000;

let made = 0;
const newId = (): string => `sheet-${Date.now().toString(36)}${(made += 1).toString(36)}`;

export const emptySheet = (name: string, rows = 200, columns = 26): Sheet => ({
  id: newId(), name, rows, columns, cells: new Map(), widths: {}, heights: {}, merges: [], frozen: { rows: 0, columns: 0 }, rules: [], conditions: [], filter: null, tables: [],
});

/* ------------------------------------------------------------------ read and saved */

const COLOR = /^#[0-9a-f]{3,8}$/i;
const plain = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const count = (value: unknown, otherwise: number, most: number): number => {
  const number = Math.trunc(Number(value));
  return Number.isFinite(number) && number > 0 ? Math.min(number, most) : otherwise;
};

/** A style as this file knows them: what is not one is left out, whoever wrote the value. */
export function cleanStyle(given: unknown): CellStyle | undefined {
  if (!plain(given)) return undefined;
  const style: CellStyle = {};
  for (const name of ['bold', 'italic', 'underline', 'strike'] as const) if (given[name] === true) style[name] = true;
  // Said of a cell whose table would make it bold.
  if (given.bold === false) style.bold = false;
  for (const name of ['color', 'fill'] as const) if (typeof given[name] === 'string' && COLOR.test(given[name] as string)) style[name] = given[name] as string;
  if (Number(given.size) >= 6 && Number(given.size) <= 96) style.size = Number(given.size);
  if (typeof given.font === 'string' && /^[\w\s,"'-]{1,120}$/.test(given.font)) style.font = given.font;
  if (['left', 'center', 'right'].includes(given.align as string)) style.align = given.align as CellStyle['align'];
  if (['top', 'middle', 'bottom'].includes(given.valign as string)) style.valign = given.valign as CellStyle['valign'];
  if (['overflow', 'wrap', 'clip'].includes(given.wrap as string)) style.wrap = given.wrap as CellStyle['wrap'];
  if (typeof given.format === 'string' && given.format && given.format.length <= 120) style.format = given.format;
  if (plain(given.borders)) {
    const borders: CellStyle['borders'] = {};
    for (const side of ['top', 'right', 'bottom', 'left'] as const) if (/^(thin|medium|thick|dashed|double) #[0-9a-f]{3,8}$/i.test(String(given.borders[side]))) borders[side] = String(given.borders[side]);
    if (Object.keys(borders).length) style.borders = borders;
  }
  return Object.keys(style).length ? style : undefined;
}

function readCell(given: unknown): CellData | null {
  if (given === null || given === undefined || given === '') return null;
  if (typeof given === 'number') return Number.isFinite(given) ? { value: given } : null;
  if (typeof given === 'boolean') return { value: given };
  if (typeof given === 'string') return given.length > 1 && given.startsWith('=') ? { formula: given } : { value: given };
  if (!plain(given)) return null;
  const cell: CellData = {};
  if (typeof given.formula === 'string' && given.formula.startsWith('=')) cell.formula = given.formula;
  else {
    const value = readCell(typeof given.value === 'object' ? null : given.value);
    // A text that starts with "=" under `value` is that text.
    if (value) cell.value = value.value ?? value.formula;
  }
  const style = cleanStyle(given.style);
  if (style) cell.style = style;
  if (typeof given.note === 'string' && given.note) cell.note = given.note;
  return Object.keys(cell).length ? cell : null;
}

const sizes = (given: unknown, line: (name: string) => number, least: number): Record<number, number> => {
  const found: Record<number, number> = {};
  if (plain(given)) for (const [name, size] of Object.entries(given)) if (line(name) >= 0 && size !== null && Number(size) >= 0) found[line(name)] = Number(size) === 0 ? 0 : Math.max(least, Math.min(MOST_LINE, Math.round(Number(size))));
  return found;
};

function readSheet(given: unknown, name: string): Sheet {
  const sheet = emptySheet(name);
  const from = Array.isArray(given) ? { data: given } : plain(given) ? given : {};
  let bottom = 0;
  let right = 0;
  const put = (row: number, column: number, value: unknown) => {
    const cell = readCell(value);
    if (!cell || row >= MOST_ROWS || column >= MOST_COLUMNS) return;
    sheet.cells.set(cellKey(row, column), cell);
    bottom = Math.max(bottom, row + 1);
    right = Math.max(right, column + 1);
  };
  if (Array.isArray(from.data)) from.data.forEach((row, r) => Array.isArray(row) && row.forEach((value, c) => put(r, c, value)));
  if (plain(from.cells)) for (const [place, value] of Object.entries(from.cells)) {
    const cell = parseCell(place);
    if (cell) put(cell.row, cell.column, value);
  }
  if (typeof from.id === 'string' && from.id) sheet.id = from.id;
  if (typeof from.name === 'string' && from.name.trim()) sheet.name = from.name.trim().slice(0, 100);
  if (typeof from.color === 'string' && COLOR.test(from.color)) sheet.color = from.color;
  sheet.rows = Math.max(count(from.rows, 200, MOST_ROWS), bottom);
  sheet.columns = Math.max(count(from.columns, 26, MOST_COLUMNS), right);
  sheet.widths = sizes(from.widths, (line) => (/^[A-Z]{1,3}$/i.test(line) ? columnIndex(line) : -1), LEAST.width);
  sheet.heights = sizes(from.heights, (line) => (/^[1-9]\d*$/.test(line) ? Number(line) - 1 : -1), LEAST.height);
  const areas = (list: unknown): Area[] => (Array.isArray(list) ? list.map((area) => parseArea(String(area))).filter((area): area is Area => area !== null) : []);
  for (const area of areas(from.merges)) if (areaSize2(area) && !sheet.merges.some((other) => overlap(other, area))) sheet.merges.push(area);
  if (plain(from.frozen)) sheet.frozen = { rows: Math.min(sheet.rows - 1, count(from.frozen.rows, 0, 50)), columns: Math.min(sheet.columns - 1, count(from.frozen.columns, 0, 20)) };
  if (Array.isArray(from.rules)) for (const rule of from.rules) {
    const area = plain(rule) ? parseArea(String(rule.area)) : null;
    if (!area) continue;
    if (rule.type === 'checkbox') sheet.rules.push({ area, type: 'checkbox' });
    else if (rule.type === 'list' && Array.isArray(rule.options)) sheet.rules.push({ area, type: 'list', options: rule.options.map(String).slice(0, 500) });
  }
  if (Array.isArray(from.conditions)) for (const condition of from.conditions) {
    const area = plain(condition) ? parseArea(String(condition.area)) : null;
    if (!area || !['greater', 'less', 'between', 'equal', 'contains', 'empty', 'filled', 'scale'].includes(condition.when)) continue;
    sheet.conditions.push({
      area,
      when: condition.when,
      ...(condition.value === undefined ? {} : { value: String(condition.value) }),
      ...(condition.and === undefined ? {} : { and: String(condition.and) }),
      ...(cleanStyle(condition.style) ? { style: cleanStyle(condition.style) } : {}),
      ...(Array.isArray(condition.colors) ? { colors: condition.colors.map(String).filter((color: string) => COLOR.test(color)).slice(0, 3) } : {}),
    });
  }
  if (Array.isArray(from.tables)) for (const table of from.tables) {
    const area = plain(table) ? parseArea(String(table.area)) : null;
    if (!area || sheet.tables.some((other) => overlap(other.area, area))) continue;
    const usual = usualTable(area);
    sheet.tables.push({
      area,
      look: TABLE_LOOKS.find((look) => look === table.look) ?? usual.look,
      color: /^#[0-9a-f]{6}$/i.test(String(table.color)) ? String(table.color) : usual.color,
      bands: table.bands !== false, total: table.total === true, first: table.first === true,
    });
    sheet.rows = Math.max(sheet.rows, area.bottom + 1);
    sheet.columns = Math.max(sheet.columns, area.right + 1);
  }
  if (plain(from.filter)) {
    const area = parseArea(String(from.filter.area));
    if (area) {
      const hidden: Record<number, string[]> = {};
      if (plain(from.filter.hidden)) for (const [line, values] of Object.entries(from.filter.hidden)) if (/^[A-Z]{1,3}$/i.test(line) && Array.isArray(values)) hidden[columnIndex(line)] = values.map(String);
      sheet.filter = { area, hidden };
    }
  }
  return sheet;
}
const areaSize2 = (area: Area): boolean => area.top !== area.bottom || area.left !== area.right;

/** A free name: "Sheet 2" when there is a "Sheet 1". */
export function freeName(book: Book, wanted: string): string {
  const taken = new Set(book.sheets.map((sheet) => sheet.name.toLowerCase()));
  if (!taken.has(wanted.toLowerCase())) return wanted;
  const base = wanted.replace(/ \d+$/, '');
  for (let at = 2; ; at += 1) if (!taken.has(`${base} ${at}`.toLowerCase())) return `${base} ${at}`;
}

/** The value given: a table of rows, one sheet, a list of sheets, or `{ sheets: [...] }`; its JSON text too. */
export function readBook(given: unknown, name = 'Sheet 1'): Book {
  let value = given;
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value || 'null');
    } catch {
      value = null;
    }
  }
  const list = plain(value) && Array.isArray(value.sheets) ? value.sheets : Array.isArray(value) && value.some((item) => plain(item) && ('cells' in item || 'data' in item)) ? value : [value];
  const book: Book = { sheets: [] };
  const ids = new Set<string>();
  for (const item of list.length ? list : [null]) {
    const sheet = readSheet(item, freeName(book, name));
    sheet.name = freeName(book, sheet.name);
    if (ids.has(sheet.id)) sheet.id = newId();
    ids.add(sheet.id);
    book.sheets.push(sheet);
  }
  return book;
}

const lines = (sizes: Record<number, number>, name: (line: number) => string): Record<string, number> => Object.fromEntries(Object.entries(sizes).map(([line, size]) => [name(Number(line)), size]));

/** The book as it is saved. `worked` gives what a formula came to, kept beside it for whoever reads the value without working it out. */
export function saveBook(book: Book, worked?: (sheet: number, row: number, column: number) => Scalar): Record<string, unknown> {
  return {
    sheets: book.sheets.map((sheet, index) => {
      const cells: Record<string, unknown> = {};
      for (const key of [...sheet.cells.keys()].sort((a, b) => a - b)) {
        const cell = sheet.cells.get(key)!;
        const [row, column] = [keyRow(key), keyColumn(key)];
        const out: Record<string, unknown> = {};
        if (cell.formula) {
          out.formula = cell.formula;
          const value = worked?.(index, row, column) ?? null;
          if (value !== null) out.value = isError(value) ? value.code : value;
        } else if (cell.value !== undefined) out.value = cell.value;
        if (cell.style) out.style = cell.style;
        if (cell.note) out.note = cell.note;
        const only = Object.keys(out);
        // A plain value is written alone, but for a text a reader would take for a formula.
        cells[cellName(row, column)] = only.length === 1 && only[0] === 'value' && !(typeof out.value === 'string' && out.value.startsWith('=')) ? out.value : out;
      }
      const saved: Record<string, unknown> = { id: sheet.id, name: sheet.name, rows: sheet.rows, columns: sheet.columns, cells };
      if (Object.keys(sheet.widths).length) saved.widths = lines(sheet.widths, columnName);
      if (Object.keys(sheet.heights).length) saved.heights = lines(sheet.heights, (line) => String(line + 1));
      if (sheet.merges.length) saved.merges = sheet.merges.map(areaName);
      if (sheet.frozen.rows || sheet.frozen.columns) saved.frozen = sheet.frozen;
      if (sheet.rules.length) saved.rules = sheet.rules.map((rule) => ({ ...rule, area: areaName(rule.area) }));
      if (sheet.conditions.length) saved.conditions = sheet.conditions.map((condition) => ({ ...condition, area: areaName(condition.area) }));
      if (sheet.filter) saved.filter = { area: areaName(sheet.filter.area), hidden: Object.fromEntries(Object.entries(sheet.filter.hidden).map(([line, values]) => [columnName(Number(line)), values])) };
      if (sheet.tables.length) saved.tables = sheet.tables.map(({ area, look, color, bands, total, first }) => ({ area: areaName(area), look, color, bands, total, first }));
      if (sheet.color) saved.color = sheet.color;
      return saved;
    }),
  };
}

/* ------------------------------------------------------------------ changed */

export const withSheet = (book: Book, index: number, sheet: Sheet): Book => ({ sheets: book.sheets.map((other, at) => (at === index ? sheet : other)) });

/** A style with others laid over; `null` takes one off, back to the sheet's own look. */
export function overStyle(style: CellStyle | undefined, change: { [K in keyof CellStyle]?: CellStyle[K] | null }): CellStyle | undefined {
  const next: Record<string, unknown> = { ...style, ...change };
  for (const [name, value] of Object.entries(next)) if (value === null || value === undefined || value === false || (name === 'borders' && !Object.keys(value as object).length)) delete next[name];
  return Object.keys(next).length ? (next as CellStyle) : undefined;
}

const kept = (cell: CellData): boolean => cell.value !== undefined || cell.formula !== undefined || cell.style !== undefined || cell.note !== undefined;

/** Cells changed one by one: `change` answers the new one, or null for none. */
export function changeCells(sheet: Sheet, keys: Iterable<number>, change: (cell: CellData, row: number, column: number) => CellData | null): Sheet {
  const cells = new Map(sheet.cells);
  for (const key of keys) {
    const next = change(cells.get(key) ?? {}, keyRow(key), keyColumn(key));
    if (next && kept(next)) cells.set(key, Object.fromEntries(Object.entries(next).filter(([, value]) => value !== undefined)) as CellData);
    else cells.delete(key);
  }
  return { ...sheet, cells };
}

export function* keysOf(area: Area): Generator<number> {
  for (let row = area.top; row <= area.bottom; row += 1) for (let column = area.left; column <= area.right; column += 1) yield cellKey(row, column);
}
/** The cells of an area that hold something: a whole column is then no work. */
export const filledKeys = (sheet: Sheet, area: Area): number[] =>
  (area.bottom - area.top + 1) * (area.right - area.left + 1) < sheet.cells.size ? [...keysOf(area)].filter((key) => sheet.cells.has(key)) : [...sheet.cells.keys()].filter((key) => inArea(area, keyRow(key), keyColumn(key)));

/** What is typed put in a cell. */
export function typeCell(cell: CellData, typed: string, locale: string): CellData {
  const { value: _value, formula: _formula, ...rest } = cell;
  if (typed === '') return rest;
  if (cell.style?.format === '@') return { ...rest, value: typed };
  if (/^[=+][^\s=]/.test(typed) && (typed[0] === '=' || /^\+[A-Z$(]/i.test(typed))) return { ...rest, formula: typed[0] === '=' ? typed : `=${typed.slice(1)}` };
  const read = readTyped(typed, locale);
  if (read.value === null) return rest;
  const format = cell.style?.format;
  // A date typed over a price stays readable; a price typed over a price keeps the format chosen.
  const asks = read.format && (!format || isDateFormat(format) !== isDateFormat(read.format)) ? read.format : undefined;
  return { ...rest, value: read.value, ...(asks ? { style: overStyle(cell.style, { format: asks }) } : {}) };
}

/** The rows a filter leaves out, for what must not touch what nobody sees. */
const NONE: ReadonlySet<number> = new Set();
export const clearArea = (sheet: Sheet, area: Area, what: 'content' | 'style' | 'all' = 'content', hidden = NONE): Sheet =>
  changeCells(sheet, filledKeys(sheet, area).filter((key) => !hidden.has(keyRow(key))), (cell) => (what === 'all' ? null : what === 'style' ? { ...cell, style: undefined } : { style: cell.style, note: cell.note }));

/** The area what is in the sheet takes; null for an empty one. */
export function usedArea(sheet: Sheet, contentOnly = false): Area | null {
  let used: Area | null = null;
  for (const [key, cell] of sheet.cells) {
    if (contentOnly && cell.value === undefined && cell.formula === undefined) continue;
    const [row, column] = [keyRow(key), keyColumn(key)];
    used = used ? { top: Math.min(used.top, row), left: Math.min(used.left, column), bottom: Math.max(used.bottom, row), right: Math.max(used.right, column) } : { top: row, left: column, bottom: row, right: column };
  }
  return used;
}

const everyFormula = (book: Book, change: (formula: string, sheet: Sheet, key: number) => string): Book => ({
  sheets: book.sheets.map((sheet) => {
    let cells: Map<number, CellData> | null = null;
    for (const [key, cell] of sheet.cells) {
      if (!cell.formula) continue;
      const formula = change(cell.formula, sheet, key);
      if (formula !== cell.formula) (cells ??= new Map(sheet.cells)).set(key, { ...cell, formula });
    }
    return cells ? { ...sheet, cells } : sheet;
  }),
});

/** What becomes of each line when some come in or go. */
export type Shift = Pick<LineChange, 'gone' | 'moved'>;
export const linesAdded = (at: number, count: number): Shift => ({ gone: () => false, moved: (line) => (line < at ? line : line + count) });
/** `runs`: the first and the last line of each lot that goes, in order. */
export function linesRemoved(runs: Array<[number, number]>): Shift {
  const before = [0];
  for (const [first, last] of runs) before.push(before[before.length - 1] + last - first + 1);
  /** The first lot that does not end before this line. */
  const lot = (line: number): number => {
    let [low, high] = [0, runs.length];
    while (low < high) {
      const middle = (low + high) >> 1;
      if (runs[middle][1] < line) low = middle + 1;
      else high = middle;
    }
    return low;
  };
  return {
    gone: (line) => (runs[lot(line)]?.[0] ?? Infinity) <= line,
    moved: (line) => Math.min(line, runs[lot(line)]?.[0] ?? line) - before[lot(line)],
  };
}
const lastOf = ({ gone, moved }: Shift, line: number): number => (gone(line) ? moved(line) - 1 : moved(line));
/** An area once lines came in or went; null when all of it went. */
export function follow(area: Area, axis: 'row' | 'column', shift: Shift): Area | null {
  const [start, end] = axis === 'row' ? (['top', 'bottom'] as const) : (['left', 'right'] as const);
  const next = { ...area, [start]: shift.moved(area[start]), [end]: lastOf(shift, area[end]) };
  return next[start] > next[end] ? null : next;
}

/** Rows or columns put in before `at`, or taken away from it (`amount` below zero); every formula follows. */
export function changeLines(book: Book, index: number, axis: 'row' | 'column', at: number, amount: number): Book {
  if (amount < 0) return removeLines(book, index, axis, [[at, at - amount - 1]]);
  const sheet = book.sheets[index];
  const count = Math.min(amount, axis === 'row' ? MOST_ROWS - sheet.rows : MOST_COLUMNS - sheet.columns);
  if (count < 1) return book;
  // Lines put in take the look of the one before them.
  const looks = new Map<number, CellData>();
  if (at > 0) for (const [key, { style }] of sheet.cells) {
    const [row, column] = [keyRow(key), keyColumn(key)];
    if ((axis === 'row' ? row : column) !== at - 1 || !style) continue;
    for (let line = at; line < at + count; line += 1) looks.set(axis === 'row' ? cellKey(line, column) : cellKey(row, line), { style });
  }
  return shiftLines(book, index, axis, count, linesAdded(at, count), looks);
}
/** Several lots of lines taken away at once: the rows between them stay. */
export function removeLines(book: Book, index: number, axis: 'row' | 'column', runs: Array<[number, number]>): Book {
  const total = axis === 'row' ? book.sheets[index].rows : book.sheets[index].columns;
  const lots = runs.filter(([first]) => first < total).map(([first, last]): [number, number] => [first, Math.min(last, total - 1)]);
  const count = lots.reduce((sum, [first, last]) => sum + last - first + 1, 0);
  // A sheet keeps one row and one column.
  return !count || count >= total ? book : shiftLines(book, index, axis, -count, linesRemoved(lots));
}
function shiftLines(book: Book, index: number, axis: 'row' | 'column', change: number, shift: Shift, looks: Map<number, CellData> = new Map()): Book {
  const sheet = book.sheets[index];
  const { gone, moved } = shift;
  const cells = new Map<number, CellData>();
  for (const [key, cell] of sheet.cells) {
    const [row, column] = [keyRow(key), keyColumn(key)];
    if (!gone(axis === 'row' ? row : column)) cells.set(axis === 'row' ? cellKey(moved(row), column) : cellKey(row, moved(column)), cell);
  }
  for (const [key, cell] of looks) cells.set(key, cell);

  const ruled = <T extends { area: Area }>(list: T[]): T[] => list.flatMap((item) => { const area = follow(item.area, axis, shift); return area ? [{ ...item, area }] : []; });
  const sizesOf = (given: Record<number, number>) => Object.fromEntries(Object.entries(given).filter(([line]) => !gone(Number(line))).map(([line, size]) => [moved(Number(line)), size]));
  const stay = (frozen: number) => lastOf(shift, frozen - 1) + 1;
  const filterArea = sheet.filter ? follow(sheet.filter.area, axis, shift) : null;

  const next: Sheet = {
    ...sheet,
    cells,
    ...(axis === 'row' ? { rows: sheet.rows + change, heights: sizesOf(sheet.heights), frozen: { ...sheet.frozen, rows: stay(sheet.frozen.rows) } } : { columns: sheet.columns + change, widths: sizesOf(sheet.widths), frozen: { ...sheet.frozen, columns: stay(sheet.frozen.columns) } }),
    merges: sheet.merges.map((area) => follow(area, axis, shift)).filter((area): area is Area => area !== null && areaSize2(area)),
    rules: ruled(sheet.rules),
    conditions: ruled(sheet.conditions),
    // Without its header, a table is one no more.
    tables: ruled(sheet.tables.filter(({ area }) => axis !== 'row' || !gone(area.top))),
    filter: sheet.filter && filterArea ? { area: filterArea, hidden: axis === 'row' ? sheet.filter.hidden : Object.fromEntries(Object.entries(sheet.filter.hidden).filter(([line]) => !gone(Number(line))).map(([line, values]) => [moved(Number(line)), values])) } : null,
  };
  return everyFormula(withSheet(book, index, next), (formula, own) => followLines(formula, own.name, { sheet: sheet.name, axis, gone, moved }));
}

export function mergeArea(sheet: Sheet, area: Area): Sheet {
  const whole = growOver(area, sheet.merges);
  const merges = sheet.merges.filter((merge) => !overlap(merge, whole));
  if (!areaSize2(whole)) return sheet;
  // The first thing written stays, in the first cell.
  const first = filledKeys(sheet, whole).sort((a, b) => a - b).find((key) => sheet.cells.get(key)!.value !== undefined || sheet.cells.get(key)!.formula !== undefined);
  const content = first === undefined ? {} : sheet.cells.get(first)!;
  const corner = cellKey(whole.top, whole.left);
  const next = changeCells(sheet, new Set([...filledKeys(sheet, whole), corner]), (cell, row, column) => (row === whole.top && column === whole.left ? { style: cell.style ?? content.style, value: content.value, formula: content.formula, note: cell.note } : { style: cell.style }));
  return { ...next, merges: [...merges, whole] };
}
export const splitArea = (sheet: Sheet, area: Area, hidden = NONE): Sheet => ({ ...sheet, merges: sheet.merges.filter((merge) => !touches(merge, area, hidden)) });
/** Whether a merged cell has a row that shows in an area. */
function touches(merge: Area, area: Area, hidden: ReadonlySet<number>): boolean {
  if (!overlap(merge, area)) return false;
  for (let row = Math.max(merge.top, area.top); row <= Math.min(merge.bottom, area.bottom); row += 1) if (!hidden.has(row)) return true;
  return false;
}
/** Under a merged cell, and not its first: what is written there would count and never show. */
const under = (merges: Area[], area: Area): ((row: number, column: number) => boolean) => {
  const near = merges.filter((merge) => overlap(merge, area));
  return (row, column) => near.some((merge) => inArea(merge, row, column) && (merge.top !== row || merge.left !== column));
};

/** Rows of an area put in order by one column's values; formulas keep pointing beside them. */
export function sortArea(sheet: Sheet, area: Area, column: number, ascending: boolean, valueOf: (row: number, column: number) => Scalar): Sheet {
  if (sheet.merges.some((merge) => overlap(merge, area))) return sheet;
  const order = Array.from({ length: area.bottom - area.top + 1 }, (_, at) => area.top + at)
    .map((row) => ({ row, value: valueOf(row, column) }))
    .sort((a, b) => sort(a.value, b.value, ascending ? 1 : -1) || a.row - b.row);
  const cells = new Map(sheet.cells);
  order.forEach(({ row }, at) => {
    for (let c = area.left; c <= area.right; c += 1) {
      const cell = sheet.cells.get(cellKey(row, c));
      const key = cellKey(area.top + at, c);
      if (cell) cells.set(key, cell.formula ? { ...cell, formula: shiftFormula(cell.formula, area.top + at - row, 0) } : cell);
      else cells.delete(key);
    }
  });
  return { ...sheet, cells };
}

/** The rows a filter leaves out. */
export function filteredRows(sheet: Sheet, shown: (row: number, column: number) => string): Set<number> {
  const out = new Set<number>();
  if (!sheet.filter) return out;
  const { area, hidden } = sheet.filter;
  const columns = Object.entries(hidden).filter(([, values]) => values.length).map(([column, values]) => [Number(column), new Set(values)] as const);
  if (columns.length) for (let row = area.top + 1; row <= area.bottom; row += 1) if (columns.some(([column, values]) => values.has(shown(row, column)))) out.add(row);
  return out;
}

/* ------------------------------------------------------------------ copied, moved, filled */

const holds = (area: Area, other: Area): boolean => inArea(area, other.top, other.left) && inArea(area, other.bottom, other.right);
const shifted = (table: SheetTable, down: number, across: number): SheetTable => ({ ...table, area: { top: table.area.top + down, left: table.area.left + across, bottom: table.area.bottom + down, right: table.area.right + across } });

/** Cells taken from a sheet, to put in another place. */
export interface Clip {
  area: Area;
  sheet: string;
  cells: Map<number, CellData>;
  merges: Area[];
  /** Those copied whole. */
  tables: SheetTable[];
  /** What its cells came to when they were taken: the sheet may have changed since. */
  worked?: (row: number, column: number) => Scalar;
}
export const clipOf = (sheet: Sheet, area: Area): Clip => ({ area, sheet: sheet.name, cells: new Map(filledKeys(sheet, area).map((key) => [key, sheet.cells.get(key)!])), merges: sheet.merges.filter((merge) => holds(area, merge)), tables: sheet.tables.filter((table) => holds(area, table.area)) });
/** Whether an area of a sheet still holds what was taken from it; a formula may have followed what it points at. */
export function stillHolds(sheet: Sheet, clip: Clip, area = clip.area): boolean {
  const by = cellKey(area.top, area.left) - cellKey(clip.area.top, clip.area.left);
  if (area.bottom - area.top !== clip.area.bottom - clip.area.top || area.right - area.left !== clip.area.right - clip.area.left || filledKeys(sheet, area).length !== clip.cells.size) return false;
  return [...clip.cells].every(([key, cell]) => { const now = sheet.cells.get(key + by); return now === cell || Boolean(cell.formula && now?.formula && now.style === cell.style && now.note === cell.note); });
}

/** So many rows from one on, those a filter leaves out passed over. */
export function rowsFrom(top: number, count: number, hidden: ReadonlySet<number>): number[] {
  const rows: number[] = [];
  for (let row = top; rows.length < count && row < MOST_ROWS; row += 1) if (!hidden.has(row)) rows.push(row);
  return rows;
}
export function shownRows(area: Area, hidden: ReadonlySet<number>): number {
  let count = area.bottom - area.top + 1;
  for (const row of hidden) if (row >= area.top && row <= area.bottom) count -= 1;
  return count;
}
/** Where a copied area goes: the rows and how many columns, several times over when the place picked has room for it. */
export function roomFor(area: Area, into: Area, hidden: ReadonlySet<number>): { rows: number[]; columns: number } {
  const times = (room: number, size: number) => Math.max(1, Math.floor(room / size)) * size;
  return { rows: rowsFrom(into.top, times(shownRows(into, hidden), area.bottom - area.top + 1), hidden), columns: Math.min(MOST_COLUMNS - into.left, times(into.right - into.left + 1, area.right - area.left + 1)) };
}

/** Copied cells put down with their corner at a place, repeated when the place picked holds them several times. */
export function putClip(sheet: Sheet, clip: Clip, into: Area, what: 'all' | 'values' | 'style' = 'all', worked = clip.worked, hidden = NONE): Sheet {
  const height = clip.area.bottom - clip.area.top + 1;
  const width = clip.area.right - clip.area.left + 1;
  const { rows, columns } = roomFor(clip.area, into, hidden);
  if (!rows.length) return sheet;
  const target = { top: rows[0], left: into.left, bottom: rows[rows.length - 1], right: into.left + columns - 1 };
  const grown = growTo(sheet, target.bottom + 1, target.right + 1);
  // One cell, or values alone, go in merged cells as they are, once in each; several take their place.
  const one = height === 1 && width === 1;
  const covered = (one || what === 'values') && what !== 'style' ? under(grown.merges, target) : () => false;
  const from = new Map<number, Cell>();
  rows.forEach((row, r) => {
    for (let c = 0; c < columns; c += 1) if (!covered(row, target.left + c)) from.set(cellKey(row, target.left + c), { row: clip.area.top + (r % height), column: clip.area.left + (c % width) });
  });
  const next = changeCells(grown, from.keys(), (cell, row, column) => {
    const source = from.get(cellKey(row, column))!;
    const copied = clip.cells.get(cellKey(source.row, source.column)) ?? {};
    if (what === 'style') return { ...cell, style: copied.style };
    if (what === 'values') {
      const value = copied.formula ? worked?.(source.row, source.column) : copied.value;
      return { ...cell, formula: undefined, value: value === null || value === undefined ? undefined : isError(value) ? value.code : value };
    }
    return copied.formula ? { ...copied, formula: shiftFormula(copied.formula, row - source.row, column - source.column) } : { ...copied };
  });
  if (what === 'values' || (one && !clip.tables.length)) return next;
  const merges = next.merges.filter((merge) => !touches(merge, target, hidden));
  const tables = clip.tables.length ? next.tables.filter((table) => !overlap(table.area, target)) : next.tables.slice();
  if (clip.merges.length || clip.tables.length) for (let r = 0; r < rows.length; r += height) for (let c = 0; c < columns; c += width) {
    const across = target.left + c - clip.area.left;
    // Parted by rows that do not show, it is one no more.
    const down = ({ top, bottom }: Area) => { const [first, last] = [rows[r + top - clip.area.top], rows[r + bottom - clip.area.top]]; return last - first === bottom - top ? first - top : null; };
    for (const merge of clip.merges) { const by = down(merge); if (by !== null) merges.push({ top: merge.top + by, left: merge.left + across, bottom: merge.bottom + by, right: merge.right + across }); }
    for (const table of clip.tables) { const by = down(table.area); if (by !== null) tables.push(shifted(table, by, across)); }
  }
  return { ...next, merges, tables };
}

export const growTo = (sheet: Sheet, rows: number, columns: number): Sheet => (rows <= sheet.rows && columns <= sheet.columns ? sheet : { ...sheet, rows: Math.min(MOST_ROWS, Math.max(rows, sheet.rows)), columns: Math.min(MOST_COLUMNS, Math.max(columns, sheet.columns)) });

/** Cells taken from one place to another, what pointed at them following. `hidden`: the rows filters leave out here and there; they stay, and nothing goes in them. */
export function moveArea(book: Book, from: number, area: Area, to: number, top: number, left: number, hidden: { from: ReadonlySet<number>; to: ReadonlySet<number> } = { from: NONE, to: NONE }): Book {
  const source = book.sheets[from];
  const target = book.sheets[to];
  const across = left - area.left;
  if (from === to && top === area.top && !across) return book;
  const count = shownRows(area, hidden.from);
  const rows = hidden.from.size || hidden.to.size ? rowsFrom(top, count, hidden.to) : null;
  const landing = rows && new Map(rowsFrom(area.top, count, hidden.from).map((row, at) => [row, rows[at]]));
  /** Where a row of the area goes; nowhere for one that stays. */
  const rowTo = (row: number): number | undefined => (landing ? landing.get(row) : row + top - area.top);
  const into = { top: rows?.[0] ?? top, left, bottom: rows?.[count - 1] ?? top + count - 1, right: area.right + across };
  const lands = rows && new Set(rows);

  const clip = clipOf(source, area);
  const moving = [...clip.cells].filter(([key]) => rowTo(keyRow(key)) !== undefined);
  const taken = new Set(moving.map(([key]) => key));
  const emptied: Sheet = { ...source, cells: new Map([...source.cells].filter(([key]) => !taken.has(key))), merges: source.merges.filter((merge) => !touches(merge, area, hidden.from)), tables: source.tables.filter((table) => !clip.tables.includes(table)) };
  const base = growTo(from === to ? emptied : target, into.bottom + 1, into.right + 1);
  const cells = new Map(base.cells);
  for (const key of filledKeys(base, into)) if (!lands || lands.has(keyRow(key))) cells.delete(key);
  const moved = new Set<number>();
  for (const [key, cell] of moving) {
    const place = cellKey(rowTo(keyRow(key))!, keyColumn(key) + across);
    cells.set(place, cell);
    moved.add(place);
  }
  /** An area that moves goes whole, or not at all. */
  const whole = (one: Area): Area | null => { const [first, last] = [rowTo(one.top), rowTo(one.bottom)]; return first !== undefined && last !== undefined && last - first === one.bottom - one.top ? { top: first, left: one.left + across, bottom: last, right: one.right + across } : null; };
  const placed: Sheet = {
    ...base,
    cells,
    merges: [...base.merges.filter((merge) => !touches(merge, into, hidden.to)), ...clip.merges.flatMap((merge) => whole(merge) ?? [])],
    tables: [...base.tables.filter((table) => !clip.tables.length || !overlap(table.area, into)), ...clip.tables.flatMap((table) => { const place = whole(table.area); return place ? [{ ...table, area: place }] : []; })],
  };
  let next = withSheet(book, to, placed);
  if (from !== to) next = withSheet(next, from, emptied);

  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
  return everyFormula(next, (formula, own, key) => {
    // A formula that moved was written in the sheet it comes from: what it points at there without a name is still there.
    const came = from !== to && own.id === target.id && moved.has(key);
    return rewrite(formula, (place) => {
      if (!same(place.sheet ?? (came ? source.name : own.name), source.name)) return place;
      const corners = place.type === 'ref' ? [place.at, place.at] : [place.from, place.to];
      const [start, end] = corners.map((ref) => { const row = inArea(area, ref.row, ref.column) ? rowTo(ref.row) : undefined; return row === undefined ? null : { ...ref, row, column: ref.column + across }; });
      if (!start || !end || end.row - start.row !== corners[1].row - corners[0].row) return came && place.sheet === null ? { ...place, sheet: source.name } : place;
      const sheet = from === to ? place.sheet : same(own.name, target.name) ? null : target.name;
      return place.type === 'ref' ? { ...place, sheet, at: start } : { ...place, sheet, from: start, to: end };
    });
  });
}

const names = (kind: 'month' | 'weekday', style: 'long' | 'short', locale: string): string[] => {
  const format = new Intl.DateTimeFormat(locale, { [kind]: style, timeZone: 'UTC' });
  return Array.from({ length: kind === 'month' ? 12 : 7 }, (_, at) => format.format(new Date(kind === 'month' ? Date.UTC(2023, at, 15) : Date.UTC(2023, 0, 2 + at))));
};

/** How a run of values goes on: 1, 2 → 3; 5, 10 → 15; Monday → Tuesday; "Week 1" → "Week 2"; anything else again. `way`: where one alone goes, on or back. */
export function seriesOf(values: Scalar[], format: string | undefined, locale: string, way: 1 | -1 = 1): (step: number) => Scalar {
  const last = values.length - 1;
  const again = (step: number): Scalar => values[(((last + step) % values.length) + values.length) % values.length];
  const numbers = values.filter((value): value is number => typeof value === 'number');
  if (numbers.length === values.length) {
    const date = format ? isDateFormat(format) && Number.isInteger(numbers[0]) : false;
    if (values.length === 1) return date ? (step) => numbers[0] + step * way : again;
    // Dates on the same day of the month go by months.
    if (date) {
      const parts = numbers.map(dateParts);
      const months = parts.map((part) => part.year * 12 + part.month);
      const by = months[1] - months[0];
      if (by !== 0 && parts.every((part, at) => part.day === parts[0].day && months[at] - months[0] === by * at)) return (step) => serial(parts[last].year, parts[last].month + by * step, parts[last].day);
    }
    // The line that passes closest to them.
    const middle = last / 2;
    const mean = numbers.reduce((a, b) => a + b, 0) / numbers.length;
    const slope = numbers.reduce((total, value, at) => total + (at - middle) * (value - mean), 0) / numbers.reduce((total, _, at) => total + (at - middle) ** 2, 0);
    return (step) => Number((mean + slope * (last + step - middle)).toPrecision(15));
  }
  if (values.every((value): value is string => typeof value === 'string')) {
    for (const kind of ['month', 'weekday'] as const) for (const style of ['long', 'short'] as const) {
      const list = names(kind, style, locale);
      const places = (values as string[]).map((value) => list.findIndex((name) => name.toLowerCase() === value.trim().toLowerCase()));
      if (places.some((place) => place < 0)) continue;
      const by = places.length > 1 ? places[1] - places[0] || way : way;
      const first = values[0] as string;
      const cased = (name: string) => (first === first.toLowerCase() ? name.toLowerCase() : first === first.toUpperCase() ? name.toUpperCase() : name[0].toUpperCase() + name.slice(1));
      return (step) => cased(list[(((places[last] + by * step) % list.length) + list.length) % list.length]);
    }
    const parts = (values as string[]).map((value) => /^([\s\S]*?)(\d{1,15})(\D*)$/.exec(value));
    if (parts.every((part) => part && part[1] === parts[0]![1] && part[3] === parts[0]![3])) {
      const [, before, digits, after] = parts[last]!;
      const by = parts.length > 1 ? Number(parts[1]![2]) - Number(parts[0]![2]) : way;
      return (step) => `${before}${String(Math.max(0, Number(digits) + by * step)).padStart(digits.startsWith('0') ? digits.length : 0, '0')}${after}`;
    }
  }
  return again;
}

/** An area dragged by its corner: what it holds goes on, down, up or beside, over the rows that show. */
export function fillArea(sheet: Sheet, from: Area, to: Area, locale: string, hidden = NONE): Sheet {
  const down = to.bottom > from.bottom || to.top < from.top;
  const back = down ? to.top < from.top : to.left < from.left;
  const span = (start: number, end: number) => Array.from({ length: Math.max(0, end - start + 1) }, (_, at) => start + at);
  const rows = (start: number, end: number) => span(start, end).filter((row) => !hidden.has(row));
  const lines = down ? span(from.left, from.right) : rows(from.top, from.bottom);
  const sources = down ? rows(from.top, from.bottom) : span(from.left, from.right);
  const targets = down ? (back ? rows(to.top, from.top - 1) : rows(from.bottom + 1, to.bottom)) : back ? span(to.left, from.left - 1) : span(from.right + 1, to.right);
  if (!sources.length || !targets.length) return sheet;
  // From the nearest one on.
  if (back) {
    sources.reverse();
    targets.reverse();
  }
  const place = (line: number, at: number) => (down ? { row: at, column: line } : { row: line, column: at });
  const covered = under(sheet.merges, to);
  const cells = new Map(sheet.cells);
  for (const line of lines) {
    const run = sources.map((at) => sheet.cells.get(cellKey(place(line, at).row, place(line, at).column)) ?? {});
    const values = run.map((cell) => (cell.formula ? null : (cell.value ?? null)));
    const next = run.every((cell) => !cell.formula) && values.every((value) => value !== null) ? seriesOf(values, run[0].style?.format, locale, back ? -1 : 1) : null;
    targets.forEach((at, step) => {
      const { row, column } = place(line, at);
      if (covered(row, column)) return;
      const source = run[step % run.length];
      const origin = sources[step % run.length];
      let cell: CellData = { ...source };
      if (source.formula) cell.formula = shiftFormula(source.formula, down ? at - origin : 0, down ? 0 : at - origin);
      else if (next) {
        const value = next(step + 1);
        cell = { ...source, value: value === null || isError(value) || (typeof value === 'number' && !Number.isFinite(value)) ? undefined : value };
      }
      delete cell.note;
      if (kept(cell)) cells.set(cellKey(row, column), cell);
      else cells.delete(cellKey(row, column));
    });
  }
  return { ...sheet, cells };
}

/* ------------------------------------------------------------------ sheets */

export function renameSheet(book: Book, index: number, wanted: string): Book {
  const name = wanted.trim().slice(0, 100);
  const old = book.sheets[index].name;
  if (!name || name === old || book.sheets.some((sheet, at) => at !== index && sheet.name.toLowerCase() === name.toLowerCase())) return book;
  return everyFormula(withSheet(book, index, { ...book.sheets[index], name }), (formula) => followSheet(formula, old, name));
}
export function removeSheet(book: Book, index: number): Book {
  if (book.sheets.length < 2) return book;
  const { name } = book.sheets[index];
  return everyFormula({ sheets: book.sheets.filter((_, at) => at !== index) }, (formula) => followSheet(formula, name, null));
}
export function copySheet(book: Book, index: number, name: string): Book {
  const sheet = { ...book.sheets[index], id: newId(), name: freeName(book, name) };
  return { sheets: [...book.sheets.slice(0, index + 1), sheet, ...book.sheets.slice(index + 1)] };
}
export function moveSheet(book: Book, from: number, to: number): Book {
  const sheets = book.sheets.slice();
  sheets.splice(Math.max(0, Math.min(sheets.length - 1, to)), 0, ...sheets.splice(from, 1));
  return { sheets };
}
