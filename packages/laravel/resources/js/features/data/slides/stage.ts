/** The slide being worked on: drawn at the size there is room for, with the frame, the handles and the gestures over it. */

import { el } from '../../office/dom';
import { type Item, type LayoutName, type Theme } from './deck';
import { drawItem, endsOf, place, styleSlide } from './draw';
import { around, bounds, type Box, type Guide, type Handle, middle, type Point, resize, settle, touches, turn } from './geometry';
import type { ShapeName } from './shapes';
import type { Slides } from './view';
import type { Cell } from './writer';

/** What the next press on the slide will put there. */
export type Placing = { type: 'text' } | { type: 'shape'; shape: ShapeName } | { type: 'line'; end: 'none' | 'arrow' };
const HANDLES: Handle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
const TURNS: Record<Handle, number> = { n: 0, ne: 45, e: 90, se: 135, s: 180, sw: 225, w: 270, nw: 315 };
const CURSORS = ['ns', 'nesw', 'ew', 'nwse'];
/** How far the pointer goes before a press is a drag, and how near a thing settles on another. */
const START = 3;
const NEAR = 6;
/** Around the slide when it is shown whole. */
const MARGIN = 28;

interface Drag {
  move: (at: Point, event: PointerEvent) => void;
  /** `moved`: false for a press that went nowhere. */
  end: (moved: boolean, event: PointerEvent) => void;
  cancel?: () => void;
}

export class Stage {
  readonly element: HTMLElement;
  /** `fit`: the whole slide, whatever the room. */
  zoom: number | 'fit' = 'fit';
  scale = 1;
  placing: Placing | null = null;
  snap = true;
  private paper: HTMLElement;
  private page: HTMLElement;
  private over: HTMLElement;
  private slides: Slides;
  private nodes = new Map<string, { item: Item; node: HTMLElement }>();
  private drawn: { slide: string; layout: LayoutName; theme: Theme } | null = null;
  private guides: Guide[] = [];
  private marquee: Box | null = null;
  private stop = new AbortController();
  private drag1: { cancel: () => void } | null = null;
  private watch: ResizeObserver | null = null;

  constructor(slides: Slides) {
    this.slides = slides;
    this.page = el('div', { class: 'nk-deck-slide not-prose' });
    this.over = el('div', { class: 'nk-slides-over' });
    this.paper = el('div', { class: 'nk-slides-paper' }, this.page, this.over);
    this.element = el('div', { class: 'nk-slides-stage', tabindex: '0', role: 'group', 'aria-label': slides.say('slide') }, this.paper);
    const { signal } = this.stop;
    if (slides.editable) {
      this.element.addEventListener('pointerdown', (event) => this.down(event), { signal });
      this.element.addEventListener('dblclick', (event) => this.double(event), { signal });
      this.element.addEventListener('contextmenu', (event) => {
        event.preventDefault();
        slides.tools.openContext(event, this.idAt(event));
      }, { signal });
    }
    this.element.addEventListener('wheel', (event) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      this.setZoom(this.scale * (event.deltaY < 0 ? 1.1 : 1 / 1.1));
    }, { signal, passive: false });
    if (typeof ResizeObserver !== 'undefined') {
      this.watch = new ResizeObserver(() => {
        this.fit();
        slides.tools.refresh();
      });
      this.watch.observe(this.element);
    }
  }
  destroy(): void {
    this.drag1?.cancel();
    this.stop.abort();
    this.watch?.disconnect();
  }

  /* ------------------------------------------------------------------ its size */

  setZoom(zoom: number | 'fit'): void {
    this.zoom = zoom === 'fit' ? zoom : Math.max(0.1, Math.min(4, zoom));
    this.fit();
    this.slides.tools.refresh();
  }
  private fit(): void {
    const { width, height } = this.slides.session.size;
    const [wide, high] = [this.element.clientWidth, this.element.clientHeight];
    const margin = wide < 600 ? 12 : MARGIN;
    this.scale = this.zoom === 'fit' ? Math.max(0.08, Math.min((wide - margin * 2) / width, (high - margin * 2) / height) || 1) : this.zoom;
    if (!wide) this.scale = 1;
    Object.assign(this.paper.style, { width: `${width * this.scale}px`, height: `${height * this.scale}px` });
    this.page.style.transform = `scale(${this.scale})`;
    this.drawOver();
  }

  /* ------------------------------------------------------------------ drawn */

  refresh(): void {
    const { session, writer, say, editable } = this.slides;
    const { shown, deck } = session;
    const { drawn, nodes, page } = this;
    if (!drawn || drawn.slide !== shown.id || drawn.layout !== shown.layout) {
      nodes.clear();
      page.replaceChildren();
    }
    this.drawn = { slide: shown.id, layout: shown.layout, theme: deck.theme };
    styleSlide(page, deck, shown);
    const kept = new Set(shown.items.map((item) => item.id));
    for (const [id, { node }] of nodes) if (!kept.has(id)) {
      node.remove();
      nodes.delete(id);
    }
    shown.items.forEach((item, at) => {
      const known = nodes.get(item.id);
      let node = known?.node;
      if (!known || !node) node = drawItem(item, { edit: editable, say });
      else if (known.item !== item) {
        if (writer.holds(item.id) && writer.redraw(node, item)) void 0;
        else if (onlyPut(known.item, item)) place(node, item);
        else {
          const next = drawItem(item, { edit: editable, say });
          node.replaceWith(next);
          node = next;
        }
      }
      nodes.set(item.id, { item, node });
      if (page.children[at] !== node) page.insertBefore(node, page.children[at] ?? null);
    });
    this.element.setAttribute('aria-label', say('slideOf', { slide: session.index + 1, count: deck.slides.length }));
    this.element.toggleAttribute('data-placing', this.placing !== null);
    this.fit();
  }
  nodeOf(id: string): HTMLElement | null {
    return this.nodes.get(id)?.node ?? null;
  }
  linesOf(id: string, cell: Cell | null): HTMLElement | null {
    const node = this.nodeOf(id);
    return (cell ? node?.querySelector<HTMLElement>(`[data-cell="${cell.join(':')}"] .nk-deck-lines`) : node?.querySelector<HTMLElement>('.nk-deck-lines')) ?? null;
  }

  /** What is picked, its handles, and the lines things settle on. In pixels of the screen: they stay fine at any size. */
  private drawOver(): void {
    const { session, writer, editable, host } = this.slides;
    const { scale, over } = this;
    if (!editable) return;
    const put = (element: HTMLElement, box: Box): HTMLElement => {
      Object.assign(element.style, { left: `${box.x * scale}px`, top: `${box.y * scale}px`, width: `${box.width * scale}px`, height: `${box.height * scale}px`, rotate: box.rotation ? `${box.rotation}deg` : '' });
      return element;
    };
    const parts: HTMLElement[] = [];
    const { items, item, frame } = session;
    if (items.length > 1) parts.push(...items.map((one) => put(el('div', { class: 'nk-slides-one' }), one)));
    if (item?.type === 'line') {
      const [a, b] = endsOf(item).map((end) => ({ x: item.x + end.x, y: item.y + end.y }));
      parts.push(...([['start', a], ['end', b]] as const).map(([name, at]) => {
        const handle = el('span', { class: 'nk-slides-handle is-end', 'data-end': name });
        Object.assign(handle.style, { left: `${at.x * scale}px`, top: `${at.y * scale}px` });
        return handle;
      }));
    } else if (frame) {
      const box = put(el('div', { class: 'nk-slides-frame', 'data-writing': writer.at ? '' : null }), frame);
      const [wide, high] = [frame.width * scale, frame.height * scale];
      // Its edges are taken to move it: inside, a press goes to the words.
      box.append(...(['n', 'e', 's', 'w'] as const).map((side) => el('span', { class: `nk-slides-edge is-${side}` })));
      if (item?.type === 'table') box.append(...this.tableEdges(item));
      box.append(...HANDLES.filter((handle) => handle.length === 2 || (handle === 'n' || handle === 's' ? wide > 44 : high > 44)).map((handle) => {
        const cursor = CURSORS[Math.round((TURNS[handle] + (frame.rotation ?? 0)) / 45) % 4];
        return el('span', { class: `nk-slides-handle is-${handle}`, 'data-handle': handle, style: { cursor: `${cursor}-resize` } });
      }));
      if (items.length === 1) box.append(el('span', { class: 'nk-slides-turn', 'data-handle': 'turn', title: this.slides.say('rotate') }));
      parts.push(box);
    }
    for (const guide of this.guides) {
      const line = el('div', { class: `nk-slides-guide is-${guide.axis}` });
      Object.assign(line.style, guide.axis === 'x' ? { left: `${guide.at * scale}px`, top: `${guide.from * scale}px`, height: `${(guide.to - guide.from) * scale}px` } : { top: `${guide.at * scale}px`, left: `${guide.from * scale}px`, width: `${(guide.to - guide.from) * scale}px` });
      parts.push(line);
    }
    if (this.marquee) parts.push(put(el('div', { class: 'nk-slides-marquee' }), this.marquee));
    over.replaceChildren(...parts);
    host.toggleAttribute('data-picked', items.length > 0);
  }
  private tableEdges(item: Item): HTMLElement[] {
    return ([['column', item.columns!], ['row', item.rows!]] as const).flatMap(([axis, shares]) => {
      const total = shares.reduce((sum, share) => sum + share, 0);
      let at = 0;
      return shares.slice(0, -1).map((share, index) => {
        at += share;
        return el('span', { class: `nk-slides-split is-${axis}`, 'data-split': `${axis}:${index}`, style: { [axis === 'column' ? 'left' : 'top']: `${(at / total) * 100}%` } });
      });
    });
  }

  /* ------------------------------------------------------------------ the pointer */

  point(event: { clientX: number; clientY: number }): Point {
    const box = this.paper.getBoundingClientRect();
    return { x: (event.clientX - box.left) / this.scale, y: (event.clientY - box.top) / this.scale };
  }
  private idAt(event: MouseEvent): string | null {
    return (event.target as HTMLElement).closest<HTMLElement>('.nk-deck-item')?.dataset.id ?? null;
  }
  /** Followed from the window: the slide may be left, and what was pressed drawn again. */
  private drag(event: PointerEvent, drag: Drag): void {
    this.drag1?.cancel();
    const stop = new AbortController();
    const { signal } = stop;
    let moved = false;
    const over = () => {
      stop.abort();
      this.drag1 = null;
      this.guides = [];
    };
    const cancel = () => {
      over();
      drag.cancel?.();
      this.drawOver();
    };
    this.drag1 = { cancel };
    window.addEventListener('pointermove', (next) => {
      if (next.pointerId !== event.pointerId) return;
      if (!moved && Math.hypot(next.clientX - event.clientX, next.clientY - event.clientY) < START) return;
      moved = true;
      drag.move(this.point(next), next);
    }, { signal });
    window.addEventListener('pointerup', (next) => {
      if (next.pointerId !== event.pointerId) return;
      over();
      drag.end(moved, next);
      this.drawOver();
    }, { signal });
    window.addEventListener('pointercancel', cancel, { signal });
    window.addEventListener('keydown', (key) => {
      if (key.key !== 'Escape') return;
      key.preventDefault();
      key.stopPropagation();
      cancel();
    }, { signal, capture: true });
  }

  private down(event: PointerEvent): void {
    if (event.button !== 0 || !event.isPrimary) return;
    const { slides } = this;
    const { session, writer } = slides;
    const target = event.target as HTMLElement;
    if (writer.has(target) && !this.placing) return;
    // The page's own picking and dragging have no place here; the focus is given below.
    event.preventDefault();
    slides.popups.close(false);
    const at = this.point(event);
    if (this.placing) return this.draw(event, at, this.placing);

    const handle = target.closest<HTMLElement>('[data-handle], [data-end], [data-split]');
    if (handle?.dataset.split) return this.dragEdge(event, handle.dataset.split);
    if (handle?.dataset.end) return this.dragEnd(event, handle.dataset.end as 'start' | 'end');
    if (handle?.dataset.handle === 'turn') return this.dragTurn(event);
    if (handle) return this.dragSize(event, handle.dataset.handle as Handle);
    if (target.closest('.nk-slides-edge')) {
      writer.stop();
      this.element.focus({ preventScroll: true });
      return this.dragMove(event, at, () => undefined);
    }

    const id = this.idAt(event);
    if (id && writer.holds(id) && writer.block?.contains(target)) return writer.focus({ x: event.clientX, y: event.clientY });
    writer.stop();
    this.element.focus({ preventScroll: true });
    if (!id) return this.dragMarquee(event, at);
    if (slides.painter) return slides.paint(id);
    const add = event.shiftKey || event.ctrlKey || event.metaKey;
    const was = session.chosen.length === 1 && session.chosen[0] === id;
    if (add) {
      session.choose([id], true);
      if (!session.chosen.includes(id)) return;
    } else if (!session.chosen.includes(id)) session.choose([id]);
    const cell = target.closest<HTMLElement>('[data-cell]')?.dataset.cell?.split(':').map(Number) as Cell | undefined;
    this.dragMove(event, at, () => {
      if (add) return;
      const item = session.find(id);
      if (!item) return;
      if (item.type === 'image' && !item.src) return void slides.pickImage(id);
      // A press on words goes in them; a shape or a table is picked first.
      if (item.type === 'text' || (was && (item.type === 'shape' || item.type === 'table'))) writer.start(id, cell ?? null, { x: event.clientX, y: event.clientY });
      else if (session.chosen.length > 1) session.choose([id]);
    });
  }
  private double(event: MouseEvent): void {
    const id = this.idAt(event);
    const { writer, session } = this.slides;
    if (!id || writer.holds(id)) return;
    const cell = (event.target as HTMLElement).closest<HTMLElement>('[data-cell]')?.dataset.cell?.split(':').map(Number) as Cell | undefined;
    // In a group, a second press goes to the one under it.
    session.chosen = [id];
    writer.start(id, cell ?? null, { x: event.clientX, y: event.clientY });
    this.slides.refresh();
  }

  private dragMove(event: PointerEvent, from: Point, press: () => void): void {
    const { session } = this.slides;
    const { items } = session;
    const box = items.length ? around(items) : null;
    if (!box) return;
    const others = session.others;
    // With Alt, what is moved is a copy.
    let copied = false;
    this.drag(event, {
      move: (at, next) => {
        if (next.altKey && !copied) {
          copied = true;
          session.insertItems(session.takeItems());
        }
        let [x, y] = [at.x - from.x, at.y - from.y];
        if (next.shiftKey) [x, y] = Math.abs(x) > Math.abs(y) ? [x, 0] : [0, y];
        const settled = this.snap && !next.ctrlKey && !next.metaKey ? settle({ ...box, x: box.x + x, y: box.y + y }, others, session.size, NEAR / this.scale) : { x: 0, y: 0, guides: [] };
        this.guides = settled.guides;
        if (!next.shiftKey || x) x += settled.x;
        if (!next.shiftKey || y) y += settled.y;
        session.update((item) => ({ ...item, x: item.x + x, y: item.y + y }), { draft: true });
      },
      end: (moved) => (moved ? session.keep() : press()),
      cancel: () => (copied ? session.undo() : session.drop()),
    });
  }
  private dragSize(event: PointerEvent, handle: Handle): void {
    const { session } = this.slides;
    const { frame, item, others } = session;
    if (!frame) return;
    const from = this.point(event);
    // Where in the handle it was taken: the side does not jump under the pointer.
    const local = turn(from, middle(frame), -(frame.rotation ?? 0));
    const off = { x: handle.includes('w') ? local.x - frame.x : handle.includes('e') ? local.x - frame.x - frame.width : 0, y: handle.includes('n') ? local.y - frame.y : handle.includes('s') ? local.y - frame.y - frame.height : 0 };
    const shift = turn(off, { x: 0, y: 0 }, frame.rotation ?? 0);
    const least = 10;
    this.drag(event, {
      move: (at, next) => {
        const to = { x: at.x - shift.x, y: at.y - shift.y };
        // A picture keeps its shape by its corners, and anything does with Shift.
        const ratio = (item?.type === 'image' && item.role !== 'picture' && handle.length === 2) !== next.shiftKey;
        let box = resize(frame, handle, to, { ratio, middle: next.altKey, least });
        this.guides = [];
        if (this.snap && !next.ctrlKey && !frame.rotation && !ratio && !next.altKey) {
          const sides = { x: handle.includes('w') ? [0 as const] : handle.includes('e') ? [1 as const] : [], y: handle.includes('n') ? [0 as const] : handle.includes('s') ? [1 as const] : [] };
          const settled = settle(box, others, session.size, NEAR / this.scale, sides);
          box = resize(frame, handle, { x: to.x + settled.x, y: to.y + settled.y }, { least });
          this.guides = settled.guides;
        }
        if (item) session.update((one) => ({ ...one, x: box.x, y: box.y, width: box.width, height: box.height }), { draft: true });
        else session.stretch(frame, box, true);
      },
      end: (moved) => moved && session.keep(),
      cancel: () => session.drop(),
    });
  }
  private dragTurn(event: PointerEvent): void {
    const { session } = this.slides;
    const { frame } = session;
    if (!frame) return;
    const centre = middle(frame);
    const angle = (at: Point) => (Math.atan2(at.y - centre.y, at.x - centre.x) * 180) / Math.PI;
    const from = angle(this.point(event));
    this.drag(event, {
      move: (at, next) => {
        let rotation = (frame.rotation ?? 0) + angle(at) - from;
        const step = next.shiftKey ? 15 : 45;
        const near = Math.round(rotation / step) * step;
        if (next.shiftKey || (this.snap && Math.abs(rotation - near) < 3)) rotation = near;
        rotation = ((Math.round(rotation) % 360) + 360) % 360;
        session.update((item) => ({ ...item, rotation: rotation || undefined }), { draft: true });
      },
      end: (moved) => moved && session.keep(),
      cancel: () => session.drop(),
    });
  }
  private dragEnd(event: PointerEvent, which: 'start' | 'end'): void {
    const { session } = this.slides;
    const { item } = session;
    if (!item) return;
    const [a, b] = endsOf(item).map((end) => ({ x: item.x + end.x, y: item.y + end.y }));
    const still = which === 'start' ? b : a;
    this.drag(event, {
      move: (at, next) => {
        const to = next.shiftKey ? straight(still, at) : this.settled(at, next);
        session.update((one) => ({ ...one, ...(which === 'start' ? lineBox(to, still) : lineBox(still, to)) }), { draft: true });
      },
      end: (moved) => moved && session.keep(),
      cancel: () => session.drop(),
    });
  }
  private dragEdge(event: PointerEvent, split: string): void {
    const { session, writer } = this.slides;
    const { item } = session;
    if (!item) return;
    writer.stop();
    const [axis, at] = split.split(':') as ['row' | 'column', string];
    this.drag(event, {
      move: (point) => {
        const local = turn(point, middle(item), -(item.rotation ?? 0));
        session.moveEdge(item.id, axis, Number(at), axis === 'column' ? (local.x - item.x) / item.width : (local.y - item.y) / item.height, true);
      },
      end: (moved) => moved && session.keep(),
      cancel: () => session.drop(),
    });
  }
  private dragMarquee(event: PointerEvent, from: Point): void {
    const { session } = this.slides;
    const add = event.shiftKey || event.ctrlKey || event.metaKey;
    const before = add ? session.chosen : [];
    if (!add && session.chosen.length) session.choose([]);
    this.drag(event, {
      move: (at) => {
        this.marquee = { x: Math.min(from.x, at.x), y: Math.min(from.y, at.y), width: Math.abs(at.x - from.x), height: Math.abs(at.y - from.y) };
        session.choose([...before, ...session.shown.items.filter((item) => touches(bounds(item), this.marquee!)).map((item) => item.id)]);
      },
      end: () => (this.marquee = null),
      cancel: () => (this.marquee = null),
    });
  }

  /** A point on the edges and middles of what is there. */
  private settled(at: Point, event: PointerEvent): Point {
    this.guides = [];
    if (!this.snap || event.ctrlKey || event.metaKey) return at;
    const { session } = this.slides;
    const found = settle({ ...at, width: 0, height: 0 }, session.others, session.size, NEAR / this.scale, { x: [0], y: [0] });
    this.guides = found.guides;
    return { x: at.x + found.x, y: at.y + found.y };
  }
  /** Drawn from one corner to the other; a press alone gives its usual size. */
  private draw(event: PointerEvent, from: Point, placing: Placing): void {
    const { slides } = this;
    slides.writer.stop();
    this.element.focus({ preventScroll: true });
    this.drag(event, {
      move: (at, next) => {
        const to = next.shiftKey && placing.type === 'line' ? straight(from, at) : this.settled(at, next);
        let [width, height] = [Math.abs(to.x - from.x), Math.abs(to.y - from.y)];
        if (next.shiftKey && placing.type !== 'line') width = height = Math.max(width, height);
        this.marquee = { x: to.x < from.x ? from.x - width : from.x, y: to.y < from.y ? from.y - height : from.y, width, height };
        this.end = to;
        this.drawOver();
      },
      end: (moved) => {
        const box = moved ? this.marquee : null;
        this.marquee = null;
        slides.put(placing, box ? { box, from, to: this.end } : { at: from });
      },
      cancel: () => {
        this.marquee = null;
        slides.place(null);
      },
    });
  }
  private end: Point = { x: 0, y: 0 };
}

/** The same but for where it is, or for its size when what it holds follows it. */
function onlyPut(was: Item, now: Item): boolean {
  const free = ['x', 'y', 'rotation', 'group', ...(now.type === 'shape' || now.type === 'line' ? [] : ['width', 'height'])];
  const names = new Set([...Object.keys(was), ...Object.keys(now)]) as Set<keyof Item>;
  for (const name of names) if (!free.includes(name) && was[name] !== now[name]) return false;
  return true;
}
/** The nearest point that makes a line flat, upright or halfway. */
function straight(from: Point, to: Point): Point {
  const long = Math.hypot(to.x - from.x, to.y - from.y);
  const angle = Math.round(Math.atan2(to.y - from.y, to.x - from.x) / (Math.PI / 4)) * (Math.PI / 4);
  return { x: from.x + Math.cos(angle) * long, y: from.y + Math.sin(angle) * long };
}
export const lineBox = (from: Point, to: Point): Pick<Item, 'x' | 'y' | 'width' | 'height' | 'flipX' | 'flipY'> => ({
  x: Math.min(from.x, to.x), y: Math.min(from.y, to.y), width: Math.abs(to.x - from.x), height: Math.abs(to.y - from.y), flipX: to.x < from.x || undefined, flipY: to.y < from.y || undefined,
});
