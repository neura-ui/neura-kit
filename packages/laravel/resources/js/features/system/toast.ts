import { onAlpineInit } from '../../runtime/alpine';
import { prefersReducedMotion } from '../../shared/motion-tokens';
import { VISIBLE, createToastStack, dragOffset, layout, swipeOutcome } from './toast-stack';
import type { Toast, ToastInput, ToastType } from './toast-stack';

/**
 * The toast stack, as an Alpine component, and window.NeuraKitToast.
 *
 * The queue, the countdown, the layout and the swipe rule live in ./toast-stack.ts, shared
 * with the other frameworks. Here stay the page: the `notify` event, animation frames, the
 * cards' animations, measuring them, focus and the Alpine glue. The members below are bound
 * by resources/views/neura/toast/{index,item}.blade.php, and by apps that publish them: keep
 * their names.
 */

interface ToastDetail {
  content: string;
  type: ToastType;
  duration: number;
}

const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

interface ToastConfig {
  maxToasts?: number;
  fromBottom?: boolean;
  /** The toasts the server queued for this page (one, as before, or a list). */
  session?: ToastInput | ToastInput[] | null;
}

if (typeof window !== 'undefined') {
  window.NeuraKitToast = {
    success(content: string, duration = 4000): void {
      window.dispatchEvent(
        new CustomEvent<ToastDetail>('notify', {
          detail: { content, type: 'success', duration },
        })
      );
    },

    error(content: string, duration = 4000): void {
      window.dispatchEvent(
        new CustomEvent<ToastDetail>('notify', {
          detail: { content, type: 'error', duration },
        })
      );
    },

    warning(content: string, duration = 4000): void {
      window.dispatchEvent(
        new CustomEvent<ToastDetail>('notify', {
          detail: { content, type: 'warning', duration },
        })
      );
    },

    info(content: string, duration = 4000): void {
      window.dispatchEvent(
        new CustomEvent<ToastDetail>('notify', {
          detail: { content, type: 'info', duration },
        })
      );
    },

    show(content: string, type: ToastType = 'info', duration = 4000): void {
      window.dispatchEvent(
        new CustomEvent<ToastDetail>('notify', {
          detail: { content, type, duration },
        })
      );
    },
  };
}

onAlpineInit(() => {
  window.Alpine.data('neuraToast', (config: ToastConfig = {}) => {
    const stack = createToastStack({ max: config.maxToasts, now: () => performance.now() });
    // Captured in init(). Methods also run in a card's scope (its close button, a swipe), where
    // $root and $refs follow the card, which is gone once the toast is removed.
    let root: HTMLElement;
    let scope: any;
    let frame = 0;
    let ro: ResizeObserver | null = null;
    let unsubscribe: (() => void) | null = null;
    let drag: { id: number; x: number; dx: number; t: number; card: HTMLElement } | null = null;
    let onVisibility: (() => void) | null = null;
    let onHotkey: ((event: KeyboardEvent) => void) | null = null;
    const seen = new WeakMap<HTMLElement, number>();
    const pile = (): HTMLElement | undefined => scope?.$refs.pile as HTMLElement | undefined;

    return {
      toasts: [] as Toast[],
      expanded: false,
      dragging: false,
      maxToasts: Math.max(1, Number(config.maxToasts) || 5),
      fromBottom: config.fromBottom !== false,

      init(this: any) {
        root = this.$root;
        scope = this;
        unsubscribe = stack.subscribe((toasts) => {
          scope.toasts = toasts;
        });
        ro = new ResizeObserver((entries) => {
          const changed = entries.some((entry) => {
            const el = entry.target as HTMLElement;
            return seen.get(el) !== el.offsetHeight;
          });
          if (changed) this.place(false);
        });
        onVisibility = () => {
          stack.hold(this.held);
          root.classList.toggle('is-held', this.held);
        };
        onHotkey = (event: KeyboardEvent) => this.onHotkey(event);
        document.addEventListener('visibilitychange', onVisibility);
        window.addEventListener('keydown', onHotkey);
        for (const queued of ([] as Array<ToastInput | null | undefined>).concat(config.session)) {
          if (queued?.content) this.addToast(queued);
        }
        this.loop();
      },

      destroy() {
        if (frame) cancelAnimationFrame(frame);
        ro?.disconnect();
        unsubscribe?.();
        if (onVisibility) document.removeEventListener('visibilitychange', onVisibility);
        if (onHotkey) window.removeEventListener('keydown', onHotkey);
      },

      get held(): boolean {
        return this.expanded || this.dragging || document.hidden;
      },

      addToast(details: ToastInput) {
        stack.add(details);
      },

      removeToast(id: number) {
        stack.remove(id);
        scope.$nextTick(() => this.place(true));
      },

      dismiss(id: number) {
        if (!stack.close(id)) return;
        const card = this.card(id);
        if (!card) {
          this.removeToast(id);
          return;
        }
        const ms = prefersReducedMotion() ? 120 : 200;
        const y = card.dataset.y || '0';
        const scale = card.dataset.scale || '1';
        card.animate(
          [
            { opacity: 1 },
            { opacity: 0, transform: `translate3d(0px, ${Number(y) + (this.fromBottom ? 10 : -10)}px, 0) scale(${scale})` },
          ],
          { duration: ms, easing: EASE, fill: 'forwards' },
        );
        window.setTimeout(() => this.removeToast(id), ms);
      },

      card(id: number): HTMLElement | null {
        return root.querySelector<HTMLElement>(`[data-id="${id}"]`);
      },

      front(): HTMLElement | null {
        const first = stack.list()[0];
        return first ? this.card(first.id) : null;
      },

      mountCard(el: HTMLElement) {
        if (!prefersReducedMotion()) {
          const y = this.fromBottom ? el.offsetHeight : -el.offsetHeight;
          el.style.transform = `translate3d(0px, ${y}px, 0) scale(0.96)`;
          el.style.opacity = '0';
        }
        requestAnimationFrame(() => {
          this.place(true);
          ro?.observe(el);
        });
      },

      shownCount(): number {
        return Math.min(VISIBLE, this.maxToasts, stack.list().length);
      },

      place(animate: boolean) {
        const container = pile();
        if (!container) return;
        const cards = [...container.querySelectorAll<HTMLElement>('[data-toast]')];
        const heights = cards.map((card) => card.offsetHeight || 0);
        const placed = layout(heights, {
          expanded: this.expanded && !this.dragging,
          fromBottom: this.fromBottom,
          max: this.maxToasts,
        });
        cards.forEach((card, index) => {
          const place = placed.cards[index];
          card.dataset.y = String(place.y);
          card.dataset.scale = String(place.scale);
          card.style.zIndex = String(place.zIndex);
          card.style.pointerEvents = place.interactive ? 'auto' : 'none';
          if (place.interactive) card.removeAttribute('inert');
          else card.setAttribute('inert', '');
          if (drag?.card === card) return;
          this.move(card, place.y, place.scale, place.opacity, animate);
        });
        cards.forEach((card, index) => seen.set(card, heights[index]));
        container.style.height = `${placed.height}px`;
        root.classList.toggle('is-held', this.held);
      },
      move(card: HTMLElement, y: number, scale: number, opacity: number, animate: boolean) {
        card.getAnimations().forEach((animation) => animation.cancel());
        const next = `translate3d(var(--tx, 0px), ${y}px, 0) scale(${scale})`;
        if (!animate || prefersReducedMotion()) {
          card.style.transform = next;
          card.style.opacity = String(opacity);
          return;
        }
        const from = getComputedStyle(card).transform;
        card.animate(
          [
            { transform: from === 'none' ? next : from, opacity: getComputedStyle(card).opacity },
            { transform: next, opacity },
          ],
          { duration: 420, easing: EASE, fill: 'forwards' },
        );
        card.style.transform = next;
        card.style.opacity = String(opacity);
      },

      expand(open: boolean) {
        if (!open && pile()?.contains(document.activeElement)) return;
        if (this.expanded === open) return;
        this.expanded = open;
        this.place(true);
      },

      onFocusOut(event: FocusEvent) {
        if (pile()?.contains(event.relatedTarget as Node | null)) return;
        this.expanded = false;
        this.place(true);
      },

      onHotkey(event: KeyboardEvent) {
        if (!event.altKey || event.key.toLowerCase() !== 't' || !stack.list().length) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        this.expanded = true;
        this.place(true);
        this.front()?.focus();
      },

      onKey(event: KeyboardEvent) {
        const toasts = stack.list();
        if (event.key !== 'Escape' || !toasts.length) return;
        if (!root.contains(document.activeElement)) return;
        event.preventDefault();
        const card = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>('[data-toast]');
        const id = card ? Number(card.dataset.id) : toasts[0].id;
        this.dismiss(id);
      },

      down(event: PointerEvent, id: number) {
        if (event.button !== 0) return;
        const target = event.target as HTMLElement | null;
        if (target?.closest('button')) return;
        const card = event.currentTarget as HTMLElement;
        drag = { id, x: event.clientX, dx: 0, t: event.timeStamp, card };
        this.dragging = true;
        root.classList.toggle('is-held', true);
        try { card.setPointerCapture(event.pointerId); } catch { /* synthetic events */ }
      },

      movePointer(event: PointerEvent) {
        if (!drag || event.currentTarget !== drag.card) return;
        drag.dx = event.clientX - drag.x;
        drag.card.style.setProperty('--tx', `${dragOffset(drag.dx)}px`);
      },

      up(event: PointerEvent) {
        if (!drag || event.currentTarget !== drag.card) return;
        const done = drag;
        drag = null;
        this.dragging = false;
        const y = done.card.dataset.y || '0';
        const scale = done.card.dataset.scale || '1';
        const from = getComputedStyle(done.card).transform;
        if (swipeOutcome(done.dx, event.timeStamp - done.t) === 'dismiss') {
          const ms = prefersReducedMotion() ? 120 : 220;
          done.card.animate(
            [
              { transform: from, opacity: 1 },
              { transform: `translate3d(${prefersReducedMotion() ? 0 : 110}%, ${y}px, 0) scale(${scale})`, opacity: 0 },
            ],
            { duration: ms, easing: EASE, fill: 'forwards' },
          );
          stack.close(done.id);
          window.setTimeout(() => this.removeToast(done.id), ms);
          return;
        }
        done.card.style.setProperty('--tx', '0px');
        done.card.animate(
          [
            { transform: from },
            { transform: `translate3d(0px, ${y}px, 0) scale(${scale})` },
          ],
          { duration: prefersReducedMotion() ? 0 : 280, easing: EASE, fill: 'forwards' },
        );
        done.card.style.transform = `translate3d(var(--tx, 0px), ${y}px, 0) scale(${scale})`;
        root.classList.toggle('is-held', this.held);
      },

      loop() {
        stack.hold(this.held);
        const expired = stack.tick();
        // Bars first, so a toast whose time ran out shows an empty bar as it leaves.
        for (const toast of stack.list()) {
          if (!toast.duration || stack.closing(toast.id)) continue;
          const bar = this.card(toast.id)?.querySelector<HTMLElement>('.nk-toast-timer span');
          if (bar) bar.style.transform = `scaleX(${stack.remaining(toast.id)})`;
        }
        for (const toast of expired) this.dismiss(toast.id);
        frame = requestAnimationFrame(() => this.loop());
      },

      labelFor(type: ToastType): string {
        const key = type === 'info' ? 'information' : type;
        return typeof window.t === 'function' ? window.t(key) : type;
      },
    };
  });
});
