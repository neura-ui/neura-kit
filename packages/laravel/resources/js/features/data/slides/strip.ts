/** The slides, small, one under the other: picked, moved, opened. */

import { el, icon } from '../../office/dom';
import type { Slide, Theme } from './deck';
import { drawSlide, titleOf } from './draw';
import type { Slides } from './view';

export class Strip {
  readonly element: HTMLElement;
  private slides: Slides;
  private known = new Map<string, { slide: Slide; theme: Theme; ratio: string; node: HTMLElement }>();
  private mark = el('div', { class: 'nk-slides-drop', hidden: true });
  private shown = '';
  private stop = new AbortController();

  constructor(slides: Slides) {
    this.slides = slides;
    this.element = el('div', { class: 'nk-slides-strip', role: 'listbox', 'aria-multiselectable': slides.editable ? 'true' : null, 'aria-label': slides.say('slides'), tabindex: '0' });
    const { signal } = this.stop;
    this.element.addEventListener('pointerdown', (event) => this.down(event), { signal });
    this.element.addEventListener('keydown', (event) => this.key(event), { signal });
    if (slides.editable) this.element.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      const at = this.indexAt(event.target as HTMLElement);
      if (at >= 0 && !slides.session.picked.has(slides.session.deck.slides[at].id)) slides.open(at);
      slides.tools.openSlideContext(event);
    }, { signal });
  }
  destroy(): void {
    this.stop.abort();
  }

  refresh(): void {
    const { session, say } = this.slides;
    const { deck } = session;
    const { known, element } = this;
    const kept = new Set(deck.slides.map((slide) => slide.id));
    for (const [id, { node }] of known) if (!kept.has(id)) {
      node.remove();
      known.delete(id);
    }
    deck.slides.forEach((slide, at) => {
      let one = known.get(slide.id);
      // What a gesture is doing shows here once it is done.
      if (!one || one.slide !== slide || one.theme !== deck.theme || one.ratio !== deck.ratio) {
        const node = el('div', { class: 'nk-slides-thumb', role: 'option', 'data-slide': slide.id }, el('span', { class: 'nk-slides-number' }), el('div', { class: 'nk-slides-small', inert: true }, drawSlide(deck, slide)));
        if (slide.hidden) node.append(icon('hidden', 'nk-slides-hidden'));
        else if (slide.transition || slide.motions) node.append(icon('motion', 'nk-slides-moves'));
        one?.node.replaceWith(node);
        one = { slide, theme: deck.theme, ratio: deck.ratio, node };
        known.set(slide.id, one);
      }
      const { node } = one;
      node.firstElementChild!.textContent = String(at + 1);
      node.id = `${this.slides.id}-${slide.id}`;
      node.setAttribute('aria-selected', String(session.picked.has(slide.id)));
      node.setAttribute('aria-label', [say('slideNumber', { slide: at + 1 }), titleOf(slide), slide.hidden && say('hiddenSlide')].filter(Boolean).join(', '));
      node.toggleAttribute('data-current', at === session.index);
      if (element.children[at] !== node) element.insertBefore(node, element.children[at] ?? null);
    });
    const current = known.get(session.slide.id)?.node;
    if (current) element.setAttribute('aria-activedescendant', current.id);
    if (this.shown !== session.slide.id) {
      this.shown = session.slide.id;
      this.reveal(current);
    }
  }
  /** In the strip alone: the page does not move for it. */
  private reveal(node: HTMLElement | undefined): void {
    if (!node) return;
    const [box, frame] = [node.getBoundingClientRect(), this.element.getBoundingClientRect()];
    const by = (from: number, to: number, least: number, most: number) => (from < least ? from - least - 8 : to > most ? to - most + 8 : 0);
    this.element.scrollBy({ top: by(box.top, box.bottom, frame.top, frame.bottom), left: by(box.left, box.right, frame.left, frame.right) });
  }
  private indexAt(target: HTMLElement): number {
    const id = target.closest<HTMLElement>('.nk-slides-thumb')?.dataset.slide;
    return this.slides.session.deck.slides.findIndex((slide) => slide.id === id);
  }

  private down(event: PointerEvent): void {
    const { slides } = this;
    const at = this.indexAt(event.target as HTMLElement);
    if (at < 0 || event.button !== 0 || !event.isPrimary) return;
    const { session } = slides;
    const { id } = session.deck.slides[at];
    const how = !slides.editable ? 'one' : event.shiftKey ? 'to' : event.ctrlKey || event.metaKey ? 'add' : 'one';
    // Several are moved together: the others are let go when the press was only one.
    const together = how === 'one' && session.picked.has(id) && session.picked.size > 1;
    if (!together) slides.open(at, how);
    this.element.focus({ preventScroll: true });
    if (!slides.editable) return;

    const stop = new AbortController();
    const { signal } = stop;
    // A finger scrolls the strip: held still for a moment, it takes the slide.
    let ready = event.pointerType !== 'touch';
    const timer = window.setTimeout(() => {
      if (ready) return;
      ready = true;
      this.element.dataset.taken = '';
    }, 350);
    let to = -1;
    const end = () => {
      stop.abort();
      window.clearTimeout(timer);
      this.mark.remove();
      this.mark.hidden = true;
      delete this.element.dataset.taken;
      this.element.removeAttribute('data-moving');
    };
    window.addEventListener('pointermove', (next) => {
      const far = Math.hypot(next.clientX - event.clientX, next.clientY - event.clientY);
      if (!ready) {
        if (far > 8) end();
        return;
      }
      if (to < 0 && far < 5) return;
      next.preventDefault();
      to = this.moveTo(next);
    }, { signal });
    window.addEventListener('touchmove', (next) => ready && next.preventDefault(), { signal, passive: false });
    window.addEventListener('pointerup', () => {
      const [done, target] = [to >= 0, to];
      end();
      if (done) session.moveSlides(target);
      else if (together) slides.open(at);
    }, { signal });
    window.addEventListener('pointercancel', end, { signal });
    window.addEventListener('keydown', (key) => {
      if (key.key !== 'Escape') return;
      key.stopPropagation();
      end();
    }, { signal, capture: true });
  }
  /** Before which one the slides would go; a line shows it. */
  private moveTo(event: PointerEvent): number {
    const { element, mark } = this;
    const thumbs = Array.from(element.querySelectorAll<HTMLElement>('.nk-slides-thumb'));
    const flat = getComputedStyle(element).flexDirection === 'row';
    const frame = element.getBoundingClientRect();
    const [at, start, stop] = flat ? [event.clientX, frame.left, frame.right] : [event.clientY, frame.top, frame.bottom];
    const by = at < start + 24 ? -14 : at > stop - 24 ? 14 : 0;
    if (by) element.scrollBy(flat ? { left: by } : { top: by });
    const middles = thumbs.map((thumb) => { const box = thumb.getBoundingClientRect(); return flat ? box.left + box.width / 2 : box.top + box.height / 2; });
    const to = middles.filter((middle) => middle < at).length;
    const beside = thumbs[Math.min(to, thumbs.length - 1)].getBoundingClientRect();
    const edge = flat ? (to < thumbs.length ? beside.left : beside.right) - frame.left + element.scrollLeft : (to < thumbs.length ? beside.top : beside.bottom) - frame.top + element.scrollTop;
    Object.assign(mark.style, flat ? { left: `${edge}px`, top: '0', height: '100%', width: '2px' } : { top: `${edge}px`, left: '0', width: '100%', height: '2px' });
    mark.hidden = false;
    element.append(mark);
    element.toggleAttribute('data-moving', true);
    return to;
  }

  private key(event: KeyboardEvent): void {
    const { slides } = this;
    const { session, editable } = slides;
    const { index } = session;
    const command = event.ctrlKey || event.metaKey;
    const by = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 0;
    if (by && command && editable) {
      const at = session.deck.slides.map((slide, one) => (session.picked.has(slide.id) ? one : -1)).filter((one) => one >= 0);
      session.moveSlides(by > 0 ? at[at.length - 1] + 2 : Math.max(0, at[0] - 1));
    } else if (by) slides.open(index + by, event.shiftKey && editable ? 'to' : 'one');
    else if (event.key === 'Home') slides.open(0);
    else if (event.key === 'End') slides.open(session.deck.slides.length - 1);
    else if (event.key === 'Enter' && editable) slides.focus();
    else if ((event.key === 'Delete' || event.key === 'Backspace') && editable) session.removeSlides();
    else if (command && event.key.toLowerCase() === 'a' && editable) {
      session.picked = new Set(session.deck.slides.map((slide) => slide.id));
      session.tell();
    } else return;
    event.preventDefault();
    event.stopPropagation();
  }
}
