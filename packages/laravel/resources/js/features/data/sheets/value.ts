/**
 * What a cell holds once worked out, and how one kind is read as another: a
 * number, a text, true or false, nothing, an error, or a table of those (what a
 * range gives, and what some functions answer). Dates are numbers: the days
 * since 30 December 1899, as every spreadsheet counts them.
 */

export type ErrorCode = '#REF!' | '#N/A' | '#VALUE!' | '#DIV/0!' | '#NAME?' | '#NUM!' | '#ERROR!';

export class CellError {
  readonly code: ErrorCode;
  /** What a reader is told: which name is not known, what went round. */
  readonly reason: string;

  constructor(code: ErrorCode, reason = '') {
    this.code = code;
    this.reason = reason;
  }
}

export type Scalar = number | string | boolean | null | CellError;
export type Table = Scalar[][];
export type Value = Scalar | Table;

export const isTable = (value: Value): value is Table => Array.isArray(value);
export const isError = (value: unknown): value is CellError => value instanceof CellError;

/** The one value a formula reads where it wants one: a table gives its first. */
export const single = (value: Value): Scalar => (isTable(value) ? (value[0]?.[0] ?? null) : value);
export const tableOf = (value: Value): Table => (isTable(value) ? value : [[value]]);

export function toNumber(value: Scalar): number | CellError {
  if (isError(value)) return value;
  if (typeof value === 'number') return value;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (value === null || value === '') return value === null ? 0 : new CellError('#VALUE!', 'number');
  const text = value.trim().replace(/[\s\u00a0\u202f]/g, '');
  const number = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?%?$/i.test(text) ? parseFloat(text) / (text.endsWith('%') ? 100 : 1) : /^[+-]?\d+,\d+%?$/.test(text) ? parseFloat(text.replace(',', '.')) / (text.endsWith('%') ? 100 : 1) : NaN;
  return Number.isFinite(number) ? number : new CellError('#VALUE!', 'number');
}

/** A number with its point moved. A small one is written `1e-7`: its own exponent counts too. */
export function shiftPoint(value: number, places: number): number {
  const [digits, power = '0'] = String(value).split('e');
  return Number(`${digits}e${Number(power) + places}`);
}

export function toText(value: Scalar): string {
  if (value === null) return '';
  if (isError(value)) return value.code;
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
  // Fifteen digits, as a sheet keeps: 0.1 + 0.2 reads 0.3.
  return typeof value === 'number' ? String(Number(value.toPrecision(15))) : value;
}

export function toBoolean(value: Scalar): boolean | CellError {
  if (isError(value)) return value;
  if (typeof value === 'boolean') return value;
  if (value === null) return false;
  if (typeof value === 'number') return value !== 0;
  if (/^(true|vrai)$/i.test(value)) return true;
  if (/^(false|faux)$/i.test(value)) return false;
  return new CellError('#VALUE!', 'boolean');
}

const rank = (value: Scalar): number => (typeof value === 'number' ? 0 : typeof value === 'string' ? 1 : typeof value === 'boolean' ? 2 : isError(value) ? 3 : 4);

/** Numbers before texts before true and false, blanks last; texts whatever their case. */
export function compare(a: Scalar, b: Scalar): number {
  // Nothing is the zero, or the empty text, of what it is held against.
  const left = a === null ? (typeof b === 'string' ? '' : typeof b === 'boolean' ? false : b === null ? null : 0) : a;
  const right = b === null ? (typeof a === 'string' ? '' : typeof a === 'boolean' ? false : a === null ? null : 0) : b;
  if (rank(left) !== rank(right)) return rank(left) - rank(right);
  if (typeof left === 'string' && typeof right === 'string') return left.localeCompare(right, undefined, { sensitivity: 'accent' });
  if (left === null || isError(left)) return 0;
  // Off by a rounding error only: the same number.
  if (typeof left === 'number' && Math.abs(left - (right as number)) <= Math.abs(left) * 1e-15) return 0;
  return left < (right as number | boolean) ? -1 : left > (right as number | boolean) ? 1 : 0;
}

/* ------------------------------------------------------------------ dates */

const DAY = 86400000;
const EPOCH = Date.UTC(1899, 11, 30);

/** A date's number. Month and day past their end run on: 32 January is 1 February. */
export const serial = (year: number, month: number, day: number, hours = 0, minutes = 0, seconds = 0): number => {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return Math.round((date.getTime() - EPOCH) / DAY) + (hours * 3600 + minutes * 60 + seconds) / 86400;
};

export interface DateParts {
  year: number;
  month: number;
  day: number;
  hours: number;
  minutes: number;
  seconds: number;
  /** 0 is Sunday. */
  weekday: number;
}

export function dateParts(value: number): DateParts {
  // To the second: a time is a fraction no binary number holds.
  const seconds = Math.round(value * 86400);
  const date = new Date(EPOCH + seconds * 1000);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate(), hours: date.getUTCHours(), minutes: date.getUTCMinutes(), seconds: date.getUTCSeconds(), weekday: date.getUTCDay() };
}

/** Now, by the clock of the place the page is read in. */
export function nowSerial(date = new Date()): number {
  return serial(date.getFullYear(), date.getMonth() + 1, date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds());
}
