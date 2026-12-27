/**
 * Elements for the components whose tools are drawn by their script: the
 * spreadsheet and the slides. They wear the editor's look.
 */

export type Child = Node | string | null | undefined | false;
export interface Props {
  class?: string;
  text?: string;
  style?: Record<string, string>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  on?: Record<string, (event: any) => void>;
  [attribute: string]: unknown;
}

/** An element, its attributes and what it holds. `false`, null and undefined write no attribute. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (name === 'class') element.className = String(value);
    else if (name === 'text') element.textContent = String(value);
    else if (name === 'style') for (const [property, one] of Object.entries(value as Record<string, string>)) element.style.setProperty(property, one);
    else if (name === 'on') for (const [event, listener] of Object.entries(value as Record<string, EventListener>)) element.addEventListener(event, listener);
    else element.setAttribute(name, value === true ? '' : String(value));
  }
  for (const child of children) if (child || child === '') element.append(child);
  return element;
}

/** Each drawn on 24 by 24, as the editor's: strokes, and dots written as a point (`M12 5h.01`). */
export const ICONS = {
  undo: 'M9 14 4 9l5-5M4 9h11a5 5 0 0 1 0 10h-4',
  redo: 'm15 14 5-5-5-5M20 9H9a5 5 0 0 0 0 10h4',
  print: 'M6 9V3h12v6M5 9h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2zM6 15h12v6H6z',
  paint: 'M5 3h11a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM17 5.5h2.5V11H11v3M10.5 14h1a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1z',
  clear: 'M4 7V4h16v3M9 20h6M13 4 9 20M17 14l5 5m0-5-5 5',
  down: 'm6 9 6 6 6-6',
  up: 'm6 15 6-6 6 6',
  left: 'm15 6-6 6 6 6',
  right: 'm9 6 6 6-6 6',
  less: 'M5 12h14',
  more: 'M12 5v14M5 12h14',
  bold: 'M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z',
  italic: 'M15 5h-5M14 19H9M14 5l-4 14',
  underline: 'M6 4v6a6 6 0 0 0 12 0V4M5 20h14',
  strike: 'M4 12h16M17 7a4 4 0 0 0-4-2h-2a3 3 0 0 0-1 5.8M7 17a4 4 0 0 0 4 2h2a3 3 0 0 0 1-5.8',
  color: 'm6 18 6-13 6 13M8.5 14h7',
  fill: 'm11 4 8 8-7 7a2 2 0 0 1-2.8 0L4 13.8a2 2 0 0 1 0-2.8zM4.5 12h14M8.5 6.5 6 4M21 16s-1.5 2-1.5 3a1.5 1.5 0 0 0 3 0c0-1-1.5-3-1.5-3z',
  borders: 'M4 4h16v16H4zM12 4v16M4 12h16',
  merge: 'M4 5v14M20 5v14M4 12h5m0 0L7 10m2 2-2 2M20 12h-5m0 0 2-2m-2 2 2 2',
  alignLeft: 'M4 6h16M4 10h10M4 14h16M4 18h10',
  alignCenter: 'M4 6h16M7 10h10M4 14h16M7 18h10',
  alignRight: 'M4 6h16M10 10h10M4 14h16M10 18h10',
  top: 'M4 4h16M12 20V9m0 0L8 13m4-4 4 4',
  middle: 'M4 12h16M12 3v5m0 0-2-2m2 2 2-2M12 21v-5m0 0-2 2m2-2 2 2',
  bottom: 'M4 20h16M12 4v11m0 0-4-4m4 4 4-4',
  overflow: 'M4 5v14M14 5v14M8 12h13m0 0-3-3m3 3-3 3',
  wrap: 'M4 5v14M20 5v14M7 9h8a2.5 2.5 0 0 1 0 5H9m0 0 2-2m-2 2 2 2',
  clip: 'M4 5v14M16 5v14M7 12h9M19 9v6',
  filter: 'M4 5h16l-6 7.5V19l-4-2v-4.5z',
  header: 'M4 5h16v14H4zM4 7.6h16M4 10h16M4 14.5h16M12 10v9',
  sum: 'M17 6V5H7l6 7-6 7h10v-1',
  note: 'M20 15a2 2 0 0 1-2 2H8l-4 4V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2zM12 8v6M9 11h6',
  search: 'M11 5a6 6 0 1 1 0 12 6 6 0 0 1 0-12zM15.5 15.5 20 20',
  menu: 'M4 6h16M4 12h16M4 18h16',
  dots: 'M12 5.5h.01M12 12h.01M12 18.5h.01',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  close: 'M6 6l12 12M18 6 6 18',
  swap: 'M4 7h11l-3-3M20 17H9l3 3',
  replace: 'M4 7h11l-3-3M20 17H9l3 3',
  full: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  image: 'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM8.5 8a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zM21 16l-5-5L5 20',
  table: 'M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM3 10h18M3 15h18M9 4v16M15 4v16',
  text: 'M5 7V5h14v2M12 5v14M9 19h6',
  pointer: 'M6 3v15l4-4 3 6 2.5-1.2-3-5.8H18z',
  shape: 'M4 4h9v9H4zM15.5 10a5.5 5.5 0 1 1-6 6',
  line: 'M5 19 19 5',
  bullets: 'M9 6h12M9 12h12M9 18h12M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  numbers: 'M10 6h11M10 12h11M10 18h11M4 5h1v4M3 15h2.5L3 18h2.5',
  play: 'M7 4.5v15l12-7.5z',
  link: 'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  copy: 'M9 9h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1zM5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1',
  layout: 'M4 4h16v16H4zM4 9h16M10 9v11',
  templates: 'M4 5h7v6H4zM4 14h7v5H4zM14 5h6v5h-6zM14 13h6v6h-6z',
  palette: 'M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1.5-2-.8-1.6.3-3 2-3H18a3 3 0 0 0 3-3c0-5.5-4-10-9-10zM7.5 12h.01M9.5 7.5h.01M14.5 7.5h.01',
  alignJustify: 'M4 6h16M4 10h16M4 14h16M4 18h16',
  spacing: 'M10 6h11M10 12h11M10 18h11M5 4v16M5 4 3 6m2-2 2 2M5 20l-2-2m2 2 2-2',
  front: 'M8 8h11v11H8zM5 15V5h10',
  weight: 'M4 6h16M4 11h16M4 11.5h16M4 17h16M4 17.7h16M4 18.4h16',
  motion: 'M14 6a6 6 0 1 1 0 12 6 6 0 0 1 0-12zM3 8h4M2 12h3M3 16h4',
  sliders: 'M4 7h9M17 7h3M15 5v4M4 12h3M11 12h9M9 10v4M4 17h7M15 17h5M13 15v4',
  group: 'M5 5h8v8H5zM11 11h8v8h-8z',
  pen: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
  hidden: 'M4 4l16 16M10 6a9 9 0 0 1 11 6 12 12 0 0 1-2.5 3.6M6.5 7.6A12 12 0 0 0 3 12a9.5 9.5 0 0 0 12.6 5.2M10 10a3 3 0 0 0 4 4',
  speaker: 'M4 4h16v11H4zM12 15v4M8 20h8',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z',
} as const;
export type IconName = keyof typeof ICONS;

const SVG = 'http://www.w3.org/2000/svg';
export function icon(name: IconName, className = ''): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  if (className) svg.setAttribute('class', className);
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', ICONS[name]);
  if (name === 'dots' || name === 'bullets' || name === 'palette') svg.setAttribute('data-dots', '');
  svg.append(path);
  return svg;
}

/** The words of a component, by their key, `{name}` filled. */
export type Say = (key: string, values?: Record<string, string | number>) => string;
export const sayer = (words: Record<string, string>): Say => (key, values = {}) => {
  let text = Object.prototype.hasOwnProperty.call(words, key) ? words[key] : key;
  for (const [name, value] of Object.entries(values)) text = text.split(`{${name}}`).join(String(value));
  return text;
};

const mac = typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test(navigator.platform ?? '');
/** A shortcut as the visitor's keyboard says it. */
export const keys = (text: string): string => (mac ? text.replace(/Ctrl\+/g, '\u2318').replace(/Shift\+/g, '\u21e7').replace(/Alt\+/g, '\u2325') : text);

/** The colours offered: greys, then plain ones, then lighter and darker. */
export const COLORS = [
  '#000000', '#434343', '#666666', '#999999', '#b7b7b7', '#cccccc', '#d9d9d9', '#efefef', '#f3f3f3', '#ffffff',
  '#980000', '#ff0000', '#ff9900', '#ffff00', '#00ff00', '#00ffff', '#4a86e8', '#0000ff', '#9900ff', '#ff00ff',
  '#e6b8af', '#f4cccc', '#fce5cd', '#fff2cc', '#d9ead3', '#d0e0e3', '#c9daf8', '#cfe2f3', '#d9d2e9', '#ead1dc',
  '#dd7e6b', '#ea9999', '#f9cb9c', '#ffe599', '#b6d7a8', '#a2c4c9', '#a4c2f4', '#9fc5e8', '#b4a7d6', '#d5a6bd',
  '#a61c00', '#cc0000', '#e69138', '#f1c232', '#6aa84f', '#45818e', '#3c78d8', '#3d85c6', '#674ea7', '#a64d79',
  '#5b0f00', '#660000', '#783f04', '#7f6000', '#274e13', '#0c343d', '#1c4587', '#073763', '#20124d', '#4c1130',
];

export const FONTS: Array<{ label: string; value: string }> = [
  { label: 'Arial', value: 'Arial, Helvetica, sans-serif' },
  { label: 'Georgia', value: 'Georgia, serif' },
  { label: 'Times New Roman', value: "'Times New Roman', Times, serif" },
  { label: 'Verdana', value: 'Verdana, Geneva, sans-serif' },
  { label: 'Trebuchet', value: "'Trebuchet MS', sans-serif" },
  { label: 'Courier New', value: "'Courier New', Courier, monospace" },
];

/** This page's styles, for another one: a window or a printed page. */
export function copyStyles(page: Document): Promise<unknown> {
  page.documentElement.className = document.documentElement.className;
  return Promise.all(Array.from(document.querySelectorAll<HTMLElement>('link[rel="stylesheet"], style')).map((style) => {
    const copy = page.importNode(style, true) as HTMLLinkElement;
    const address = (style as HTMLLinkElement).href;
    if (address) copy.href = address;
    const ready = address ? new Promise((resolve) => { copy.onload = resolve; copy.onerror = resolve; }) : null;
    page.head.append(copy);
    return ready;
  }));
}

/** A file the visitor keeps. */
export function download(name: string, content: BlobPart, type: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = el('a', { href: url, download: name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** One file picked from the visitor's own, as text or as a data address. */
export function pickFile(accept: string, read: 'text' | 'address'): Promise<{ name: string; content: string } | null> {
  return new Promise((resolve) => {
    const input = el('input', { type: 'file', accept });
    input.addEventListener('cancel', () => resolve(null));
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      const reader = new FileReader();
      reader.onload = () => resolve({ name: file.name, content: String(reader.result) });
      reader.onerror = () => resolve(null);
      if (read === 'text') reader.readAsText(file);
      else reader.readAsDataURL(file);
    });
    input.click();
  });
}
