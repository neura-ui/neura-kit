/**
 * A formula read into a tree, and rewritten when what it points at moves.
 *
 * Nothing written in a cell is ever run as code: it is read here, sign by sign,
 * and what the tree says is worked out by `calc.ts`. Arguments are parted by a
 * comma or a semicolon, whichever the writer is used to.
 */

import { type Area, columnIndex, columnName, MOST_COLUMNS, MOST_ROWS, sheetPrefix } from './address';

export interface Ref {
  row: number;
  column: number;
  /** Written with a `$`: it stays when the formula is copied elsewhere. */
  fixedRow: boolean;
  fixedColumn: boolean;
}

export type Node =
  | { type: 'number'; value: number }
  | { type: 'text'; value: string }
  | { type: 'boolean'; value: boolean }
  | { type: 'error'; code: string }
  | { type: 'empty' }
  | { type: 'ref'; sheet: string | null; at: Ref }
  /** `whole`: `A:C` or `2:4`, to the end of the sheet. */
  | { type: 'range'; sheet: string | null; from: Ref; to: Ref; whole?: 'columns' | 'rows' }
  | { type: 'negative' | 'percent'; value: Node }
  | { type: 'binary'; operator: string; left: Node; right: Node }
  | { type: 'call'; name: string; args: Node[] }
  | { type: 'array'; rows: Node[][] };

interface Token {
  kind: 'number' | 'text' | 'word' | 'ref' | 'range' | 'operator' | 'open' | 'close' | 'comma' | 'semicolon' | 'arrayOpen' | 'arrayClose' | 'error' | 'percent';
  text: string;
  start: number;
  end: number;
}

export class FormulaError extends Error {}

const SHEET = String.raw`(?:'(?:[^']|'')+'|[A-Za-z_\u00c0-\u024f][\w\u00c0-\u024f.]*)!`;
const CELL = String.raw`\$?[A-Za-z]{1,3}\$?[1-9]\d{0,6}`;
const RANGE = new RegExp(String.raw`^(${SHEET})?(?:(${CELL}):(${CELL})|(\$?[A-Za-z]{1,3}):(\$?[A-Za-z]{1,3})|(\$?[1-9]\d{0,6}):(\$?[1-9]\d{0,6}))(?![\w(])`);
const REF = new RegExp(String.raw`^(${SHEET})?(${CELL})(?![\w(.])`);
const ERRORS = /^#(?:REF!|N\/A|VALUE!|DIV\/0!|NAME\?|NUM!|ERROR!)/i;

export function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  let at = 0;
  const push = (kind: Token['kind'], length: number) => {
    tokens.push({ kind, text: text.slice(at, at + length), start: at, end: at + length });
    at += length;
  };

  while (at < text.length) {
    const rest = text.slice(at);
    const char = rest[0];
    let found: RegExpExecArray | null;
    if (/\s/.test(char)) at += 1;
    else if (char === '"') {
      found = /^"(?:[^"]|"")*"/.exec(rest);
      if (!found) throw new FormulaError('An opening quote is not closed.');
      push('text', found[0].length);
    } else if ((found = RANGE.exec(rest))) push('range', found[0].length);
    else if ((found = REF.exec(rest))) push('ref', found[0].length);
    else if ((found = /^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i.exec(rest))) push('number', found[0].length);
    else if ((found = ERRORS.exec(rest))) push('error', found[0].length);
    else if ((found = /^[\p{L}_][\p{L}\p{N}_.]*/u.exec(rest))) push('word', found[0].length);
    else if ((found = /^(?:<>|<=|>=|[-+*/^&=<>])/.exec(rest))) push('operator', found[0].length);
    else {
      const kind = ({ '(': 'open', ')': 'close', ',': 'comma', ';': 'semicolon', '{': 'arrayOpen', '}': 'arrayClose', '%': 'percent' } as Record<string, Token['kind']>)[char];
      if (!kind) throw new FormulaError(`Unexpected “${char}”.`);
      push(kind, 1);
    }
  }
  return tokens;
}

const splitSheet = (text: string): [string | null, string] => {
  const bang = text.lastIndexOf('!');
  if (bang < 0) return [null, text];
  const name = text.slice(0, bang);
  return [name.startsWith("'") ? name.slice(1, -1).replace(/''/g, "'") : name, text.slice(bang + 1)];
};

function readRef(text: string): Ref {
  const found = /^(\$?)([A-Za-z]{1,3})(\$?)(\d+)$/.exec(text)!;
  const ref = { row: Number(found[4]) - 1, column: columnIndex(found[2]), fixedColumn: found[1] === '$', fixedRow: found[3] === '$' };
  if (ref.row >= MOST_ROWS || ref.column >= MOST_COLUMNS) throw new FormulaError(`“${text}” is out of the sheet.`);
  return ref;
}

function readRange(text: string): Extract<Node, { type: 'range' }> {
  const [sheet, range] = splitSheet(text);
  const [from, to] = range.split(':');
  if (/\d/.test(from) && /[A-Za-z]/.test(from)) return { type: 'range', sheet, from: readRef(from), to: readRef(to) };
  if (/\d/.test(from)) {
    const line = (value: string, column: number): Ref => ({ row: Number(value.replace('$', '')) - 1, fixedRow: value.startsWith('$'), column, fixedColumn: true });
    return { type: 'range', sheet, from: line(from, 0), to: line(to, MOST_COLUMNS - 1), whole: 'rows' };
  }
  const line = (value: string, row: number): Ref => ({ column: columnIndex(value.replace('$', '')), fixedColumn: value.startsWith('$'), row, fixedRow: true });
  return { type: 'range', sheet, from: line(from, 0), to: line(to, MOST_ROWS - 1), whole: 'columns' };
}

const LEVELS: string[][] = [['=', '<>', '<', '>', '<=', '>='], ['&'], ['+', '-'], ['*', '/'], ['^']];

/** The tree of a formula, without its `=`. */
export function parseFormula(text: string): Node {
  const tokens = tokenize(text);
  let at = 0;
  let depth = 0;
  const is = (kind: Token['kind'], value?: string) => tokens[at]?.kind === kind && (value === undefined || tokens[at].text === value);
  const take = (kind: Token['kind'], what: string) => {
    if (!is(kind)) throw new FormulaError(`Expected ${what}.`);
    return tokens[at++];
  };

  const level = (rank: number): Node => {
    if (rank === LEVELS.length) return unary();
    let left = level(rank + 1);
    while (is('operator') && LEVELS[rank].includes(tokens[at].text)) {
      const operator = tokens[at++].text;
      left = { type: 'binary', operator, left, right: level(rank + 1) };
    }
    return left;
  };

  const unary = (): Node => {
    if (is('operator', '-')) {
      at += 1;
      return { type: 'negative', value: unary() };
    }
    if (is('operator', '+')) {
      at += 1;
      return unary();
    }
    let value = primary();
    while (is('percent')) {
      at += 1;
      value = { type: 'percent', value };
    }
    return value;
  };

  const primary = (): Node => {
    const token = tokens[at];
    if (!token) throw new FormulaError('The formula stops too soon.');
    if (++depth > 200) throw new FormulaError('The formula is nested too deep.');
    try {
      at += 1;
      switch (token.kind) {
        case 'number': {
          const value = Number(token.text);
          return Number.isFinite(value) ? { type: 'number', value } : { type: 'error', code: '#NUM!' };
        }
        case 'text': return { type: 'text', value: token.text.slice(1, -1).replace(/""/g, '"') };
        case 'error': return { type: 'error', code: token.text.toUpperCase() };
        case 'ref': {
          const [sheet, ref] = splitSheet(token.text);
          return { type: 'ref', sheet, at: readRef(ref) };
        }
        case 'range': return readRange(token.text);
        case 'open': {
          const value = level(0);
          take('close', 'a closing bracket');
          return value;
        }
        case 'arrayOpen': return array();
        case 'word': return word(token.text);
        default: throw new FormulaError(`Unexpected “${token.text}”.`);
      }
    } finally {
      depth -= 1;
    }
  };

  const array = (): Node => {
    const rows: Node[][] = [[]];
    while (!is('arrayClose')) {
      rows[rows.length - 1].push(level(0));
      if (is('comma')) at += 1;
      else if (is('semicolon')) {
        at += 1;
        rows.push([]);
      } else if (!is('arrayClose')) throw new FormulaError('Expected “}”.');
    }
    at += 1;
    return { type: 'array', rows };
  };

  const word = (name: string): Node => {
    if (!is('open')) {
      const upper = name.toUpperCase();
      if (upper === 'TRUE' || upper === 'VRAI') return { type: 'boolean', value: true };
      if (upper === 'FALSE' || upper === 'FAUX') return { type: 'boolean', value: false };
      return { type: 'error', code: '#NAME?' };
    }
    at += 1;
    const args: Node[] = [];
    while (!is('close')) {
      if (is('comma') || is('semicolon')) {
        // Two in a row: an argument left out.
        args.push({ type: 'empty' });
        at += 1;
        if (is('close')) args.push({ type: 'empty' });
        continue;
      }
      args.push(level(0));
      if (is('comma') || is('semicolon')) {
        at += 1;
        if (is('close')) args.push({ type: 'empty' });
      } else if (!is('close')) throw new FormulaError('Expected a closing bracket.');
    }
    at += 1;
    return { type: 'call', name: name.toUpperCase(), args };
  };

  const tree = level(0);
  if (at < tokens.length) throw new FormulaError(`Unexpected “${tokens[at].text}”.`);
  return tree;
}

/* ------------------------------------------------------------------ rewriting */

const writeRef = (ref: Ref): string => `${ref.fixedColumn ? '$' : ''}${columnName(ref.column)}${ref.fixedRow ? '$' : ''}${ref.row + 1}`;
const inside = (ref: Ref): boolean => ref.row >= 0 && ref.column >= 0 && ref.row < MOST_ROWS && ref.column < MOST_COLUMNS;

function writeRange(node: Extract<Node, { type: 'range' }>): string {
  if (node.whole === 'columns') return [node.from, node.to].map((ref) => `${ref.fixedColumn ? '$' : ''}${columnName(ref.column)}`).join(':');
  if (node.whole === 'rows') return [node.from, node.to].map((ref) => `${ref.fixedRow ? '$' : ''}${ref.row + 1}`).join(':');
  return `${writeRef(node.from)}:${writeRef(node.to)}`;
}

type Place = Extract<Node, { type: 'ref' | 'range' }>;

/** The formula with each place it points at rewritten; the rest stays as it was written. `change` answers null for a place that is gone. */
export function rewrite(formula: string, change: (place: Place) => Place | null): string {
  let tokens: Token[];
  try {
    tokens = tokenize(formula.slice(1));
  } catch {
    return formula;
  }
  let out = '';
  let last = 0;
  const text = formula.slice(1);
  for (const token of tokens) {
    if (token.kind !== 'ref' && token.kind !== 'range') continue;
    let place: Place;
    try {
      if (token.kind === 'range') place = readRange(token.text);
      else {
        const [sheet, ref] = splitSheet(token.text);
        place = { type: 'ref', sheet, at: readRef(ref) };
      }
    } catch {
      continue;
    }
    const next = change(place);
    const written = next === null ? '#REF!' : `${next.sheet === null ? '' : sheetPrefix(next.sheet)}${next.type === 'range' ? writeRange(next) : writeRef(next.at)}`;
    out += text.slice(last, token.start) + written;
    last = token.end;
  }
  return `=${out}${text.slice(last)}`;
}

/** A formula copied `rows` further down and `columns` further right. */
export function shiftFormula(formula: string, rows: number, columns: number): string {
  if (!rows && !columns) return formula;
  const move = (ref: Ref): Ref => ({ ...ref, row: ref.fixedRow ? ref.row : ref.row + rows, column: ref.fixedColumn ? ref.column : ref.column + columns });
  return rewrite(formula, (place) => {
    if (place.type === 'ref') {
      const at = move(place.at);
      return inside(at) ? { ...place, at } : null;
    }
    const [from, to] = [move(place.from), move(place.to)];
    return inside(from) && inside(to) ? { ...place, from, to } : null;
  });
}

export interface LineChange {
  /** The sheet the lines are of, by name. */
  sheet: string;
  axis: 'row' | 'column';
  gone(line: number): boolean;
  /** Where a line is after; for one that is gone, where the next one is. */
  moved(line: number): number;
}

/** A formula of `own` sheet once lines came in or went: it points at the same cells. */
export function followLines(formula: string, own: string, change: LineChange): string {
  const { axis } = change;
  const last = axis === 'row' ? MOST_ROWS - 1 : MOST_COLUMNS - 1;

  return rewrite(formula, (place) => {
    if ((place.sheet ?? own).toLowerCase() !== change.sheet.toLowerCase()) return place;
    if (place.type === 'ref') {
      if (change.gone(place.at[axis])) return null;
      return { ...place, at: { ...place.at, [axis]: change.moved(place.at[axis]) } };
    }
    // `A:C` holds every row: rows coming and going change nothing to it.
    if (place.whole === (axis === 'row' ? 'columns' : 'rows')) return place;
    // `A3:A1` is written from its end: its last line is the first one said.
    const turned = place.from[axis] > place.to[axis];
    const [low, high] = turned ? [place.to[axis], place.from[axis]] : [place.from[axis], place.to[axis]];
    const start = change.moved(low);
    const end = change.gone(high) ? change.moved(high) - 1 : high === last ? last : Math.min(change.moved(high), last);
    if (start > end) return null;
    return { ...place, from: { ...place.from, [axis]: turned ? end : start }, to: { ...place.to, [axis]: turned ? start : end } };
  });
}

/** A formula once a sheet took another name, or went (`to` null). */
export function followSheet(formula: string, from: string, to: string | null): string {
  return rewrite(formula, (place) => (place.sheet?.toLowerCase() === from.toLowerCase() ? (to === null ? null : { ...place, sheet: to }) : place));
}

/** The places a tree points at, to work them out first. */
export function placesOf(node: Node, found: Place[] = []): Place[] {
  if (node.type === 'ref' || node.type === 'range') found.push(node);
  else if (node.type === 'binary') {
    placesOf(node.left, found);
    placesOf(node.right, found);
  } else if (node.type === 'negative' || node.type === 'percent') placesOf(node.value, found);
  else if (node.type === 'call') node.args.forEach((arg) => placesOf(arg, found));
  else if (node.type === 'array') node.rows.forEach((row) => row.forEach((cell) => placesOf(cell, found)));
  return found;
}

/** The next way to write the place at the caret: `A1`, `$A$1`, `A$1`, `$A1`, as F4 goes round. */
export function turnRef(text: string): string {
  const [sheet, place] = splitSheet(text);
  const turned = place
    .split(':')
    .map((part) => {
      const found = /^(\$?)([A-Za-z]{1,3})(\$?)(\d+)$/.exec(part);
      if (!found) return part;
      const [, column, letters, row, digits] = found;
      const next = !column && !row ? ['$', '$'] : column && row ? ['', '$'] : !column ? ['$', ''] : ['', ''];
      return `${next[0]}${letters}${next[1]}${digits}`;
    })
    .join(':');
  return `${sheet === null ? '' : sheetPrefix(sheet)}${turned}`;
}

/** The places written in a formula, and where they stand in its text, whether or not it is finished. */
export function placesIn(formula: string): Array<{ start: number; end: number; sheet: string | null; area: Area }> {
  let tokens: Token[] = [];
  let text = formula.slice(1);
  for (;;) {
    try {
      tokens = tokenize(text);
      break;
    } catch {
      // What comes after a quote not closed yet, or a sign that means nothing, is left out.
      const cut = Math.max(text.lastIndexOf('"'), 0);
      if (!cut) return [];
      text = text.slice(0, cut);
    }
  }
  const found: ReturnType<typeof placesIn> = [];
  for (const token of tokens) {
    if (token.kind !== 'ref' && token.kind !== 'range') continue;
    try {
      const [sheet, written] = splitSheet(token.text);
      const range = token.kind === 'range' ? readRange(written) : null;
      const from = range ? range.from : readRef(written);
      const to = range ? range.to : from;
      found.push({ start: token.start + 1, end: token.end + 1, sheet, area: { top: Math.min(from.row, to.row), left: Math.min(from.column, to.column), bottom: Math.max(from.row, to.row), right: Math.max(from.column, to.column) } });
    } catch {
      // Out of the sheet: nothing to show.
    }
  }
  return found;
}
