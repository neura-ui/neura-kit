import { toast as core } from '@neura-kit/core';
import { prefersReducedMotion } from './utils';

/**
 * The page side of the toast stack, for the component packages: measuring, moving and
 * animating the cards. It follows packages/laravel/resources/js/features/system/toast.ts step for step
 * (placement, animations, keyboard, swipe); the queue, countdown, layout and swipe rule
 * are the core's (createToastStack). The framework renders the cards; this moves them by
 * writing their style, which the framework never sets.
 */

export type ToastPosition = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';

/** The close button's cross. */
export const TOAST_CLOSE_PATH =
    'M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z';

export const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
export const POSITIONS: readonly ToastPosition[] = ['bottom-right', 'bottom-left', 'top-right', 'top-left'];
/** The page side of the stack: measuring, moving and animating the cards. */
export function createToastView(stack: core.ToastStack, options: { max: number; fromBottom: boolean }) {
    let root: HTMLElement | null = null;
    let pile: HTMLElement | null = null;
    let frame = 0;
    let ro: ResizeObserver | null = null;
    let drag: { id: number; x: number; dx: number; t: number; card: HTMLElement } | null = null;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const seen = new WeakMap<HTMLElement, number>();
    let expanded = false;
    let dragging = false;

    const later = (fn: () => void, ms: number) => {
        const timer = setTimeout(() => {
            timers.delete(timer);
            fn();
        }, ms);
        timers.add(timer);
    };

    const held = () => expanded || dragging || document.hidden;
    const card = (id: number) => root?.querySelector<HTMLElement>(`[data-id="${id}"]`) ?? null;

    const view = {
        attach(rootEl: HTMLElement, pileEl: HTMLElement) {
            root = rootEl;
            pile = pileEl;
        },

        start() {
            ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver((entries) => {
                const changed = entries.some((entry) => {
                    const el = entry.target as HTMLElement;
                    return seen.get(el) !== el.offsetHeight;
                });
                if (changed) view.place(false);
            });
            const onVisibility = () => {
                stack.hold(held());
                root?.classList.toggle('is-held', held());
            };
            const onHotkey = (event: KeyboardEvent) => view.onHotkey(event);
            document.addEventListener('visibilitychange', onVisibility);
            window.addEventListener('keydown', onHotkey);
            const loop = () => {
                stack.hold(held());
                const expired = stack.tick();
                // Bars first, so a toast whose time ran out shows an empty bar as it leaves.
                for (const toast of stack.list()) {
                    if (!toast.duration || stack.closing(toast.id)) continue;
                    const bar = card(toast.id)?.querySelector<HTMLElement>('.nk-toast-timer span');
                    if (bar) bar.style.transform = `scaleX(${stack.remaining(toast.id)})`;
                }
                for (const toast of expired) view.dismiss(toast.id);
                frame = requestAnimationFrame(loop);
            };
            loop();

            return () => {
                cancelAnimationFrame(frame);
                ro?.disconnect();
                ro = null;
                for (const timer of timers) clearTimeout(timer);
                timers.clear();
                document.removeEventListener('visibilitychange', onVisibility);
                window.removeEventListener('keydown', onHotkey);
            };
        },

        /** A card's first paint: below (or above) the pile, then placed on the next frame. */
        mount(el: HTMLElement) {
            if (!prefersReducedMotion()) {
                const y = options.fromBottom ? el.offsetHeight : -el.offsetHeight;
                el.style.transform = `translate3d(0px, ${y}px, 0) scale(0.96)`;
                el.style.opacity = '0';
            }
            requestAnimationFrame(() => {
                view.place(true);
                ro?.observe(el);
            });
        },

        unmount(el: HTMLElement) {
            ro?.unobserve(el);
        },

        removed() {
            // After the framework has taken the card out.
            requestAnimationFrame(() => view.place(true));
        },

        dismiss(id: number) {
            if (!stack.close(id)) return;
            const el = card(id);
            if (!el) {
                stack.remove(id);
                return;
            }
            const ms = prefersReducedMotion() ? 120 : 200;
            const y = el.dataset.y || '0';
            const scale = el.dataset.scale || '1';
            el.animate?.(
                [
                    { opacity: 1 },
                    { opacity: 0, transform: `translate3d(0px, ${Number(y) + (options.fromBottom ? 10 : -10)}px, 0) scale(${scale})` },
                ],
                { duration: ms, easing: EASE, fill: 'forwards' },
            );
            later(() => stack.remove(id), ms);
        },

        place(animate: boolean) {
            if (!pile || !root) return;
            const cards = [...pile.querySelectorAll<HTMLElement>('[data-toast]')];
            const heights = cards.map((el) => el.offsetHeight || 0);
            const placed = core.layout(heights, {
                expanded: expanded && !dragging,
                fromBottom: options.fromBottom,
                max: options.max,
            });
            cards.forEach((el, index) => {
                const place = placed.cards[index];
                if (!place) return;
                el.dataset.y = String(place.y);
                el.dataset.scale = String(place.scale);
                el.style.zIndex = String(place.zIndex);
                el.style.pointerEvents = place.interactive ? 'auto' : 'none';
                if (place.interactive) el.removeAttribute('inert');
                else el.setAttribute('inert', '');
                if (drag?.card === el) return;
                view.move(el, place.y, place.scale, place.opacity, animate);
            });
            cards.forEach((el, index) => seen.set(el, heights[index]));
            pile.style.height = `${placed.height}px`;
            root.classList.toggle('is-held', held());
        },

        move(el: HTMLElement, y: number, scale: number, opacity: number, animate: boolean) {
            el.getAnimations?.().forEach((animation) => animation.cancel());
            const next = `translate3d(var(--tx, 0px), ${y}px, 0) scale(${scale})`;
            if (!animate || prefersReducedMotion() || !el.animate) {
                el.style.transform = next;
                el.style.opacity = String(opacity);
                return;
            }
            const from = getComputedStyle(el).transform;
            el.animate(
                [
                    { transform: from === 'none' || !from ? next : from, opacity: getComputedStyle(el).opacity },
                    { transform: next, opacity },
                ],
                { duration: 420, easing: EASE, fill: 'forwards' },
            );
            el.style.transform = next;
            el.style.opacity = String(opacity);
        },

        expand(open: boolean) {
            if (!open && pile?.contains(document.activeElement)) return;
            if (expanded === open) return;
            expanded = open;
            view.place(true);
        },

        onFocusOut(related: EventTarget | null) {
            if (pile?.contains(related as Node | null)) return;
            expanded = false;
            view.place(true);
        },

        onHotkey(event: KeyboardEvent) {
            if (!event.altKey || event.key.toLowerCase() !== 't' || !stack.list().length) return;
            event.preventDefault();
            event.stopImmediatePropagation();
            expanded = true;
            view.place(true);
            const first = stack.list()[0];
            if (first) card(first.id)?.focus();
        },

        onKey(event: KeyboardEvent) {
            const toasts = stack.list();
            if (event.key !== 'Escape' || !toasts.length || !root) return;
            if (!root.contains(document.activeElement)) return;
            event.preventDefault();
            const el = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>('[data-toast]');
            view.dismiss(el ? Number(el.dataset.id) : toasts[0].id);
        },

        // `el` is the card: under React's event delegation, a native event's currentTarget is the root.
        down(event: PointerEvent, id: number, el: HTMLElement) {
            if (event.button !== 0) return;
            if ((event.target as HTMLElement | null)?.closest('button')) return;
            drag = { id, x: event.clientX, dx: 0, t: event.timeStamp, card: el };
            dragging = true;
            root?.classList.toggle('is-held', true);
            try {
                el.setPointerCapture(event.pointerId);
            } catch {
                /* synthetic events */
            }
        },

        movePointer(event: PointerEvent, el: HTMLElement) {
            if (!drag || el !== drag.card) return;
            drag.dx = event.clientX - drag.x;
            drag.card.style.setProperty('--tx', `${core.dragOffset(drag.dx)}px`);
        },

        up(event: PointerEvent, el: HTMLElement) {
            if (!drag || el !== drag.card) return;
            const done = drag;
            drag = null;
            dragging = false;
            const y = done.card.dataset.y || '0';
            const scale = done.card.dataset.scale || '1';
            const from = getComputedStyle(done.card).transform;
            if (core.swipeOutcome(done.dx, event.timeStamp - done.t) === 'dismiss') {
                const ms = prefersReducedMotion() ? 120 : 220;
                done.card.animate?.(
                    [
                        { transform: from, opacity: 1 },
                        { transform: `translate3d(${prefersReducedMotion() ? 0 : 110}%, ${y}px, 0) scale(${scale})`, opacity: 0 },
                    ],
                    { duration: ms, easing: EASE, fill: 'forwards' },
                );
                stack.close(done.id);
                later(() => stack.remove(done.id), ms);
                return;
            }
            done.card.style.setProperty('--tx', '0px');
            done.card.animate?.(
                [{ transform: from }, { transform: `translate3d(0px, ${y}px, 0) scale(${scale})` }],
                { duration: prefersReducedMotion() ? 0 : 280, easing: EASE, fill: 'forwards' },
            );
            done.card.style.transform = `translate3d(var(--tx, 0px), ${y}px, 0) scale(${scale})`;
            root?.classList.toggle('is-held', held());
        },
    };

    return view;
}

export type ToastView = ReturnType<typeof createToastView>;

/** The toast icons, as packages/laravel/resources/views/neura/toast/item.blade.php draws them. */
export const TOAST_PATHS: Record<core.ToastType, string> = {
    info: 'm11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z',
    success: 'M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
    error: 'm9.75 9.75 4.5 4.5m0-4.5-4.5 4.5M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
    warning: 'M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z',
};
