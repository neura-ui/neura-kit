/**
 * What a formula can ask for. Each function is given its arguments worked out;
 * the ones that choose which to work out (`IF`, `IFERROR`…) or need where they
 * point (`ROW`, `OFFSET`…) are in `calc.ts`.
 *
 * Names are the usual English ones; the French ones (`SOMME`, `RECHERCHEV`…)
 * are read as well.
 */

import { finder } from '../../../shared/text';
import { AUTO, display, readTyped } from './format';
import { CellError, compare, dateParts, isError, isTable, nowSerial, type Scalar, serial, shiftPoint, single, type Table, tableOf, toBoolean, toNumber, toText, type Value } from './value';

export interface FunctionContext {
  locale: string;
  now: Date;
  random(): number;
}
type Run = (args: Value[], context: FunctionContext) => Value;
export interface FunctionSpec {
  /** Least and most arguments. */
  takes: [number, number];
  run: Run;
  /** How it is written, for the help under the formula. */
  usage: string;
  /** Answers several cells, which spread below and beside. */
  spreads?: boolean;
}

const MANY = 255;
class Stop extends Error {
  readonly error: CellError;

  constructor(error: CellError) {
    super(error.code);
    this.error = error;
  }
}
const fail = (code: CellError['code'], reason = ''): never => {
  throw new Stop(new CellError(code, reason));
};
/** What a function throws is what its cell shows. */
export const caught = (error: unknown): CellError => (error instanceof Stop ? error.error : new CellError('#ERROR!', error instanceof Error ? error.message : ''));

const checked = <T>(value: T | CellError): T => (isError(value) ? fail(value.code, value.reason) : (value as T));
const number = (value: Value | undefined, otherwise?: number): number => (value === undefined || (value === null && otherwise !== undefined) ? (otherwise ?? 0) : checked(toNumber(single(value))));
const whole = (value: Value | undefined, otherwise?: number): number => Math.trunc(number(value, otherwise));
const text = (value: Value | undefined): string => {
  const one = value === undefined ? null : single(value);
  return isError(one) ? fail(one.code, one.reason) : toText(one);
};
const truth = (value: Value | undefined, otherwise = false): boolean => (value === undefined || value === null ? otherwise : checked(toBoolean(single(value))));

/** The numbers of the arguments: in a range, texts and blanks are left out; written in the formula, they are read. */
function numbers(args: Value[]): number[] {
  const found: number[] = [];
  for (const arg of args) {
    if (isTable(arg)) {
      for (const row of arg) for (const cell of row) {
        if (isError(cell)) fail(cell.code, cell.reason);
        if (typeof cell === 'number') found.push(cell);
      }
    } else if (arg !== null) found.push(checked(toNumber(arg)));
  }
  return found;
}
const flat = (args: Value[]): Scalar[] => args.flatMap((arg) => (isTable(arg) ? arg.flat() : [arg]));
const sum = (values: number[]): number => {
  // Kahan: a long column of cents adds up to the cent.
  let total = 0;
  let lost = 0;
  for (const value of values) {
    const next = value - lost;
    const now = total + next;
    lost = now - total - next;
    total = now;
  }
  return total;
};
const mean = (values: number[]): number => (values.length ? sum(values) / values.length : fail('#DIV/0!'));
const spread = (values: number[], sample: boolean): number => {
  if (values.length < (sample ? 2 : 1)) fail('#DIV/0!');
  const middle = mean(values);
  return sum(values.map((value) => (value - middle) ** 2)) / (values.length - (sample ? 1 : 0));
};
const real = (value: number): number => (Number.isFinite(value) ? value : fail('#NUM!'));

/** A criterion (`">=10"`, `"<>done"`, `"A*"`, 5) made a test. */
export function criterion(given: Scalar, locale: string): (value: Scalar) => boolean {
  if (typeof given !== 'string') return (value) => (given === null ? value === null || value === '' || value === 0 : typeof value === typeof given && compare(value, given) === 0);
  const [, operator = '', wanted] = /^(<>|<=|>=|=|<|>)?([\s\S]*)$/.exec(given)!;
  const typed = wanted === '' ? null : readTyped(wanted, locale).value;
  if (typeof typed === 'string' || typed === null) {
    const same = pattern(wanted);
    const equal = (value: Scalar) => (wanted === '' ? value === null || value === '' : typeof value === 'string' && same(value));
    if (operator === '<>') return (value) => !equal(value);
    if (operator === '' || operator === '=') return equal;
  }
  const holds = (sign: number) => (operator === '<' ? sign < 0 : operator === '>' ? sign > 0 : operator === '<=' ? sign <= 0 : operator === '>=' ? sign >= 0 : operator === '<>' ? sign !== 0 : sign === 0);
  return (value) => {
    if (isError(value)) return false;
    if (typeof value !== typeof typed) {
      // A number written as a text counts as the number.
      if (operator === '<>') return true;
      return false;
    }
    return holds(compare(value, typed));
  };
}

/** `*` for any text and `?` for a sign, read by hand: a cell must not be able to write a slow expression. */
export function pattern(wanted: string): (value: string) => boolean {
  const signs: Array<string | { any: 'one' | 'many' }> = [];
  for (let at = 0; at < wanted.length; at += 1) {
    if (wanted[at] === '~' && at + 1 < wanted.length) signs.push(wanted[++at].toLowerCase());
    else if (wanted[at] === '*') signs.push({ any: 'many' });
    else if (wanted[at] === '?') signs.push({ any: 'one' });
    else signs.push(wanted[at].toLowerCase());
  }
  return (value) => {
    const given = value.toLowerCase();
    let at = 0;
    let sign = 0;
    let star = -1;
    let from = 0;
    while (at < given.length) {
      const next = signs[sign];
      if (next !== undefined && (typeof next === 'string' ? next === given[at] : next.any === 'one')) {
        at += 1;
        sign += 1;
      } else if (typeof next === 'object' && next.any === 'many') {
        star = sign++;
        from = at;
      } else if (star >= 0) {
        sign = star + 1;
        at = ++from;
      } else return false;
    }
    while (typeof signs[sign] === 'object' && (signs[sign] as { any: string }).any === 'many') sign += 1;
    return sign === signs.length;
  };
}

/** The cells every pair of (range, criterion) keeps, as places in the range. */
function kept(pairs: Value[], locale: string): Array<[number, number]> {
  const tests: Array<[Table, (value: Scalar) => boolean]> = [];
  for (let at = 0; at + 1 < pairs.length; at += 2) tests.push([tableOf(pairs[at]), criterion(single(pairs[at + 1]), locale)]);
  const [first] = tests[0];
  if (tests.some(([range]) => range.length !== first.length || range[0]?.length !== first[0]?.length)) fail('#VALUE!', 'sizes');
  const found: Array<[number, number]> = [];
  first.forEach((row, r) => row.forEach((_, c) => tests.every(([range, holds]) => holds(range[r][c])) && found.push([r, c])));
  return found;
}
const at = (range: Table, places: Array<[number, number]>): number[] => places.map(([r, c]) => range[r]?.[c]).filter((value): value is number => typeof value === 'number');

/** Where a value is in a list: exactly, or the last one not after it in a sorted list. */
function position(wanted: Scalar, list: Scalar[], mode: 'exact' | 'before' | 'after'): number {
  if (isError(wanted)) fail(wanted.code, wanted.reason);
  if (mode === 'exact') {
    const holds = typeof wanted === 'string' ? pattern(wanted) : null;
    return list.findIndex((value) => (holds ? typeof value === 'string' && holds(value) : typeof value === typeof wanted && compare(value, wanted) === 0));
  }
  let found = -1;
  for (let index = 0; index < list.length; index += 1) {
    if (typeof list[index] !== typeof wanted) continue;
    const sign = compare(list[index], wanted);
    if (mode === 'before' ? sign <= 0 : sign >= 0) found = index;
    else break;
  }
  return found;
}

const addMonths = (value: number, months: number, end = false): number => {
  const parts = dateParts(value);
  const last = dateParts(serial(parts.year, parts.month + months + 1, 0));
  return serial(last.year, last.month, end ? last.day : Math.min(parts.day, last.day));
};
const workday = (value: number): boolean => ![0, 6].includes(dateParts(value).weekday);
const holidays = (value: Value | undefined, locale: string): Set<number> => new Set(value === undefined ? [] : flat([value]).map((day) => (typeof day === 'string' ? readTyped(day, locale).value : day)).filter((day): day is number => typeof day === 'number').map(Math.floor));

/** What a payment, a rate and a value over time are to each other. */
const annuity = (rate: number, periods: number, payment: number, present: number, future: number, start: number): number =>
  rate === 0 ? present + payment * periods + future : present * (1 + rate) ** periods + (payment * (1 + rate * start) * ((1 + rate) ** periods - 1)) / rate + future;

/** The rate that brings a function to zero, by bisection where it changes sign. */
function rateOf(holds: (rate: number) => number): number {
  const steps = [-0.99, -0.5, -0.1, -0.01, 0, 0.01, 0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 100];
  for (let step = 0; step + 1 < steps.length; step += 1) {
    let [low, high] = [steps[step], steps[step + 1]];
    const start = holds(low);
    if (start === 0) return low;
    if (!(start * holds(high) <= 0)) continue;
    for (let turn = 0; turn < 200; turn += 1) {
      const middle = (low + high) / 2;
      if (start * holds(middle) <= 0) high = middle;
      else low = middle;
    }
    return (low + high) / 2;
  }
  return fail('#NUM!');
}

const maths = (usage: string, run: (value: number) => number): FunctionSpec => ({ takes: [1, 1], usage, run: ([value]) => real(run(number(value))) });
/** Where something is in a text, counted in characters as LEN and MID count them: an emoji is one. */
const placeOf = (given: string, start: Value | undefined, seek: (given: string, from: number) => number): number => {
  const from = [...given].slice(0, Math.max(0, whole(start, 1) - 1)).join('').length;
  const found = seek(given, from);
  return found < 0 ? fail('#VALUE!', 'notFound') : [...given.slice(0, found)].length + 1;
};
const kind = (usage: string, holds: (value: Scalar) => boolean): FunctionSpec => ({ takes: [1, 1], usage, run: ([value]) => holds(single(value ?? null)) });
const datePart = (usage: string, part: (value: number) => number): FunctionSpec => ({ takes: [1, 1], usage, run: ([value], { locale }) => part(dateValue(value, locale)) });

/** A date given as one, or as a text that says one, read as the book's readers write it. */
function dateValue(value: Value | undefined, locale: string): number {
  const one = value === undefined ? null : single(value);
  if (typeof one === 'string') {
    const read = readTyped(one, locale);
    if (typeof read.value === 'number') return read.value;
  }
  return number(value);
}

const roundTo = (value: number, places: number, how: (value: number) => number): number => {
  const size = shiftPoint(Number(Math.abs(value).toPrecision(15)), places);
  // More places than it has digits: there is nothing to round.
  if (!Number.isFinite(size)) return value;
  return Math.sign(value) * shiftPoint(how(size), -places) + 0;
};
const bySteps = (value: number, step: number, how: (value: number) => number): number => (step === 0 ? 0 : Number((how(Number((value / step).toPrecision(15))) * step).toPrecision(15)));
/** The largest, or with -1 the smallest; of no number at all, zero. */
const most = (values: number[], sign: 1 | -1): number => (values.length ? values.reduce((a, b) => ((b - a) * sign > 0 ? b : a)) : 0);
const divisor = (a: number, b: number): number => (b ? divisor(b, a % b) : Math.abs(a));

export const FUNCTIONS: Record<string, FunctionSpec> = {
  // ---- sums and counts
  SUM: { takes: [1, MANY], usage: 'SUM(value1, [value2, …])', run: (args) => sum(numbers(args)) },
  AVERAGE: { takes: [1, MANY], usage: 'AVERAGE(value1, [value2, …])', run: (args) => mean(numbers(args)) },
  MIN: { takes: [1, MANY], usage: 'MIN(value1, [value2, …])', run: (args) => most(numbers(args), -1) },
  MAX: { takes: [1, MANY], usage: 'MAX(value1, [value2, …])', run: (args) => most(numbers(args), 1) },
  COUNT: { takes: [1, MANY], usage: 'COUNT(value1, [value2, …])', run: (args) => flat(args).filter((value) => typeof value === 'number').length },
  COUNTA: { takes: [1, MANY], usage: 'COUNTA(value1, [value2, …])', run: (args) => flat(args).filter((value) => value !== null).length },
  COUNTBLANK: { takes: [1, 1], usage: 'COUNTBLANK(range)', run: (args) => flat(args).filter((value) => value === null || value === '').length },
  COUNTIF: { takes: [2, 2], usage: 'COUNTIF(range, criterion)', run: (args, { locale }) => kept(args, locale).length },
  COUNTIFS: { takes: [2, MANY], usage: 'COUNTIFS(range1, criterion1, [range2, criterion2, …])', run: (args, { locale }) => kept(args, locale).length },
  SUMIF: { takes: [2, 3], usage: 'SUMIF(range, criterion, [sum_range])', run: ([range, wanted, values], { locale }) => sum(at(tableOf(values ?? range), kept([range, wanted], locale))) },
  SUMIFS: { takes: [3, MANY], usage: 'SUMIFS(sum_range, range1, criterion1, [range2, criterion2, …])', run: ([values, ...pairs], { locale }) => sum(at(tableOf(values), kept(pairs, locale))) },
  AVERAGEIF: { takes: [2, 3], usage: 'AVERAGEIF(range, criterion, [average_range])', run: ([range, wanted, values], { locale }) => mean(at(tableOf(values ?? range), kept([range, wanted], locale))) },
  AVERAGEIFS: { takes: [3, MANY], usage: 'AVERAGEIFS(average_range, range1, criterion1, …)', run: ([values, ...pairs], { locale }) => mean(at(tableOf(values), kept(pairs, locale))) },
  MINIFS: { takes: [3, MANY], usage: 'MINIFS(range, range1, criterion1, …)', run: ([values, ...pairs], { locale }) => at(tableOf(values), kept(pairs, locale)).reduce((a, b) => (a === null || b < a ? b : a), null as number | null) ?? 0 },
  MAXIFS: { takes: [3, MANY], usage: 'MAXIFS(range, range1, criterion1, …)', run: ([values, ...pairs], { locale }) => at(tableOf(values), kept(pairs, locale)).reduce((a, b) => (a === null || b > a ? b : a), null as number | null) ?? 0 },
  PRODUCT: { takes: [1, MANY], usage: 'PRODUCT(value1, [value2, …])', run: (args) => { const found = numbers(args); return found.length ? found.reduce((a, b) => a * b, 1) : 0; } },
  SUMPRODUCT: {
    takes: [1, MANY],
    usage: 'SUMPRODUCT(range1, [range2, …])',
    run: (args) => {
      const tables = args.map(tableOf);
      if (tables.some((table) => table.length !== tables[0].length || table[0].length !== tables[0][0].length)) fail('#VALUE!', 'sizes');
      return sum(tables[0].flatMap((row, r) => row.map((_, c) => tables.reduce((total, table) => { const value = table[r][c]; if (isError(value)) fail(value.code); return total * (typeof value === 'number' ? value : typeof value === 'boolean' && tables.length === 1 ? Number(value) : 0); }, 1))));
    },
  },
  // ---- numbers
  ROUND: { takes: [1, 2], usage: 'ROUND(value, [places])', run: ([value, places]) => roundTo(number(value), whole(places, 0), Math.round) },
  ROUNDUP: { takes: [1, 2], usage: 'ROUNDUP(value, [places])', run: ([value, places]) => roundTo(number(value), whole(places, 0), Math.ceil) },
  ROUNDDOWN: { takes: [1, 2], usage: 'ROUNDDOWN(value, [places])', run: ([value, places]) => roundTo(number(value), whole(places, 0), Math.floor) },
  TRUNC: { takes: [1, 2], usage: 'TRUNC(value, [places])', run: ([value, places]) => roundTo(number(value), whole(places, 0), Math.floor) },
  CEILING: { takes: [1, 2], usage: 'CEILING(value, [factor])', run: ([value, step]) => bySteps(number(value), number(step, 1), Math.ceil) },
  FLOOR: { takes: [1, 2], usage: 'FLOOR(value, [factor])', run: ([value, step]) => bySteps(number(value), number(step, 1), Math.floor) },
  MROUND: { takes: [2, 2], usage: 'MROUND(value, factor)', run: ([value, step]) => bySteps(number(value), number(step), Math.round) },
  INT: maths('INT(value)', Math.floor),
  ABS: maths('ABS(value)', Math.abs),
  SIGN: maths('SIGN(value)', Math.sign),
  SQRT: maths('SQRT(value)', Math.sqrt),
  EXP: maths('EXP(exponent)', Math.exp),
  LN: maths('LN(value)', Math.log),
  LOG10: maths('LOG10(value)', Math.log10),
  LOG: { takes: [1, 2], usage: 'LOG(value, [base])', run: ([value, base]) => real(Number((Math.log(number(value)) / Math.log(number(base, 10))).toPrecision(15))) },
  POWER: { takes: [2, 2], usage: 'POWER(base, exponent)', run: ([base, power]) => real(number(base) ** number(power)) },
  MOD: { takes: [2, 2], usage: 'MOD(dividend, divisor)', run: ([value, by]) => { const step = number(by); return step === 0 ? fail('#DIV/0!') : Number((number(value) - step * Math.floor(number(value) / step)).toPrecision(15)); } },
  QUOTIENT: { takes: [2, 2], usage: 'QUOTIENT(dividend, divisor)', run: ([value, by]) => (number(by) === 0 ? fail('#DIV/0!') : Math.trunc(number(value) / number(by))) },
  PI: { takes: [0, 0], usage: 'PI()', run: () => Math.PI },
  SIN: maths('SIN(angle)', Math.sin),
  COS: maths('COS(angle)', Math.cos),
  TAN: maths('TAN(angle)', Math.tan),
  ASIN: maths('ASIN(value)', Math.asin),
  ACOS: maths('ACOS(value)', Math.acos),
  ATAN: maths('ATAN(value)', Math.atan),
  ATAN2: { takes: [2, 2], usage: 'ATAN2(x, y)', run: ([x, y]) => Math.atan2(number(y), number(x)) },
  RADIANS: maths('RADIANS(angle)', (value) => (value * Math.PI) / 180),
  DEGREES: maths('DEGREES(angle)', (value) => (value * 180) / Math.PI),
  FACT: maths('FACT(value)', (value) => { let total = 1; for (let step = 2; step <= Math.min(171, Math.trunc(value)); step += 1) total *= step; return value < 0 ? NaN : total; }),
  GCD: { takes: [1, MANY], usage: 'GCD(value1, [value2, …])', run: (args) => numbers(args).map(Math.trunc).reduce(divisor, 0) },
  LCM: { takes: [1, MANY], usage: 'LCM(value1, [value2, …])', run: (args) => numbers(args).map(Math.trunc).reduce((a, b) => (a && b ? Math.abs(a * b) / divisor(a, b) : 0), 1) },
  EVEN: maths('EVEN(value)', (value) => Math.sign(value) * Math.ceil(Math.abs(value) / 2) * 2),
  ODD: maths('ODD(value)', (value) => (value === 0 ? 1 : Math.sign(value) * (Math.ceil((Math.abs(value) - 1) / 2) * 2 + 1))),
  RAND: { takes: [0, 0], usage: 'RAND()', run: (_, { random }) => random() },
  RANDBETWEEN: { takes: [2, 2], usage: 'RANDBETWEEN(low, high)', run: ([low, high], { random }) => { const [from, to] = [Math.ceil(number(low)), Math.floor(number(high))]; return from > to ? fail('#NUM!') : from + Math.floor(random() * (to - from + 1)); } },
  // ---- statistics
  MEDIAN: { takes: [1, MANY], usage: 'MEDIAN(value1, [value2, …])', run: (args) => share(numbers(args), 0.5) },
  MODE: { takes: [1, MANY], usage: 'MODE(value1, [value2, …])', run: (args) => { const seen = new Map<number, number>(); for (const value of numbers(args)) seen.set(value, (seen.get(value) ?? 0) + 1); const times = most([...seen.values()], 1); return times < 2 ? fail('#N/A') : [...seen].find(([, count]) => count === times)![0]; } },
  STDEV: { takes: [1, MANY], usage: 'STDEV(value1, [value2, …])', run: (args) => Math.sqrt(spread(numbers(args), true)) },
  STDEVP: { takes: [1, MANY], usage: 'STDEVP(value1, [value2, …])', run: (args) => Math.sqrt(spread(numbers(args), false)) },
  VAR: { takes: [1, MANY], usage: 'VAR(value1, [value2, …])', run: (args) => spread(numbers(args), true) },
  VARP: { takes: [1, MANY], usage: 'VARP(value1, [value2, …])', run: (args) => spread(numbers(args), false) },
  LARGE: { takes: [2, 2], usage: 'LARGE(range, n)', run: ([range, rank]) => numbers([range]).sort((a, b) => b - a)[whole(rank) - 1] ?? fail('#NUM!') },
  SMALL: { takes: [2, 2], usage: 'SMALL(range, n)', run: ([range, rank]) => numbers([range]).sort((a, b) => a - b)[whole(rank) - 1] ?? fail('#NUM!') },
  RANK: { takes: [2, 3], usage: 'RANK(value, range, [ascending])', run: ([value, range, up]) => { const wanted = number(value); const all = numbers([range]); return all.includes(wanted) ? all.filter((other) => (truth(up) ? other < wanted : other > wanted)).length + 1 : fail('#N/A'); } },
  PERCENTILE: { takes: [2, 2], usage: 'PERCENTILE(range, percentile)', run: ([range, part]) => share(numbers([range]), number(part)) },
  QUARTILE: { takes: [2, 2], usage: 'QUARTILE(range, quartile)', run: ([range, part]) => share(numbers([range]), whole(part) / 4) },
  CORREL: {
    takes: [2, 2],
    usage: 'CORREL(range1, range2)',
    run: ([a, b]) => {
      const [x, y] = [flat([a]), flat([b])];
      const pairs = x.map((value, index) => [value, y[index]]).filter((pair): pair is [number, number] => pair.every((value) => typeof value === 'number'));
      const [mx, my] = [mean(pairs.map(([value]) => value)), mean(pairs.map(([, value]) => value))];
      const below = Math.sqrt(sum(pairs.map(([value]) => (value - mx) ** 2)) * sum(pairs.map(([, value]) => (value - my) ** 2)));
      return below === 0 ? fail('#DIV/0!') : sum(pairs.map(([left, right]) => (left - mx) * (right - my))) / below;
    },
  },
  // ---- logic
  AND: { takes: [1, MANY], usage: 'AND(value1, [value2, …])', run: (args) => flat(args).filter((value) => value !== null).every((value) => truth(value)) },
  OR: { takes: [1, MANY], usage: 'OR(value1, [value2, …])', run: (args) => flat(args).filter((value) => value !== null).some((value) => truth(value)) },
  XOR: { takes: [1, MANY], usage: 'XOR(value1, [value2, …])', run: (args) => flat(args).filter((value) => value !== null && truth(value)).length % 2 === 1 },
  NOT: { takes: [1, 1], usage: 'NOT(value)', run: ([value]) => !truth(value) },
  TRUE: { takes: [0, 0], usage: 'TRUE()', run: () => true },
  FALSE: { takes: [0, 0], usage: 'FALSE()', run: () => false },
  NA: { takes: [0, 0], usage: 'NA()', run: () => new CellError('#N/A') },
  ISBLANK: kind('ISBLANK(value)', (value) => value === null),
  ISNUMBER: kind('ISNUMBER(value)', (value) => typeof value === 'number'),
  ISTEXT: kind('ISTEXT(value)', (value) => typeof value === 'string'),
  ISLOGICAL: kind('ISLOGICAL(value)', (value) => typeof value === 'boolean'),
  ISERROR: kind('ISERROR(value)', isError),
  ISNA: kind('ISNA(value)', (value) => isError(value) && value.code === '#N/A'),
  ISEVEN: { takes: [1, 1], usage: 'ISEVEN(value)', run: ([value]) => whole(value) % 2 === 0 },
  ISODD: { takes: [1, 1], usage: 'ISODD(value)', run: ([value]) => whole(value) % 2 !== 0 },
  // ---- text
  CONCATENATE: { takes: [1, MANY], usage: 'CONCATENATE(text1, [text2, …])', run: (args) => flat(args).map((value) => text(value)).join('') },
  TEXTJOIN: { takes: [3, MANY], usage: 'TEXTJOIN(delimiter, ignore_empty, text1, [text2, …])', run: ([mark, skip, ...args]) => flat(args).map((value) => text(value)).filter((value) => !truth(skip) || value !== '').join(text(mark)) },
  JOIN: { takes: [2, MANY], usage: 'JOIN(delimiter, value1, [value2, …])', run: ([mark, ...args]) => flat(args).map((value) => text(value)).join(text(mark)) },
  SPLIT: { takes: [2, 2], usage: 'SPLIT(text, delimiter)', spreads: true, run: ([value, mark], { locale }) => { const by = text(mark); return by === '' ? fail('#VALUE!') : [text(value).split(by).filter((part) => part !== '').map((part) => readTyped(part, locale).value)]; } },
  LEFT: { takes: [1, 2], usage: 'LEFT(text, [length])', run: ([value, length]) => [...text(value)].slice(0, Math.max(0, whole(length, 1))).join('') },
  RIGHT: { takes: [1, 2], usage: 'RIGHT(text, [length])', run: ([value, length]) => { const size = Math.max(0, whole(length, 1)); return size ? [...text(value)].slice(-size).join('') : ''; } },
  MID: { takes: [3, 3], usage: 'MID(text, start, length)', run: ([value, start, length]) => { const from = whole(start) - 1; return from < 0 ? fail('#NUM!') : [...text(value)].slice(from, from + Math.max(0, whole(length))).join(''); } },
  LEN: { takes: [1, 1], usage: 'LEN(text)', run: ([value]) => [...text(value)].length },
  UPPER: { takes: [1, 1], usage: 'UPPER(text)', run: ([value]) => text(value).toUpperCase() },
  LOWER: { takes: [1, 1], usage: 'LOWER(text)', run: ([value]) => text(value).toLowerCase() },
  PROPER: { takes: [1, 1], usage: 'PROPER(text)', run: ([value]) => text(value).toLowerCase().replace(/(^|[^\p{L}])(\p{L})/gu, (_, before, letter) => before + letter.toUpperCase()) },
  TRIM: { takes: [1, 1], usage: 'TRIM(text)', run: ([value]) => text(value).trim().replace(/\s+/g, ' ') },
  SUBSTITUTE: { takes: [3, 4], usage: 'SUBSTITUTE(text, search, replacement, [occurrence])', run: ([value, from, to, only]) => { const search = text(from); if (!search) return text(value); if (only === undefined) return text(value).split(search).join(text(to)); let seen = 0; const wanted = whole(only); return text(value).split(search).reduce((all, part) => all + (++seen === wanted ? text(to) : search) + part); } },
  REPLACE: { takes: [4, 4], usage: 'REPLACE(text, start, length, replacement)', run: ([value, start, length, to]) => { const given = [...text(value)]; const from = Math.max(0, whole(start) - 1); return given.slice(0, from).join('') + text(to) + given.slice(from + Math.max(0, whole(length))).join(''); } },
  FIND: { takes: [2, 3], usage: 'FIND(search, text, [start])', run: ([wanted, value, start]) => placeOf(text(value), start, (given, from) => given.indexOf(text(wanted), from)) },
  SEARCH: { takes: [2, 3], usage: 'SEARCH(search, text, [start])', run: ([wanted, value, start]) => placeOf(text(value), start, (given, from) => { const seek = finder(text(wanted)); seek.lastIndex = from; return seek.exec(given)?.index ?? -1; }) },
  REPT: { takes: [2, 2], usage: 'REPT(text, times)', run: ([value, times]) => { const size = whole(times); return size < 0 || size * text(value).length > 32767 ? fail('#VALUE!') : text(value).repeat(size); } },
  EXACT: { takes: [2, 2], usage: 'EXACT(text1, text2)', run: ([a, b]) => text(a) === text(b) },
  CHAR: { takes: [1, 1], usage: 'CHAR(number)', run: ([value]) => { const code = whole(value); return code < 1 || code > 0x10ffff ? fail('#NUM!') : String.fromCodePoint(code); } },
  CODE: { takes: [1, 1], usage: 'CODE(text)', run: ([value]) => text(value).codePointAt(0) ?? fail('#VALUE!') },
  VALUE: { takes: [1, 1], usage: 'VALUE(text)', run: ([value], { locale }) => { const read = readTyped(text(value), locale).value; return typeof read === 'number' ? read : fail('#VALUE!', 'number'); } },
  TEXT: { takes: [2, 2], usage: 'TEXT(number, format)', run: ([value, format], { locale }) => display(single(value), text(format), locale) },
  T: { takes: [1, 1], usage: 'T(value)', run: ([value]) => (typeof single(value) === 'string' ? single(value) : '') },
  N: { takes: [1, 1], usage: 'N(value)', run: ([value]) => { const one = single(value); return typeof one === 'number' ? one : typeof one === 'boolean' ? Number(one) : 0; } },
  // ---- dates
  TODAY: { takes: [0, 0], usage: 'TODAY()', run: (_, { now }) => Math.floor(nowSerial(now)) },
  NOW: { takes: [0, 0], usage: 'NOW()', run: (_, { now }) => nowSerial(now) },
  DATE: { takes: [3, 3], usage: 'DATE(year, month, day)', run: ([year, month, day]) => serial(whole(year), whole(month), whole(day)) },
  TIME: { takes: [3, 3], usage: 'TIME(hour, minute, second)', run: ([hours, minutes, seconds]) => serial(1899, 12, 30, whole(hours), whole(minutes), whole(seconds)) % 1 },
  DATEVALUE: { takes: [1, 1], usage: 'DATEVALUE(text)', run: ([value], { locale }) => Math.floor(dateValue(value, locale)) },
  YEAR: datePart('YEAR(date)', (value) => dateParts(value).year),
  MONTH: datePart('MONTH(date)', (value) => dateParts(value).month),
  DAY: datePart('DAY(date)', (value) => dateParts(value).day),
  HOUR: datePart('HOUR(time)', (value) => dateParts(value).hours),
  MINUTE: datePart('MINUTE(time)', (value) => dateParts(value).minutes),
  SECOND: datePart('SECOND(time)', (value) => dateParts(value).seconds),
  WEEKDAY: { takes: [1, 2], usage: 'WEEKDAY(date, [type])', run: ([value, type], { locale }) => { const day = dateParts(dateValue(value, locale)).weekday; const kindOf = whole(type, 1); return kindOf === 2 ? day || 7 : kindOf === 3 ? (day + 6) % 7 : day + 1; } },
  ISOWEEKNUM: datePart('ISOWEEKNUM(date)', isoWeek),
  WEEKNUM: { takes: [1, 2], usage: 'WEEKNUM(date, [type])', run: ([value, type], { locale }) => { const day = Math.floor(dateValue(value, locale)); if (whole(type, 1) === 21) return isoWeek(day); const first = serial(dateParts(day).year, 1, 1); const shift = whole(type, 1) === 2 ? (dateParts(first).weekday + 6) % 7 : dateParts(first).weekday; return Math.floor((day - first + shift) / 7) + 1; } },
  EDATE: { takes: [2, 2], usage: 'EDATE(start_date, months)', run: ([value, months], { locale }) => addMonths(dateValue(value, locale), whole(months)) },
  EOMONTH: { takes: [2, 2], usage: 'EOMONTH(start_date, months)', run: ([value, months], { locale }) => addMonths(dateValue(value, locale), whole(months), true) },
  DAYS: { takes: [2, 2], usage: 'DAYS(end_date, start_date)', run: ([end, start], { locale }) => Math.floor(dateValue(end, locale)) - Math.floor(dateValue(start, locale)) },
  DATEDIF: {
    takes: [3, 3],
    usage: 'DATEDIF(start_date, end_date, unit)',
    run: ([start, end, unit], { locale }) => {
      const [from, to] = [Math.floor(dateValue(start, locale)), Math.floor(dateValue(end, locale))];
      if (from > to) fail('#NUM!');
      const [a, b] = [dateParts(from), dateParts(to)];
      const months = (b.year - a.year) * 12 + b.month - a.month - (b.day < a.day ? 1 : 0);
      switch (text(unit).toUpperCase()) {
        case 'D': return to - from;
        case 'M': return months;
        case 'Y': return Math.floor(months / 12);
        case 'YM': return months % 12;
        case 'MD': return to - addMonths(from, months);
        case 'YD': return to - addMonths(from, Math.floor(months / 12) * 12);
        default: return fail('#NUM!');
      }
    },
  },
  NETWORKDAYS: { takes: [2, 3], usage: 'NETWORKDAYS(start_date, end_date, [holidays])', run: ([start, end, off], { locale }) => { const [from, to] = [Math.floor(dateValue(start, locale)), Math.floor(dateValue(end, locale))]; if (Math.abs(to - from) > 200000) fail('#NUM!'); const free = holidays(off, locale); let days = 0; for (let day = Math.min(from, to); day <= Math.max(from, to); day += 1) if (workday(day) && !free.has(day)) days += 1; return from <= to ? days : -days; } },
  WORKDAY: { takes: [2, 3], usage: 'WORKDAY(start_date, days, [holidays])', run: ([start, count, off], { locale }) => { let day = Math.floor(dateValue(start, locale)); let left = Math.abs(whole(count)); if (left > 100000) fail('#NUM!'); const step = whole(count) < 0 ? -1 : 1; const free = holidays(off, locale); while (left > 0) { day += step; if (workday(day) && !free.has(day)) left -= 1; } return day; } },
  // ---- lookups
  VLOOKUP: { takes: [3, 4], usage: 'VLOOKUP(search_key, range, index, [is_sorted])', run: ([wanted, range, index, sorted]) => { const table = tableOf(range); const column = whole(index) - 1; if (column < 0 || column >= (table[0]?.length ?? 0)) fail('#REF!'); const row = position(single(wanted), table.map((line) => line[0]), truth(sorted, true) ? 'before' : 'exact'); return row < 0 ? fail('#N/A', 'notFound') : table[row][column]; } },
  HLOOKUP: { takes: [3, 4], usage: 'HLOOKUP(search_key, range, index, [is_sorted])', run: ([wanted, range, index, sorted]) => { const table = tableOf(range); const row = whole(index) - 1; if (row < 0 || row >= table.length) fail('#REF!'); const column = position(single(wanted), table[0], truth(sorted, true) ? 'before' : 'exact'); return column < 0 ? fail('#N/A', 'notFound') : table[row][column]; } },
  XLOOKUP: {
    takes: [3, 5],
    usage: 'XLOOKUP(search_key, lookup_range, result_range, [missing_value], [match_mode])',
    spreads: true,
    run: ([wanted, range, results, missing, mode]) => {
      const lookup = tableOf(range);
      const down = lookup.length > 1 || lookup[0].length === 1;
      const list = down ? lookup.map((row) => row[0]) : lookup[0];
      const result = tableOf(results);
      const how = whole(mode, 0);
      let found = position(single(wanted), list, 'exact');
      if (found < 0 && how !== 0 && how !== 2) {
        // The nearest one: the largest below, or the smallest above.
        list.forEach((value, index) => {
          if (typeof value !== typeof single(wanted)) return;
          const sign = compare(value, single(wanted));
          if ((how < 0 ? sign < 0 : sign > 0) && (found < 0 || (how < 0 ? compare(value, list[found]) > 0 : compare(value, list[found]) < 0))) found = index;
        });
      }
      if (found < 0) return missing === undefined || missing === null ? fail('#N/A', 'notFound') : single(missing);
      return down ? (result[found] ? [result[found]] : fail('#REF!')) : result.map((row) => [row[found] ?? null]);
    },
  },
  MATCH: { takes: [2, 3], usage: 'MATCH(search_key, range, [search_type])', run: ([wanted, range, type]) => { const how = whole(type, 1); const found = position(single(wanted), flat([range]), how === 0 ? 'exact' : how > 0 ? 'before' : 'after'); return found < 0 ? fail('#N/A', 'notFound') : found + 1; } },
  INDEX: { takes: [1, 3], usage: 'INDEX(range, [row], [column])', spreads: true, run: ([range, row, column]) => { const table = tableOf(range); let [r, c] = [whole(row, 0), whole(column, 0)]; if (table.length === 1 && column === undefined) [r, c] = [1, r]; if (r < 0 || c < 0 || r > table.length || c > table[0].length) fail('#REF!'); const rows = r ? [table[r - 1]] : table; return c ? rows.map((line) => [line[c - 1]]) : rows; } },
  LOOKUP: { takes: [2, 3], usage: 'LOOKUP(search_key, search_range, [result_range])', run: ([wanted, range, results]) => { const table = tableOf(range); const list = table[0].length > 1 && table.length === 1 ? table[0] : table.map((row) => row[0]); const found = position(single(wanted), list, 'before'); if (found < 0) fail('#N/A', 'notFound'); return results === undefined ? (table.length === 1 ? table[0][found] : table[found][table[0].length - 1]) : (flat([results])[found] ?? null); } },
  ROWS: { takes: [1, 1], usage: 'ROWS(range)', run: ([range]) => tableOf(range).length },
  COLUMNS: { takes: [1, 1], usage: 'COLUMNS(range)', run: ([range]) => tableOf(range)[0]?.length ?? 0 },
  TRANSPOSE: { takes: [1, 1], usage: 'TRANSPOSE(range)', spreads: true, run: ([range]) => { const table = tableOf(range); return (table[0] ?? []).map((_, column) => table.map((row) => row[column])); } },
  UNIQUE: { takes: [1, 1], usage: 'UNIQUE(range)', spreads: true, run: ([range]) => { const seen = new Set<string>(); return tableOf(range).filter((row) => { const key = JSON.stringify(row.map((value) => (isError(value) ? value.code : value))); return seen.has(key) ? false : seen.add(key); }); } },
  SORT: { takes: [1, 3], usage: 'SORT(range, [sort_column], [ascending])', spreads: true, run: ([range, column, up]) => { const by = whole(column, 1) - 1; const sign = truth(up, true) ? 1 : -1; return tableOf(range).map((row, index) => ({ row, index })).sort((a, b) => sort(a.row[by] ?? null, b.row[by] ?? null, sign) || a.index - b.index).map(({ row }) => row); } },
  FILTER: { takes: [2, MANY], usage: 'FILTER(range, condition1, [condition2, …])', spreads: true, run: ([range, ...conditions]) => { const tests = conditions.map(tableOf); const table = tableOf(range); const holds = (index: number) => tests.every((test) => { const value = (test.length > 1 || table.length === 1 ? test[index]?.[0] : test[0]?.[index]) ?? null; return !isError(value) && toBoolean(value) === true; }); const rows = table.filter((_, index) => holds(index)); return rows.length ? rows : fail('#N/A', 'notFound'); } },
  SEQUENCE: { takes: [1, 4], usage: 'SEQUENCE(rows, [columns], [start], [step])', spreads: true, run: ([rows, columns, start, step]) => { const [r, c] = [whole(rows), whole(columns, 1)]; if (r < 1 || c < 1 || r * c > 100000) fail('#NUM!'); return Array.from({ length: r }, (_, row) => Array.from({ length: c }, (__, column) => number(start, 1) + (row * c + column) * number(step, 1))); } },
  // ---- money
  PMT: { takes: [3, 5], usage: 'PMT(rate, periods, present_value, [future_value], [at_start])', run: ([rate, periods, present, future, start]) => { const [r, n, pv, fv, type] = [number(rate), number(periods), number(present), number(future, 0), number(start, 0)]; return n === 0 ? fail('#NUM!') : r === 0 ? -(pv + fv) / n : real((-(pv * (1 + r) ** n + fv) * r) / ((1 + r * type) * ((1 + r) ** n - 1))); } },
  PV: { takes: [3, 5], usage: 'PV(rate, periods, payment, [future_value], [at_start])', run: ([rate, periods, payment, future, start]) => { const [r, n, p, fv, type] = [number(rate), number(periods), number(payment), number(future, 0), number(start, 0)]; return real(-(annuity(r, n, p, 0, fv, type) / (1 + r) ** n)); } },
  FV: { takes: [3, 5], usage: 'FV(rate, periods, payment, [present_value], [at_start])', run: ([rate, periods, payment, present, start]) => real(-annuity(number(rate), number(periods), number(payment), number(present, 0), 0, number(start, 0))) },
  NPER: { takes: [3, 5], usage: 'NPER(rate, payment, present_value, [future_value], [at_start])', run: ([rate, payment, present, future, start]) => { const [r, p, pv, fv, type] = [number(rate), number(payment), number(present), number(future, 0), number(start, 0)]; if (r === 0) return p === 0 ? fail('#NUM!') : -(pv + fv) / p; const due = (p * (1 + r * type)) / r; return real(Math.log((due - fv) / (due + pv)) / Math.log(1 + r)); } },
  RATE: { takes: [3, 5], usage: 'RATE(periods, payment, present_value, [future_value], [at_start])', run: ([periods, payment, present, future, start]) => rateOf((rate) => annuity(rate, number(periods), number(payment), number(present), number(future, 0), number(start, 0))) },
  NPV: { takes: [2, MANY], usage: 'NPV(discount, cashflow1, [cashflow2, …])', run: ([rate, ...flows]) => sum(numbers(flows).map((flow, index) => flow / (1 + number(rate)) ** (index + 1))) },
  IRR: { takes: [1, 2], usage: 'IRR(cashflows, [guess])', run: ([flows]) => { const all = numbers([flows]); if (!all.some((flow) => flow > 0) || !all.some((flow) => flow < 0)) fail('#NUM!'); return rateOf((rate) => sum(all.map((flow, index) => flow / (1 + rate) ** index))); } },
};
FUNCTIONS.CONCAT = { ...FUNCTIONS.CONCATENATE, usage: 'CONCAT(text1, [text2, …])' };

/** Blanks stay last, whichever way the rest is sorted. */
export function sort(a: Scalar, b: Scalar, sign: number): number {
  const [none, no] = [a === null || a === '', b === null || b === ''];
  return none || no ? Number(none) - Number(no) : compare(a, b) * sign;
}

function share(values: number[], part: number): number {
  if (!values.length || part < 0 || part > 1) fail('#NUM!');
  const sorted = values.slice().sort((a, b) => a - b);
  const place = (sorted.length - 1) * part;
  const low = Math.floor(place);
  return sorted[low] + (place - low) * ((sorted[low + 1] ?? sorted[low]) - sorted[low]);
}

function isoWeek(value: number): number {
  // The week is of the year its Thursday is in.
  const day = Math.floor(value);
  const thursday = day - ((dateParts(day).weekday + 6) % 7) + 3;
  return Math.floor((thursday - serial(dateParts(thursday).year, 1, 1)) / 7) + 1;
}

/** Worked out by `calc.ts`; here for the help and the list of names. */
export const SPECIAL: Record<string, { usage: string; takes: [number, number]; spreads?: boolean }> = {
  IF: { usage: 'IF(condition, value_if_true, [value_if_false])', takes: [2, 3] },
  IFS: { usage: 'IFS(condition1, value1, [condition2, value2, …])', takes: [2, MANY] },
  SWITCH: { usage: 'SWITCH(expression, case1, value1, [default or case2, value2, …])', takes: [3, MANY] },
  IFERROR: { usage: 'IFERROR(value, [value_if_error])', takes: [1, 2] },
  IFNA: { usage: 'IFNA(value, value_if_na)', takes: [2, 2] },
  CHOOSE: { usage: 'CHOOSE(index, choice1, [choice2, …])', takes: [2, MANY] },
  ROW: { usage: 'ROW([cell])', takes: [0, 1] },
  COLUMN: { usage: 'COLUMN([cell])', takes: [0, 1] },
  INDIRECT: { usage: 'INDIRECT(cell_as_text)', takes: [1, 1], spreads: true },
  OFFSET: { usage: 'OFFSET(cell, rows, columns, [height], [width])', takes: [3, 5], spreads: true },
  ISFORMULA: { usage: 'ISFORMULA(cell)', takes: [1, 1] },
};

/** The same functions by their French names. */
export const FRENCH: Record<string, string> = {
  SOMME: 'SUM', MOYENNE: 'AVERAGE', NB: 'COUNT', NBVAL: 'COUNTA', 'NB.VIDE': 'COUNTBLANK', 'NB.SI': 'COUNTIF', 'NB.SI.ENS': 'COUNTIFS', 'SOMME.SI': 'SUMIF', 'SOMME.SI.ENS': 'SUMIFS', 'MOYENNE.SI': 'AVERAGEIF', 'MOYENNE.SI.ENS': 'AVERAGEIFS', PRODUIT: 'PRODUCT', SOMMEPROD: 'SUMPRODUCT',
  ARRONDI: 'ROUND', 'ARRONDI.SUP': 'ROUNDUP', 'ARRONDI.INF': 'ROUNDDOWN', TRONQUE: 'TRUNC', PLAFOND: 'CEILING', PLANCHER: 'FLOOR', ENT: 'INT', SIGNE: 'SIGN', RACINE: 'SQRT', PUISSANCE: 'POWER', ALEA: 'RAND', 'ALEA.ENTRE.BORNES': 'RANDBETWEEN',
  MEDIANE: 'MEDIAN', ECARTYPE: 'STDEV', ECARTYPEP: 'STDEVP', 'GRANDE.VALEUR': 'LARGE', 'PETITE.VALEUR': 'SMALL', RANG: 'RANK', CENTILE: 'PERCENTILE',
  SI: 'IF', 'SI.CONDITIONS': 'IFS', 'SI.MULTIPLE': 'SWITCH', SIERREUR: 'IFERROR', 'SI.NON.DISP': 'IFNA', ET: 'AND', OU: 'OR', NON: 'NOT', ESTVIDE: 'ISBLANK', ESTNUM: 'ISNUMBER', ESTTEXTE: 'ISTEXT', ESTERREUR: 'ISERROR', ESTNA: 'ISNA',
  CONCATENER: 'CONCATENATE', 'JOINDRE.TEXTE': 'TEXTJOIN', GAUCHE: 'LEFT', DROITE: 'RIGHT', STXT: 'MID', NBCAR: 'LEN', MAJUSCULE: 'UPPER', MINUSCULE: 'LOWER', NOMPROPRE: 'PROPER', SUPPRESPACE: 'TRIM', SUBSTITUE: 'SUBSTITUTE', REMPLACER: 'REPLACE', TROUVE: 'FIND', CHERCHE: 'SEARCH', CNUM: 'VALUE', TEXTE: 'TEXT',
  AUJOURDHUI: 'TODAY', MAINTENANT: 'NOW', DATEVAL: 'DATEVALUE', ANNEE: 'YEAR', MOIS: 'MONTH', JOUR: 'DAY', HEURE: 'HOUR', JOURSEM: 'WEEKDAY', 'NO.SEMAINE': 'WEEKNUM', 'MOIS.DECALER': 'EDATE', 'FIN.MOIS': 'EOMONTH', JOURS: 'DAYS', 'NB.JOURS.OUVRES': 'NETWORKDAYS', 'SERIE.JOUR.OUVRE': 'WORKDAY',
  RECHERCHEV: 'VLOOKUP', RECHERCHEH: 'HLOOKUP', RECHERCHEX: 'XLOOKUP', EQUIV: 'MATCH', RECHERCHE: 'LOOKUP', CHOISIR: 'CHOOSE', LIGNE: 'ROW', COLONNE: 'COLUMN', LIGNES: 'ROWS', COLONNES: 'COLUMNS', DECALER: 'OFFSET', TRIER: 'SORT', FILTRE: 'FILTER',
  VPM: 'PMT', VA: 'PV', VC: 'FV', NPM: 'NPER', TAUX: 'RATE', VAN: 'NPV', TRI: 'IRR',
};

export const functionName = (name: string): string => FRENCH[name] ?? FRENCH[name.normalize('NFD').replace(/[\u0300-\u036f]/g, '')] ?? name;
export const allFunctions = (): string[] => [...Object.keys(FUNCTIONS), ...Object.keys(SPECIAL)].sort();
export { AUTO };
