/** The panel at the side: the theme, what moves, and the measures of what is picked. */

import { el, FONTS, icon } from '../../office/dom';
import { toolButton } from '../../office/menus';
import { type Item, type Motion, MOTIONS, type Theme, THEMES, TRANSITIONS } from './deck';
import { dress } from './draw';
import { type Token, TOKENS } from './text';
import type { Slides } from './view';

export type PanelKind = 'theme' | 'motion' | 'options';
const named = (group: string, name: string): string => `${group}${name[0].toUpperCase()}${name.slice(1)}`;
const TITLES: Record<PanelKind, string> = { theme: 'theme', motion: 'movement', options: 'formatOptions' };

export class Panel {
  readonly element: HTMLElement;
  kind: PanelKind | null = null;
  private slides: Slides;
  private body = el('div', { class: 'nk-slides-panel-body' });
  private title = el('h3');
  private drawn = '';

  constructor(slides: Slides) {
    this.slides = slides;
    this.element = el('aside', { class: 'nk-slides-panel', hidden: true }, el('header', {}, this.title, toolButton('close', slides.say('close'), () => this.close())), this.body);
    this.element.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        this.close();
      }
    });
  }

  /** Pressed again, a tool closes what it opened. */
  open(kind: PanelKind, stay = false): void {
    if (this.kind === kind && !stay) return this.close();
    this.kind = kind;
    this.drawn = '';
    this.element.hidden = false;
    this.element.setAttribute('aria-label', this.slides.say(TITLES[kind]));
    this.title.textContent = this.slides.say(TITLES[kind]);
    this.slides.tools.refresh();
  }
  close(): void {
    this.kind = null;
    this.element.hidden = true;
    this.slides.tools.refresh();
    this.slides.focus();
  }

  refresh(): void {
    if (!this.kind) return;
    const { session } = this.slides;
    const { deck, slide, items } = session;
    const now = this.kind === 'theme' ? [deck.theme] : this.kind === 'motion' ? [slide.id, slide.transition, slide.motions, session.chosen, slide.items.map((item) => session.nameOf(item))] : [items.map(({ text: _text, cells: _cells, src: _src, ...item }) => item)];
    const signature = JSON.stringify(now);
    if (signature === this.drawn) return;
    this.drawn = signature;
    const at = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>('[data-key]')?.dataset.key;
    const inside = this.body.contains(document.activeElement);
    this.body.replaceChildren(...{ theme: () => this.theme(), motion: () => this.motion(), options: () => this.options() }[this.kind]());
    // Drawn again under the visitor's hands: the same field has the focus.
    if (inside && at) this.body.querySelector<HTMLElement>(`[data-key="${CSS.escape(at)}"]`)?.focus({ preventScroll: true });
  }

  /* ------------------------------------------------------------------ the theme */

  private theme(): HTMLElement[] {
    const { session, say } = this.slides;
    const { theme } = session.deck;
    const card = (one: Theme) => {
      const small = el('span', { class: 'nk-slides-theme' }, el('b', { text: 'Aa' }), el('i'), el('i'), el('span', {}, ...(['accent', 'second', 'third'] as Token[]).map((token) => el('u', { style: { background: one.colors[token] } }))));
      dress(small, one);
      return el('button', { type: 'button', class: 'nk-slides-pick', 'data-key': `theme:${one.id}`, 'aria-pressed': String(one === theme), on: { click: () => session.setTheme(one) } }, small, el('span', { text: say(named('theme', one.id)) }));
    };
    const own = (change: Partial<Theme>) => session.setTheme({ ...theme, ...change, id: 'own' });
    const font = (name: 'heading' | 'body') => {
      const select = el('select', { class: 'nk-editor-field', 'data-key': `font:${name}`, on: { change: () => own({ [name]: select.value }) } }, ...[...FONTS, ...(FONTS.some(({ value }) => value === theme[name]) ? [] : [{ label: theme[name].split(',')[0].replace(/['"]/g, ''), value: theme[name] }])].map(({ label, value }) => el('option', { value, text: label })));
      select.value = theme[name];
      return el('label', { class: 'nk-office-field' }, say(named('font', name)), select);
    };
    return [
      el('div', { class: 'nk-slides-themes' }, ...THEMES.map(card)),
      el('h4', { text: say('themeColors') }),
      el('div', { class: 'nk-slides-tokens' }, ...TOKENS.map((token) => el('label', {}, el('input', { type: 'color', value: six(theme.colors[token]), 'data-key': `color:${token}`, on: { change: (event) => own({ colors: { ...theme.colors, [token]: event.target.value } }) } }), el('span', { text: say(named('color', token)) })))),
      el('h4', { text: say('themeFonts') }),
      font('heading'), font('body'),
    ];
  }

  /* ------------------------------------------------------------------ what moves */

  private motion(): HTMLElement[] {
    const { slides } = this;
    const { session, say } = slides;
    const { slide } = session;
    const motions = slide.motions ?? [];
    const choice = <T extends string>(label: string, key: string, values: readonly T[], words: string, now: T, set: (value: T) => void) => {
      const select = el('select', { class: 'nk-editor-field', 'aria-label': label, 'data-key': key, on: { change: () => set(select.value as T) } }, ...values.map((value) => el('option', { value, text: say(named(words, value)) })));
      select.value = now;
      return select;
    };
    const change = (at: number, with1: Partial<Motion>) => session.setMotions(motions.map((motion, one) => (one === at ? { ...motion, ...with1 } : motion)));
    const move = (at: number, by: number) => {
      const next = [...motions];
      next.splice(at + by, 0, ...next.splice(at, 1));
      session.setMotions(next);
    };
    const nameOf = (item: Item | undefined) => (item ? session.nameOf(item) || say(item.type === 'shape' && item.shape ? named('shape', item.shape) : item.type === 'text' ? 'textBox' : item.type) : '');
    const chosen = session.chosen.length > 0;
    return [
      el('h4', { text: say('transition') }),
      choice(say('transition'), 'transition', TRANSITIONS, 'transition', slide.transition ?? 'none', (transition) => session.setTransition(transition)),
      el('button', { type: 'button', class: 'nk-editor-btn nk-editor-btn-ghost', 'data-key': 'all', text: say('transitionAll'), on: { click: () => session.setTransition(slide.transition ?? 'none', true) } }),
      el('h4', { text: say('motions') }),
      motions.length ? el('ol', { class: 'nk-slides-motions' }, ...motions.map((motion, at) => el('li', { 'data-on': session.chosen.includes(motion.item) ? '' : null },
        el('div', {}, el('button', { type: 'button', class: 'nk-slides-name', 'data-key': `name:${at}`, text: nameOf(slide.items.find((item) => item.id === motion.item)), on: { click: () => { slides.writer.stop(); session.choose([motion.item]); } } }), tool('up', say('moveUp'), `up:${at}`, () => move(at, -1), at === 0), tool('down', say('moveDown'), `down:${at}`, () => move(at, 1), at === motions.length - 1), tool('trash', say('remove'), `gone:${at}`, () => session.setMotions(motions.filter((_, one) => one !== at)))),
        el('div', {}, choice(say('motions'), `kind:${at}`, MOTIONS, 'motion', motion.kind, (kind) => change(at, { kind })), choice(say('when'), `when:${at}`, ['click', 'with', 'after'] as const, 'when', motion.when, (when) => change(at, { when }))),
      ))) : el('p', { class: 'nk-office-note', text: say(chosen ? 'noMotions' : 'pickToMove') }),
      Object.assign(el('button', { type: 'button', class: 'nk-editor-btn nk-editor-btn-ghost', 'data-key': 'add', on: { click: () => session.addMotion('fade') } }, icon('more'), say('addMotion')), { disabled: !chosen }),
      el('button', { type: 'button', class: 'nk-editor-btn nk-editor-btn-primary', 'data-key': 'play', on: { click: () => slides.present() } }, icon('play'), say('preview')),
    ];
  }

  /* ------------------------------------------------------------------ the measures */

  private options(): HTMLElement[] {
    const { slides } = this;
    const { session, say, tools } = slides;
    const { items } = session;
    if (!items.length) return [el('p', { class: 'nk-office-note', text: say('pickSomething') })];
    const [first] = items;
    const number = (label: string, value: number, set: (item: Item, value: number) => Item, least = -10_000, most = 10_000) => {
      const field = el('input', { type: 'number', class: 'nk-editor-field', value: String(Math.round(value * 10) / 10), min: String(least), max: String(most), 'data-key': label, on: { change: () => {
        const typed = Number(field.value);
        if (field.value !== '' && Number.isFinite(typed)) session.update((item) => set(item, Math.max(least, Math.min(most, typed))));
      } } });
      field.addEventListener('keydown', (event) => event.key !== 'Escape' && event.stopPropagation());
      return el('label', { class: 'nk-office-field' }, say(label), field);
    };
    const range = (label: string, value: number, most: number, set: (item: Item, value: number) => Item) => {
      const field = el('input', { type: 'range', min: '0', max: String(most), value: String(value), 'data-key': label, on: { input: () => session.update((item) => set(item, Number(field.value)), { draft: true }), change: () => session.keep() } });
      return el('label', { class: 'nk-office-field' }, say(label), field);
    };
    const check = (label: string, on: boolean, set: (item: Item, on: boolean) => Item) => {
      const box = el('input', { type: 'checkbox', 'data-key': label, on: { change: () => session.update((item) => set(item, box.checked)) } });
      box.checked = on;
      return el('label', { class: 'nk-slides-check' }, box, say(label));
    };
    const boxed = items.every((item) => item.type === 'text' || item.type === 'image' || (item.type === 'shape' && (item.shape === 'rectangle' || item.shape === 'rounded')));
    const parts: Array<HTMLElement | null> = [
      el('h4', { text: say('sizeAndPlace') }),
      el('div', { class: 'nk-slides-fields' },
        number('across', first.x, (item, x) => ({ ...item, x: item.x + x - first.x })), number('down', first.y, (item, y) => ({ ...item, y: item.y + y - first.y })),
        number('width', first.width, (item, width) => ({ ...item, width }), 4), number('height', first.height, (item, height) => ({ ...item, height }), first.type === 'line' ? 0 : 4),
        first.type === 'line' ? null : number('rotation', first.rotation ?? 0, (item, rotation) => ({ ...item, rotation: ((rotation % 360) + 360) % 360 || undefined }), -360, 360)),
      el('h4', { text: say('look') }),
      range('opacity', Math.round((first.opacity ?? 1) * 100), 100, (item, opacity) => ({ ...item, opacity: opacity >= 100 ? undefined : opacity / 100 })),
      ...(boxed ? [range('radius', first.radius ?? 0, 120, (item, radius) => ({ ...item, radius: radius || undefined }))] : []),
      ...(items.some((item) => item.type === 'image') ? [check('fitWhole', first.fit === 'contain', (item, on) => (item.type === 'image' ? { ...item, fit: on ? 'contain' : undefined } : item))] : []),
      check('shadow', Boolean(first.shadow), (item, on) => ({ ...item, shadow: on || undefined })),
      ...(items.length === 1 ? [el('h4', { text: say('altText') }), el('p', { class: 'nk-office-note', text: first.alt || say('altHint') }), el('button', { type: 'button', class: 'nk-editor-btn nk-editor-btn-ghost', 'data-key': 'alt', text: say('altText'), on: { click: () => tools.openAlt() } })] : []),
    ];
    return parts.filter((one): one is HTMLElement => one !== null);
  }
}
function tool(name: 'up' | 'down' | 'trash', label: string, key: string, run: () => void, off = false): HTMLButtonElement {
  const button = toolButton(name, label, run);
  button.dataset.key = key;
  button.disabled = off;
  return button;
}
/** What a colour field takes. */
const six = (color: string): string => (color.length === 4 ? `#${[...color.slice(1)].map((digit) => digit + digit).join('')}` : color);
