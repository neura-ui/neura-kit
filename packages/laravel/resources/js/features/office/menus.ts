/**
 * The menus, panels and dialogs of the components drawn by their script. They
 * open in the browser's top layer when it has one, so nothing cuts them, and
 * give the focus back to the document they work on.
 */

import { growFrom } from '../overlays/menu-morph';
import { COLORS, el, icon, type IconName, keys, type Say } from './dom';

export interface MenuItem {
  label: string;
  hint?: string;
  icon?: IconName;
  /** A look for the label itself: a font, a colour. */
  style?: Record<string, string>;
  checked?: boolean;
  disabled?: boolean;
  danger?: boolean;
  run?: () => void;
  /** What a submenu holds, asked when it opens. */
  items?: () => MenuList;
}
export type MenuList = Array<MenuItem | '-'>;
type Anchor = HTMLElement | { x: number; y: number };
export interface PanelOptions {
  align?: 'start' | 'end';
  /** Leave the focus where it is: a list that completes what is typed. */
  quiet?: boolean;
  className?: string;
  label?: string;
  onClose?: () => void;
}

/** For a search: no capital, no accent. */
const plain = (text: string): string => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

const GAP = 6;
const EDGE = 8;
const LEAVING = 180;

interface Open {
  panel: HTMLElement;
  anchor: Anchor;
  options: PanelOptions;
}

export class Popups {
  private stack: Open[] = [];
  private stop = new AbortController();
  private host: HTMLElement;
  private say: Say;
  /** Puts the focus back in the document. */
  private back: () => void;

  constructor(host: HTMLElement, say: Say, back: () => void) {
    this.host = host;
    this.say = say;
    this.back = back;
    const { signal } = this.stop;
    document.addEventListener('pointerdown', (event) => {
      const target = event.target as Node;
      if (!this.stack.length || this.stack.some(({ panel, anchor }) => panel.contains(target) || ('nodeType' in anchor && anchor.contains(target)))) return;
      this.close(false);
    }, { signal, capture: true });
    window.addEventListener('resize', () => this.close(false), { signal });
    // The page scrolls under a panel that stays: it goes with its button.
    document.addEventListener('scroll', (event) => {
      if (this.stack.length && !this.stack.some(({ panel }) => panel.contains(event.target as Node)) && !this.host.contains(event.target as Node)) this.close(false);
    }, { signal, capture: true, passive: true });
  }

  get open(): boolean {
    return this.stack.length > 0;
  }

  /** The element the first panel opened from. */
  get from(): Anchor | null {
    return this.stack[0]?.anchor ?? null;
  }

  destroy(): void {
    this.stop.abort();
    for (const { panel } of this.stack) panel.remove();
    this.stack = [];
  }

  close(focus = true, down = 0): void {
    if (this.stack.length <= down) return;
    const gone = this.stack.splice(down);
    for (const { panel, anchor, options } of gone.reverse()) {
      if ('nodeType' in anchor) anchor.setAttribute('aria-expanded', 'false');
      panel.classList.add('nk-menu-leaving', 'nk-menu-out');
      panel.classList.remove('nk-menu-to');
      panel.inert = true;
      setTimeout(() => panel.remove(), LEAVING);
      options.onClose?.();
    }
    if (focus && !down) this.back();
  }

  /** Show a panel beside what opened it. `over`: beside the panel already open, as a submenu. */
  show(anchor: Anchor, panel: HTMLElement, options: PanelOptions = {}, over = false): void {
    if (!over) this.close(false);
    panel.classList.add('nk-office-panel', 'nk-menu-motion', 'nk-editor-menu', 'nk-menu-from', ...(options.className?.split(' ') ?? []));
    if (options.label) panel.setAttribute('aria-label', options.label);
    panel.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      this.close();
    });
    if ('nodeType' in anchor) anchor.setAttribute('aria-expanded', 'true');
    this.host.append(panel);
    if ('popover' in panel) {
      panel.popover = 'manual';
      try {
        panel.showPopover();
      } catch {
        // Drawn in place, over the page all the same.
      }
    }
    growFrom(panel, 'nodeType' in anchor ? anchor : anchor);
    this.stack.push({ panel, anchor, options });
    this.place(panel, anchor, options, over);
    // A panel already drawn hidden: the change to its place is what moves.
    void panel.offsetWidth;
    panel.classList.replace('nk-menu-from', 'nk-menu-to');
    // One with nothing but a word to read takes the keys itself: Escape shuts it.
    panel.tabIndex = -1;
    if (!options.quiet) (panel.querySelector<HTMLElement>('[autofocus], [data-first]') ?? panel.querySelector<HTMLElement>('button:not(:disabled), input, select, textarea') ?? panel).focus({ preventScroll: true });
  }

  /** Put again beside what it completes, as it moves. */
  follow(anchor: Anchor): void {
    const last = this.stack[this.stack.length - 1];
    if (last) this.place(last.panel, anchor, last.options, this.stack.length > 1);
  }

  private place(panel: HTMLElement, anchor: Anchor, options: PanelOptions, side: boolean): void {
    const from = 'nodeType' in anchor ? anchor.getBoundingClientRect() : new DOMRect(anchor.x, anchor.y, 0, 0);
    const { clientWidth: wide, clientHeight: high } = document.documentElement;
    panel.style.maxHeight = `${high - 2 * EDGE}px`;
    const [width, height] = [panel.offsetWidth, panel.offsetHeight];
    let left: number;
    let top: number;
    if (side) {
      const right = from.right + 2 + width <= wide - EDGE;
      left = right ? from.right + 2 : from.left - 2 - width;
      top = from.top - GAP;
      panel.dataset.side = right ? 'right' : 'left';
      panel.dataset.align = 'start';
    } else {
      const point = !('nodeType' in anchor);
      left = options.align === 'end' ? from.right - width : from.left;
      const below = from.bottom + (point ? 2 : GAP);
      const above = from.top - (point ? 2 : GAP) - height;
      const under = below + height <= high - EDGE || above < EDGE;
      // A list that is taller than what is left scrolls.
      if (under && !point) panel.style.maxHeight = `${Math.max(160, high - EDGE - below)}px`;
      top = under ? below : above;
      panel.dataset.side = under ? 'bottom' : 'top';
      panel.dataset.align = options.align ?? 'start';
    }
    panel.style.left = `${Math.round(Math.max(EDGE, Math.min(left, wide - EDGE - width)))}px`;
    panel.style.top = `${Math.round(Math.max(EDGE, Math.min(top, high - EDGE - Math.min(height, high - 2 * EDGE))))}px`;
  }

  /* -------------------------------------------------------------------- menus */

  menu(anchor: Anchor, items: MenuList, options: PanelOptions = {}): void {
    this.show(anchor, this.list(items, 0), { ...options, className: `nk-office-menu ${options.className ?? ''}`.trim() });
  }

  private list(items: MenuList, depth: number): HTMLElement {
    const panel = el('div', { role: 'menu', tabindex: '-1' });
    let timer = 0;
    const openSub = (button: HTMLElement, item: MenuItem, focus: boolean) => {
      window.clearTimeout(timer);
      if (button.getAttribute('aria-expanded') !== 'true') {
        this.close(false, depth + 1);
        this.show(button, this.list(item.items!(), depth + 1), { className: 'nk-office-menu', quiet: !focus }, true);
      } else if (focus) this.stack[depth + 1]?.panel.querySelector<HTMLElement>('button:not(:disabled)')?.focus();
    };
    for (const item of items) {
      if (item === '-') {
        panel.append(el('div', { class: 'nk-office-rule', role: 'separator' }));
        continue;
      }
      const checks = item.checked !== undefined;
      const button = el(
        'button',
        { type: 'button', class: `nk-editor-menu-item${item.danger ? ' is-danger' : ''}`, role: checks ? 'menuitemcheckbox' : 'menuitem', 'aria-checked': checks ? String(item.checked) : null, 'aria-haspopup': item.items ? 'menu' : null, 'aria-expanded': item.items ? 'false' : null, tabindex: '-1' },
        el('span', { class: 'nk-office-label' }, item.icon ? icon(item.icon) : null, el('span', { text: item.label, style: item.style })),
        item.hint ? el('span', { class: 'nk-office-hint', text: item.hint }) : null,
        item.items ? icon('right', 'nk-office-sub') : null,
        checks ? icon('check', 'nk-office-tick') : null,
      );
      button.disabled = item.disabled ?? false;
      button.addEventListener('pointerenter', () => {
        window.clearTimeout(timer);
        timer = window.setTimeout(() => (item.items && !item.disabled ? openSub(button, item, false) : this.close(false, depth + 1)), 120);
      });
      button.addEventListener('click', () => {
        if (item.items) return openSub(button, item, true);
        this.close();
        item.run?.();
      });
      if (item.items) button.addEventListener('keydown', (event) => {
        if (event.key !== 'ArrowRight') return;
        event.preventDefault();
        event.stopPropagation();
        openSub(button, item, true);
      });
      panel.append(button);
    }
    panel.addEventListener('keydown', (event) => {
      const buttons = Array.from(panel.querySelectorAll<HTMLElement>('button:not(:disabled)'));
      const at = buttons.indexOf(document.activeElement as HTMLElement);
      const go = (to: number) => buttons[(to + buttons.length) % buttons.length]?.focus();
      if (event.key === 'ArrowDown') go(at + 1);
      else if (event.key === 'ArrowUp') go(at < 0 ? -1 : at - 1);
      else if (event.key === 'Home') go(0);
      else if (event.key === 'End') go(-1);
      else if (event.key === 'ArrowLeft' && depth) {
        const from = this.stack[depth]?.anchor;
        this.close(false, depth);
        if (from && 'nodeType' in from) from.focus();
      } else if (event.key === 'Escape') this.close();
      else if (event.key === 'Tab') this.close();
      else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey) {
        const next = [...buttons.slice(at + 1), ...buttons.slice(0, at + 1)].find((button) => button.textContent!.trim().toLowerCase().startsWith(event.key.toLowerCase()));
        next?.focus();
      } else return;
      event.preventDefault();
      event.stopPropagation();
    });
    return panel;
  }

  /** The menus across the top: with one open, passing over another opens it. */
  bar(menus: Array<{ label: string; items: () => MenuList }>): HTMLElement {
    const nav = el('nav', { class: 'nk-doc-menus', role: 'menubar', 'aria-label': this.say('menus') });
    const buttons = menus.map(({ label, items }, index) => {
      const button = el('button', { type: 'button', class: 'nk-doc-menu', role: 'menuitem', 'aria-haspopup': 'menu', 'aria-expanded': 'false', tabindex: index ? '-1' : '0', text: label });
      const open = () => this.menu(button, items());
      button.addEventListener('click', () => (this.from === button ? this.close() : open()));
      button.addEventListener('pointerenter', () => {
        if (this.from !== button && buttons.includes(this.from as HTMLButtonElement)) open();
      });
      return button;
    });
    nav.append(...buttons);
    // From a menu, the arrows go to the one beside it.
    this.host.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      const inside = buttons.includes(document.activeElement as HTMLButtonElement);
      const at = buttons.indexOf((inside ? document.activeElement : this.stack.length === 1 ? this.from : null) as HTMLButtonElement);
      if (at < 0) return;
      event.preventDefault();
      event.stopPropagation();
      const next = buttons[(at + (event.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length];
      if (this.open) next.click();
      else next.focus();
    }, { signal: this.stop.signal });
    nav.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowDown') return;
      event.preventDefault();
      (document.activeElement as HTMLElement).click();
    });
    return nav;
  }

  /** The focus, back in the document. */
  leave(): void {
    this.back();
  }

  /** Any command of the menus, found by its name, from a button or with Alt and /. */
  finder(button: HTMLElement, menus: Array<{ label: string; items: () => MenuList }>): void {
    const open = () => this.find(button, menus);
    button.addEventListener('pointerdown', (event) => event.preventDefault());
    button.addEventListener('click', () => (this.from === button ? this.close() : open()));
    // Before the document, whose keys are its own.
    this.host.addEventListener('keydown', (event) => {
      // On a Mac, Alt and / write a division sign.
      if (!['/', '\u00f7'].includes(event.key) || !event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      event.stopPropagation();
      open();
    }, { signal: this.stop.signal, capture: true });
  }

  private find(anchor: HTMLElement, menus: Array<{ label: string; items: () => MenuList }>): void {
    const say = this.say;
    const all: Array<{ label: string; path: string; hint: string; name: string; within: string; run: () => void }> = [];
    const walk = (items: MenuList, path: string[]) => {
      for (const item of items) {
        if (item === '-' || item.disabled) continue;
        if (item.items) walk(item.items(), [...path, item.label]);
        else if (item.run) all.push({ label: item.label, path: path.join(' › '), hint: item.hint ?? '', name: plain(item.label), within: plain(`${path.join(' ')} ${item.label}`), run: item.run });
      }
    };
    for (const { label, items } of menus) walk(items(), [label]);

    let found = all;
    let at = 0;
    const list = el('div', { class: 'nk-menu-search-list', role: 'listbox', 'aria-label': say('searchMenus') });
    const field = el('input', { type: 'search', class: 'nk-editor-field', placeholder: say('searchMenus'), 'aria-label': say('searchMenus'), autocomplete: 'off', autofocus: true });
    const mark = (to: number) => {
      at = to;
      Array.from(list.children).forEach((one, index) => one.setAttribute('aria-selected', String(index === at)));
      (list.children[at] as HTMLElement | undefined)?.scrollIntoView?.({ block: 'nearest' });
    };
    const run = (entry: (typeof all)[number] | undefined) => {
      if (!entry) return;
      this.close();
      entry.run();
    };
    const draw = () => {
      const asked = plain(field.value).split(/\s+/).filter(Boolean);
      const rank = ({ name }: { name: string }) => (name.startsWith(asked[0] ?? '') ? 0 : name.includes(asked[0] ?? '') ? 1 : 2);
      found = all.filter(({ within }) => asked.every((word) => within.includes(word))).map((entry, index) => ({ entry, index })).sort((a, b) => rank(a.entry) - rank(b.entry) || a.index - b.index).map(({ entry }) => entry).slice(0, 12);
      list.replaceChildren(...found.map((entry, index) => el(
        'button',
        { type: 'button', role: 'option', class: 'nk-slash-item', tabindex: '-1', 'aria-selected': 'false', on: { pointermove: () => at !== index && mark(index), click: () => run(entry) } },
        el('span', { class: 'nk-slash-text' }, el('span', { text: entry.label }), el('small', { text: entry.path })),
        entry.hint ? el('span', { class: 'nk-office-hint', text: entry.hint }) : null,
      )));
      if (found.length) mark(0);
      else list.append(el('p', { class: 'nk-slash-empty', text: say('searchMenusNone') }));
    };
    field.addEventListener('input', draw);
    field.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        if (found.length) mark((at + (event.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length);
      } else if (event.key === 'Enter') run(found[at]);
      else return;
      event.preventDefault();
      event.stopPropagation();
    });
    draw();
    this.show(anchor, el('div', { role: 'dialog' }, field, list), { align: 'end', className: 'nk-office-find', label: say('searchMenus') });
  }

  /* ------------------------------------------------------------------- panels */

  /** Colours to pick from, and one of your own. */
  colors(anchor: Anchor, current: string | undefined, none: string | null, pick: (color: string | null) => void, theme: Array<{ value: string; color: string; label: string }> = []): void {
    const choose = (color: string | null) => {
      this.close();
      pick(color);
    };
    const own = el('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(current ?? '') ? current : '#4a86e8', on: { change: (event) => choose(event.target.value) } });
    const swatch = (value: string, color: string, label: string) => el('button', { type: 'button', class: 'nk-office-color', style: { background: color }, title: label, 'aria-label': label, 'aria-pressed': String(value === current?.toLowerCase()), on: { click: () => choose(value) } });
    this.show(anchor, el(
      'div',
      { role: 'dialog' },
      none === null ? null : el('button', { type: 'button', class: 'nk-editor-menu-item', on: { click: () => choose(null) } }, el('span', { class: 'nk-office-label' }, icon('clear'), el('span', { text: none }))),
      theme.length ? el('p', { class: 'nk-office-caption', text: this.say('themeColors') }) : null,
      theme.length ? el('div', { class: 'nk-office-colors' }, ...theme.map(({ value, color, label }) => swatch(value, color, label))) : null,
      theme.length ? el('p', { class: 'nk-office-caption', text: this.say('allColors') }) : null,
      el('div', { class: 'nk-office-colors' }, ...COLORS.map((color) => swatch(color, color, color))),
      el('label', { class: 'nk-editor-menu-item' }, el('span', { text: this.say('ownColor') }), own),
    ), { label: this.say('colors') });
  }

  /** A dialog over the document. Its buttons: the first shuts it. Answers what takes it away. */
  dialog(title: string, body: Array<Node | null>, actions: Array<{ label: string; run: () => boolean | void }>): () => void {
    this.close(false);
    const id = `nk-dialog-${Math.random().toString(36).slice(2, 8)}`;
    const shut = () => {
      backdrop.remove();
      this.back();
    };
    const box = el(
      'div',
      { class: 'nk-editor-dialog', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': id },
      el('h3', { id, text: title }),
      ...body,
      el(
        'div',
        { class: 'nk-office-actions' },
        el('button', { type: 'button', class: 'nk-editor-btn nk-editor-btn-ghost', text: this.say('cancel'), on: { click: shut } }),
        ...actions.map(({ label, run }) => el('button', { type: 'button', class: 'nk-editor-btn nk-editor-btn-primary', text: label, on: { click: () => run() !== false && shut() } })),
      ),
    );
    const backdrop = el('div', { class: 'nk-editor-backdrop', on: { pointerdown: (event) => event.target === backdrop && shut() } }, box);
    backdrop.addEventListener('keydown', (event) => {
      event.stopPropagation();
      if (event.key === 'Escape') shut();
      if (event.key === 'Enter' && (event.target as HTMLElement).matches('input, select')) {
        event.preventDefault();
        box.querySelector<HTMLElement>('.nk-editor-btn-primary')?.click();
      }
      if (event.key !== 'Tab') return;
      const all = Array.from(box.querySelectorAll<HTMLElement>('button:not(:disabled), input, select, textarea')).filter((one) => one.offsetParent !== null);
      const [first, last] = [all[0], all[all.length - 1]];
      if (event.shiftKey && document.activeElement === first) last?.focus();
      else if (!event.shiftKey && document.activeElement === last) first?.focus();
      else return;
      event.preventDefault();
    });
    this.host.append(backdrop);
    (box.querySelector<HTMLElement>('input, select, textarea') ?? box.querySelector<HTMLElement>('button'))?.focus();
    return shut;
  }
}

/** A tool of the bar. */
export function toolButton(name: IconName, label: string, run: (button: HTMLButtonElement) => void, hint = ''): HTMLButtonElement {
  const button = el('button', { type: 'button', class: 'nk-tool', title: hint ? `${label} (${hint})` : label, 'aria-label': label }, icon(name));
  // The document keeps the focus, and what is picked in it.
  button.addEventListener('pointerdown', (event) => event.preventDefault());
  button.addEventListener('click', () => run(button));
  return button;
}

/** A tool pressed from a menu: one the strip has no room for is shown first, for its panel to open beside it. */
export function pressTool(bar: HTMLElement | null, label: string): void {
  const tool = Array.from(bar?.querySelectorAll<HTMLButtonElement>('.nk-tool') ?? []).find((one) => one.getAttribute('aria-label') === label);
  if (!tool || !bar) return;
  if (tool.closest('[data-nk-folded]') && !bar.hasAttribute('data-open')) bar.querySelector<HTMLElement>('.nk-tools-more')?.click();
  tool.click();
}

/** Tools drawn as one: a field between its two buttons, a button and its list. */
export function joined(group: HTMLElement, kind: 'size' | 'split'): HTMLElement {
  group.classList.add(`nk-tool-${kind}`);
  return group;
}

/** A tool that opens something: what it says, then an arrow. */
export function toolMenu(content: Node | string, label: string, run: (button: HTMLButtonElement) => void, className = ''): HTMLButtonElement {
  const button = el('button', { type: 'button', class: `nk-tool nk-office-drop ${className}`.trim(), title: label, 'aria-label': label, 'aria-haspopup': 'true', 'aria-expanded': 'false' }, typeof content === 'string' ? el('span', { text: content }) : content, icon('down', 'nk-office-arrow'));
  button.addEventListener('pointerdown', (event) => event.preventDefault());
  button.addEventListener('click', () => run(button));
  return button;
}
export const toolLine = (): HTMLElement => el('span', { class: 'nk-tool-divider' });
export const toolGroup = (...tools: Array<HTMLElement | null>): HTMLElement => el('div', { class: 'nk-tool-group' }, ...tools);
