/** A slide on the page: the same drawing for the stage, the strip, the show and paper. */

import { el, type Say } from '../../office/dom';
import { type Deck, type End, isEmpty, isHeading, type Item, RATIOS, type Slide, type Theme } from './deck';
import { pathOf } from './shapes';
import { lookOf, numbers, type Paragraph, plainText, type Run, type Spot, type Text, type TextLook, TOKENS } from './text';

export interface DrawOptions {
  /** On the stage: empty places say what they are for, and links stay texts. */
  edit?: boolean;
  say?: Say;
}
const SVG = 'http://www.w3.org/2000/svg';
const svg = (name: string, attributes: Record<string, string | number>): SVGElement => {
  const element = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  return element;
};
export const paint = (color: string | undefined): string => (!color ? '' : color.startsWith('#') ? color : `var(--nk-deck-${color})`);
const address = (src: string): string => `url("${src.replace(/["\\\n]/g, encodeURIComponent)}")`;

const light = (color: string): number => {
  const six = color.length === 4 ? [...color.slice(1)].map((digit) => digit + digit).join('') : color.slice(1);
  const [r, g, b] = [0, 2, 4].map((at) => parseInt(six.slice(at, at + 2), 16) / 255).map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string): number => { const [low, high] = [light(a), light(b)].sort((x, y) => x - y); return (high + 0.05) / (low + 0.05); };
/** The colour of the theme that reads best on another. */
export function inkOn(theme: Theme, fill: string): string {
  const under = theme.colors[fill as 'text'] ?? fill;
  return (['text', 'inverse', 'background'] as const).map((token) => theme.colors[token]).reduce((best, color) => (contrast(color, under) > contrast(best, under) + 0.01 ? color : best));
}
/** Words on something filled, when they are given no colour. */
const inkFor = (fill: string): string => (fill.startsWith('#') ? (light(fill) > 0.32 ? '#18181b' : '#ffffff') : `var(--nk-deck-on-${fill})`);

/** The theme, for all that is drawn in this element. */
export function dress(element: HTMLElement, theme: Theme): void {
  for (const token of TOKENS) {
    element.style.setProperty(`--nk-deck-${token}`, theme.colors[token]);
    element.style.setProperty(`--nk-deck-on-${token}`, inkOn(theme, token));
  }
  element.style.setProperty('--nk-deck-heading', theme.heading);
  element.style.setProperty('--nk-deck-body', theme.body);
}

/* -------------------------------------------------------------------- texts */

const MARKS = ['\u2022', '\u25e6', '\u25aa'];
function styleRun(element: HTMLElement, look: TextLook): void {
  Object.assign(element.style, {
    fontWeight: look.bold === undefined ? '' : look.bold ? '700' : '400', fontStyle: look.italic === undefined ? '' : look.italic ? 'italic' : 'normal', color: paint(look.color), fontFamily: look.font ?? '', fontSize: look.size ? `${look.size}px` : '',
    textDecoration: [(look.underline || look.link) && 'underline', look.strike && 'line-through'].filter(Boolean).join(' '),
  });
}
/** The paragraphs of a text, in an element that may be written in. */
export function drawLines(root: HTMLElement, text: Text, edit = false, base: TextLook = {}): void {
  const counts = numbers(text);
  root.replaceChildren(...text.map((paragraph, at) => {
    const { runs, ...meta } = paragraph;
    const level = paragraph.level ?? 0;
    const line = el('div', { class: 'nk-deck-p', 'data-p': JSON.stringify(meta), 'data-mark': paragraph.list ? (counts[at] ?? MARKS[level % 3]) : null });
    if (paragraph.align) line.style.textAlign = paragraph.align;
    if (paragraph.list || level) line.style.setProperty('--nk-level', String(level));
    // The point of a list is as large as what it begins.
    if (runs[0]?.size) line.style.fontSize = `${runs[0].size}px`;
    if (paragraph.list && runs[0]?.color) line.style.setProperty('--nk-mark', paint(runs[0].color));
    line.append(...runs.map((run: Run) => {
      const look = lookOf(run);
      const link = look.link && !edit;
      const element = link ? el('a', { href: look.link, ...(look.link!.startsWith('#') ? {} : { target: '_blank', rel: 'noopener noreferrer' }) }) : el('span');
      if (edit) element.dataset.look = JSON.stringify(look);
      // A line under a box could not be taken from one of its words: each has its own.
      styleRun(element, { ...look, underline: look.underline ?? base.underline, strike: look.strike ?? base.strike });
      element.append(run.text);
      return element;
    }));
    // An empty line, or one that ends with a break, has no height without this.
    const words = runs.map((run) => run.text).join('');
    if (!words || words.endsWith('\n')) line.lastElementChild!.append(el('br', { 'data-fill': '' }));
    return line;
  }));
}
/** What the lines say now that the visitor has typed in them. */
export function readLines(root: HTMLElement): Text {
  const lines = (Array.from(root.childNodes) as HTMLElement[]).filter((node) => node.nodeType === 3 ? Boolean(node.textContent) : true);
  const text = lines.map((line): Paragraph => {
    let meta: Omit<Paragraph, 'runs'> = {};
    try {
      meta = line.nodeType === 1 && line.dataset.p ? JSON.parse(line.dataset.p) : {};
    } catch {
      // Not one of ours: a plain line.
    }
    const runs: Run[] = [];
    let last: TextLook = {};
    const walk = (node: Node) => {
      if (node.nodeType === 1) {
        const element = node as HTMLElement;
        if (element.tagName === 'BR') {
          if (!element.hasAttribute('data-fill') && element.nextSibling) runs.push({ ...last, text: '\n' });
          return;
        }
        if (element.dataset.look) try {
          last = JSON.parse(element.dataset.look);
        } catch {
          last = {};
        }
        if (!element.firstChild) runs.push({ ...last, text: '' });
      }
      if (node.nodeType === 3) runs.push({ ...last, text: node.textContent!.replace(/[\u200b\r]/g, '').replace(/\u00a0/g, ' ') });
      node.childNodes.forEach(walk);
    };
    walk(line);
    const joined: Run[] = [];
    for (const run of runs) {
      const before = joined[joined.length - 1];
      if (before && JSON.stringify(lookOf(before)) === JSON.stringify(lookOf(run))) before.text += run.text;
      else if (run.text) joined.push({ ...run });
    }
    return { ...meta, runs: joined.length ? joined : [{ ...last, text: '' }] };
  });
  return text.length ? text : [{ runs: [{ text: '' }] }];
}
/** Where the caret, or what is picked, is in the lines. */
export function spots(root: HTMLElement): { from: Spot; to: Spot } | null {
  const selection = root.ownerDocument.getSelection();
  if (!selection?.rangeCount) return null;
  const range = selection.getRangeAt(0);
  if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) return null;
  return { from: spotAt(root, range.startContainer, range.startOffset), to: spotAt(root, range.endContainer, range.endOffset) };
}
export function spotAt(root: HTMLElement, node: Node, offset: number): Spot {
  if (node === root) {
    const p = Math.max(0, Math.min(offset, root.children.length - 1));
    return { p, o: offset > p ? (root.children[p]?.textContent?.length ?? 0) : 0 };
  }
  const p = Math.max(0, (Array.from(root.children) as Element[]).findIndex((line) => line.contains(node)));
  const before = root.ownerDocument.createRange();
  before.setStart(root.children[p], 0);
  before.setEnd(node, offset);
  return { p, o: before.toString().length };
}
export function putSpots(root: HTMLElement, from: Spot, to: Spot = from): void {
  const place = ({ p, o }: Spot): [Node, number] => {
    const line = root.children[Math.max(0, Math.min(p, root.children.length - 1))];
    if (!line) return [root, 0];
    const walker = root.ownerDocument.createTreeWalker(line, 4);
    let left = o;
    let node = walker.nextNode();
    let last: Node | null = null;
    while (node) {
      const { length } = node as globalThis.Text;
      if (left <= length) return [node, left];
      left -= length;
      last = node;
      node = walker.nextNode();
    }
    return last ? [last, (last as globalThis.Text).length] : [line.firstChild ?? line, 0];
  };
  const range = root.ownerDocument.createRange();
  range.setStart(...place(from));
  range.setEnd(...place(to));
  const selection = root.ownerDocument.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
}

/** The block a text stands in, with the look its words start from. */
export function styleText(block: HTMLElement, item: Item): void {
  const look = item.look ?? {};
  Object.assign(block.style, {
    fontFamily: look.font ?? (isHeading(item.role) ? 'var(--nk-deck-heading)' : 'var(--nk-deck-body)'),
    fontSize: `${look.size ?? 28}px`, fontWeight: look.bold ? '700' : '400', fontStyle: look.italic ? 'italic' : '',
    color: paint(look.color) || (item.fill ? inkFor(item.fill) : ''),
    lineHeight: String(item.leading ?? 1.3), textAlign: item.align ?? (item.type === 'shape' ? 'center' : 'left'),
    justifyContent: { top: 'flex-start', middle: 'center', bottom: 'flex-end' }[item.valign ?? (item.type === 'text' ? 'top' : 'middle')],
  });
}
function textBlock(item: Item, text: Text, options: DrawOptions, className = 'nk-deck-text'): HTMLElement {
  const lines = el('div', { class: 'nk-deck-lines' });
  drawLines(lines, text, options.edit, item.look);
  if (options.edit && item.role && options.say && isEmpty(item)) lines.dataset.hint = options.say(`hint${item.role[0].toUpperCase()}${item.role.replace(/\d$/, '').slice(1)}`);
  const block = el('div', { class: className }, lines);
  styleText(block, item);
  return block;
}

/* -------------------------------------------------------------------- things */

const dashOf = (item: Item, weight: number): string => (item.dash === 'dashed' ? `${weight * 3} ${weight * 2.4}` : item.dash === 'dotted' ? `0 ${weight * 2.2}` : '');
export const endsOf = (item: Item): [{ x: number; y: number }, { x: number; y: number }] => [
  { x: item.flipX ? item.width : 0, y: item.flipY ? item.height : 0 },
  { x: item.flipX ? 0 : item.width, y: item.flipY ? 0 : item.height },
];
function drawLine(item: Item): SVGElement {
  const weight = item.weight ?? 3;
  const color = paint(item.stroke) || 'var(--nk-deck-text)';
  const [a, b] = endsOf(item);
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const root = svg('svg', { class: 'nk-deck-svg', width: Math.max(1, item.width), height: Math.max(1, item.height) });
  const size = 6 + weight * 3;
  const tip = (at: { x: number; y: number }, kind: End | undefined, turn: number): { x: number; y: number } => {
    if (kind === 'dot') root.append(svg('circle', { cx: at.x, cy: at.y, r: weight * 1.8 + 1, fill: color }));
    if (kind !== 'arrow') return at;
    const corner = (far: number, side: number) => `${at.x - Math.cos(turn) * far - Math.sin(turn) * side} ${at.y - Math.sin(turn) * far + Math.cos(turn) * side}`;
    root.append(svg('path', { d: `M${at.x} ${at.y}L${corner(size, size * 0.5)}L${corner(size, -size * 0.5)}Z`, fill: color }));
    // The line stops inside its head, whose point stays sharp.
    return { x: at.x - Math.cos(turn) * size * 0.7, y: at.y - Math.sin(turn) * size * 0.7 };
  };
  const from = tip(a, item.start, angle + Math.PI);
  const to = tip(b, item.end, angle);
  const path = `M${from.x} ${from.y}L${to.x} ${to.y}`;
  // Easier to press than it looks.
  root.append(svg('path', { d: `M${a.x} ${a.y}L${b.x} ${b.y}`, stroke: 'transparent', 'stroke-width': Math.max(18, weight), fill: 'none' }));
  root.append(svg('path', { d: path, stroke: color, 'stroke-width': weight, 'stroke-dasharray': dashOf(item, weight), 'stroke-linecap': item.dash === 'dotted' ? 'round' : 'butt', fill: 'none' }));
  return root;
}
function drawTable(item: Item, options: DrawOptions): HTMLElement {
  const grid = el('div', { class: 'nk-deck-table', 'data-header': item.header ? '' : null });
  grid.style.gridTemplateColumns = item.columns!.map((share) => `minmax(0, ${share}fr)`).join(' ');
  grid.style.gridTemplateRows = item.rows!.map((share) => `minmax(min-content, ${share}fr)`).join(' ');
  grid.style.setProperty('--nk-deck-line', paint(item.stroke) || 'color-mix(in srgb, var(--nk-deck-text) 22%, transparent)');
  item.cells!.forEach((row, r) => row.forEach((text, c) => {
    const cell = textBlock({ ...item, role: undefined, look: { size: 22, ...item.look } }, text, options, 'nk-deck-cell');
    cell.dataset.cell = `${r}:${c}`;
    grid.append(cell);
  }));
  return grid;
}

/** Where it is and how large. */
export function place(node: HTMLElement, item: Item): void {
  Object.assign(node.style, { left: `${item.x}px`, top: `${item.y}px`, width: `${item.width}px`, height: `${item.height}px`, rotate: item.rotation ? `${item.rotation}deg` : '' });
}
export function drawItem(item: Item, options: DrawOptions = {}): HTMLElement {
  const link = item.link && !options.edit;
  const node = link ? el('a', { href: item.link, ...(item.link!.startsWith('#') ? {} : { target: '_blank', rel: 'noopener noreferrer' }) }) : el('div');
  node.classList.add('nk-deck-item', `is-${item.type}`);
  node.dataset.id = item.id;
  place(node, item);
  if (item.opacity !== undefined) node.style.opacity = String(item.opacity);
  if (item.shadow) node.dataset.shadow = '';
  const border = item.stroke ? `${item.weight ?? 2}px ${item.dash ?? 'solid'} ${paint(item.stroke)}` : '';

  if (item.type === 'line') node.append(drawLine(item));
  if (item.type === 'shape') {
    const weight = item.stroke ? (item.weight ?? 2) : 0;
    const shape = svg('svg', { class: 'nk-deck-svg', width: item.width, height: item.height });
    const path = svg('path', { d: pathOf(item.shape!, item.width, item.height, item.radius), 'stroke-width': weight, 'stroke-dasharray': dashOf(item, weight), 'stroke-linejoin': 'round', 'stroke-linecap': item.dash === 'dotted' ? 'round' : 'butt' });
    path.style.fill = paint(item.fill) || 'transparent';
    path.style.stroke = weight ? paint(item.stroke) : 'none';
    shape.append(path);
    node.append(shape, textBlock(item, item.text ?? [], options, 'nk-deck-text is-inside'));
  }
  if (item.type === 'text') {
    const block = textBlock(item, item.text!, options);
    Object.assign(block.style, { background: paint(item.fill), border, borderRadius: item.radius ? `${item.radius}px` : '' });
    if (item.fill || item.stroke) block.classList.add('is-boxed');
    node.append(block);
  }
  if (item.type === 'image') {
    if (item.src) {
      const image = el('img', { src: item.src, alt: item.alt ?? '', draggable: 'false', class: 'nk-deck-image' });
      Object.assign(image.style, { objectFit: item.fit ?? 'cover', borderRadius: item.radius ? `${item.radius}px` : '', border });
      node.append(image);
    } else if (options.edit) node.append(el('div', { class: 'nk-deck-place', text: options.say?.('hintPicture') ?? '' }));
  }
  if (item.type === 'table') node.append(drawTable(item, options));
  return node;
}

/** What is under the things: its colour, its picture. */
export function styleSlide(node: HTMLElement, deck: Deck, slide: Slide): void {
  dress(node, deck.theme);
  node.style.color = slide.background ? inkFor(slide.background) : '';
  const { width, height } = RATIOS[deck.ratio];
  Object.assign(node.style, { width: `${width}px`, height: `${height}px`, backgroundColor: paint(slide.background) || 'var(--nk-deck-background)', backgroundImage: slide.image ? address(slide.image) : '' });
}
export function drawSlide(deck: Deck, slide: Slide, options: DrawOptions = {}): HTMLElement {
  const node = el('div', { class: 'nk-deck-slide not-prose' });
  styleSlide(node, deck, slide);
  // An empty place shows on the stage alone.
  node.append(...slide.items.filter((item) => options.edit || !item.role || !isEmpty(item)).map((item) => drawItem(item, options)));
  return node;
}
/** What a slide is called: its title, else its first words. */
export function titleOf(slide: Slide): string {
  const texts = [...slide.items.filter((item) => isHeading(item.role)), ...slide.items].map((item) => (item.text ? plainText(item.text).trim() : ''));
  return texts.find(Boolean)?.split('\n')[0].slice(0, 100) ?? '';
}
