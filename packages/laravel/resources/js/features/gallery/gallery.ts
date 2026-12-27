/**
 * The templates of a document, over the page: a picture of each, the pages of
 * the one that is picked, and what can be done with it. Loaded when it is asked
 * for, and drawn the same by the slides, the spreadsheet and the editor, which
 * give the pictures; it knows nothing of them.
 */

export interface Template {
  id: string;
  name: string;
  text?: string;
  /** Its pages, the first being its picture; drawn when they are to be seen. */
  pages: () => HTMLElement[];
  /** The size they are drawn at, when it is not that of the others. */
  size?: { width: number; height: number };
}
export interface GalleryAction {
  label: string;
  run: (template: Template) => void;
}
export interface GalleryOptions {
  /** Where it is put: what is on the whole screen, when something is. */
  host: HTMLElement;
  title: string;
  close: string;
  templates: Template[];
  /** The size the pages are drawn at. */
  size: { width: number; height: number };
  /** How much of the first page a card shows, when not all of it: its height. */
  card?: number;
  /** The first is the one a double click and Enter do. */
  actions: GalleryAction[];
  onClose?: () => void;
}

/** What an app says of templates: the kit's (`true`), none (`false`), or a list of the kit's by their id and of its own. */
export type Templates = boolean | Array<string | { name: string; text?: string; value: unknown }>;
export interface Ready {
  id: string;
  name: string;
  text?: string;
  value: unknown;
}
export function chosen(wanted: Templates | undefined, ready: Ready[]): Ready[] {
  if (!Array.isArray(wanted)) return wanted === false ? [] : ready;
  return wanted.flatMap((one, at) => {
    if (typeof one === 'string') return ready.filter(({ id }) => id === one);
    return one && typeof one.name === 'string' ? [{ id: `own-${at}`, name: one.name, text: typeof one.text === 'string' ? one.text : undefined, value: one.value }] : [];
  });
}

const LEAVING = 180;
let made = 0;

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, attributes: Record<string, string> = {}, ...children: Array<Node | string>): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

export class Gallery {
  readonly element: HTMLDialogElement;
  private options: GalleryOptions;
  private list: HTMLElement;
  private shown = element('div', 'nk-gallery-shown');
  private foot = element('div', 'nk-gallery-said');
  private at = 0;
  private watch: ResizeObserver | null = null;

  constructor(options: GalleryOptions) {
    this.options = options;
    const { title, templates, actions, host } = options;
    const id = `nk-gallery-${(made += 1)}`;
    this.list = element('div', 'nk-gallery-list', { role: 'listbox', tabindex: '0', 'aria-label': title }, ...templates.map((template, at) => {
      const card = element('div', 'nk-gallery-card', { role: 'option', id: `${id}-${at}`, 'aria-selected': 'false' }, this.picture(template, template.pages()[0], options.card), element('b', '', {}, template.name));
      if (template.text) card.append(element('small', '', {}, template.text));
      card.addEventListener('click', () => this.pick(at));
      card.addEventListener('dblclick', () => this.run(actions[0]));
      return card;
    }));
    this.list.addEventListener('keydown', (event) => this.key(event));

    const close = element('button', 'nk-tool', { type: 'button', title: options.close, 'aria-label': options.close });
    close.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
    close.addEventListener('click', () => this.close());
    const buttons = actions.map((action, at) => {
      const button = element('button', `nk-editor-btn nk-editor-btn-${at ? 'ghost' : 'primary'}`, { type: 'button' }, action.label);
      button.addEventListener('click', () => this.run(action));
      return button;
    });

    this.element = element(
      'dialog',
      'nk-gallery not-prose',
      { 'aria-labelledby': id },
      element('header', '', {}, element('h2', '', { id }, title), close),
      element('div', 'nk-gallery-body', {}, this.list, this.shown),
      element('footer', '', {}, this.foot, ...buttons.reverse()),
    );
    // What is typed or pressed here is not for the document under it.
    for (const name of ['keydown', 'keyup', 'paste', 'copy', 'cut']) this.element.addEventListener(name, (event) => event.stopPropagation());
    this.element.addEventListener('cancel', (event) => {
      event.preventDefault();
      this.close();
    });
    this.element.addEventListener('pointerdown', (event) => {
      if (event.target !== this.element) return;
      const box = this.element.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) this.close();
    });

    host.append(this.element);
    if (this.element.showModal) this.element.showModal();
    else this.element.setAttribute('open', '');
    if (typeof ResizeObserver === 'function') {
      this.watch = new ResizeObserver(() => this.fit());
      this.watch.observe(this.element);
    }
    this.pick(0);
    this.list.focus({ preventScroll: true });
  }

  /** A page at its own size, in a box that shows it small. */
  private picture(template: Template, page: HTMLElement | undefined, shown?: number): HTMLElement {
    const { width, height } = template.size ?? this.options.size;
    const inside = element('div', 'nk-gallery-page', { inert: '', 'aria-hidden': 'true' }, ...(page ? [page] : []));
    inside.style.width = `${width}px`;
    inside.style.height = `${height}px`;
    const box = element('div', 'nk-gallery-picture', {}, inside);
    box.style.aspectRatio = `${width} / ${shown ?? height}`;
    return box;
  }
  private fit(): void {
    const boxes = Array.from(this.element.querySelectorAll<HTMLElement>('.nk-gallery-picture'));
    const wide = boxes.map((box) => box.clientWidth);
    boxes.forEach((box, at) => {
      const page = box.firstElementChild as HTMLElement;
      page.style.transform = `scale(${wide[at] / parseFloat(page.style.width)})`;
    });
  }

  private pick(at: number): void {
    const { templates } = this.options;
    this.at = Math.max(0, Math.min(at, templates.length - 1));
    const template = templates[this.at];
    Array.from(this.list.children).forEach((card, one) => card.setAttribute('aria-selected', String(one === this.at)));
    const card = this.list.children[this.at] as HTMLElement;
    this.list.setAttribute('aria-activedescendant', card.id);
    if (card.offsetTop < this.list.scrollTop) this.list.scrollTop = card.offsetTop - 12;
    else if (card.offsetTop + card.offsetHeight > this.list.scrollTop + this.list.clientHeight) this.list.scrollTop = card.offsetTop + card.offsetHeight - this.list.clientHeight + 12;
    this.shown.replaceChildren(...template.pages().map((page) => this.picture(template, page)));
    this.shown.scrollTop = 0;
    this.foot.replaceChildren(element('b', '', {}, template.name), ...(template.text ? [element('span', '', {}, template.text)] : []));
    this.fit();
  }
  private run(action: GalleryAction | undefined): void {
    if (!action) return;
    const template = this.options.templates[this.at];
    this.close();
    action.run(template);
  }
  private key(event: KeyboardEvent): void {
    const cards = Array.from(this.list.children) as HTMLElement[];
    const across = Math.max(1, cards.filter((card) => card.offsetTop === cards[0].offsetTop).length);
    const by: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: across, ArrowUp: -across };
    if (event.key in by) {
      if (cards[this.at + by[event.key]]) this.pick(this.at + by[event.key]);
    } else if (event.key === 'Home') this.pick(0);
    else if (event.key === 'End') this.pick(cards.length - 1);
    else if (event.key === 'Enter' || event.key === ' ') this.run(this.options.actions[0]);
    else return;
    event.preventDefault();
  }

  close(): void {
    if (this.element.hasAttribute('data-leaving')) return;
    this.element.setAttribute('data-leaving', '');
    this.watch?.disconnect();
    // Closed at once, for the page to take the focus and the keys again; what is left of it fades.
    this.element.inert = true;
    if (this.element.close) this.element.close();
    else this.element.removeAttribute('open');
    // A field the browser gives the focus back to may have no caret left, once something was pressed here: nothing could be typed in it.
    const field = document.activeElement;
    if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
      field.blur();
      field.focus({ preventScroll: true });
    }
    window.setTimeout(() => this.element.remove(), LEAVING);
    this.options.onClose?.();
  }
}
