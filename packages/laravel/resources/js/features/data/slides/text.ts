/**
 * The text of an element: paragraphs of runs, each run with its look. A place in
 * it is a paragraph and how many characters into it. No page here.
 */

export interface TextLook {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  /** `#rrggbb`, or a colour of the theme by its name. */
  color?: string;
  /** In pixels of the slide. */
  size?: number;
  font?: string;
  link?: string;
}
export interface Run extends TextLook {
  text: string;
}
export type Align = 'left' | 'center' | 'right' | 'justify';
export interface Paragraph {
  runs: Run[];
  align?: Align;
  list?: 'bullet' | 'number';
  /** How far in, from 0. */
  level?: number;
}
export type Text = Paragraph[];
export interface Spot {
  p: number;
  o: number;
}
export type LookChange = { [K in keyof TextLook]?: TextLook[K] | null };
export type ParagraphChange = { align?: Align | null; list?: Paragraph['list'] | null; level?: number | null };

export const DEEPEST = 4;
const LOOKS = ['bold', 'italic', 'underline', 'strike', 'color', 'size', 'font', 'link'] as const;

export const lookOf = (run: TextLook): TextLook => {
  const look: Record<string, unknown> = {};
  // `false` is said for a word that does not follow its box: plain in a bold title.
  for (const name of LOOKS) if (run[name] !== undefined && run[name] !== null) look[name] = run[name];
  return look as TextLook;
};
const same = (a: TextLook, b: TextLook): boolean => LOOKS.every((name) => (a[name] ?? undefined) === (b[name] ?? undefined));
export const over = (look: TextLook, change: LookChange): TextLook => lookOf({ ...look, ...change } as TextLook);

export const paragraphText = (paragraph: Paragraph): string => paragraph.runs.map((run) => run.text).join('');
export const plainText = (text: Text): string => text.map(paragraphText).join('\n');
export const lengthOf = (paragraph: Paragraph): number => paragraphText(paragraph).length;
export const isBlank = (text: Text | undefined): boolean => !text || text.every((paragraph) => lengthOf(paragraph) === 0);
export const endOf = (text: Text): Spot => ({ p: text.length - 1, o: lengthOf(text[text.length - 1]) });
export const inOrder = (a: Spot, b: Spot): [Spot, Spot] => (a.p < b.p || (a.p === b.p && a.o <= b.o) ? [a, b] : [b, a]);

/** Neighbours of one look made one, empty ones gone; an empty paragraph keeps a look for what comes. */
function tidy(runs: Run[]): Run[] {
  const kept: Run[] = [];
  for (const run of runs) {
    if (!run.text) continue;
    const last = kept[kept.length - 1];
    if (last && same(last, run)) kept[kept.length - 1] = { ...last, text: last.text + run.text };
    else kept.push(run);
  }
  return kept.length ? kept : [{ ...lookOf(runs[0] ?? {}), text: '' }];
}
function part(runs: Run[], from: number, to: number): Run[] {
  const kept: Run[] = [];
  let at = 0;
  for (const run of runs) {
    const [start, end] = [Math.max(from - at, 0), Math.min(to - at, run.text.length)];
    if (end > start || (!run.text && at >= from && at <= to)) kept.push({ ...run, text: run.text.slice(start, end) });
    at += run.text.length;
  }
  return kept.length ? kept : [{ ...lookOf(runs[runs.length - 1] ?? {}), text: '' }];
}

/** The look of what is typed at a place: that of the character before it. */
export function lookAt(text: Text, { p, o }: Spot): TextLook {
  const { runs } = text[p];
  let at = 0;
  for (const run of runs) {
    at += run.text.length;
    if (at >= o && (o > 0 || run === runs[0])) return lookOf(run);
  }
  return lookOf(runs[runs.length - 1] ?? {});
}

/** The text of a range, on its own. */
export function slice(text: Text, from: Spot, to: Spot): Text {
  return text.slice(from.p, to.p + 1).map((paragraph, at) => ({ ...paragraph, runs: tidy(part(paragraph.runs, at === 0 ? from.o : 0, from.p + at === to.p ? to.o : Infinity)) }));
}
export function cut(text: Text, from: Spot, to: Spot): Text {
  const [first, last] = [text[from.p], text[to.p]];
  const joined = { ...first, runs: tidy([...part(first.runs, 0, from.o), ...part(last.runs, to.o, Infinity)]) };
  return [...text.slice(0, from.p), joined, ...text.slice(to.p + 1)];
}
/** Another text put in at a place; answers it and where it ends. */
export function insert(text: Text, at: Spot, added: Text): { text: Text; end: Spot } {
  const paragraph = text[at.p];
  const [before, after] = [part(paragraph.runs, 0, at.o), part(paragraph.runs, at.o, Infinity)];
  if (added.length === 1) {
    const runs = tidy([...before, ...added[0].runs, ...after]);
    return { text: [...text.slice(0, at.p), { ...paragraph, runs }, ...text.slice(at.p + 1)], end: { p: at.p, o: at.o + lengthOf(added[0]) } };
  }
  const last = added[added.length - 1];
  const start = at.o === 0 ? { ...paragraph, ...added[0] } : paragraph;
  return {
    text: [...text.slice(0, at.p), { ...start, runs: tidy([...before, ...added[0].runs]) }, ...added.slice(1, -1), { ...paragraph, ...last, runs: tidy([...last.runs, ...after]) }, ...text.slice(at.p + 1)],
    end: { p: at.p + added.length - 1, o: lengthOf(last) },
  };
}
/** Words put in with a look; each of their lines is a paragraph as the one they go in. */
export function type(text: Text, at: Spot, words: string, look: TextLook): { text: Text; end: Spot } {
  const { align, list, level } = text[at.p];
  const as = { ...(align && { align }), ...(list && { list }), ...(level && { level }) };
  return insert(text, at, words.split('\n').map((line) => ({ ...as, runs: [{ ...look, text: line }] })));
}
export function split(text: Text, at: Spot): { text: Text; end: Spot } {
  const paragraph = text[at.p];
  const look = lookAt(text, at);
  const after = tidy(part(paragraph.runs, at.o, Infinity));
  return {
    text: [...text.slice(0, at.p), { ...paragraph, runs: tidy(part(paragraph.runs, 0, at.o)) }, { ...paragraph, runs: after.length === 1 && !after[0].text ? [{ ...look, text: '' }] : after }, ...text.slice(at.p + 1)],
    end: { p: at.p + 1, o: 0 },
  };
}

export function format(text: Text, from: Spot, to: Spot, change: LookChange): Text {
  return text.map((paragraph, p) => {
    if (p < from.p || p > to.p) return paragraph;
    const [start, end] = [p === from.p ? from.o : 0, p === to.p ? to.o : lengthOf(paragraph)];
    const { runs } = paragraph;
    if (!lengthOf(paragraph)) return { ...paragraph, runs: [{ ...over(runs[0] ?? {}, change), text: '' }] };
    if (end <= start) return paragraph;
    return { ...paragraph, runs: tidy([...(start ? part(runs, 0, start) : []), ...part(runs, start, end).map((run) => ({ ...over(run, change), text: run.text })), ...(end < lengthOf(paragraph) ? part(runs, end, Infinity) : [])]) };
  });
}
export function shape(text: Text, from: number, to: number, change: ParagraphChange): Text {
  return text.map((paragraph, p) => {
    if (p < from || p > to) return paragraph;
    const next: Paragraph = { ...paragraph };
    for (const [name, value] of Object.entries(change)) {
      if (value === null || value === undefined || value === 0) delete next[name as 'align'];
      else (next as unknown as Record<string, unknown>)[name] = value;
    }
    return next;
  });
}

/** What all of a range has in common: a look that differs in it is left out. */
export function common(text: Text, from: Spot = { p: 0, o: 0 }, to: Spot = endOf(text)): TextLook {
  if (from.p === to.p && from.o === to.o) return lookAt(text, from);
  const looks = slice(text, from, to).flatMap((paragraph) => paragraph.runs.filter((run) => run.text)).map(lookOf);
  if (!looks.length) return lookAt(text, from);
  const [first, ...others] = looks;
  return Object.fromEntries(Object.entries(first).filter(([name, value]) => others.every((look) => look[name as keyof TextLook] === value))) as TextLook;
}

/** The number of each paragraph of a numbered list, by its depth. */
export function numbers(text: Text): Array<string | null> {
  const counts: number[] = [];
  return text.map((paragraph) => {
    const level = paragraph.level ?? 0;
    if (paragraph.list !== 'number') {
      if (!paragraph.list) counts.length = 0;
      else counts.length = Math.min(counts.length, level);
      return null;
    }
    counts.length = level + 1;
    counts[level] = (counts[level] ?? 0) + 1;
    const count = counts[level];
    if (level % 3 === 1) return `${String.fromCharCode(97 + ((count - 1) % 26))}.`;
    return level % 3 === 2 ? `${roman(count)}.` : `${count}.`;
  });
}
function roman(count: number): string {
  let [left, text] = [count, ''];
  for (const [value, sign] of [[100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']] as const) while (left >= value) {
    text += sign;
    left -= value;
  }
  return text;
}

/* -------------------------------------------------------------------- read and saved */

/** The colours of a theme, by what they are for: a text or a shape names one, and follows the theme. */
export const TOKENS = ['background', 'surface', 'text', 'muted', 'accent', 'inverse', 'second', 'third'] as const;
export type Token = (typeof TOKENS)[number];
export const isColor = (value: unknown): value is string => typeof value === 'string' && (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value) || (TOKENS as readonly string[]).includes(value));
const FONT = /^[\w\s,'"-]{1,120}$/;
export const isFont = (value: unknown): value is string => typeof value === 'string' && FONT.test(value);
export const isLink = (value: unknown): value is string => typeof value === 'string' && (/^(https?:\/\/|mailto:|tel:|#[\w-]{1,40}$|\/(?!\/))/i.test(value) && !/[\s"'<>]/.test(value));

export function cleanLook(given: unknown): TextLook {
  if (!given || typeof given !== 'object') return {};
  const from = given as Record<string, unknown>;
  const look: TextLook = {};
  for (const name of ['bold', 'italic', 'underline', 'strike'] as const) if (typeof from[name] === 'boolean') look[name] = from[name];
  if (isColor(from.color)) look.color = from.color;
  if (Number.isFinite(Number(from.size)) && Number(from.size) >= 4) look.size = Math.min(800, Number(from.size));
  if (isFont(from.font)) look.font = from.font;
  if (isLink(from.link)) look.link = from.link;
  return look;
}
/** A text, a list of lines, or paragraphs. */
export function readText(given: unknown): Text {
  const lines = typeof given === 'string' ? given.split('\n') : Array.isArray(given) ? given : given === null || given === undefined ? [] : typeof given === 'number' ? [String(given)] : [given];
  const text = lines.slice(0, 2000).map((line): Paragraph => {
    if (typeof line === 'string' || typeof line === 'number') return { runs: [{ text: String(line) }] };
    if (!line || typeof line !== 'object') return { runs: [{ text: '' }] };
    const from = line as Record<string, unknown>;
    const runs = Array.isArray(from.runs) ? from.runs : [{ ...from, text: from.text }];
    const paragraph: Paragraph = { runs: tidy(runs.map((run) => (typeof run === 'string' ? { text: run } : { ...cleanLook(run), text: String((run as Run)?.text ?? '').replace(/\r/g, '') }))) };
    if (['left', 'center', 'right', 'justify'].includes(from.align as string)) paragraph.align = from.align as Align;
    if (from.list === 'bullet' || from.list === 'number') paragraph.list = from.list;
    const level = Math.round(Number(from.level));
    if (level > 0) paragraph.level = Math.min(DEEPEST, level);
    return paragraph;
  });
  return text.length ? text : [{ runs: [{ text: '' }] }];
}
/** The shortest way to write it that reads back the same. */
export function saveText(text: Text): unknown {
  const saved = text.map((paragraph) => {
    const { runs, ...rest } = paragraph;
    const [only] = runs;
    if (runs.length === 1 && !Object.keys(lookOf(only)).length) return Object.keys(rest).length ? { ...rest, text: only.text } : only.text;
    return runs.length === 1 ? { ...rest, ...only } : { ...rest, runs };
  });
  // Alone, a text with a line break in it would read back as two paragraphs.
  return saved.length === 1 && typeof saved[0] === 'string' && !saved[0].includes('\n') ? saved[0] : saved;
}
