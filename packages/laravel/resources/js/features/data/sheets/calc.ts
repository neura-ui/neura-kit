/**
 * What every formula of a book comes to.
 *
 * Worked out when it is asked for, and kept until the book changes: a sheet of
 * thousands of formulas costs what is on the screen and what that needs. What a
 * formula points at is worked out before it, one after the other, so that a
 * column where each cell reads the one above can be as long as the sheet.
 */

import { type Area, areaOf, areaSize, cellKey, growOver, inArea, keyColumn, keyRow, parseArea } from './address';
import { type Book, keysOf, type Sheet } from './book';
import { FormulaError, type Node, parseFormula, placesOf } from './formula';
import { caught, FUNCTIONS, type FunctionContext, functionName, SPECIAL } from './functions';
import { CellError, compare, isError, isTable, type Scalar, single, type Table, tableOf, toBoolean, toNumber, toText, type Value } from './value';

type Formula = { tree: Node; spreads: boolean } | CellError;
const read = new Map<string, Formula>();

/** Whether a tree may answer more than one cell. */
function mayspread(node: Node): boolean {
  if (node.type === 'range' || node.type === 'array') return true;
  if (node.type === 'binary') return mayspread(node.left) || mayspread(node.right);
  if (node.type === 'negative' || node.type === 'percent') return mayspread(node.value);
  if (node.type !== 'call') return false;
  const name = functionName(node.name);
  if (name === 'ARRAYFORMULA') return true;
  if (['IF', 'IFS', 'SWITCH', 'IFERROR', 'IFNA', 'CHOOSE'].includes(name)) return node.args.some(mayspread);
  return Boolean(FUNCTIONS[name]?.spreads ?? SPECIAL[name]?.spreads);
}

function formulaOf(text: string): Formula {
  let found = read.get(text);
  if (!found) {
    try {
      const tree = parseFormula(text.slice(1));
      found = { tree, spreads: mayspread(tree) };
    } catch (error) {
      found = new CellError('#ERROR!', error instanceof FormulaError ? error.message : '');
    }
    if (read.size > 20000) read.clear();
    read.set(text, found);
  }
  return found;
}

interface Place {
  sheet: number;
  row: number;
  column: number;
}
const WORKING = Symbol('working');
/** How many times the formulas that fill several cells are gone over before what still goes round is said to. */
const MOST_TURNS = 20;
/** How many cells of ranges asked for again are kept: some tens of megabytes at most. */
const MOST_KEPT = 2_000_000;

export class Calculator {
  private values: Array<Map<number, Scalar | typeof WORKING>>;
  /** What a formula answers beyond its own cell, by the cells it fills. */
  private spread: Array<Map<number, { value: Scalar; from: number }>>;
  private formulas: number[][];
  private spreaders: number[][];
  private ends: Array<{ row: number; column: number } | null>;
  /** Whether the formulas that may fill several cells are worked out, or being so: nothing is read before. */
  private settled = false;
  /** While they are: the cells found empty, those a formula in progress filled the time before, whose they were, and those that do go round. */
  private blanks: Array<Set<number>> = [];
  private tied: Array<Set<number>> = [];
  private owners: Array<Map<number, number>> = [];
  private knots: Array<Set<number>> = [];
  /** Ranges read more than once, as a column of lookups does, and those read once. */
  private tables = new Map<string, Table>();
  private asked = new Set<string>();
  private kept = 0;
  /** How many times a formula was found reading itself: a range read then is not kept. */
  private rounds = 0;
  /** The rows of the formulas of each column. */
  private columns: Array<Map<number, number[]> | undefined> = [];
  private context: FunctionContext;
  readonly book: Book;

  constructor(book: Book, options: { locale?: string; now?: Date; random?: () => number } = {}) {
    this.book = book;
    this.context = { locale: options.locale ?? 'en', now: options.now ?? new Date(), random: options.random ?? Math.random };
    this.values = book.sheets.map(() => new Map());
    this.spread = book.sheets.map(() => new Map());
    this.formulas = book.sheets.map((sheet) => [...sheet.cells].filter(([, cell]) => cell.formula).map(([key]) => key));
    this.spreaders = book.sheets.map((sheet, at) => this.formulas[at].filter((key) => { const formula = formulaOf(sheet.cells.get(key)!.formula!); return !isError(formula) && formula.spreads; }));
    this.ends = book.sheets.map(() => null);
  }

  /** What a cell holds, worked out. */
  value(sheet: number, row: number, column: number): Scalar {
    if (!this.settled) this.settle();
    const key = cellKey(row, column);
    const cell = this.book.sheets[sheet]?.cells.get(key);
    if (cell?.formula) {
      this.work({ sheet, row, column });
      const value = this.values[sheet].get(key);
      return value === undefined || value === WORKING ? this.round() : value;
    }
    if (cell?.value !== undefined) return cell.value;
    if (!this.spreaders[sheet]?.length) return null;
    const filled = this.spread[sheet];
    if (this.blanks[sheet] && !filled.has(key)) {
      if (this.knots[sheet].has(key)) return this.round();
      this.fillOne(sheet, key);
    }
    return filled.get(key)?.value ?? null;
  }
  private round(): CellError {
    this.rounds += 1;
    return new CellError('#REF!', 'circular');
  }

  /** The cell whose formula fills this one, if any. */
  spreadFrom(sheet: number, row: number, column: number): { row: number; column: number } | null {
    if (!this.spreaders[sheet]?.length) return null;
    if (!this.settled) this.settle();
    const from = this.spread[sheet].get(cellKey(row, column))?.from;
    return from === undefined ? null : { row: keyRow(from), column: keyColumn(from) };
  }

  /**
   * Work out the formulas that may fill several cells, before anything else is
   * read: an empty cell is only empty once they have all answered. One that
   * reads a cell another fills after it is found by that, and they are gone
   * over again with what is known of who fills what, so that a cell comes to
   * the same whichever is asked for first. All the sheets at once: of two that
   * want the same cell, it is then always the same one that has it.
   */
  private settle(): void {
    this.settled = true;
    if (!this.spreaders.some((keys) => keys.length)) return;
    const { sheets } = this.book;
    this.knots = sheets.map(() => new Set());
    this.owners = sheets.map(() => new Map());
    for (let turn = 1; turn <= MOST_TURNS; turn += 1) {
      this.values = sheets.map(() => new Map());
      this.spread = sheets.map(() => new Map());
      this.ends = sheets.map(() => null);
      this.blanks = sheets.map(() => new Set());
      this.tied = sheets.map(() => new Set());
      this.forget();
      this.spreaders.forEach((keys, sheet) => keys.forEach((key) => this.work({ sheet, row: keyRow(key), column: keyColumn(key) })));
      const late = this.blanks.flatMap((keys, at) => [...keys].filter((key) => this.spread[at].has(key)).map((key) => ({ at, key })));
      if (!late.length) break;
      // Filled by a formula that was itself waiting for them: these do go round.
      if (turn === MOST_TURNS - 1 || late.every(({ at, key }) => this.tied[at].has(key))) for (const { at, key } of late) this.knots[at].add(key);
      this.owners = this.spread.map((filled) => new Map([...filled].map(([key, { from }]) => [key, from])));
    }
    this.blanks = [];
  }
  /** An empty cell read while they are worked out: by the one that filled it the time before, if there was one. */
  private fillOne(sheet: number, key: number): void {
    const owner = this.owners[sheet].get(key);
    if (owner !== undefined) this.work({ sheet, row: keyRow(owner), column: keyColumn(owner) });
    if (this.spread[sheet].has(key)) return;
    this.blanks[sheet].add(key);
    if (owner !== undefined && this.values[sheet].get(owner) === WORKING) this.tied[sheet].add(key);
  }
  private forget(): void {
    this.tables.clear();
    this.asked.clear();
    this.kept = 0;
  }

  /** Work a cell out, after everything it points at. */
  private work(start: Place): void {
    if (this.values[start.sheet].has(cellKey(start.row, start.column))) return;
    const stack: Array<Place & { opened?: boolean }> = [{ ...start }];
    while (stack.length) {
      const place = stack[stack.length - 1];
      const key = cellKey(place.row, place.column);
      const values = this.values[place.sheet];
      const formula = formulaOf(this.book.sheets[place.sheet].cells.get(key)!.formula!);
      if (isError(formula)) {
        values.set(key, formula);
        stack.pop();
        continue;
      }
      if (!place.opened) {
        // Worked out meanwhile, for another.
        if (values.has(key)) {
          stack.pop();
          continue;
        }
        place.opened = true;
        values.set(key, WORKING);
        for (const needed of this.needs(formula.tree, place.sheet)) {
          const state = this.values[needed.sheet].get(cellKey(needed.row, needed.column));
          if (state === undefined) stack.push(needed);
        }
        continue;
      }
      stack.pop();
      values.set(key, this.put(this.run(formula.tree, place), place, key));
    }
  }

  /** The cells with a formula that a tree points at, still to work out. */
  private needs(tree: Node, own: number): Place[] {
    const found: Place[] = [];
    for (const place of placesOf(tree)) {
      const sheet = place.sheet === null ? own : this.sheetAt(place.sheet);
      if (sheet < 0) continue;
      const cells = this.book.sheets[sheet].cells;
      const values = this.values[sheet];
      const add = (row: number, column: number) => { if (!values.has(cellKey(row, column))) found.push({ sheet, row, column }); };
      // What fills an empty cell comes first too, once that is known.
      const owners = this.blanks[sheet] ? this.owners[sheet] : null;
      if (place.type === 'ref') {
        const key = cellKey(place.at.row, place.at.column);
        const owner = owners?.get(key) ?? key;
        if (cells.get(owner)?.formula) add(keyRow(owner), keyColumn(owner));
        continue;
      }
      const area = areaOf(place.from, place.to);
      if (owners?.size) {
        const before = new Set<number>();
        if (areaSize(area) < owners.size) for (const key of keysOf(area)) before.add(owners.get(key) ?? key);
        else for (const [key, owner] of owners) if (inArea(area, keyRow(key), keyColumn(key))) before.add(owner);
        for (const key of before) if (cells.get(key)?.formula) add(keyRow(key), keyColumn(key));
      }
      if ((area.bottom - area.top + 1) * (area.right - area.left + 1) < this.formulas[sheet].length) {
        for (let row = area.top; row <= area.bottom; row += 1) for (let column = area.left; column <= area.right; column += 1) if (cells.get(cellKey(row, column))?.formula) add(row, column);
      } else for (const [column, rows] of this.columnsOf(sheet)) {
        if (column >= area.left && column <= area.right) for (const row of rows) if (row >= area.top && row <= area.bottom) add(row, column);
      }
    }
    return found;
  }
  /** Where the formulas are, by column: a whole column that holds none is then no work. */
  private columnsOf(sheet: number): Map<number, number[]> {
    let found = this.columns[sheet];
    if (!found) {
      this.columns[sheet] = found = new Map();
      for (const key of this.formulas[sheet]) {
        const rows = found.get(keyColumn(key));
        if (rows) rows.push(keyRow(key));
        else found.set(keyColumn(key), [keyRow(key)]);
      }
    }
    return found;
  }

  /** One value for the cell; a table spreads over the empty cells below and beside it. */
  private put(value: Value, place: Place, key: number): Scalar {
    if (!isTable(value)) return value;
    const height = value.length;
    const width = value[0]?.length ?? 0;
    if (!height || !width) return null;
    if (height === 1 && width === 1) return value[0][0];
    const sheet = this.book.sheets[place.sheet];
    const filled = this.spread[place.sheet];
    if (place.row + height > sheet.rows || place.column + width > sheet.columns) return new CellError('#REF!', 'room');
    for (let row = 0; row < height; row += 1) for (let column = 0; column < width; column += 1) {
      if (!row && !column) continue;
      const at = cellKey(place.row + row, place.column + column);
      const there = sheet.cells.get(at);
      if (there?.formula || there?.value !== undefined || filled.has(at)) return new CellError('#REF!', 'blocked');
    }
    value.forEach((line, row) => line.forEach((one, column) => (row || column) && filled.set(cellKey(place.row + row, place.column + column), { value: one, from: key })));
    this.ends[place.sheet] = null;
    return value[0][0];
  }

  private sheetAt(name: string): number {
    const wanted = name.toLowerCase();
    return this.book.sheets.findIndex((sheet) => sheet.name.toLowerCase() === wanted);
  }

  /** Where what is written in a sheet ends: a whole column is read no further. */
  private endOf(sheet: number): { row: number; column: number } {
    let end = this.ends[sheet];
    if (!end) {
      end = { row: 0, column: 0 };
      const reach = (key: number) => {
        end!.row = Math.max(end!.row, keyRow(key));
        end!.column = Math.max(end!.column, keyColumn(key));
      };
      for (const [key, cell] of this.book.sheets[sheet].cells) if (cell.value !== undefined || cell.formula) reach(key);
      for (const key of this.spread[sheet].keys()) reach(key);
      this.ends[sheet] = end;
    }
    return end;
  }

  private tableAt(sheet: number, area: Area, whole = false): Value {
    const book = this.book.sheets[sheet];
    const end = whole ? this.endOf(sheet) : { row: book.rows - 1, column: book.columns - 1 };
    const bottom = Math.max(area.top, Math.min(area.bottom, end.row));
    const right = Math.max(area.left, Math.min(area.right, end.column));
    const size = (bottom - area.top + 1) * (right - area.left + 1);
    if (size > 2000000) return new CellError('#ERROR!', 'tooLarge');
    const name = `${sheet} ${area.top} ${area.left} ${bottom} ${right}`;
    const known = this.tables.get(name);
    if (known) return known;
    const { rounds } = this;
    const table: Table = [];
    for (let row = area.top; row <= bottom; row += 1) {
      const line: Scalar[] = [];
      for (let column = area.left; column <= right; column += 1) line.push(this.value(sheet, row, column));
      table.push(line);
    }
    // Asked for twice, it will be again. Running sums never ask twice, and are not kept.
    if (!this.asked.has(name)) this.asked.add(name);
    else if (rounds === this.rounds && this.kept + size <= MOST_KEPT) {
      this.tables.set(name, table);
      this.kept += size;
    }
    return table;
  }

  private run(node: Node, place: Place): Value {
    try {
      return this.reckon(node, place);
    } catch (error) {
      return error instanceof RangeError ? new CellError('#ERROR!', 'tooDeep') : caught(error);
    }
  }

  private reckon(node: Node, place: Place): Value {
    switch (node.type) {
      case 'number':
      case 'text':
      case 'boolean': return node.value;
      case 'empty': return null;
      case 'error': return new CellError(node.code as CellError['code']);
      case 'ref':
      case 'range': {
        const sheet = node.sheet === null ? place.sheet : this.sheetAt(node.sheet);
        if (sheet < 0) return new CellError('#REF!', 'noSheet');
        // One cell is a table of one: a text in it is left out of a sum, as in a range.
        if (node.type === 'ref') return [[this.value(sheet, node.at.row, node.at.column)]];
        return this.tableAt(sheet, areaOf(node.from, node.to), Boolean(node.whole));
      }
      case 'array': return node.rows.map((row) => row.map((cell) => single(this.reckon(cell, place))));
      case 'negative': return each(this.reckon(node.value, place), (value) => { const number = toNumber(value); return isError(number) ? number : -number; });
      case 'percent': return each(this.reckon(node.value, place), (value) => { const number = toNumber(value); return isError(number) ? number : number / 100; });
      case 'binary': return both(this.reckon(node.left, place), this.reckon(node.right, place), (left, right) => operate(node.operator, left, right));
      default: return this.call(node, place);
    }
  }

  private call(node: Extract<Node, { type: 'call' }>, place: Place): Value {
    const name = functionName(node.name);
    const spec = FUNCTIONS[name] ?? SPECIAL[name];
    if (name === 'ARRAYFORMULA') return this.reckon(node.args[0] ?? { type: 'empty' }, place);
    if (!spec) return new CellError('#NAME?', node.name);
    if (node.args.length < spec.takes[0] || node.args.length > spec.takes[1]) return new CellError('#N/A', 'arguments');
    // Too large a number is an error at once: `IFERROR` around it must see one.
    if (name in FUNCTIONS) return each(FUNCTIONS[name].run(node.args.map((arg) => this.reckon(arg, place)), this.context), (value) => (typeof value === 'number' && !Number.isFinite(value) ? new CellError('#NUM!') : value));
    return this.special(name, node.args, place);
  }

  private special(name: string, args: Node[], place: Place): Value {
    const work = (at: number): Value => (args[at] ? this.reckon(args[at], place) : null);
    const holds = (at: number): boolean | CellError => toBoolean(single(work(at)));
    switch (name) {
      case 'IF': {
        const test = work(0);
        if (isTable(test) && (test.length > 1 || test[0]?.length > 1)) {
          const [yes, no] = [work(1), args[2] ? work(2) : false];
          return both(both(test, yes, (value, then) => { const true_ = toBoolean(value); return isError(true_) ? true_ : true_ ? then : (KEEP as unknown as Scalar); }), no, (value, otherwise) => ((value as unknown) === KEEP ? otherwise : value));
        }
        const true_ = toBoolean(single(test));
        return isError(true_) ? true_ : true_ ? work(1) : args[2] ? work(2) : false;
      }
      case 'IFS': {
        for (let at = 0; at + 1 < args.length; at += 2) {
          const true_ = holds(at);
          if (isError(true_)) return true_;
          if (true_) return work(at + 1);
        }
        return new CellError('#N/A', 'notFound');
      }
      case 'SWITCH': {
        const wanted = single(work(0));
        if (isError(wanted)) return wanted;
        let at = 1;
        for (; at + 1 < args.length; at += 2) {
          const value = single(work(at));
          if (typeof value === typeof wanted && compare(value, wanted) === 0) return work(at + 1);
        }
        return at < args.length ? work(at) : new CellError('#N/A', 'notFound');
      }
      case 'IFERROR': {
        const value = this.run(args[0], place);
        return each(value, (one) => (isError(one) ? (args[1] ? single(this.reckon(args[1], place)) : null) : one));
      }
      case 'IFNA': return each(this.run(args[0], place), (one) => (isError(one) && one.code === '#N/A' ? single(work(1)) : one));
      case 'CHOOSE': {
        const index = toNumber(single(work(0)));
        if (isError(index)) return index;
        return args[Math.trunc(index)] && index >= 1 ? work(Math.trunc(index)) : new CellError('#NUM!');
      }
      case 'ROW':
      case 'COLUMN': {
        const target = args[0];
        if (!target) return (name === 'ROW' ? place.row : place.column) + 1;
        if (target.type === 'ref') return target.at[name === 'ROW' ? 'row' : 'column'] + 1;
        if (target.type === 'range') {
          const area = areaOf(target.from, target.to);
          return name === 'ROW' ? Array.from({ length: Math.min(area.bottom, area.top + 99999) - area.top + 1 }, (_, at) => [area.top + at + 1]) : [Array.from({ length: area.right - area.left + 1 }, (_, at) => area.left + at + 1)];
        }
        return new CellError('#VALUE!');
      }
      case 'ISFORMULA': {
        const target = args[0];
        const sheet = target.type === 'ref' ? (target.sheet === null ? place.sheet : this.sheetAt(target.sheet)) : -1;
        return target.type === 'ref' && sheet >= 0 ? Boolean(this.book.sheets[sheet].cells.get(cellKey(target.at.row, target.at.column))?.formula) : new CellError('#VALUE!');
      }
      case 'INDIRECT': {
        let tree: Node;
        try {
          tree = parseFormula(toText(single(work(0))));
        } catch {
          return new CellError('#REF!');
        }
        return tree.type === 'ref' || tree.type === 'range' ? this.reckon(tree, place) : new CellError('#REF!');
      }
      default: {
        // OFFSET
        const target = args[0];
        if (target.type !== 'ref' && target.type !== 'range') return new CellError('#VALUE!');
        const sheet = target.sheet === null ? place.sheet : this.sheetAt(target.sheet);
        if (sheet < 0) return new CellError('#REF!', 'noSheet');
        const from = target.type === 'ref' ? areaOf(target.at) : areaOf(target.from, target.to);
        const numbers = [1, 2, 3, 4].map((at) => (args[at] && args[at].type !== 'empty' ? toNumber(single(work(at))) : null));
        const wrong = numbers.find(isError);
        if (wrong) return wrong as CellError;
        const [down, across, height, width] = numbers as Array<number | null>;
        const top = from.top + Math.trunc(down ?? 0);
        const left = from.left + Math.trunc(across ?? 0);
        const area = { top, left, bottom: top + Math.trunc(height ?? from.bottom - from.top + 1) - 1, right: left + Math.trunc(width ?? from.right - from.left + 1) - 1 };
        if (top < 0 || left < 0 || area.bottom < top || area.right < left) return new CellError('#REF!');
        return this.tableAt(sheet, area);
      }
    }
  }
}
const KEEP = Symbol('keep');

const each = (value: Value, change: (value: Scalar) => Scalar): Value => (isTable(value) ? value.map((row) => row.map(change)) : change(value));

/** Two values taken sign by sign; one alone is held against every one of a table. */
function both(left: Value, right: Value, change: (left: Scalar, right: Scalar) => Scalar): Value {
  if (!isTable(left) && !isTable(right)) return change(left, right);
  const [a, b] = [tableOf(left), tableOf(right)];
  const rows = Math.max(a.length, b.length);
  const columns = Math.max(a[0]?.length ?? 0, b[0]?.length ?? 0);
  const at = (table: Table, row: number, column: number): Scalar => {
    const line = table.length === 1 ? table[0] : table[row];
    const value = line === undefined ? undefined : line.length === 1 ? line[0] : line[column];
    return value === undefined ? new CellError('#N/A', 'sizes') : value;
  };
  return Array.from({ length: rows }, (_, row) => Array.from({ length: columns }, (__, column) => change(at(a, row, column), at(b, row, column))));
}

const COMPARED: Record<string, (sign: number) => boolean> = { '=': (sign) => sign === 0, '<>': (sign) => sign !== 0, '<': (sign) => sign < 0, '>': (sign) => sign > 0, '<=': (sign) => sign <= 0, '>=': (sign) => sign >= 0 };
function operate(operator: string, left: Scalar, right: Scalar): Scalar {
  if (isError(left)) return left;
  if (isError(right)) return right;
  if (operator === '&') return toText(left) + toText(right);
  if (operator in COMPARED) return COMPARED[operator](compare(left, right));
  const [a, b] = [toNumber(left), toNumber(right)];
  if (isError(a)) return a;
  if (isError(b)) return b;
  if (operator === '/' && b === 0) return new CellError('#DIV/0!');
  const result = operator === '+' ? a + b : operator === '-' ? a - b : operator === '*' ? a * b : operator === '/' ? a / b : a ** b;
  return Number.isFinite(result) ? result : new CellError('#NUM!');
}

/** The area around a cell that holds something, as a click on "sort" or "filter" takes it. */
export function regionOf(sheet: Sheet, calculator: Calculator, index: number, row: number, column: number): Area {
  const filled = (r: number, c: number) => r >= 0 && c >= 0 && r < sheet.rows && c < sheet.columns && calculator.value(index, r, c) !== null;
  let area: Area = { top: row, left: column, bottom: row, right: column };
  for (let again = true; again; ) {
    again = false;
    const any = (from: number, to: number, holds: (at: number) => boolean) => { for (let at = from; at <= to; at += 1) if (holds(at)) return true; return false; };
    if (any(area.left - 1, area.right + 1, (c) => filled(area.top - 1, c))) { area = { ...area, top: area.top - 1 }; again = true; }
    if (any(area.left - 1, area.right + 1, (c) => filled(area.bottom + 1, c))) { area = { ...area, bottom: area.bottom + 1 }; again = true; }
    if (any(area.top - 1, area.bottom + 1, (r) => filled(r, area.left - 1))) { area = { ...area, left: area.left - 1 }; again = true; }
    if (any(area.top - 1, area.bottom + 1, (r) => filled(r, area.right + 1))) { area = { ...area, right: area.right + 1 }; again = true; }
  }
  return growOver(area, sheet.merges);
}
export { parseArea };
