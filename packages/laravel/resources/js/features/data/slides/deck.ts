/**
 * A deck: its theme, its slides, and what is on them. Read from what the app
 * gives, long or short, and saved as plain values. No page here.
 *
 * Everything is measured in pixels of a slide 1280 wide and 720 high (960 by
 * 720 for the old screens), whatever the size it is shown at.
 */

import type { Box } from './geometry';
import { isShape, type ShapeName } from './shapes';
import { type Align, cleanLook, isColor, isFont, isLink, readText, saveText, type Text, type TextLook, type Token, TOKENS } from './text';

export type Ratio = '16:9' | '4:3';
/** The rows and columns a table can have: what is added stops there, for all of it to come back. */
export const MOST = { row: 500, column: 100 };
export const RATIOS: Record<Ratio, { width: number; height: number }> = { '16:9': { width: 1280, height: 720 }, '4:3': { width: 960, height: 720 } };

export interface Theme {
  id: string;
  colors: Record<Token, string>;
  heading: string;
  body: string;
}
const theme = (id: string, colors: string, heading: string, body = heading): Theme => ({ id, colors: Object.fromEntries(colors.split(' ').map((color, at) => [TOKENS[at], `#${color}`])) as Theme['colors'], heading, body });
const [ARIAL, GEORGIA, TREBUCHET, VERDANA, COURIER] = ['Arial, Helvetica, sans-serif', 'Georgia, serif', "'Trebuchet MS', sans-serif", 'Verdana, Geneva, sans-serif', "'Courier New', Courier, monospace"];
//                   background surface text muted accent inverse second third
export const THEMES: Theme[] = [
  theme('paper', 'ffffff f3f4f6 18181b 6b7280 2563eb ffffff 0d9488 f59e0b', ARIAL),
  theme('ink', '111318 1d212a f4f4f5 9ca3af 8b9cff 111318 5eead4 fbbf24', ARIAL),
  theme('sand', 'faf6ef efe7d8 2f2a22 7d7260 b4532a ffffff 54736a c9952c', GEORGIA, ARIAL),
  theme('ocean', 'f2f7fb dfeaf3 0d2b45 557088 0b6fa4 ffffff 1a9494 f0803c', TREBUCHET),
  theme('forest', '0f2a22 173a30 f2f7f1 9db8ab d7f26b 0f2a22 6ee7b7 f9a66c', TREBUCHET),
  theme('plum', '2a1533 3a2145 fbf4ff c4a8d0 ff8fb1 2a1533 b79cff ffd166', GEORGIA, ARIAL),
  theme('signal', 'ffffff f4f4f4 111111 6b6b6b d92d27 ffffff 111111 f5a524', VERDANA),
  theme('mono', 'f5f5f4 e7e5e4 1c1917 78716c 1c1917 f5f5f4 57534e a8a29e', COURIER, ARIAL),
];

export type Role = 'title' | 'subtitle' | 'body' | 'body2' | 'number' | 'quote' | 'caption' | 'picture';
export type End = 'none' | 'arrow' | 'dot';
export interface Item extends Box {
  id: string;
  type: 'text' | 'shape' | 'image' | 'line' | 'table';
  /** The place of the layout it fills. */
  role?: Role;
  text?: Text;
  /** How its text looks where nothing else is said. */
  look?: TextLook;
  align?: Align;
  valign?: 'top' | 'middle' | 'bottom';
  /** The height of its lines, for the size of the text. */
  leading?: number;
  shape?: ShapeName;
  radius?: number;
  fill?: string;
  stroke?: string;
  weight?: number;
  dash?: 'dashed' | 'dotted';
  /** From 0 to 1. */
  opacity?: number;
  shadow?: boolean;
  src?: string;
  alt?: string;
  fit?: 'cover' | 'contain';
  /** A line goes from the corner at the top left to the one across, unless turned over. */
  flipX?: boolean;
  flipY?: boolean;
  start?: End;
  end?: End;
  /** The texts of a table, row by row, and the share of each row and column. */
  cells?: Text[][];
  rows?: number[];
  columns?: number[];
  header?: boolean;
  /** Those with the same one are picked together. */
  group?: string;
  link?: string;
}
export type MotionKind = 'fade' | 'rise' | 'zoom' | 'wipe';
export interface Motion {
  item: string;
  kind: MotionKind;
  when: 'click' | 'with' | 'after';
}
export type Transition = 'none' | 'fade' | 'slide' | 'push' | 'zoom';
export const TRANSITIONS: Transition[] = ['none', 'fade', 'slide', 'push', 'zoom'];
export const MOTIONS: MotionKind[] = ['fade', 'rise', 'zoom', 'wipe'];
export interface Slide {
  id: string;
  layout: LayoutName;
  background?: string;
  /** A picture under everything. */
  image?: string;
  items: Item[];
  notes?: string;
  transition?: Transition;
  motions?: Motion[];
  /** Passed over when the deck is shown. */
  hidden?: boolean;
}
export interface Deck {
  ratio: Ratio;
  theme: Theme;
  slides: Slide[];
}

/* -------------------------------------------------------------------- layouts */

type Place = Pick<Item, 'x' | 'y' | 'width' | 'height' | 'align' | 'valign' | 'leading' | 'look'> & { role: Role };
const TITLE: Place = { role: 'title', x: 80, y: 52, width: 1120, height: 90, valign: 'middle', look: { size: 44, bold: true }, leading: 1.15 };
const body = (role: 'body' | 'body2', x: number, width: number, y = 176, height = 464): Place => ({ role, x, y, width, height, valign: 'top', look: { size: 28 }, leading: 1.35 });
export const LAYOUTS = {
  title: { places: [{ role: 'title', x: 80, y: 190, width: 1120, height: 200, valign: 'bottom', look: { size: 76, bold: true }, leading: 1.08 }, { role: 'subtitle', x: 80, y: 410, width: 1120, height: 90, valign: 'top', look: { size: 30, color: 'muted' }, leading: 1.3 }] },
  section: { background: 'accent', places: [{ role: 'title', x: 80, y: 230, width: 1040, height: 190, valign: 'bottom', look: { size: 64, bold: true, color: 'inverse' }, leading: 1.1 }, { role: 'subtitle', x: 80, y: 440, width: 1040, height: 80, valign: 'top', look: { size: 28, color: 'inverse' }, leading: 1.3 }] },
  content: { places: [TITLE, body('body', 80, 1120)] },
  columns: { places: [TITLE, body('body', 80, 540), body('body2', 660, 540)] },
  picture: { places: [{ ...TITLE, y: 96, width: 540, height: 140, valign: 'bottom' }, body('body', 80, 540, 262, 380), { role: 'picture', x: 680, y: 0, width: 600, height: 720 }] },
  heading: { places: [TITLE] },
  number: { places: [{ role: 'number', x: 80, y: 150, width: 1120, height: 260, align: 'center', valign: 'bottom', look: { size: 210, bold: true, color: 'accent' }, leading: 1 }, { role: 'caption', x: 200, y: 430, width: 880, height: 130, align: 'center', valign: 'top', look: { size: 32, color: 'muted' }, leading: 1.3 }] },
  quote: { places: [{ role: 'quote', x: 140, y: 150, width: 1000, height: 300, valign: 'middle', look: { size: 48, italic: true }, leading: 1.3 }, { role: 'caption', x: 140, y: 474, width: 1000, height: 70, valign: 'top', look: { size: 26, color: 'muted' }, leading: 1.3 }] },
  blank: { places: [] },
} satisfies Record<string, { background?: Token; places: Place[] }>;
export type LayoutName = keyof typeof LAYOUTS;
export const layoutNames = Object.keys(LAYOUTS) as LayoutName[];
const layoutOf = (name: LayoutName): { background?: Token; places: Place[] } => LAYOUTS[name];
export const placesOf = (name: LayoutName): Place[] => layoutOf(name).places;
/** The texts that take the theme's font for titles. */
export const isHeading = (role: Role | undefined): boolean => role === 'title' || role === 'number' || role === 'quote';

export const newId = (): string => Math.random().toString(36).slice(2, 9);
const blank = (): Text => [{ runs: [{ text: '' }] }];

/** The empty places of a layout. */
export function places(name: LayoutName, ratio: Ratio): Item[] {
  const scale = RATIOS[ratio].width / 1280;
  return layoutOf(name).places.map((place) => ({ ...place, id: newId(), type: place.role === 'picture' ? 'image' : 'text', x: Math.round(place.x * scale), width: Math.round(place.width * scale), ...(place.role === 'picture' ? { fit: 'cover' as const } : { text: blank() }) }));
}
export const newSlide = (layout: LayoutName, ratio: Ratio): Slide => ({ id: newId(), layout, ...(layoutOf(layout).background ? { background: layoutOf(layout).background } : {}), items: places(layout, ratio) });
export const isEmpty = (item: Item): boolean => (item.type === 'image' ? !item.src : item.type === 'text' ? !item.text || item.text.every((paragraph) => paragraph.runs.every((run) => !run.text)) : false);

/** The same slide in another layout: what fills a place goes to its new one, what is written is never lost. */
export function applyLayout(slide: Slide, name: LayoutName, ratio: Ratio): Slide {
  const left = [...slide.items];
  const take = (role: Role): Item | undefined => {
    const wanted: Role[] = role === 'body' ? ['body', 'quote', 'caption', 'subtitle'] : role === 'subtitle' || role === 'caption' ? [role, 'subtitle', 'caption', 'body'] : role === 'quote' ? ['quote', 'body'] : role === 'title' ? ['title', 'number'] : role === 'number' ? ['number', 'title'] : [role];
    for (const one of wanted) {
      const at = left.findIndex((item) => item.role === one && !isEmpty(item));
      if (at >= 0) return left.splice(at, 1)[0];
    }
    return undefined;
  };
  const placed = places(name, ratio).map((place) => {
    const item = take(place.role!);
    return item ? { ...item, ...place, id: item.id, ...(item.type === 'image' ? { src: item.src, alt: item.alt } : { text: item.text }) } : place;
  });
  const others = left.filter((item) => !item.role || !isEmpty(item)).map((item) => (item.role ? { ...item, role: undefined } : item));
  const was = layoutOf(slide.layout).background;
  const { background, ...rest } = slide;
  const next = !background || background === was ? layoutOf(name).background : background;
  return { ...rest, layout: name, ...(next ? { background: next } : {}), items: [...placed, ...others] };
}

/* -------------------------------------------------------------------- read */

type Given = Record<string, unknown>;
const plain = (value: unknown): value is Given => typeof value === 'object' && value !== null && !Array.isArray(value);
const within = (value: unknown, least: number, most: number, usual?: number): number | undefined => (value === null || value === undefined || value === '' || !Number.isFinite(Number(value)) ? usual : Math.min(most, Math.max(least, Number(value))));
const oneOf = <T extends string>(value: unknown, list: readonly T[]): T | undefined => (list.includes(value as T) ? (value as T) : undefined);
export const isImage = (value: unknown): value is string => typeof value === 'string' && (/^data:image\/(png|jpe?g|gif|webp|avif|svg\+xml)[;,]/i.test(value) || /^(https?:)?\/\/[^\s"'<>]+$/i.test(value) || /^(\/|\.\/|blob:)[^\s"'<>]*$/i.test(value));

export function readTheme(given: unknown): Theme {
  const known = (id: unknown) => THEMES.find((one) => one.id === id);
  if (typeof given === 'string') return known(given) ?? THEMES[0];
  if (!plain(given)) return THEMES[0];
  const base = known(given.base) ?? known(given.id) ?? THEMES[0];
  const colors = { ...base.colors };
  if (plain(given.colors)) for (const token of TOKENS) if (typeof given.colors[token] === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(given.colors[token] as string)) colors[token] = given.colors[token] as string;
  return { id: typeof given.id === 'string' && given.id ? given.id.slice(0, 40) : 'own', colors, heading: isFont(given.heading) ? given.heading : base.heading, body: isFont(given.body) ? given.body : base.body };
}

export function readItem(given: unknown): Item | null {
  if (!plain(given)) return null;
  const type = oneOf(given.type, ['text', 'shape', 'image', 'line', 'table'] as const) ?? (isShape(given.shape) ? 'shape' : given.src ? 'image' : given.cells ? 'table' : given.text !== undefined ? 'text' : null);
  if (!type) return null;
  const size = (name: string, usual: number) => within(given[name], type === 'line' ? 0 : 4, 10_000, usual)!;
  const item: Item = { id: typeof given.id === 'string' && given.id ? given.id.slice(0, 40) : newId(), type, x: within(given.x, -10_000, 10_000, 80)!, y: within(given.y, -10_000, 10_000, 80)!, width: size('width', 400), height: size('height', type === 'text' ? 60 : 240) };
  const put = <K extends keyof Item>(name: K, value: Item[K] | undefined) => { if (value !== undefined && value !== false) item[name] = value; };
  const turned = within(given.rotation, -3600, 3600);
  if (turned) item.rotation = ((Math.round(turned * 10) / 10) % 360 + 360) % 360 || undefined;
  if (!item.rotation) delete item.rotation;
  put('role', oneOf(given.role, ['title', 'subtitle', 'body', 'body2', 'number', 'quote', 'caption', 'picture'] as const));
  const opacity = within(given.opacity, 0, 1);
  if (opacity !== undefined && opacity < 1) item.opacity = opacity;
  put('shadow', given.shadow === true);
  put('group', typeof given.group === 'string' && given.group ? given.group.slice(0, 40) : undefined);
  put('link', isLink(given.link) ? given.link : undefined);
  put('alt', typeof given.alt === 'string' && given.alt ? given.alt.slice(0, 1000) : undefined);
  if (type !== 'image') {
    put('fill', isColor(given.fill) ? given.fill : undefined);
  }
  put('stroke', isColor(given.stroke) ? given.stroke : undefined);
  put('weight', within(given.weight, 0, 60));
  put('dash', oneOf(given.dash, ['dashed', 'dotted'] as const));
  put('radius', within(given.radius, 0, 400) || undefined);
  if (type === 'text' || type === 'shape') item.text = readText(given.text);
  if (type === 'text' || type === 'shape' || type === 'table') {
    const look = cleanLook(given.look);
    if (Object.keys(look).length) item.look = look;
    put('align', oneOf(given.align, ['left', 'center', 'right', 'justify'] as const));
    put('valign', oneOf(given.valign, ['top', 'middle', 'bottom'] as const));
    put('leading', within(given.leading, 0.5, 4));
  }
  if (type === 'shape') item.shape = isShape(given.shape) ? given.shape : 'rectangle';
  if (type === 'image') {
    if (isImage(given.src)) item.src = given.src;
    else if (item.role !== 'picture') return null;
    put('fit', oneOf(given.fit, ['cover', 'contain'] as const));
  }
  if (type === 'line') {
    put('flipX', given.flipX === true);
    put('flipY', given.flipY === true);
    put('start', oneOf(given.start, ['arrow', 'dot'] as const));
    put('end', oneOf(given.end, ['arrow', 'dot'] as const));
  }
  if (type === 'table') {
    const rows = (Array.isArray(given.cells) ? given.cells : []).filter(Array.isArray).slice(0, MOST.row) as unknown[][];
    const width = Math.min(MOST.column, Math.max(1, ...rows.map((row) => row.length)));
    item.cells = (rows.length ? rows : [[]]).map((row) => Array.from({ length: width }, (_, at) => readText(row[at])));
    const shares = (list: unknown, count: number) => { const read = Array.isArray(list) ? list.map((share) => within(share, 0.01, 1000, 1)!) : []; return Array.from({ length: count }, (_, at) => read[at] ?? 1); };
    item.rows = shares(given.rows, item.cells.length);
    item.columns = shares(given.columns, width);
    put('header', given.header === true);
  }
  return item;
}

const TEXTS: Role[] = ['title', 'subtitle', 'body', 'body2', 'number', 'quote', 'caption'];
/** Lines given for a body are its points. */
const points = (given: unknown): Text => {
  const text = readText(given);
  return Array.isArray(given) && given.length > 1 ? text.map((paragraph) => (paragraph.list ? paragraph : { ...paragraph, list: 'bullet' as const })) : text;
};
function layoutFor(from: Given): LayoutName {
  if (Array.isArray(from.items)) return 'blank';
  if (from.number !== undefined) return 'number';
  if (from.quote !== undefined) return 'quote';
  if (from.picture !== undefined) return 'picture';
  if (from.body2 !== undefined) return 'columns';
  if (from.body !== undefined) return 'content';
  return from.subtitle !== undefined ? 'title' : from.title !== undefined ? 'heading' : 'blank';
}
export function readSlide(given: unknown, ratio: Ratio): Slide {
  const from: Given = plain(given) ? given : typeof given === 'string' ? { title: given } : {};
  const layout = oneOf(from.layout, layoutNames) ?? layoutFor(from);
  const slide: Slide = { id: typeof from.id === 'string' && from.id ? from.id.slice(0, 40) : newId(), layout, items: [] };
  if (Array.isArray(from.items)) slide.items = from.items.slice(0, 500).map(readItem).filter((item): item is Item => item !== null);
  if (!Array.isArray(from.items) || TEXTS.some((role) => from[role] !== undefined) || from.picture !== undefined) {
    const filled = places(layout, ratio).map((place) => {
      const value = from[place.role!];
      if (place.type === 'image') return { ...place, ...(isImage(value) ? { src: value } : plain(value) && isImage(value.src) ? { src: value.src, ...(typeof value.alt === 'string' ? { alt: value.alt } : {}) } : {}) };
      return value === undefined || value === null ? place : { ...place, text: place.role === 'body' || place.role === 'body2' ? points(value) : readText(value) };
    });
    slide.items = [...filled, ...slide.items];
  }
  const background = isColor(from.background) ? from.background : from.background === undefined && !Array.isArray(from.items) ? layoutOf(layout).background : undefined;
  if (background) slide.background = background;
  if (isImage(from.image)) slide.image = from.image;
  if (typeof from.notes === 'string' && from.notes) slide.notes = from.notes;
  const transition = oneOf(from.transition, TRANSITIONS);
  if (transition && transition !== 'none') slide.transition = transition;
  if (from.hidden === true) slide.hidden = true;
  const known = new Set<string>();
  slide.items = slide.items.map((item) => { const fresh = known.has(item.id) ? { ...item, id: newId() } : item; known.add(fresh.id); return fresh; });
  if (Array.isArray(from.motions)) {
    const motions = from.motions.filter(plain).filter((one) => known.has(String(one.item))).map((one): Motion => ({ item: String(one.item), kind: oneOf(one.kind, MOTIONS) ?? 'fade', when: oneOf(one.when, ['click', 'with', 'after'] as const) ?? 'click' }));
    if (motions.length) slide.motions = motions;
  }
  return slide;
}
/** What is given: a deck, a list of slides, or their JSON. */
export function readDeck(given: unknown): Deck {
  let value = given;
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value || 'null');
    } catch {
      value = null;
    }
  }
  const from: Given = Array.isArray(value) ? { slides: value } : plain(value) ? value : {};
  const ratio = oneOf(from.ratio, ['16:9', '4:3'] as const) ?? '16:9';
  const slides = (Array.isArray(from.slides) ? from.slides : []).slice(0, 1000).map((slide) => readSlide(slide, ratio));
  const known = new Set<string>();
  for (const slide of slides) {
    if (known.has(slide.id)) slide.id = newId();
    known.add(slide.id);
  }
  return { ratio, theme: readTheme(from.theme), slides: slides.length ? slides : [newSlide('title', ratio)] };
}

/* -------------------------------------------------------------------- saved */

const round = (value: number): number => Math.round(value * 100) / 100;
export function saveItem(item: Item): Given {
  const saved: Given = {};
  for (const [name, value] of Object.entries(item)) {
    if (value === undefined || value === null || value === false) continue;
    if (name === 'text') saved.text = saveText(value as Text);
    else if (name === 'cells') saved.cells = (value as Text[][]).map((row) => row.map(saveText));
    else saved[name] = typeof value === 'number' ? round(value) : value;
  }
  return saved;
}
export function saveDeck(deck: Deck): Given {
  const { theme } = deck;
  return {
    ratio: deck.ratio,
    theme: THEMES.includes(theme) ? theme.id : { ...theme },
    slides: deck.slides.map(({ items, ...slide }) => ({ ...Object.fromEntries(Object.entries(slide).filter(([, value]) => value !== undefined && value !== false)), items: items.map(saveItem) })),
  };
}
