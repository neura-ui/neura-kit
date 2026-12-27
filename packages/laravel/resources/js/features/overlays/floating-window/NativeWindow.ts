/**
 * `neura::floating-window`: a window over the page, which stays usable behind it.
 *
 * It is moved by its bar and resized by its edges, with a pointer or from the keyboard, and never
 * leaves the viewport, whatever is done to it or to the browser. Several can be open: the one
 * pressed or focused comes to the front. On a phone it is a sheet at the bottom of the screen,
 * which is not moved.
 *
 * Framework-free: the Alpine side (index.ts) and the React and Vue components run this same file.
 * It owns the element's place (its inline left, top, width, height and z-index) and its state
 * attributes; what the window holds, and whether it is on the page, are the caller's.
 *
 * In the element: `[data-window-bar]` moves it, `[data-window-edge="se"]` resizes it,
 * `[data-window-expand="on"]` fills the screen with it (`"off"`: back), `[data-window-close]` asks
 * to close it, and `[data-window-title]` names it.
 */

export type WindowPlacement = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left' | 'center';

export interface WindowOptions {
  /** Pixels, or a CSS length in px, rem, vw, vh or %. */
  width?: number | string | null;
  height?: number | string | null;
  minWidth?: number | string | null;
  minHeight?: number | string | null;
  /** Where it opens. */
  placement?: WindowPlacement | string | null;
  draggable?: boolean | null;
  resizable?: boolean | null;
  /** It can fill the screen, by its button or a double press on its bar. */
  expandable?: boolean | null;
  closeOnEscape?: boolean | null;
}

export interface WindowRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const WINDOW_EDGES = ['n', 'e', 's', 'w', 'ne', 'se', 'sw', 'nw'] as const;
export type WindowEdge = (typeof WINDOW_EDGES)[number];

export const WINDOW_DEFAULTS = { width: 480, height: 600, minWidth: 280, minHeight: 200, placement: 'bottom-right' } as const;

/** Between a window and the sides of the screen, where it opens. */
const MARGIN = 16;
/** One opened where another stands is set off by this much, so both show. */
const CASCADE = 28;
/** Under this width the window is a sheet (the CSS's own breakpoint, `sm`). */
const PHONE = 640;
/** A press that moves less than this is a click. */
const SLACK = 3;
const STEP = 16;
/** Above the page and its header, under its own menus (floating-window.css), the modals and the sideovers. */
const FRONT = 52;
const SETTLE_MS = 260;

const PRESSABLE = 'a[href],button,input,select,textarea,summary,label,[contenteditable]:not([contenteditable="false"]),[role="button"],[role="tab"],[role="switch"],[draggable="true"],[data-window-still]';

/** The page's open windows, from the back to the front: one list, whatever script opened each. */
const desk = (doc: Document): NativeWindow[] => ((doc as Document & { __nkWindows?: NativeWindow[] }).__nkWindows ??= []);

const between = (value: number, least: number, most: number): number => Math.max(least, Math.min(value, Math.max(least, most)));

export class NativeWindow {
  private options: WindowOptions = {};
  /** Where it was put, before what the viewport leaves of it: a wider browser gives it back. */
  private rect: WindowRect | null = null;
  /** Moved or resized since it opened: until then it keeps to its corner. */
  private placed = false;
  private expanded = false;
  private opened = false;
  /** What had the focus when it opened. */
  private opener: HTMLElement | null = null;
  private stopGesture: ((undo: boolean) => void) | null = null;
  private settling: ReturnType<typeof setTimeout> | null = null;
  /** How many windows stood where it opened. */
  private cascade: number | null = null;
  /** Named by whoever wrote it, not by its title. */
  private readonly named: boolean;
  private observer: MutationObserver | null = null;
  /** A menu of its own was open when Escape was pressed: the key was for it. */
  private menuOpen = false;

  readonly el: HTMLElement;
  private readonly emit: (event: 'close' | 'front' | 'expand', detail?: unknown) => void;

  constructor(el: HTMLElement, options: WindowOptions = {}, emit: (event: 'close' | 'front' | 'expand', detail?: unknown) => void = () => {}) {
    this.el = el;
    this.emit = emit;
    this.named = el.hasAttribute('aria-label') || el.hasAttribute('aria-labelledby');
    this.setOptions(options);
    el.addEventListener('pointerdown', this.onPointerDown);
    el.addEventListener('focusin', this.onFocusIn);
    el.addEventListener('click', this.onClick);
    el.addEventListener('dblclick', this.onDoubleClick);
    el.addEventListener('keydown', this.onKey);
  }

  get isOpen(): boolean {
    return this.opened;
  }

  get isExpanded(): boolean {
    return this.expanded;
  }

  private get doc(): Document {
    return this.el.ownerDocument;
  }

  private get view(): Window & typeof globalThis {
    return this.doc.defaultView as Window & typeof globalThis;
  }

  /** The room there is: the page's own scroll bar is not part of it. */
  private get room(): { width: number; height: number } {
    return { width: this.doc.documentElement.clientWidth || this.view.innerWidth, height: this.view.innerHeight };
  }

  /** On a phone: the CSS places it. */
  get isSheet(): boolean {
    return this.view.innerWidth < PHONE;
  }

  setOptions(options: WindowOptions): void {
    const before = this.options;
    this.options = { ...options };
    // The bar a component draws does not know it: its button is hidden.
    this.el.toggleAttribute('data-no-expand', options.expandable === false);
    if (!this.opened) return;
    if (before.placement !== options.placement) this.cascade = null;
    this.draw();
  }

  /** Its element shows: it takes its place, in front, and the focus. */
  open({ focus = true }: { focus?: boolean } = {}): void {
    if (this.opened) {
      this.raise();
      if (focus) this.takeFocus();

      return;
    }
    const active = this.doc.activeElement as HTMLElement | null;
    this.opener = active && active !== this.doc.body && !this.el.contains(active) ? active : null;
    this.opened = true;
    this.rect = null;
    this.placed = false;
    this.expanded = false;
    this.cascade = null;
    this.view.addEventListener('resize', this.onResize);
    this.view.addEventListener('keydown', this.onKeyAhead, true);
    this.view.addEventListener('keydown', this.onEscape);
    this.name();
    this.observer = new this.view.MutationObserver(() => this.name());
    this.observer.observe(this.el, { childList: true, characterData: true, subtree: true });
    this.draw();
    this.raise();
    if (focus) this.takeFocus();
  }

  /** It leaves: the focus goes back to what opened it, unless it is elsewhere by now. */
  close(): void {
    if (!this.opened) return;
    this.stopGesture?.(true);
    this.opened = false;
    this.view.removeEventListener('resize', this.onResize);
    this.view.removeEventListener('keydown', this.onKeyAhead, true);
    this.view.removeEventListener('keydown', this.onEscape);
    this.observer?.disconnect();
    this.observer = null;
    const windows = desk(this.doc);
    const at = windows.indexOf(this);
    if (at >= 0) windows.splice(at, 1);
    this.order();
    this.el.removeAttribute('data-front');

    const active = this.doc.activeElement;
    const back = this.opener;
    this.opener = null;
    if (back?.isConnected && (!active || active === this.doc.body || this.el.contains(active))) back.focus({ preventScroll: true });
  }

  /** In front of the other windows. */
  raise(): void {
    if (!this.opened) return;
    const windows = desk(this.doc);
    if (windows.at(-1) === this) return;
    const at = windows.indexOf(this);
    if (at >= 0) windows.splice(at, 1);
    windows.push(this);
    this.order();
    this.emit('front');
  }

  /** The focus moves in: to what asks for it (`autofocus`, `data-autofocus`), else to the window. */
  takeFocus(): void {
    if (!this.opened || this.el.contains(this.doc.activeElement)) return;
    const wanted = this.el.querySelector<HTMLElement>('[autofocus],[data-autofocus]');
    (wanted ?? this.el).focus({ preventScroll: true });
  }

  /** Fills the screen, or goes back to where it was. */
  expand(on = !this.expanded): void {
    if (!this.opened || on === this.expanded || (on && this.options.expandable === false)) return;
    this.stopGesture?.(true);
    this.expanded = on;
    this.settle();
    this.draw();
    this.emit('expand', on);
  }

  /** Back to where it opens, at its first size. */
  reset(): void {
    if (!this.opened) return;
    this.expanded = false;
    this.placed = false;
    this.rect = null;
    this.cascade = null;
    this.settle();
    this.draw();
  }

  /** Where it stands on the screen. */
  place(): WindowRect {
    const { width, height } = this.room;

    return this.expanded ? { x: MARGIN, y: MARGIN, width: width - 2 * MARGIN, height: height - 2 * MARGIN } : this.fit(this.wanted());
  }

  destroy(): void {
    this.close();
    if (this.settling) clearTimeout(this.settling);
    this.el.removeEventListener('pointerdown', this.onPointerDown);
    this.el.removeEventListener('focusin', this.onFocusIn);
    this.el.removeEventListener('click', this.onClick);
    this.el.removeEventListener('dblclick', this.onDoubleClick);
    this.el.removeEventListener('keydown', this.onKey);
    // Another engine on the same element would take our name for one the page gave.
    if (!this.named) this.el.removeAttribute('aria-label');
  }

  /* ------------------------------------------------------------------ the place */

  /** A length in pixels. */
  private length(value: number | string | null | undefined, otherwise: number, along: 'width' | 'height'): number {
    if (typeof value === 'number') return Number.isFinite(value) && value > 0 ? value : otherwise;
    const [, figure, unit] = /^\s*(\d*\.?\d+)\s*(px|rem|em|vw|vh|dvw|dvh|svw|svh|lvw|lvh|%)?\s*$/.exec(value ?? '') ?? [];
    const number = Number(figure);
    if (!number) return otherwise;
    if (!unit || unit === 'px') return number;
    const room = this.room;
    if (unit === 'rem' || unit === 'em') return number * (Number.parseFloat(this.view.getComputedStyle(this.doc.documentElement).fontSize) || 16);
    if (unit === '%') return (number / 100) * room[along];

    return (number / 100) * room[unit.endsWith('w') ? 'width' : 'height'];
  }

  private get least(): { width: number; height: number } {
    return {
      width: this.length(this.options.minWidth, WINDOW_DEFAULTS.minWidth, 'width'),
      height: this.length(this.options.minHeight, WINDOW_DEFAULTS.minHeight, 'height'),
    };
  }

  /** The same window, with no part of it out of the viewport. */
  private fit(rect: WindowRect): WindowRect {
    const room = this.room;
    const width = between(rect.width, Math.min(this.least.width, room.width), room.width);
    const height = between(rect.height, Math.min(this.least.height, room.height), room.height);

    return { width, height, x: between(rect.x, 0, room.width - width), y: between(rect.y, 0, room.height - height) };
  }

  /** Where it was put; until then, its corner, beside the windows already there. */
  private wanted(): WindowRect {
    if (this.rect && this.placed) return this.rect;
    const room = this.room;
    const { placement } = this.options;
    const least = this.least;
    const width = between(Math.max(least.width, this.length(this.options.width, WINDOW_DEFAULTS.width, 'width')), 0, room.width - 2 * MARGIN);
    const height = between(Math.max(least.height, this.length(this.options.height, WINDOW_DEFAULTS.height, 'height')), 0, room.height - 2 * MARGIN);
    const centre = placement === 'center';
    const left = placement === 'bottom-left' || placement === 'top-left';
    const top = placement === 'top-left' || placement === 'top-right';
    const at = (step: number): WindowRect => ({
      width,
      height,
      x: centre ? (room.width - width) / 2 + step : left ? MARGIN + step : room.width - width - MARGIN - step,
      y: centre ? (room.height - height) / 2 + step : top ? MARGIN + step : room.height - height - MARGIN - step,
    });
    if (this.cascade === null) {
      // Towards the middle of the screen, until no other window has its corner there.
      const corner = (rect: WindowRect) => [centre || left ? rect.x : rect.x + rect.width, centre || top ? rect.y : rect.y + rect.height];
      const others = desk(this.doc).flatMap((other) => (other !== this && other.rect && !other.expanded ? [corner(other.rect)] : []));
      const taken = ([x, y]: number[]) => others.some((other) => Math.hypot(other[0] - x, other[1] - y) < CASCADE / 2);
      this.cascade = 0;
      while (this.cascade < 8 * CASCADE && taken(corner(at(this.cascade)))) this.cascade += CASCADE;
    }

    return at(this.cascade);
  }

  private draw(): void {
    if (!this.opened) return;
    const { style } = this.el;
    const sheet = this.isSheet;
    this.el.toggleAttribute('data-sheet', sheet);
    this.el.toggleAttribute('data-expanded', this.expanded && !sheet);
    if (sheet) {
      for (const name of ['left', 'top', 'width', 'height']) style.removeProperty(name);

      return;
    }
    if (!this.placed) this.rect = this.wanted();
    const { x, y, width, height } = this.place();
    style.left = `${Math.round(x)}px`;
    style.top = `${Math.round(y)}px`;
    style.width = `${Math.round(width)}px`;
    style.height = `${Math.round(height)}px`;
  }

  /** The next change of place is seen going there (floating-window.css). */
  private settle(): void {
    if (this.settling) clearTimeout(this.settling);
    this.el.setAttribute('data-settling', '');
    this.settling = setTimeout(() => {
      this.settling = null;
      this.el.removeAttribute('data-settling');
    }, SETTLE_MS);
  }

  /** Its title is its name, whoever draws it, and whenever it changes. */
  private name(): void {
    if (this.named) return;
    const title = this.el.querySelector('[data-window-title]')?.textContent?.replace(/\s+/g, ' ').trim();
    if (title && this.el.getAttribute('aria-label') !== title) this.el.setAttribute('aria-label', title);
  }

  private order(): void {
    const windows = desk(this.doc);
    windows.forEach((one, at) => {
      one.el.style.zIndex = String(FRONT + Math.min(at, 26));
      one.el.toggleAttribute('data-front', at === windows.length - 1);
    });
    // What floats over a window passes over it: the menus' own order is the page's (floating-window.css).
    this.doc.documentElement.toggleAttribute('data-nk-windows', windows.length > 0);
  }

  /* ------------------------------------------------------------------ the pointer */

  private own(target: EventTarget | null, selector: string): HTMLElement | null {
    const found = target instanceof this.view.Element ? target.closest<HTMLElement>(selector) : null;

    return found && this.el.contains(found) ? found : null;
  }

  private onPointerDown = (event: PointerEvent): void => {
    this.raise();
    if (event.button !== 0 || event.isPrimary === false || this.isSheet || this.stopGesture) return;
    const edge = this.options.resizable === false || this.expanded ? null : this.own(event.target, '[data-window-edge]');
    const bar = this.options.draggable === false || edge ? null : this.own(event.target, '[data-window-bar]');
    const pressed = this.own(event.target, PRESSABLE);
    if (edge) this.gesture(event, edge, (dx, dy, from) => this.resized(from, edge.dataset.windowEdge ?? '', dx, dy), 'data-resizing');
    // What the bar holds is pressed, not dragged.
    else if (bar && !(pressed && bar.contains(pressed) && pressed !== bar)) this.gesture(event, bar, (dx, dy, from) => ({ ...from, x: from.x + dx, y: from.y + dy }), 'data-moving');
  };

  private gesture(down: PointerEvent, handle: HTMLElement, move: (dx: number, dy: number, from: WindowRect) => WindowRect, attribute: string): void {
    const { view } = this;
    const before = { rect: this.rect, placed: this.placed, expanded: this.expanded };
    let from = this.place();
    let moving = false;
    // Where the pointer is over an iframe, or out of the page, the handle still hears it.
    try {
      handle.setPointerCapture?.(down.pointerId);
    } catch {
      // The pointer is gone already.
    }
    const onMove = (event: PointerEvent) => {
      if (event.pointerId !== down.pointerId) return;
      const dx = event.clientX - down.clientX;
      const dy = event.clientY - down.clientY;
      if (!moving) {
        if (Math.hypot(dx, dy) < SLACK) return;
        moving = true;
        this.el.setAttribute(attribute, handle.dataset.windowEdge ?? '');
        if (this.expanded) {
          // Pulled off the screen it filled, at its own size, with the pointer still on its bar.
          this.expanded = false;
          const size = this.fit(this.wanted());
          const share = (down.clientX - from.x) / from.width;
          from = { width: size.width, height: size.height, x: down.clientX - size.width * share, y: from.y };
          this.emit('expand', false);
        }
      }
      this.rect = this.fit(move(dx, dy, from));
      this.placed = true;
      this.draw();
    };
    const stop = (undo: boolean) => {
      this.stopGesture = null;
      view.removeEventListener('pointermove', onMove);
      view.removeEventListener('pointerup', onUp);
      view.removeEventListener('pointercancel', onCancel);
      this.el.removeAttribute(attribute);
      try {
        handle.releasePointerCapture?.(down.pointerId);
      } catch {
        // Let go already.
      }
      if (!undo || !moving) return;
      Object.assign(this, before);
      this.draw();
    };
    const onUp = (event: PointerEvent) => {
      if (event.pointerId === down.pointerId) stop(false);
    };
    const onCancel = (event: PointerEvent) => {
      if (event.pointerId === down.pointerId) stop(true);
    };
    this.stopGesture = stop;
    view.addEventListener('pointermove', onMove);
    view.addEventListener('pointerup', onUp);
    view.addEventListener('pointercancel', onCancel);
  }

  /** The window with an edge or a corner moved: the opposite one stays where it is. */
  private resized(from: WindowRect, edge: string, dx: number, dy: number): WindowRect {
    const room = this.room;
    const least = { width: Math.min(this.least.width, room.width), height: Math.min(this.least.height, room.height) };
    const rect = { ...from };
    if (edge.includes('e')) rect.width = between(from.width + dx, least.width, room.width - from.x);
    if (edge.includes('s')) rect.height = between(from.height + dy, least.height, room.height - from.y);
    if (edge.includes('w')) {
      rect.width = between(from.width - dx, least.width, from.x + from.width);
      rect.x = from.x + from.width - rect.width;
    }
    if (edge.includes('n')) {
      rect.height = between(from.height - dy, least.height, from.y + from.height);
      rect.y = from.y + from.height - rect.height;
    }

    return rect;
  }

  private onFocusIn = (): void => this.raise();

  private onClick = (event: MouseEvent): void => {
    if (this.own(event.target, '[data-window-close]')) {
      this.emit('close');
    } else {
      const button = this.own(event.target, '[data-window-expand]');
      if (!button) return;
      const on = button.dataset.windowExpand !== 'off';
      this.expand(on);
      // The button pressed gives its place to the other one: the focus with it.
      if (button.contains(this.doc.activeElement)) this.el.querySelector<HTMLElement>(`[data-window-expand="${on ? 'off' : 'on'}"]`)?.focus({ preventScroll: true });
    }
  };

  private onDoubleClick = (event: MouseEvent): void => {
    if (this.isSheet || !this.own(event.target, '[data-window-bar]') || this.own(event.target, PRESSABLE)) return;
    this.expand();
  };

  private onResize = (): void => {
    this.stopGesture?.(false);
    this.draw();
  };

  /* ------------------------------------------------------------------ the keyboard */

  /** On its bar: the arrows move the window, with Shift they resize it. */
  private onKey = (event: KeyboardEvent): void => {
    if (this.isSheet || !(event.target instanceof this.view.HTMLElement) || !event.target.matches('[data-window-bar]') || event.altKey || event.ctrlKey || event.metaKey) return;
    const step = { ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, -STEP], ArrowDown: [0, STEP] }[event.key];
    if (!step || this.expanded || (event.shiftKey ? this.options.resizable : this.options.draggable) === false) return;
    event.preventDefault();
    const from = this.place();
    this.rect = event.shiftKey ? this.resized(from, 'se', step[0], step[1]) : this.fit({ ...from, x: from.x + step[0], y: from.y + step[1] });
    this.placed = true;
    this.draw();
  };

  /** Before anything answers the key: whether one of its menus is open. */
  private onKeyAhead = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') this.menuOpen = Boolean(this.el.querySelector('[aria-haspopup][aria-expanded="true"],[role="combobox"][aria-expanded="true"]'));
  };

  /** Escape gives up a move, or closes the window the focus is in. */
  private onEscape = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape') return;
    if (this.stopGesture) {
      this.stopGesture(true);
      event.preventDefault();

      return;
    }
    if (event.defaultPrevented || event.isComposing || this.menuOpen || this.options.closeOnEscape === false) return;
    if (!(event.target instanceof this.view.Node) || !this.el.contains(event.target) || this.covered()) return;
    // The key is answered: another window does not close with this one.
    event.preventDefault();
    this.emit('close');
  };

  /** Under a modal opened from it, which leaves the focus where it was: the key is the modal's. */
  private covered(): boolean {
    const { left, top, width } = this.el.getBoundingClientRect();
    const over = this.doc.elementFromPoint?.(left + width / 2, top + 12);

    return Boolean(over && !this.el.contains(over));
  }
}
