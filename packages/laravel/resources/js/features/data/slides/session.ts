/** A deck being worked on: what is picked in it, what each command does, and the way back. It draws nothing. */

import { applyLayout, type Deck, type Item, isEmpty, type LayoutName, MOST, type Motion, newId, newSlide, RATIOS, readDeck, readItem, readSlide, saveDeck, saveItem, type Slide, type Theme, type Transition } from './deck';
import { finder } from '../../../shared/text';
import { around, bounds, type Box, follow } from './geometry';
import { cut, endOf, format, insert, lookAt, type LookChange, over, type ParagraphChange, paragraphText, plainText, shape, type Text } from './text';

interface State {
  deck: Deck;
  at: string;
  chosen: string[];
}
/** Taken back, a change shows the slide it was made on; made again, the one it led to. */
interface Step {
  before: State;
  after: State;
}
export interface Changed {
  deck: boolean;
}
export interface Found {
  slide: string;
  item: string;
  cell?: [number, number];
  p: number;
  o: number;
  length: number;
}
export type Side = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom';
const MOST_STEPS = 200;
/** Small changes of one kind, as the letters of a word, are one step back. */
const TOGETHER = 1200;

/** The same slide on a wider or a narrower one. */
function inRatio(slide: Slide, from: Deck['ratio'], to: Deck['ratio']): Slide {
  if (from === to) return slide;
  const scale = RATIOS[to].width / RATIOS[from].width;
  // A shape and a picture keep their own; the rest is as wide as the slide lets it.
  const own = (item: Item) => item.type === 'shape' || (item.type === 'image' && item.role !== 'picture');
  const move = (item: Item): Item => (own(item) ? { ...item, x: (item.x + item.width / 2) * scale - item.width / 2 } : { ...item, x: item.x * scale, width: item.width * scale });
  return { ...slide, items: slide.items.map(move) };
}

/** The motions of what is still on the slide. */
const motionsLeft = ({ items, motions }: Slide): Partial<Slide> => {
  const left = motions?.filter((motion) => items.some((item) => item.id === motion.item));
  return left ? { motions: left.length ? left : undefined } : {};
};

export class Session {
  deck: Deck;
  index = 0;
  /** The slides picked in the strip: the one shown is always in it. */
  picked = new Set<string>();
  /** What is picked on the slide. */
  chosen: string[] = [];
  /** What a gesture is doing to the slide, before it is let go. */
  draft: Slide | null = null;
  private back: Step[] = [];
  private forth: Step[] = [];
  private last = { key: '', at: 0 };
  private listeners = new Set<(changed: Changed) => void>();

  constructor(value: unknown) {
    this.deck = readDeck(value);
    this.picked = new Set([this.slide.id]);
  }

  get slide(): Slide {
    return this.deck.slides[this.index];
  }
  /** As it shows now: a gesture's changes included. */
  get shown(): Slide {
    return this.draft ?? this.slide;
  }
  get size(): { width: number; height: number } {
    return RATIOS[this.deck.ratio];
  }
  get items(): Item[] {
    return this.shown.items.filter((item) => this.chosen.includes(item.id));
  }
  /** The one thing picked, when there is one. */
  get item(): Item | null {
    const { items } = this;
    return items.length === 1 ? items[0] : null;
  }
  find(id: string): Item | undefined {
    return this.shown.items.find((item) => item.id === id);
  }

  listen(listener: (changed: Changed) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  tell(deck = false): void {
    for (const listener of this.listeners) listener({ deck });
  }

  load(value: unknown): void {
    const { id } = this.slide;
    this.deck = readDeck(value);
    this.back = [];
    this.forth = [];
    this.draft = null;
    const same = this.deck.slides.findIndex((slide) => slide.id === id);
    this.index = same >= 0 ? same : Math.min(this.index, this.deck.slides.length - 1);
    this.settle();
    this.tell();
  }
  save(): Record<string, unknown> {
    return saveDeck(this.deck);
  }

  private settle(): void {
    const ids = new Set(this.deck.slides.map((slide) => slide.id));
    this.picked = new Set([...this.picked].filter((id) => ids.has(id)));
    if (!this.picked.has(this.slide.id)) this.picked = new Set([this.slide.id]);
    this.chosen = this.chosen.filter((id) => this.slide.items.some((item) => item.id === id));
  }
  /** A change that can be taken back. With a `key`, those that follow each other closely are one. */
  commit(deck: Deck, more: { index?: number; chosen?: string[]; key?: string } = {}): void {
    this.draft = null;
    if (deck === this.deck) return this.tell();
    const now = Date.now();
    const joined = more.key !== undefined && more.key === this.last.key && now - this.last.at < TOGETHER;
    const before = this.state;
    this.last = { key: more.key ?? '', at: now };
    this.forth = [];
    this.deck = deck;
    if (more.index !== undefined) {
      this.index = Math.max(0, Math.min(more.index, deck.slides.length - 1));
      this.picked = new Set([this.slide.id]);
    } else this.index = Math.min(this.index, deck.slides.length - 1);
    if (more.chosen) this.chosen = more.chosen;
    this.settle();
    const last = this.back[this.back.length - 1];
    if (joined && last) last.after = this.state;
    else this.back.push({ before, after: this.state });
    if (this.back.length > MOST_STEPS) this.back.shift();
    this.tell(true);
  }
  private get state(): State {
    return { deck: this.deck, at: this.slide.id, chosen: this.chosen };
  }
  get canUndo(): boolean {
    return this.back.length > 0;
  }
  get canRedo(): boolean {
    return this.forth.length > 0;
  }
  undo(): void {
    const step = this.back.pop();
    if (!step) return;
    this.forth.push(step);
    this.go(step.before);
  }
  redo(): void {
    const step = this.forth.pop();
    if (!step) return;
    this.back.push(step);
    this.go(step.after);
  }
  private go({ deck, at, chosen }: State): void {
    this.deck = deck;
    this.draft = null;
    this.last = { key: '', at: 0 };
    const index = deck.slides.findIndex((slide) => slide.id === at);
    this.index = index >= 0 ? index : Math.min(this.index, deck.slides.length - 1);
    this.picked = new Set([this.slide.id]);
    this.chosen = chosen;
    this.settle();
    this.tell(true);
  }

  /* ------------------------------------------------------------------ slides */

  open(index: number, how: 'one' | 'add' | 'to' = 'one'): void {
    const to = Math.max(0, Math.min(index, this.deck.slides.length - 1));
    const { slides } = this.deck;
    if (how === 'to') {
      const [first, last] = [Math.min(this.index, to), Math.max(this.index, to)];
      this.picked = new Set(slides.slice(first, last + 1).map((slide) => slide.id));
      return this.tell();
    }
    if (how === 'add') {
      const { id } = slides[to];
      if (this.picked.has(id) && this.picked.size > 1) {
        this.picked.delete(id);
        if (id === this.slide.id) this.index = slides.findIndex((slide) => this.picked.has(slide.id));
      } else {
        this.picked.add(id);
        this.index = to;
      }
    } else {
      this.index = to;
      this.picked = new Set([slides[to].id]);
    }
    this.chosen = [];
    this.draft = null;
    this.tell();
  }
  private slides(slides: Slide[], index = this.index): void {
    this.commit({ ...this.deck, slides }, { index, chosen: [] });
  }
  addSlide(layout: LayoutName = this.slide.layout === 'title' ? 'content' : this.slide.layout, at = this.index + 1): void {
    this.slides([...this.deck.slides.slice(0, at), newSlide(layout, this.deck.ratio), ...this.deck.slides.slice(at)], at);
  }
  insertSlides(given: unknown[], at = this.index + 1): void {
    const added = given.map((slide) => ({ ...readSlide(slide, this.deck.ratio), id: newId() }));
    if (added.length) this.slides([...this.deck.slides.slice(0, at), ...added, ...this.deck.slides.slice(at)], at);
  }
  /** Nothing is written yet: one slide, its places empty. */
  get blank(): boolean {
    const { slides } = this.deck;
    return slides.length === 1 && !slides[0].notes && slides[0].items.every((item) => item.role !== undefined && isEmpty(item));
  }
  /** A ready-made deck, in place of this one with its theme, or its slides after the one that is open. */
  useDeck(value: unknown, how: 'replace' | 'add'): void {
    const { ratio } = this.deck;
    const given = readDeck(value);
    const added = given.slides.map((slide) => ({ ...inRatio(slide, given.ratio, ratio), id: newId() }));
    if (how === 'add') return this.slides([...this.deck.slides.slice(0, this.index + 1), ...added, ...this.deck.slides.slice(this.index + 1)], this.index + 1);
    this.commit({ ratio, theme: given.theme, slides: added }, { index: 0, chosen: [] });
  }
  duplicateSlides(): void {
    const last = Math.max(...this.deck.slides.map((slide, at) => (this.picked.has(slide.id) ? at : -1)));
    this.insertSlides(this.takeSlides(), last + 1);
  }
  takeSlides(): unknown[] {
    const saved = this.save().slides as Array<{ id: string }>;
    return saved.filter((slide) => this.picked.has(slide.id));
  }
  removeSlides(): void {
    const left = this.deck.slides.filter((slide) => !this.picked.has(slide.id));
    const first = this.deck.slides.findIndex((slide) => this.picked.has(slide.id));
    this.slides(left.length ? left : [newSlide('title', this.deck.ratio)], Math.min(first, Math.max(0, left.length - 1)));
  }
  /** The slides picked go before the one that is at `to` now. */
  moveSlides(to: number): void {
    const { slides } = this.deck;
    const moved = slides.filter((slide) => this.picked.has(slide.id));
    const before = slides.slice(0, to).filter((slide) => !this.picked.has(slide.id));
    const after = slides.slice(to).filter((slide) => !this.picked.has(slide.id));
    const next = [...before, ...moved, ...after];
    if (next.every((slide, at) => slide === slides[at])) return;
    const { picked, slide } = this;
    this.commit({ ...this.deck, slides: next }, { index: next.indexOf(slide) });
    this.picked = picked;
    this.tell();
  }
  private changeSlides(change: (slide: Slide) => Slide, all = false): void {
    this.commit({ ...this.deck, slides: this.deck.slides.map((slide) => (all || this.picked.has(slide.id) ? change(slide) : slide)) });
  }
  hideSlides(hidden = !this.slide.hidden): void {
    this.changeSlides((slide) => ({ ...slide, hidden: hidden || undefined }));
  }
  setLayout(layout: LayoutName): void {
    this.changeSlides((slide) => {
      const next = applyLayout(slide, layout, this.deck.ratio);
      return { ...next, ...motionsLeft(next) };
    });
  }
  setBackground(change: { background?: string | null; image?: string | null }, all = false): void {
    this.changeSlides((slide) => ({ ...slide, ...('background' in change ? { background: change.background ?? undefined } : {}), ...('image' in change ? { image: change.image ?? undefined } : {}) }), all);
  }
  setTransition(transition: Transition, all = false): void {
    this.changeSlides((slide) => ({ ...slide, transition: transition === 'none' ? undefined : transition }), all);
  }
  setTheme(theme: Theme): void {
    if (theme !== this.deck.theme) this.commit({ ...this.deck, theme });
  }
  setRatio(ratio: Deck['ratio']): void {
    if (ratio === this.deck.ratio) return;
    this.commit({ ...this.deck, ratio, slides: this.deck.slides.map((slide) => inRatio(slide, this.deck.ratio, ratio)) });
  }
  setNotes(notes: string): void {
    this.set({ ...this.slide, notes: notes || undefined }, { key: `notes:${this.slide.id}` });
  }

  /* ------------------------------------------------------------------ what is on the slide */

  private set(slide: Slide, more: { chosen?: string[]; key?: string } = {}): void {
    this.commit({ ...this.deck, slides: this.deck.slides.map((one) => (one.id === slide.id ? slide : one)) }, more);
  }
  /** Those of a group come with one of them. */
  whole(ids: string[]): string[] {
    const groups = new Set(this.shown.items.filter((item) => ids.includes(item.id) && item.group).map((item) => item.group));
    return this.shown.items.filter((item) => ids.includes(item.id) || (item.group && groups.has(item.group))).map((item) => item.id);
  }
  choose(ids: string[], add = false): void {
    const whole = this.whole(ids);
    if (!add) this.chosen = whole;
    else this.chosen = whole.every((id) => this.chosen.includes(id)) ? this.chosen.filter((id) => !whole.includes(id)) : [...new Set([...this.chosen, ...whole])];
    this.tell();
  }
  /** Change what is picked, or only show the change while a gesture lasts. */
  update(change: (item: Item) => Item, options: { draft?: boolean; ids?: string[]; key?: string } = {}): void {
    const ids = options.ids ?? this.chosen;
    // What a gesture does starts again each time from what was there before it.
    const slide = { ...this.slide, items: this.slide.items.map((item) => (ids.includes(item.id) ? change(item) : item)) };
    if (!options.draft) return this.set(slide, { key: options.key });
    this.draft = slide;
    this.tell();
  }
  keep(): void {
    if (this.draft) this.set(this.draft);
  }
  drop(): void {
    this.draft = null;
    this.tell();
  }

  add(items: Item[]): void {
    this.set({ ...this.slide, items: [...this.slide.items, ...items] }, { chosen: items.map((item) => item.id) });
  }
  remove(): void {
    const { chosen } = this;
    if (!chosen.length) return;
    // A place of the layout that is written in is emptied first.
    const items = this.slide.items.flatMap((item): Item[] => {
      if (!chosen.includes(item.id)) return [item];
      if (!item.role || isEmpty(item)) return [];
      return [item.type === 'image' ? { ...item, src: undefined, alt: undefined } : { ...item, text: [{ runs: [{ text: '' }] }] }];
    });
    this.set({ ...this.slide, items, ...motionsLeft({ ...this.slide, items }) }, { chosen: [] });
  }
  /** Copies with names of their own, their groups too. */
  private copies(given: unknown[], by: number): Item[] {
    const groups = new Map<string, string>();
    return given.map(readItem).filter((item): item is Item => item !== null).map((item) => {
      if (item.group && !groups.has(item.group)) groups.set(item.group, newId());
      return { ...item, id: newId(), role: undefined, x: item.x + by, y: item.y + by, ...(item.group ? { group: groups.get(item.group) } : {}) };
    });
  }
  takeItems(): unknown[] {
    return this.items.filter((item) => !isEmpty(item) || !item.role).map(saveItem);
  }
  insertItems(given: unknown[], by = 0): void {
    const added = this.copies(given, by);
    if (added.length) this.add(added);
  }
  duplicate(): void {
    this.insertItems(this.takeItems(), 24);
  }
  order(how: 'front' | 'back' | 'forward' | 'backward'): void {
    const { items } = this.slide;
    const mine = (item: Item) => this.chosen.includes(item.id);
    let next = [...items];
    if (how === 'front') next = [...items.filter((item) => !mine(item)), ...items.filter(mine)];
    else if (how === 'back') next = [...items.filter(mine), ...items.filter((item) => !mine(item))];
    else {
      const step = how === 'forward' ? -1 : 1;
      for (let at = how === 'forward' ? next.length - 2 : 1; at >= 0 && at < next.length; at += step) if (mine(next[at]) && !mine(next[at - step])) [next[at], next[at - step]] = [next[at - step], next[at]];
    }
    if (next.some((item, at) => item !== items[at])) this.set({ ...this.slide, items: next });
  }
  /** One thing against the slide; several, against the box around them. A group moves as one. */
  align(side: Side): void {
    const { items } = this;
    if (!items.length) return;
    const parts = this.parts(items);
    const frame: Box = parts.length > 1 ? around(items) : { x: 0, y: 0, ...this.size };
    const by = new Map<string, { x: number; y: number }>();
    for (const part of parts) {
      const box = around(part);
      const x = side === 'left' ? frame.x - box.x : side === 'right' ? frame.x + frame.width - box.x - box.width : side === 'center' ? frame.x + frame.width / 2 - box.x - box.width / 2 : 0;
      const y = side === 'top' ? frame.y - box.y : side === 'bottom' ? frame.y + frame.height - box.y - box.height : side === 'middle' ? frame.y + frame.height / 2 - box.y - box.height / 2 : 0;
      for (const item of part) by.set(item.id, { x, y });
    }
    this.update((item) => ({ ...item, x: item.x + by.get(item.id)!.x, y: item.y + by.get(item.id)!.y }));
  }
  private parts(items: Item[]): Item[][] {
    const parts = new Map<string, Item[]>();
    for (const item of items) parts.set(item.group ?? item.id, [...(parts.get(item.group ?? item.id) ?? []), item]);
    return [...parts.values()];
  }
  /** The same room between each. */
  distribute(axis: 'x' | 'y'): void {
    const long = axis === 'x' ? 'width' : 'height';
    const parts = this.parts(this.items).map((part) => ({ part, box: around(part) })).sort((a, b) => a.box[axis] - b.box[axis]);
    if (parts.length < 3) return;
    const frame = around(parts.map(({ box }) => box));
    const room = (frame[long] - parts.reduce((sum, { box }) => sum + box[long], 0)) / (parts.length - 1);
    let at = frame[axis];
    const by = new Map<string, number>();
    for (const { part, box } of parts) {
      for (const item of part) by.set(item.id, at - box[axis]);
      at += box[long] + room;
    }
    this.update((item) => ({ ...item, [axis]: item[axis] + by.get(item.id)! }));
  }
  get canGroup(): boolean {
    return this.chosen.length > 1 && this.parts(this.items).length > 1;
  }
  get canUngroup(): boolean {
    return this.items.some((item) => item.group);
  }
  group(): void {
    const id = newId();
    // Side by side in the pile too, where the highest of them was.
    const { items } = this.slide;
    const mine = items.filter((item) => this.chosen.includes(item.id));
    const top = items.lastIndexOf(mine[mine.length - 1]);
    const under = items.slice(0, top).filter((item) => !mine.includes(item));
    this.set({ ...this.slide, items: [...under, ...mine.map((item) => ({ ...item, group: id })), ...items.slice(top + 1)] });
  }
  ungroup(): void {
    this.update((item) => ({ ...item, group: undefined }));
  }
  nudge(x: number, y: number): void {
    this.update((item) => ({ ...item, x: item.x + x, y: item.y + y }), { key: `nudge:${this.chosen.join()}` });
  }
  /** The box around what is picked goes from one place to another. */
  stretch(from: Box, to: Box, draft: boolean): void {
    this.update((item) => ({ ...item, ...follow(item, from, to) }), { draft });
  }
  get frame(): Box | null {
    const { items } = this;
    if (!items.length) return null;
    return items.length === 1 ? items[0] : around(items);
  }
  /** What is on the slide and not picked: a moved thing settles on it. */
  get others(): Box[] {
    return this.slide.items.filter((item) => !this.chosen.includes(item.id) && item.type !== 'line').map(bounds);
  }

  /* ------------------------------------------------------------------ texts */

  setText(id: string, text: Text, more: { height?: number; key?: string; cell?: [number, number] } = {}): void {
    this.update((item) => {
      if (more.cell) return { ...item, cells: item.cells!.map((row, r) => row.map((one, c) => (r === more.cell![0] && c === more.cell![1] ? text : one))) };
      return { ...item, text, ...(more.height === undefined ? {} : { height: more.height }) };
    }, { ids: [id], key: more.key });
  }
  /** Every text picked, whole. What each word says for itself goes, so that all is the same. */
  setLook(change: LookChange): void {
    const all = (text: Text) => format(text, { p: 0, o: 0 }, endOf(text), Object.fromEntries(Object.keys(change).map((name) => [name, null])) as LookChange);
    const alone = 'link' in change;
    this.update((item) => {
      if (item.type === 'image' || item.type === 'line') return item;
      if (alone) return item.text ? { ...item, text: format(item.text, { p: 0, o: 0 }, endOf(item.text), change) } : item;
      const look = over(item.look ?? {}, change);
      return { ...item, look, ...(item.text ? { text: all(item.text) } : {}), ...(item.cells ? { cells: item.cells.map((row) => row.map(all)) } : {}) };
    });
  }
  setParagraphs(change: ParagraphChange): void {
    this.update((item) => {
      if ('align' in change && item.type !== 'image' && item.type !== 'line') item = { ...item, align: change.align ?? undefined };
      const all = (text: Text) => shape(text, 0, text.length - 1, 'align' in change ? { ...change, align: null } : change);
      return { ...item, ...(item.text ? { text: all(item.text) } : {}), ...(item.cells ? { cells: item.cells.map((row) => row.map(all)) } : {}) };
    });
  }

  /* ------------------------------------------------------------------ tables */

  changeTable(id: string, axis: 'row' | 'column', at: number, by: 1 | -1): void {
    this.update((item) => {
      if (!item.cells) return item;
      const [name, long] = axis === 'row' ? (['rows', 'height'] as const) : (['columns', 'width'] as const);
      const shares = [...item[name]!];
      const total = shares.reduce((sum, share) => sum + share, 0);
      if (by < 0 ? shares.length < 2 : shares.length >= MOST[axis]) return item;
      const share = by > 0 ? shares[Math.min(at, shares.length - 1)] : shares[at];
      if (by > 0) shares.splice(at, 0, share);
      else shares.splice(at, 1);
      const empty = (): Text => [{ runs: [{ text: '' }] }];
      const cells = axis === 'row' ? (by > 0 ? [...item.cells.slice(0, at), item.cells[0].map(empty), ...item.cells.slice(at)] : item.cells.filter((_, row) => row !== at)) : item.cells.map((row) => (by > 0 ? [...row.slice(0, at), empty(), ...row.slice(at)] : row.filter((_, column) => column !== at)));
      return { ...item, cells, [name]: shares, [long]: item[long] * ((total + by * share) / total) };
    }, { ids: [id] });
  }

  /** The edge between two rows or columns goes to a share of the table's length. */
  moveEdge(id: string, axis: 'row' | 'column', at: number, to: number, draft: boolean): void {
    this.update((item) => {
      const name = axis === 'row' ? 'rows' : 'columns';
      const shares = [...(item[name] ?? [])];
      const total = shares.reduce((sum, share) => sum + share, 0);
      const before = shares.slice(0, at).reduce((sum, share) => sum + share, 0);
      const both = shares[at] + shares[at + 1];
      const least = Math.min(total * 0.02, both / 2);
      shares[at] = Math.max(least, Math.min(both - least, to * total - before));
      shares[at + 1] = both - shares[at];
      return { ...item, [name]: shares };
    }, { ids: [id], draft });
  }

  /* ------------------------------------------------------------------ what comes one after the other */

  setMotions(motions: Motion[]): void {
    this.set({ ...this.slide, motions: motions.length ? motions : undefined });
  }
  addMotion(kind: Motion['kind']): void {
    const added = this.chosen.map((item, at): Motion => ({ item, kind, when: at ? 'with' : 'click' }));
    this.setMotions([...(this.slide.motions ?? []).filter((motion) => !this.chosen.includes(motion.item)), ...added]);
  }

  /* ------------------------------------------------------------------ found and replaced */

  search(query: string, exact = false): Found[] {
    if (!query) return [];
    const wanted = finder(query, exact);
    const found: Found[] = [];
    const look = (text: Text | undefined, slide: string, item: string, cell?: [number, number]) => text?.forEach((paragraph, p) => {
      for (const { 0: words, index } of paragraphText(paragraph).matchAll(wanted)) found.push({ slide, item, cell, p, o: index!, length: words.length });
    });
    for (const slide of this.deck.slides) for (const item of slide.items) {
      look(item.text, slide.id, item.id);
      item.cells?.forEach((row, r) => row.forEach((text, c) => look(text, slide.id, item.id, [r, c])));
    }
    return found;
  }
  replace(found: Found[], by: string): void {
    // From the last one: those before keep their place.
    const put = (text: Text, places: Found[]): Text => [...places].reverse().reduce((now, { p, o, length }) => {
      const look = lookAt(now, { p, o: o + 1 });
      return insert(cut(now, { p, o }, { p, o: o + length }), { p, o }, [{ runs: [{ ...look, text: by }] }]).text;
    }, text);
    if (!found.length) return;
    this.commit({ ...this.deck, slides: this.deck.slides.map((slide) => {
      const here = found.filter((one) => one.slide === slide.id);
      if (!here.length) return slide;
      return { ...slide, items: slide.items.map((item) => {
        const mine = here.filter((one) => one.item === item.id);
        if (!mine.length) return item;
        if (!item.cells) return { ...item, text: put(item.text!, mine) };
        return { ...item, cells: item.cells.map((row, r) => row.map((text, c) => put(text, mine.filter((one) => one.cell?.[0] === r && one.cell[1] === c)))) };
      }) };
    }) });
  }

  /** A few words that name a thing. */
  nameOf(item: Item): string {
    return (item.alt || (item.text ? plainText(item.text) : item.cells ? plainText(item.cells[0][0]) : '')).trim().split('\n')[0].slice(0, 60);
  }
}
