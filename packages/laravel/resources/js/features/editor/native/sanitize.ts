/**
 * Paste and input sanitization.
 *
 * Everything entering the document — a paste from Word, a `value` handed down
 * from Livewire, a drag-and-drop — goes through here first. The schema tables
 * are the allowlist: an element that maps to no block, container, mark or void
 * is unwrapped (keeping its text) or dropped outright.
 *
 * A header or a footer is the app's own HTML and keeps its look: there, only
 * what runs is taken out (`sanitizeRegion`).
 */

import {
  ALLOWED_ATTRS,
  ALLOWED_STYLES,
  BLOCK_TAGS,
  TAG_STYLES,
  CONTAINER_TAGS,
  MARKS,
  PARAGRAPH_ROOM,
  SAFE_SCHEMES,
  TAG_TO_MARK,
  VOID_TAGS,
} from './schema';
import { isBlock, isContainer, isElement, standsAlone, unwrap, wrapLoose } from './dom';
import { isChoice } from './chips';
import { paintEquation } from './equation';
import { lift as liftFootnotes } from './footnotes';
import { parseInsets } from './sizing';
import { blockAttribute, BLOCK_SUGGESTION_KINDS, parseBlockSuggestion, parseFormat, writeBlockSuggestion } from './suggestions';

/** How a numbered list may count (`blocks.NUMBERINGS`, kept here to stay free of the DOM commands). */
const NUMBERINGS = ['paren', 'outline', 'upper-alpha', 'lower-alpha', 'upper-roman', 'lower-roman'];

/** Tags kept as-is; anything else is unwrapped or removed. */
const KEEP = new Set<string>([
  ...BLOCK_TAGS,
  ...CONTAINER_TAGS,
  ...VOID_TAGS,
  ...Object.values(MARKS).map((spec) => spec.tag),
  ...Object.keys(TAG_TO_MARK),
  'figure',
  'figcaption',
  'br',
  // The comment threads' store, taken out as soon as a document loads.
  'aside',
]);

/** Tags whose *contents* are dropped too, not just the wrapper. */
const DROP = new Set([
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'link',
  'meta',
  'noscript',
  'form',
  'input',
  'button',
  'select',
  'textarea',
  'svg',
  'math',
  'template',
  'title',
  'head',
]);

/** Wrappers that start a line of their own: unwrapped, their text must not run into the next one's. */
const LINES = new Set([
  'div', 'section', 'article', 'main', 'header', 'footer', 'address', 'center', 'hgroup',
  'dl', 'dt', 'dd', 'details', 'summary', 'fieldset', 'legend',
]);

/** What holds text itself: a line in it is ended by a break, not by a paragraph. */
const LEAVES = 'p, h1, h2, h3, h4, h5, h6, blockquote, pre, li, td, th, figcaption';

/**
 * An address as a browser reads it: the control characters and spaces before it
 * are skipped, and so are tabs and line ends anywhere — `java\tscript:` runs.
 */
function asRead(value: string): string {
  // eslint-disable-next-line no-control-regex
  return value.replace(/^[\u0000-\u0020]+|[\t\n\r]/g, '').trim();
}

const SCHEME = /^[a-z][a-z0-9+.-]*:/i;

/** True when a URL is safe to keep in an `href` or `src`. */
export function isSafeUrl(value: string): boolean {
  const address = asRead(value);
  if (!address) return false;

  // Relative and protocol-relative URLs inherit the page's origin — fine.
  if (!SCHEME.test(address)) return true;

  try {
    const url = new URL(address, 'https://placeholder.invalid');
    return SAFE_SCHEMES.includes(url.protocol);
  } catch {
    return false;
  }
}

/** Data URLs are allowed for images only, and only for real image types. */
export function isSafeImageSrc(value: string): boolean {
  const trimmed = asRead(value);
  if (/^data:image\/(png|jpe?g|gif|webp|avif);base64,/i.test(trimmed)) return true;
  if (/^blob:/i.test(trimmed)) return true;
  return isSafeUrl(trimmed);
}

/** Keep only the CSS properties the schema recognises. */
function cleanStyle(element: HTMLElement): void {
  const style = element.getAttribute('style');
  if (!style) return;

  const own = TAG_STYLES[element.tagName.toLowerCase()] ?? [];
  const kept: string[] = [];
  for (const declaration of style.split(';')) {
    const [rawProp, ...rest] = declaration.split(':');
    const prop = rawProp?.trim().toLowerCase();
    const value = rest.join(':').trim();
    if (!prop || !value) continue;
    if (own.includes(prop)) {
      if (prop === 'width' && !/^\d{1,3}(\.\d+)?%$/.test(value)) continue;
    } else if (!ALLOWED_STYLES.has(prop)) continue;
    // `url(...)` in a style can fetch a remote asset; nothing we keep needs it.
    if (/url\s*\(/i.test(value) || /expression\s*\(/i.test(value)) continue;
    kept.push(`${prop}: ${value}`);
  }

  if (kept.length) element.setAttribute('style', kept.join('; '));
  else element.removeAttribute('style');
}

/** Strip attributes the tag is not allowed to carry. */
function cleanAttributes(element: HTMLElement): void {
  const name = element.tagName.toLowerCase();
  const allowed = ALLOWED_ATTRS[name] ?? [];

  for (const attr of Array.from(element.attributes)) {
    const attrName = attr.name.toLowerCase();

    // Editor bookkeeping is ours, not the paste source's.
    if (attrName.startsWith('data-nk-')) {
      element.removeAttribute(attr.name);
      continue;
    }
    if (attrName === 'style') continue; // handled by cleanStyle
    if (!allowed.includes(attrName)) {
      element.removeAttribute(attr.name);
    }
  }

  cleanStyle(element);

  if (name === 'a') {
    const href = element.getAttribute('href') ?? '';
    if (!isSafeUrl(href)) element.removeAttribute('href');
    else element.setAttribute('rel', 'noopener noreferrer nofollow');
  }

  if (name === 'img') {
    const src = element.getAttribute('src') ?? '';
    if (!isSafeImageSrc(src)) element.remove();
    // An edit is only kept with an original it can be redone from.
    if (!isSafeImageSrc(element.getAttribute('data-original') ?? '')) {
      for (const attr of ['data-original', 'data-crop', 'data-rotate']) element.removeAttribute(attr);
    }
    if (element.hasAttribute('data-crop') && !parseInsets(element.getAttribute('data-crop'))) element.removeAttribute('data-crop');
    if (!['90', '180', '270'].includes(element.getAttribute('data-rotate') ?? '')) element.removeAttribute('data-rotate');
  }

  // Wrap, border weight and colour come from short lists; anything else goes.
  if (name === 'figure') {
    if (!['left', 'right'].includes(element.getAttribute('data-wrap') ?? '')) element.removeAttribute('data-wrap');
    if (!['thin', 'medium', 'thick'].includes(element.getAttribute('data-border') ?? '')) element.removeAttribute('data-border');
    if (!/^#[0-9a-f]{3,8}$/i.test(element.getAttribute('data-border-color') ?? '')) element.removeAttribute('data-border-color');
    // The margins a saved figure carries only place it outside the editor;
    // read back, the left one would pass for an indent.
    element.style.removeProperty('margin-left');
    element.style.removeProperty('margin-right');
    if (!element.getAttribute('style')) element.removeAttribute('style');
  }
  if (name === 'table') {
    if (!['none', 'medium', 'thick'].includes(element.getAttribute('data-border') ?? '')) element.removeAttribute('data-border');
    if (!/^#[0-9a-f]{3,8}$/i.test(element.getAttribute('data-border-color') ?? '')) element.removeAttribute('data-border-color');
  }

  // Chips and footnote markers are atoms: no style of their own, known kinds only.
  if (element.hasAttribute('data-chip')) {
    const kind = element.getAttribute('data-chip') ?? '';
    const known = kind === 'choice' ? isChoice(element.getAttribute('data-choice'), element.getAttribute('data-value')) : ['person', 'date'].includes(kind);
    if (!known) {
      for (const attr of ['data-chip', 'data-id', 'data-email', 'data-date']) element.removeAttribute(attr);
    } else {
      element.removeAttribute('style');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(element.getAttribute('data-date') ?? '')) element.removeAttribute('data-date');
    }
    if (!known || kind !== 'choice') for (const attr of ['data-choice', 'data-value']) element.removeAttribute(attr);
  }
  // Only the room the editor itself gives a block: other pages' margins stay theirs.
  for (const side of ['margin-top', 'margin-bottom']) {
    const room = element.style?.getPropertyValue(side);
    if (room && room !== `${PARAGRAPH_ROOM}pt`) element.style.removeProperty(side);
  }
  if (element.getAttribute('style') === '') element.removeAttribute('style');
  if (element.hasAttribute('data-footnote')) element.removeAttribute('style');
  if (element.hasAttribute('data-comment') && !/^c-[a-z0-9-]+$/i.test(element.getAttribute('data-comment') ?? '')) {
    element.removeAttribute('data-comment');
  }
  if ((name === 'ins' || name === 'del') && !/^s-[a-z0-9-]+$/i.test(element.getAttribute('data-suggest') ?? '')) {
    for (const attr of ['data-suggest', 'data-author', 'data-time']) element.removeAttribute(attr);
  }
  // A suggested formatting change needs its id and what it changed.
  if (name === 'span' && (element.hasAttribute('data-suggest') || element.hasAttribute('data-format'))) {
    const valid = /^s-[a-z0-9-]+$/i.test(element.getAttribute('data-suggest') ?? '') && parseFormat(element.getAttribute('data-format')).length > 0;
    if (valid) element.setAttribute('data-format', JSON.stringify(parseFormat(element.getAttribute('data-format'))));
    else for (const attr of ['data-suggest', 'data-author', 'data-time', 'data-format']) element.removeAttribute(attr);
  }
  for (const kind of BLOCK_SUGGESTION_KINDS) {
    const attr = blockAttribute(kind);
    if (!element.hasAttribute(attr)) continue;
    const suggestion = parseBlockSuggestion(element.getAttribute(attr), kind);
    if (suggestion) element.setAttribute(attr, writeBlockSuggestion(suggestion));
    else element.removeAttribute(attr);
  }
  if (name === 'aside' && !element.hasAttribute('data-comments')) element.remove();
  if (element.hasAttribute('data-style') && element.getAttribute('data-style') !== { h1: 'title', h2: 'subtitle' }[name]) element.removeAttribute('data-style');
  if (/^h[1-6]$/.test(name) && !/^h-[a-z0-9][a-z0-9-]*$/.test(element.id)) element.removeAttribute('id');
  if (name === 'ol' && !NUMBERINGS.includes(element.getAttribute('data-numbering') as never)) element.removeAttribute('data-numbering');
  if (name === 'nav') element.setAttribute('data-toc', element.getAttribute('data-toc') === 'links' ? 'links' : 'pages');

  // Checklist markers carry no free text: an empty flag and a true / false state.
  if (name === 'ul' && element.hasAttribute('data-checklist')) element.setAttribute('data-checklist', '');
  if (name === 'li' && element.hasAttribute('data-checked')) {
    element.setAttribute('data-checked', element.getAttribute('data-checked') === 'true' ? 'true' : 'false');
  }
}

/**
 * Word and Google Docs wrap runs in `<span style="font-weight:700">` rather
 * than `<strong>`. Convert those to real marks so the toolbar can see them.
 */
function liftStyleMarks(element: HTMLElement): void {
  if (element.tagName.toLowerCase() !== 'span') return;

  const doc = element.ownerDocument;
  const weight = element.style.fontWeight;
  const style = element.style.fontStyle;
  const decoration = element.style.textDecoration;

  const wrappers: string[] = [];
  if (weight && (weight === 'bold' || Number(weight) >= 600)) wrappers.push('strong');
  if (style === 'italic') wrappers.push('em');
  if (decoration.includes('underline')) wrappers.push('u');
  if (decoration.includes('line-through')) wrappers.push('s');

  if (wrappers.length === 0) return;

  element.style.removeProperty('font-weight');
  element.style.removeProperty('font-style');
  element.style.removeProperty('text-decoration');
  if (!element.getAttribute('style')) element.removeAttribute('style');

  let inner: HTMLElement = element;
  for (const wrapper of wrappers) {
    const node = doc.createElement(wrapper);
    while (inner.firstChild) node.appendChild(inner.firstChild);
    inner.appendChild(node);
    inner = node;
  }
}

/** A `<b>` told not to be bold (Google Docs wraps what it copies in one), an `<i>` not to be italic. */
function isDenied(element: HTMLElement, name: string): boolean {
  const { fontWeight, fontStyle, textDecoration, textDecorationLine } = element.style;
  if (name === 'b' || name === 'strong') return fontWeight === 'normal' || Number(fontWeight || 700) < 600;
  if (name === 'i' || name === 'em') return fontStyle === 'normal';
  if (name === 'u') return textDecoration === 'none' || textDecorationLine === 'none';
  return false;
}

const holdsBlocks = (element: Element): boolean => Array.from(element.querySelectorAll('*')).some((inside) => isBlock(inside) || isContainer(inside) || inside.tagName === 'HR');

/** A mark around whole blocks goes around the text of each one instead. */
function pushDown(mark: HTMLElement, into: Element): void {
  let run: Element | null = null;
  for (const child of Array.from(into.childNodes)) {
    if (isElement(child) && (isBlock(child) || isContainer(child) || child.tagName === 'HR' || holdsBlocks(child))) {
      run = null;
      if (child.tagName !== 'HR') pushDown(mark, child);
      continue;
    }
    if (!run) {
      if (!child.textContent?.trim()) continue;
      run = mark.cloneNode(false) as Element;
      into.insertBefore(run, child);
    }
    run.appendChild(child);
  }
}

/** Take a line's wrapper off: between blocks its text gets a paragraph, inside one a break before and after. */
function unwrapLine(element: HTMLElement): void {
  const doc = element.ownerDocument;
  if (!element.parentElement?.closest(LEAVES)) {
    wrapLoose(element, element.getAttribute('style') ?? '');
    for (const made of Array.from(element.children)) if (made.getAttribute('style')) cleanAttributes(made as HTMLElement);
  } else if (!Array.from(element.childNodes).some(standsAlone)) {
    const beside = (step: 'previousSibling' | 'nextSibling'): Node | null => {
      let node = element[step] as Node | null;
      while (node && node.nodeType !== Node.ELEMENT_NODE && !node.nodeValue?.trim()) node = node[step] as Node | null;
      return node;
    };
    const needsBreak = (node: Node | null) => Boolean(node && node.nodeName !== 'BR' && !standsAlone(node));
    if (needsBreak(beside('previousSibling'))) element.before(doc.createElement('br'));
    const next = beside('nextSibling');
    if (needsBreak(next) && !LINES.has(next!.nodeName.toLowerCase())) element.after(doc.createElement('br'));
  }
  unwrap(element);
}

/** Recursively clean a subtree in place. */
function walk(node: Node): void {
  const children = Array.from(node.childNodes);

  for (const child of children) {
    if (child.nodeType === Node.COMMENT_NODE) {
      child.parentNode?.removeChild(child);
      continue;
    }

    if (child.nodeType !== Node.ELEMENT_NODE) continue;

    const element = child as HTMLElement;
    const name = element.tagName.toLowerCase();

    if (DROP.has(name)) {
      element.remove();
      continue;
    }

    // A table's caption is a line above it: the editor's tables have none.
    if (name === 'caption') {
      walk(element);
      const line = element.ownerDocument.createElement('p');
      line.append(...Array.from(element.childNodes));
      if (line.textContent?.trim()) element.closest('table')?.before(line);
      element.remove();
      continue;
    }

    // A saved page break comes back as the editor's marker.
    if (name === 'div' && element.hasAttribute('data-break')) {
      const kind = element.getAttribute('data-break');
      for (const attr of Array.from(element.attributes)) element.removeAttribute(attr.name);
      element.setAttribute('data-nk-break', kind === 'odd' || kind === 'even' || kind === 'column' ? kind : 'page');
      element.setAttribute('contenteditable', 'false');
      element.replaceChildren();
      continue;
    }

    if (!KEEP.has(name) || isDenied(element, name)) {
      // Unknown wrapper (`<div>`, `<section>`, `<font>`): keep the text, lose the tag.
      walk(element);
      if (LINES.has(name)) unwrapLine(element);
      else unwrap(element);
      continue;
    }

    cleanAttributes(element);
    if (!element.isConnected) continue;

    // An equation is drawn again from what it says: what came inside it is not read.
    if (name === 'span' && element.hasAttribute('data-math')) {
      element.removeAttribute('style');
      paintEquation(element);
      continue;
    }

    liftStyleMarks(element);
    walk(element);
    if ((name in TAG_TO_MARK || name === 'span') && holdsBlocks(element)) {
      pushDown(element, element);
      unwrap(element);
    }
  }
}

/**
 * Clean an HTML string and return the resulting nodes.
 *
 * Parsing happens in an inert document, so `<img onerror>` and friends never
 * get a chance to run even before the attribute is stripped.
 */
export function sanitizeHtml(html: string): DocumentFragment {
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  walk(parsed.body);
  liftFootnotes(parsed.body);

  const fragment = document.createDocumentFragment();
  while (parsed.body.firstChild) fragment.appendChild(parsed.body.firstChild);
  return fragment;
}

/** What a header or a footer never holds: what runs, loads a page or a style, or changes an attribute later. */
const REGION_DROP = [
  'script', 'style', 'link', 'meta', 'base', 'template', 'noscript', 'noembed', 'noframes', 'xmp', 'plaintext',
  'iframe', 'frame', 'frameset', 'object', 'embed', 'applet', 'form', 'math', 'foreignObject',
  'animate', 'animateMotion', 'animateTransform', 'set', 'discard',
].join(', ');

/** Handlers, and what Alpine and Livewire run on the page the editor is in: `x-init`, `@click`, `:title`, `wire:init`. */
const REGION_ATTRS = /^(on|x-|wire:|@|:)|^srcdoc$/i;

const ADDRESS_ATTRS = ['href', 'xlink:href', 'src', 'srcset', 'poster', 'background', 'action', 'formaction', 'data', 'ping'];

/** Any picture will do for an image, an SVG one too: drawn as an image, it runs nothing. */
function isSafeRegionUrl(value: string, tagName: string): boolean {
  const scheme = SCHEME.exec(asRead(value))?.[0].toLowerCase();
  if (!scheme || SAFE_SCHEMES.includes(scheme)) return true;
  return ['img', 'image', 'source'].includes(tagName.toLowerCase()) && (scheme === 'blob:' || /^data:image\//i.test(asRead(value)));
}

/** Take out what runs; true when there was some. */
function cleanRegion(host: HTMLElement): boolean {
  let found = false;
  for (const element of Array.from(host.querySelectorAll(REGION_DROP))) {
    element.remove();
    found = true;
  }
  for (const element of Array.from(host.querySelectorAll('*'))) {
    for (const { name, value } of Array.from(element.attributes)) {
      const address = ADDRESS_ATTRS.includes(name.toLowerCase());
      if (!REGION_ATTRS.test(name) && !(address && !isSafeRegionUrl(value, element.tagName))) continue;
      element.removeAttribute(name);
      found = true;
    }
  }
  return found;
}

/**
 * A header's or a footer's HTML without what runs, and as it is when it has none.
 *
 * It is read in an inert document, and read again until there is nothing left to
 * take out: HTML written back from a cleaned tree may be read as another one.
 */
export function sanitizeRegion(html: string | null | undefined): string {
  let text = String(html ?? '');
  if (!text.includes('<')) return text;

  for (let round = 0; round < 8; round++) {
    const host = document.implementation.createHTMLDocument('').createElement('div');
    host.innerHTML = text;
    if (!cleanRegion(host)) return text;
    text = host.innerHTML;
  }
  return '';
}

/** Plain text into paragraphs, splitting on blank lines the way a paste should. */
export function textToFragment(text: string): DocumentFragment {
  const fragment = document.createDocumentFragment();

  for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
    const paragraph = document.createElement('p');
    if (line.length) paragraph.textContent = line;
    else paragraph.appendChild(document.createElement('br'));
    fragment.appendChild(paragraph);
  }

  return fragment;
}
