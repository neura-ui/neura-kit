/**
 * Writing in a text of the slide. What is typed changes the text itself, which
 * is then drawn again: the browser only writes on its own where it must, while
 * a letter is being composed, and what it wrote is read after.
 */

import { drawLines, place, putSpots, readLines, spotAt, spots, styleText } from './draw';
import { type Item, MOST } from './deck';
import { common, cut, endOf, format, inOrder, insert, lengthOf, lookAt, type LookChange, over, type Paragraph, type ParagraphChange, paragraphText, plainText, shape, slice, split, type Spot, type Text, type TextLook, type } from './text';
import type { Slides } from './view';

export type Cell = [number, number];
const COMPOSED = ['insertCompositionText', 'deleteCompositionText', 'insertFromComposition'];

export class Writer {
  at: { id: string; cell: Cell | null } | null = null;
  from: Spot = { p: 0, o: 0 };
  to: Spot = { p: 0, o: 0 };
  /** The look of the next letters, when a tool has been pressed with nothing picked. */
  next: TextLook | null = null;
  private lines: HTMLElement | null = null;
  private composing = false;
  private stop1 = new AbortController();
  private slides: Slides;

  constructor(slides: Slides) {
    this.slides = slides;
  }

  get item(): Item | null {
    return this.at ? (this.slides.session.find(this.at.id) ?? null) : null;
  }
  get text(): Text {
    const { item } = this;
    const cell = this.at?.cell;
    return (cell ? item?.cells?.[cell[0]]?.[cell[1]] : item?.text) ?? [{ runs: [{ text: '' }] }];
  }
  get picked(): boolean {
    return this.from.p !== this.to.p || this.from.o !== this.to.o;
  }
  holds(id: string): boolean {
    return this.at?.id === id;
  }
  has(node: Node | null): boolean {
    return Boolean(this.lines && node && this.lines.contains(node));
  }
  /** The block the text stands in: a press beside the words is still in it. */
  get block(): HTMLElement | null {
    return this.lines?.parentElement ?? null;
  }

  /** Write in a thing of the slide, at a point of the screen, at the end, or over all it says. */
  start(id: string, cell: Cell | null = null, where: { x: number; y: number } | 'end' | 'all' = 'end'): void {
    const { session, stage, host } = this.slides;
    const item = session.find(id);
    if (!this.slides.editable || !item || (!item.text && !item.cells)) return;
    if (this.at?.id === id && String(this.at.cell) === String(cell) && this.lines?.isConnected) return this.focus(where);
    this.stop();
    if (session.chosen.length !== 1 || session.chosen[0] !== id) session.choose([id]);
    // Those of its group are picked with it; the words are of this one alone.
    this.at = { id, cell: item.cells ? (cell ?? [0, 0]) : null };
    const lines = stage.linesOf(id, this.at.cell);
    if (!lines) {
      this.at = null;
      return;
    }
    this.lines = lines;
    this.stop1 = new AbortController();
    const { signal } = this.stop1;
    for (const [name, value] of Object.entries({ contenteditable: 'true', role: 'textbox', 'aria-multiline': 'true', 'aria-label': session.nameOf(item) || this.slides.say('text'), spellcheck: 'true' })) lines.setAttribute(name, value);
    lines.addEventListener('beforeinput', (event) => this.before(event as InputEvent), { signal });
    lines.addEventListener('input', () => !this.composing && this.read(), { signal });
    lines.addEventListener('compositionstart', () => (this.composing = true), { signal });
    lines.addEventListener('compositionend', () => {
      this.composing = false;
      this.read();
    }, { signal });
    document.addEventListener('selectionchange', () => this.follow(), { signal });
    host.toggleAttribute('data-writing', true);
    this.focus(where);
    stage.refresh();
    this.slides.tools.refresh();
  }
  stop(): void {
    if (!this.at) return;
    if (this.composing) this.read();
    this.composing = false;
    this.stop1.abort();
    for (const name of ['contenteditable', 'role', 'aria-multiline', 'aria-label', 'spellcheck']) this.lines?.removeAttribute(name);
    this.at = null;
    this.lines = null;
    this.next = null;
    this.slides.host.removeAttribute('data-writing');
    this.slides.stage.refresh();
    this.slides.tools.refresh();
  }
  /** The caret where it was, or where it is asked. */
  focus(where?: { x: number; y: number } | 'end' | 'all'): void {
    const { lines } = this;
    if (!lines) return;
    lines.focus({ preventScroll: true });
    if (where === 'all') [this.from, this.to] = [{ p: 0, o: 0 }, endOf(this.text)];
    else if (where === 'end') this.from = this.to = endOf(this.text);
    else if (where) {
      const page = document as Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null; caretRangeFromPoint?: (x: number, y: number) => Range | null };
      const position = page.caretPositionFromPoint?.(where.x, where.y);
      const range = position ? { startContainer: position.offsetNode, startOffset: position.offset } : page.caretRangeFromPoint?.(where.x, where.y);
      this.from = this.to = range && lines.contains(range.startContainer) ? spotAt(lines, range.startContainer, range.startOffset) : endOf(this.text);
    }
    this.next = null;
    putSpots(lines, this.from, this.to);
  }
  /** The browser tells of a move a moment after it: a quick key asks at once. */
  follow(): void {
    if (this.composing || !this.lines || document.activeElement !== this.lines) return;
    const now = spots(this.lines);
    if (!now || JSON.stringify([now.from, now.to]) === JSON.stringify([this.from, this.to])) return;
    [this.from, this.to] = [now.from, now.to];
    this.next = null;
    this.slides.tools.refresh();
  }

  /** The item has changed: draw it in the element that holds the caret. */
  redraw(node: HTMLElement, item: Item): boolean {
    const { lines, block } = this;
    if (!lines || !block || !node.contains(lines) || (item.cells && (item.cells.length !== item.rows!.length || !item.cells[this.at!.cell![0]]?.[this.at!.cell![1]]))) return false;
    place(node, item);
    if (this.composing) return true;
    styleText(block, item.cells ? { ...item, role: undefined, look: { size: 22, ...item.look } } : item);
    const text = this.text;
    drawLines(lines, text, true, item.look);
    const within = ({ p, o }: Spot): Spot => { const line = Math.min(p, text.length - 1); return { p: line, o: Math.min(o, lengthOf(text[line])) }; };
    [this.from, this.to] = [within(this.from), within(this.to)];
    if (document.activeElement === lines) putSpots(lines, this.from, this.to);
    return true;
  }

  /* ------------------------------------------------------------------ typed */

  private change(text: Text, from: Spot, to: Spot = from, key = 'type'): void {
    const { at, slides } = this;
    if (!at) return;
    [this.from, this.to] = [from, to];
    this.next = null;
    slides.session.setText(at.id, text, { key: `${key}:${at.id}:${at.cell}`, cell: at.cell ?? undefined });
    this.grow();
  }
  /** A text box is as high as what is written in it. */
  private grow(): void {
    const { item, lines, block } = this;
    if (!item || !lines || !block || item.type !== 'text' || item.role) return;
    const room = getComputedStyle(block);
    const height = Math.ceil(lines.offsetHeight + (parseFloat(room.paddingTop) || 0) + (parseFloat(room.paddingBottom) || 0));
    if (height > item.height) this.slides.session.setText(item.id, item.text!, { height, key: `type:${item.id}:null` });
  }
  private read(): void {
    if (!this.lines) return;
    const now = spots(this.lines);
    const text = readLines(this.lines);
    this.change(text, now?.from ?? endOf(text), now?.to ?? now?.from ?? endOf(text));
  }
  type(words: string): void {
    const look = this.next ?? lookAt(this.text, this.picked ? { p: this.from.p, o: Math.min(this.from.o + 1, lengthOf(this.text[this.from.p])) } : this.from);
    const left = this.picked ? cut(this.text, this.from, this.to) : this.text;
    const { text, end } = type(left, this.from, words.replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' '), look);
    this.change(text, end);
  }
  insert(added: Text): void {
    const left = this.picked ? cut(this.text, this.from, this.to) : this.text;
    const { text, end } = insert(left, this.from, added);
    this.change(text, end);
  }
  private before(event: InputEvent): void {
    const { inputType } = event;
    if (this.composing || COMPOSED.includes(inputType)) return;
    this.follow();
    const range = event.getTargetRanges?.()[0];
    const { lines } = this;
    if (range && lines?.contains(range.startContainer) && lines.contains(range.endContainer)) [this.from, this.to] = inOrder(spotAt(lines, range.startContainer, range.startOffset), spotAt(lines, range.endContainer, range.endOffset));
    if (!event.cancelable) return;
    event.preventDefault();
    if (inputType === 'insertParagraph') return this.enter();
    if (inputType === 'insertLineBreak') return this.insert([{ runs: [{ ...(this.next ?? lookAt(this.text, this.from)), text: '\n' }] }]);
    if (inputType.startsWith('delete')) return this.erase(inputType.includes('Forward'));
    if (inputType.startsWith('history')) return this.slides.session[inputType === 'historyUndo' ? 'undo' : 'redo']();
    const mark = ({ formatBold: 'bold', formatItalic: 'italic', formatUnderline: 'underline', formatStrikeThrough: 'strike' } as const)[inputType as 'formatBold'];
    if (mark) return this.slides.toggle(mark);
    const words = event.data ?? event.dataTransfer?.getData('text/plain');
    if (!words) return;
    if (words === ' ' && !this.picked && this.begins()) return;
    this.type(words);
  }
  /** `- ` and `1. ` at the start of a line begin a list. */
  private begins(): boolean {
    const { p, o } = this.from;
    const paragraph = this.text[p];
    const sign = paragraphText(paragraph).slice(0, o);
    const list = /^[-*]$/.test(sign) ? 'bullet' : /^1[.)]$/.test(sign) ? 'number' : null;
    if (!list || paragraph.list) return false;
    this.change(shape(cut(this.text, { p, o: 0 }, { p, o }), p, p, { list }), { p, o: 0 }, undefined, 'list');
    return true;
  }
  private enter(): void {
    const text = this.picked ? cut(this.text, this.from, this.to) : this.text;
    const paragraph = text[this.from.p];
    // Enter on an empty point of a list goes out of it, a step at a time.
    if (paragraph.list && !lengthOf(paragraph)) return this.change(shape(text, this.from.p, this.from.p, paragraph.level ? { level: paragraph.level - 1 } : { list: null }), this.from);
    const { text: after, end } = split(text, this.from);
    const { next } = this;
    this.change(after, end);
    this.next = next;
  }
  private erase(forward: boolean): void {
    let [from, to] = [this.from, this.to];
    const { text } = this;
    const [paragraph] = [text[from.p]];
    if (!forward && from.p === to.p - 1 && to.o === 0 && from.o === lengthOf(paragraph) && text[to.p].list) return this.unlist(to.p);
    if (!this.picked) {
      if (forward) to = from.o < lengthOf(paragraph) ? { p: from.p, o: from.o + 1 } : from.p + 1 < text.length ? { p: from.p + 1, o: 0 } : from;
      else if (from.o) from = { p: from.p, o: from.o - 1 };
      else if (paragraph.list || paragraph.level) return this.unlist(from.p);
      else if (from.p) from = { p: from.p - 1, o: lengthOf(text[from.p - 1]) };
    }
    if (from.p === to.p && from.o === to.o) return;
    this.change(cut(text, from, to), from, undefined, 'erase');
  }
  private unlist(p: number): void {
    const { level } = this.text[p];
    this.change(shape(this.text, p, p, level ? { level: level - 1 } : { list: null }), { p, o: 0 }, undefined, 'list');
  }

  /** The keys that are the text's own. True when it was one. */
  key(event: KeyboardEvent): boolean {
    if (this.composing || event.isComposing) return true;
    this.follow();
    if (event.key === 'Tab' && !event.ctrlKey && !event.altKey && !event.metaKey) {
      event.preventDefault();
      const by = event.shiftKey ? -1 : 1;
      if (this.at?.cell) this.toCell(by);
      else if (this.text.slice(this.from.p, this.to.p + 1).some((paragraph) => paragraph.list)) this.indent(by);
      else if (by > 0) this.type('\t');
      return true;
    }
    return false;
  }
  indent(by: 1 | -1): void {
    const { from, to } = this;
    const text = this.text.map((paragraph, p): Paragraph => {
      if (p < from.p || p > to.p) return paragraph;
      const level = Math.max(0, Math.min(4, (paragraph.level ?? 0) + by));
      return { ...paragraph, level: level || undefined };
    });
    this.change(text, from, to, 'list');
  }
  private toCell(by: 1 | -1): void {
    const { at, item, slides } = this;
    if (!at?.cell || !item?.cells) return;
    const wide = item.cells[0].length;
    const next = at.cell[0] * wide + at.cell[1] + by;
    if (next < 0) return;
    const { id } = at;
    const row = Math.floor(next / wide);
    if (row >= MOST.row) return;
    if (row >= item.cells.length) {
      this.stop();
      slides.session.changeTable(id, 'row', item.cells.length, 1);
    }
    this.start(id, [row, next % wide], 'all');
  }

  /* ------------------------------------------------------------------ its look */

  /** What is on where the caret is, or in all that is picked. */
  get now(): TextLook {
    return this.next ?? common(this.text, this.from, this.to);
  }
  get paragraph(): Paragraph {
    return this.text[Math.min(this.from.p, this.text.length - 1)];
  }
  look(change: LookChange): void {
    if (this.picked) return this.change(format(this.text, this.from, this.to, change), this.from, this.to, 'look');
    if (!lengthOf(this.paragraph)) return this.change(format(this.text, this.from, this.to, change), this.from, this.to, 'look');
    this.next = over(this.now, change);
    this.slides.tools.refresh();
  }
  shape(change: ParagraphChange): void {
    this.change(shape(this.text, this.from.p, this.to.p, change), this.from, this.to, 'shape');
  }
  /** Pick the link the caret is in, else the word, else all. */
  wide(): void {
    const { p, o } = this.from;
    const { runs } = this.text[p];
    let at = 0;
    for (const run of runs) {
      if (run.link && at <= o && o <= at + run.text.length) {
        [this.from, this.to] = [{ p, o: at }, { p, o: at + run.text.length }];
        return;
      }
      at += run.text.length;
    }
    const words = paragraphText(this.text[p]);
    const [before, after] = [/\S*$/.exec(words.slice(0, o))![0].length, /^\S*/.exec(words.slice(o))![0].length];
    if (before + after) [this.from, this.to] = [{ p, o: o - before }, { p, o: o + after }];
    else [this.from, this.to] = [{ p: 0, o: 0 }, endOf(this.text)];
  }
  /** What is picked, to be copied. */
  get taken(): { text: Text; plain: string } {
    const text = slice(this.text, this.from, this.to);
    return { text, plain: plainText(text) };
  }
  remove(): void {
    if (this.picked) this.erase(false);
  }
}
