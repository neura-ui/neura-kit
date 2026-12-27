/**
 * The top of a document drawn by its script: what it is, its name over the
 * menus, and at the end what is always at hand. The editor's has the same look.
 */

import { el, icon, type IconName, keys, type Say } from './dom';
import { type MenuList, type Popups, toolButton } from './menus';

export interface HeadOptions {
  icon: IconName;
  title?: string | null;
  editable: boolean;
  host: HTMLElement;
  say: Say;
  popups: Popups;
  menus: Array<{ label: string; items: () => MenuList }>;
  /** The ready-made documents, when there are some to offer. */
  templates?: (() => void) | null;
  /** After the search and the full screen: what matters most here. */
  action?: HTMLElement | null;
  /** Another name, given by the visitor. */
  onTitle?: (title: string) => void;
}

export class Head {
  readonly element: HTMLElement;
  /** The name now. */
  title: string | null;
  private name: HTMLInputElement | null = null;

  constructor({ icon: mark, title, editable, host, say, popups, menus, templates, action, onTitle }: HeadOptions) {
    this.title = title ?? null;
    if (title && editable) {
      const name = el('input', { type: 'text', class: 'nk-doc-name', value: title, size: this.room(title), autocomplete: 'off', spellcheck: 'false', 'aria-label': say('documentName') });
      this.name = name;
      name.addEventListener('input', () => (name.size = this.room(name.value)));
      name.addEventListener('keydown', (event) => {
        event.stopPropagation();
        if (event.key === 'Escape') name.value = this.title ?? '';
        if (event.key !== 'Enter' && event.key !== 'Escape') return;
        event.preventDefault();
        name.blur();
        popups.leave();
      });
      name.addEventListener('blur', () => {
        const given = name.value.trim();
        // A document keeps a name.
        name.value = given || this.title!;
        name.size = this.room(name.value);
        if (!given || given === this.title) return;
        this.title = given;
        onTitle?.(given);
      });
    }
    const search = el(
      'button',
      { type: 'button', class: 'nk-doc-search', title: `${say('searchMenus')} (${keys('Alt+/')})`, 'aria-label': say('searchMenus'), 'aria-haspopup': 'dialog', 'aria-expanded': 'false' },
      icon('search'),
      el('span', { text: say('searchMenus') }),
      el('kbd', { text: keys('Alt+/') }),
    );
    popups.finder(search, menus);
    this.element = el(
      'div',
      { class: title ? 'nk-doc-bar' : 'nk-doc-bar is-plain' },
      title ? el('span', { class: 'nk-doc-mark', 'aria-hidden': 'true' }, icon(mark)) : null,
      this.name ?? (title ? el('span', { class: 'nk-doc-name', text: title }) : null),
      popups.bar(menus),
      el('div', { class: 'nk-doc-side' }, search, templates ? toolButton('templates', say('templates'), templates) : null, toolButton('full', say('fullScreen'), () => fullScreen(host)), action ?? null),
    );
  }

  private room(title: string): number {
    return Math.max(8, Math.min(40, title.length + 1));
  }
  /** Whether there is a name to change. */
  get named(): boolean {
    return this.name !== null;
  }
  rename(): void {
    this.name?.focus();
    this.name?.select();
  }
}

export function fullScreen(host: HTMLElement): void {
  void (document.fullscreenElement ? document.exitFullscreen() : host.requestFullscreen?.())?.catch(() => undefined);
}
