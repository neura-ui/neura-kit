/**
 * What is put right as it is typed: quotes that curl, dashes, arrows, signs and
 * fractions, and the addresses that become links. No imports, so it runs in Node.
 */

export interface Swap {
  /** How many characters before the caret go. */
  remove: number;
  text: string;
}

const NBSP = '\u00a0';

/** The quotes of a language: around a phrase, then inside one. */
const QUOTES: Record<string, [string, string]> = {
  fr: [`«${NBSP}`, `${NBSP}»`],
  de: ['„', '“'],
  es: ['«', '»'],
  it: ['«', '»'],
  nl: ['“', '”'],
  pt: ['“', '”'],
  en: ['“', '”'],
};

/** Read from the end of what was typed; the first that fits is the one. */
const SIGNS: Array<[RegExp, string]> = [
  [/---$/, '—'],
  [/(?<=(?:^|[^-]))--(?=[^->]$)/, '–'],
  [/\u2190>$/, '↔'],
  [/--?>$/, '→'],
  [/<-$/, '←'],
  [/=>$/, '⇒'],
  [/\.\.\.$/, '…'],
  [/\(c\)$/i, '©'],
  [/\(r\)$/i, '®'],
  [/\(tm\)$/i, '™'],
  [/(?<=(?:^|\s))1\/2(?=\s$)/, '½'],
  [/(?<=(?:^|\s))1\/4(?=\s$)/, '¼'],
  [/(?<=(?:^|\s))3\/4(?=\s$)/, '¾'],
];

const OPENS = /(^|[\s([{\u00ab\u201c\u2018\u2014\u2013-])$/;

/** The change to make once `before` is the text up to the caret, its last character just typed; null for none. */
export function autotext(before: string, locale = 'en'): Swap | null {
  const language = locale.toLowerCase().split(/[-_]/)[0];
  const typed = before.slice(-1);
  const rest = before.slice(0, -1);

  if (typed === '"') {
    const [open, close] = QUOTES[language] ?? QUOTES.en;
    return { remove: 1, text: OPENS.test(rest) ? open : close };
  }
  if (typed === "'") {
    // French has no use for an opening one: it is always an apostrophe.
    return { remove: 1, text: language !== 'fr' && OPENS.test(rest) ? '‘' : '’' };
  }

  for (const [pattern, text] of SIGNS) {
    const found = pattern.exec(before);
    if (!found) continue;
    const after = before.slice(found.index + found[0].length);
    return { remove: before.length - found.index, text: text + after };
  }
  return null;
}

export interface Address {
  /** Where the address is in the text before the caret. */
  start: number;
  end: number;
  href: string;
}

const URL_WORD = /^(?:https?:\/\/|www\.)[^\s<>"]+\.[^\s<>"]{2,}$/i;
const MAIL_WORD = /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i;

/** The address that ends just before the caret, its closing punctuation left out; null when the last word is none. */
export function autolink(before: string): Address | null {
  const word = /\S+$/.exec(before);
  if (!word) return null;
  const lead = /^[([{\u00ab\u201c"']*/.exec(word[0])![0].length;
  let text = word[0].slice(lead).replace(/[.,;:!?\u00bb\u201d"'\]}]+$/, '');
  // A closing bracket belongs to the address when it opened one.
  if (text.endsWith(')') && !text.includes('(')) text = text.slice(0, -1);
  const start = word.index + lead;
  if (URL_WORD.test(text)) return { start, end: start + text.length, href: /^https?:/i.test(text) ? text : `https://${text}` };
  if (MAIL_WORD.test(text)) return { start, end: start + text.length, href: `mailto:${text}` };
  return null;
}
