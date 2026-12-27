/**
 * A value as a cell shows it, and what is typed as the value it means.
 *
 * A format is written as in any spreadsheet: `#,##0.00`, `0%`, `#,##0.00 "€"`,
 * `dd/mm/yyyy`, `h:mm`. Separators and month names are the reader's: the same
 * sheet says 1,234.5 in English and 1 234,5 in French.
 */

import { type CellError, dateParts, isError, type Scalar, serial, shiftPoint, toText } from './value';

export const AUTO = '';
export const PLAIN_TEXT = '@';

interface Marks {
  decimal: string;
  group: string;
  /** The order of a date's parts: `dmy`, `mdy` or `ymd`. */
  order: string;
  dateSign: string;
}
const marks = new Map<string, Marks>();

export function marksOf(locale: string): Marks {
  let found = marks.get(locale);
  if (!found) {
    const number = new Intl.NumberFormat(locale).formatToParts(1234567.8);
    const date = new Intl.DateTimeFormat(locale, { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'UTC' }).formatToParts(new Date(Date.UTC(2006, 1, 13)));
    found = {
      decimal: number.find((part) => part.type === 'decimal')?.value ?? '.',
      group: number.find((part) => part.type === 'group')?.value ?? ',',
      order: date.filter((part) => ['day', 'month', 'year'].includes(part.type)).map((part) => part.type[0]).join(''),
      dateSign: date.find((part) => part.type === 'literal')?.value.trim() || '/',
    };
    marks.set(locale, found);
  }
  return found;
}

/** The date format of a language, to write in a cell: `dd/mm/yyyy`. */
export function dateFormat(locale: string): string {
  const { order, dateSign } = marksOf(locale);
  return [...order].map((part) => ({ d: 'dd', m: 'mm', y: 'yyyy' })[part]).join(dateSign);
}

const names = new Map<string, string[]>();
function dateName(kind: 'month' | 'weekday', style: 'long' | 'short', at: number, locale: string): string {
  const key = `${kind}${style}${locale}`;
  if (!names.has(key)) {
    const format = new Intl.DateTimeFormat(locale, { [kind]: style, timeZone: 'UTC' });
    // January 2023 starts on a Sunday.
    names.set(key, Array.from({ length: kind === 'month' ? 12 : 7 }, (_, index) => format.format(new Date(kind === 'month' ? Date.UTC(2023, index, 15) : Date.UTC(2023, 0, 1 + index)))));
  }
  return names.get(key)![at];
}

type Piece = { literal: string } | { code: string };

/** A format cut into what it writes as it is and what it fills in. */
function piecesOf(format: string, codes: RegExp): Piece[] {
  const pieces: Piece[] = [];
  let at = 0;
  while (at < format.length) {
    const rest = format.slice(at);
    const quoted = /^"([^"]*)"?/.exec(rest);
    if (quoted) {
      pieces.push({ literal: quoted[1] });
      at += quoted[0].length;
    } else if (rest[0] === '\\' && rest.length > 1) {
      pieces.push({ literal: rest[1] });
      at += 2;
    } else {
      const code = codes.exec(rest);
      if (code) {
        pieces.push({ code: code[0] });
        at += code[0].length;
      } else {
        pieces.push({ literal: rest[0] });
        at += 1;
      }
    }
  }
  return pieces;
}

const unquoted = (format: string): string => format.replace(/"[^"]*"?|\\./g, '');
export const isDateFormat = (format: string): boolean => format !== PLAIN_TEXT && /[dmyhs]/i.test(unquoted(format).replace(/e[+-]0+/gi, ''));

const DATE_CODES = /^(?:am\/pm|\[h+\]|y+|m+|d+|h+|s+)/i;

function writeDate(value: number, format: string, locale: string): string {
  const parts = dateParts(value);
  const pieces = piecesOf(format, DATE_CODES);
  const half = pieces.some((piece) => 'code' in piece && /am\/pm/i.test(piece.code));
  const pad = (number: number, size: number) => String(number).padStart(size, '0');
  // `m` is the minutes after an hour or before seconds, the month elsewhere.
  const coded = pieces.filter((piece): piece is { code: string } => 'code' in piece);
  const minutes = new Set<Piece>();
  coded.forEach((piece, index) => {
    if (!/^m{1,2}$/i.test(piece.code)) return;
    if (/^\[?h/i.test(coded[index - 1]?.code ?? '') || /^s/i.test(coded[index + 1]?.code ?? '')) minutes.add(piece);
  });

  return pieces
    .map((piece) => {
      if ('literal' in piece) return piece.literal;
      const code = piece.code.toLowerCase();
      const size = code.length;
      if (code === 'am/pm') return parts.hours < 12 ? 'AM' : 'PM';
      if (code[0] === '[') return String(Math.floor(Math.round(value * 86400) / 3600));
      if (minutes.has(piece)) return pad(parts.minutes, size);
      switch (code[0]) {
        case 'y': return size <= 2 ? pad(parts.year % 100, 2) : pad(parts.year, 4);
        case 'm': return size >= 4 ? dateName('month', 'long', parts.month - 1, locale) : size === 3 ? dateName('month', 'short', parts.month - 1, locale) : pad(parts.month, size);
        case 'd': return size >= 4 ? dateName('weekday', 'long', parts.weekday, locale) : size === 3 ? dateName('weekday', 'short', parts.weekday, locale) : pad(parts.day, size);
        case 'h': return pad(half ? parts.hours % 12 || 12 : parts.hours, Math.min(size, 2));
        default: return pad(parts.seconds, Math.min(size, 2));
      }
    })
    .join('');
}

const groupDigits = (digits: string, sign: string): string => digits.replace(/\B(?=(\d{3})+(?!\d))/g, sign);

/** A decimal number written out, rounded half away from zero as a person rounds. */
export function fixed(value: number, decimals: number): string {
  const places = Math.max(0, Math.min(20, decimals));
  const size = Math.abs(value);
  if (size >= 1e21) return size.toLocaleString('en-US', { useGrouping: false });
  const shifted = shiftPoint(Number(size.toPrecision(15)), places);
  const rounded = Number.isFinite(shifted) && shifted < 1e15 ? Number(`${Math.round(shifted)}e-${places}`) : size;
  return `${value < 0 && rounded !== 0 ? '-' : ''}${rounded.toFixed(places)}`;
}

function writeNumber(value: number, format: string, locale: string): string {
  const { decimal, group } = marksOf(locale);
  const pieces = piecesOf(format, /^(?:[#0?][#0?,]*(?:\.[#0?]*)?|\.[#0?]+)(?:e[+-]0+)?|^%/i);
  const mask = pieces.find((piece): piece is { code: string } => 'code' in piece && piece.code !== '%')?.code ?? '';
  const percent = pieces.filter((piece) => 'code' in piece && piece.code === '%').length;
  let number = value * 100 ** percent;
  const power = /e[+-](0+)$/i.exec(mask);
  const [whole, part = ''] = mask.replace(/e[+-]0+$/i, '').split('.');
  // Commas at the end count in thousands: `0,` shows 1 for 1000.
  const thousands = /,+$/.exec(whole)?.[0].length ?? 0;
  number /= 1000 ** thousands;

  let exponent = '';
  if (power) {
    const at = number === 0 ? 0 : Math.floor(Math.log10(Math.abs(number)));
    number /= 10 ** at;
    exponent = `E${at < 0 ? '-' : '+'}${String(Math.abs(at)).padStart(power[1].length, '0')}`;
  }

  const least = part.replace(/[^0]/g, '').length;
  const text = fixed(number, part.length);
  let [digits, fraction = ''] = text.replace('-', '').split('.');
  while (fraction.length > least && fraction.endsWith('0')) fraction = fraction.slice(0, -1);
  digits = digits.padStart(whole.replace(/[^0]/g, '').length, '0');
  if (/^0+$/.test(digits) && !/0/.test(whole)) digits = '';
  if (whole.replace(/,+$/, '').includes(',')) digits = groupDigits(digits, group);
  const written = `${digits}${fraction ? decimal + fraction : ''}${exponent}`;
  const sign = text.startsWith('-') ? '-' : '';

  let done = false;
  const out = pieces
    .map((piece) => {
      if ('literal' in piece) return piece.literal;
      if (piece.code === '%') return '%';
      const first = done ? '' : written;
      done = true;
      return first;
    })
    .join('');
  return sign + out;
}

/** The sections of a format: above zero, below, zero, text. */
function sectionsOf(format: string): string[] {
  const sections = [''];
  let quoted = false;
  for (let at = 0; at < format.length; at += 1) {
    const char = format[at];
    if (char === '"') quoted = !quoted;
    if (char === ';' && !quoted) sections.push('');
    else sections[sections.length - 1] += char;
  }
  return sections;
}

function writeAuto(value: number, locale: string): string {
  const { decimal } = marksOf(locale);
  const size = Math.abs(value);
  if (size !== 0 && (size >= 1e15 || size < 1e-9)) {
    const [digits, power] = value.toExponential(5).split('e');
    return `${digits.replace(/\.?0+$/, '').replace('.', decimal)}E${power[0]}${power.slice(1).padStart(2, '0')}`;
  }
  return fixed(Number(value.toPrecision(12)), 10).replace(/\.?0+$/, (zeros, at, all: string) => (all.includes('.') ? '' : zeros)).replace('.', decimal);
}

/** What a cell shows. */
export function display(value: Scalar, format = AUTO, locale = 'en'): string {
  if (value === null) return '';
  if (isError(value)) return (value as CellError).code;
  if (typeof value === 'boolean') return locale.startsWith('fr') ? (value ? 'VRAI' : 'FAUX') : toText(value);
  if (typeof value === 'string') {
    const text = sectionsOf(format)[3];
    return text ? piecesOf(text, /^@/).map((piece) => ('literal' in piece ? piece.literal : value)).join('') : value;
  }
  // No number at all: said as a formula says it, where writing it out would stop the whole sheet.
  if (!Number.isFinite(value)) return '#NUM!';
  if (format === AUTO || format === PLAIN_TEXT) return writeAuto(value, locale);
  if (isDateFormat(format)) return value < -693593 || value > 2958465 ? writeAuto(value, locale) : writeDate(value, format, locale);
  const [above, below, zero] = sectionsOf(format);
  if (value < 0 && below !== undefined) return writeNumber(-value, below, locale);
  if (value === 0 && zero !== undefined) return writeNumber(0, zero, locale);
  return writeNumber(value, above, locale);
}

/* ------------------------------------------------------------------ what is typed */

export interface Typed {
  value: number | string | boolean | null;
  /** The format what was typed asks for, when the cell has none. */
  format?: string;
}

const CURRENCIES = '€$£¥₹';

function readNumber(text: string, locale: string): number | null {
  const { decimal, group } = marksOf(locale);
  const spaces = /[\s\u00a0\u202f]/.test(group) ? /(?<=\d)[ \u00a0\u202f](?=\d{3}(?!\d))/g : null;
  let plain = spaces ? text.replace(spaces, '') : text;
  // Groups of three only: 1,5 is no group of thousands.
  if (!spaces && new RegExp(`^[+-]?\\d{1,3}(\\${group}\\d{3})+(?!\\d)`).test(plain)) plain = plain.split(group).join('');
  if (decimal !== '.' && /^[^.]*$/.test(plain)) plain = plain.replace(decimal, '.');
  // Larger than any number held, it stays the text it is.
  return /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(plain) && Number.isFinite(Number(plain)) ? Number(plain) : null;
}

const realDay = (year: number, month: number, day: number): boolean => {
  const parts = dateParts(serial(year, month, day));
  return month >= 1 && month <= 12 && parts.month === month && parts.day === day;
};

function readDate(text: string, locale: string): Typed | null {
  const { order } = marksOf(locale);
  const [date, clock, more] = text.split(/[T\s]+/);
  const time = /^(\d{1,3}):(\d{2})(?::(\d{2}))?$/;
  const hours = (value: string): number | null => {
    const found = time.exec(value);
    return found && Number(found[2]) < 60 && Number(found[3] ?? 0) < 60 ? (Number(found[1]) * 3600 + Number(found[2]) * 60 + Number(found[3] ?? 0)) / 86400 : null;
  };
  if (more !== undefined) return null;
  if (clock === undefined && time.test(date)) {
    const value = hours(date);
    return value === null ? null : { value, format: date.split(':').length > 2 ? 'h:mm:ss' : value >= 1 ? '[h]:mm' : 'h:mm' };
  }
  const found = /^(\d{1,4})([/.-])(\d{1,2})(?:\2(\d{1,4}))?$/.exec(date);
  if (!found) return null;
  const numbers = [found[1], found[3], found[4]];
  // 3.5 is a number, not the third of May.
  if (found[4] === undefined && found[2] !== '/') return null;
  const places = found[1].length === 4 ? 'ymd' : found[4] === undefined ? order.replace('y', '') : order === 'ymd' ? 'dmy' : order;
  const part = (kind: string) => (places.includes(kind) ? Number(numbers[places.indexOf(kind)]) : NaN);
  let year = part('y');
  if (Number.isNaN(year)) year = new Date().getFullYear();
  else if (year < 100) year += year < 50 ? 2000 : 1900;
  if (!realDay(year, part('m'), part('d'))) return null;
  const time24 = clock === undefined ? 0 : hours(clock);
  if (time24 === null) return null;
  return { value: serial(year, part('m'), part('d')) + time24, format: clock === undefined ? dateFormat(locale) : `${dateFormat(locale)} h:mm` };
}

/** What a person means by what they typed: a number, a price, a percentage, a date, or a text. */
export function readTyped(typed: string, locale = 'en'): Typed {
  const text = typed.trim();
  if (!text) return { value: typed === '' ? null : typed };
  // A quote first keeps what follows a text: '007
  if (text.startsWith("'")) return { value: typed.slice(typed.indexOf("'") + 1) };
  if (/^(true|vrai)$/i.test(text)) return { value: true };
  if (/^(false|faux)$/i.test(text)) return { value: false };

  const number = readNumber(text, locale);
  if (number !== null) return { value: number };
  if (/%$/.test(text)) {
    const value = readNumber(text.slice(0, -1).trim(), locale);
    if (value !== null) {
      const decimals = /[.,](\d+)\s*%$/.exec(text)?.[1].length ?? 0;
      return { value: Number((value / 100).toPrecision(15)), format: decimals ? `0.${'0'.repeat(decimals)}%` : '0%' };
    }
  }
  const price = new RegExp(`^([+-]?)([${CURRENCIES}])\\s*(.+)$|^(.+?)[\\s\\u00a0\\u202f]*([${CURRENCIES}])$`).exec(text);
  if (price) {
    const value = readNumber(`${price[1] ?? ''}${price[3] ?? price[4]}`, locale);
    const sign = price[2] ?? price[5];
    if (value !== null) return { value, format: price[2] ? `"${sign}"#,##0.00` : `#,##0.00 "${sign}"` };
  }
  return readDate(text, locale) ?? { value: typed };
}

/** What is written in the editor of a cell: the value, not its format, so that it reads back the same. */
export function editText(value: Scalar, format: string, locale: string): string {
  if (typeof value === 'number') {
    if (format && isDateFormat(format)) return display(value, value < 1 && value > 0 ? 'h:mm:ss' : Number.isInteger(value) ? dateFormat(locale) : `${dateFormat(locale)} h:mm:ss`, locale);
    const plain = String(Number((/%/.test(unquoted(format)) ? value * 100 : value).toPrecision(15)));
    const { decimal } = marksOf(locale);
    return plain.replace('.', decimal) + (/%/.test(unquoted(format)) ? '%' : '');
  }
  if (typeof value === 'string') {
    // A text that would read as something else keeps its quote.
    const again = readTyped(value, locale).value;
    return value !== '' && (typeof again !== 'string' || value.startsWith('=') || value.startsWith("'")) && format !== PLAIN_TEXT ? `'${value}` : value;
  }
  return display(value, format, locale);
}

/** One decimal more, or one less. */
export function moreDecimals(format: string, by: number, shown = ''): string {
  if (!format || !/[#0]/.test(unquoted(format)) || isDateFormat(format)) {
    const now = /[.,](\d+)$/.exec(shown)?.[1].length ?? 0;
    const next = Math.max(0, Math.min(20, now + by));
    return next ? `0.${'0'.repeat(next)}` : '0';
  }
  return sectionsOf(format)
    .map((section) =>
      section.replace(/("[^"]*")|([#0?][#0?,]*)(\.[#0?]*)?/g, (all, quoted, whole: string, part = '') => {
        if (quoted) return all;
        const next = Math.max(0, Math.min(20, Math.max(0, part.length - 1) + by));
        return whole + (next ? `.${'0'.repeat(next)}` : '');
      }),
    )
    .join(';');
}
