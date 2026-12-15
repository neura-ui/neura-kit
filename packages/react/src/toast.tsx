import {
    createContext,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
    type HTMLAttributes,
    type ReactNode,
} from 'react';
import { toast as core } from '@neura-kit/core';
import { componentDefault, roundedClass, shadowClass } from '@neura-kit/tokens';
import { useNeuraKit } from './provider';
import { cx, prefersReducedMotion, useIsomorphicLayoutEffect } from './utils';

/**
 * <neura::toast> in React: a provider that renders the stack, and useToast() to add to it.
 *
 *     <ToastProvider position="bottom-right"><App /></ToastProvider>
 *     const toast = useToast(); toast.success('Saved');
 *
 * The queue, countdown, layout and swipe rule are the core's (createToastStack), shared with
 * the Alpine stack. The page side below follows resources/js/features/system/toast.ts step
 * for step: same markup and classes as resources/views/neura/toast/item.blade.php, same
 * placement, animations, keyboard and swipe. React renders the cards; the view moves them
 * by writing their style, which React never sets.
 */

export type ToastType = core.ToastType;
export type ToastPosition = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';

export interface ToastApi {
    /** Adds a toast in front and returns its id, or null when there is nothing to show. */
    show(content: string, type?: ToastType, duration?: number): number | null;
    success(content: string, duration?: number): number | null;
    error(content: string, duration?: number): number | null;
    warning(content: string, duration?: number): number | null;
    info(content: string, duration?: number): number | null;
    /** The whole input: `showProgress: false` hides the timer bar; `duration: 0` stays. */
    add(input: core.ToastInput): number | null;
    /** Closes a toast, with its leave animation. */
    dismiss(id: number): void;
}

const ToastContext = createContext<ToastApi | null>(null);

/** Adds toasts to the nearest <ToastProvider>. */
export function useToast(): ToastApi {
    const api = useContext(ToastContext);
    if (!api) throw new Error('useToast() needs a <ToastProvider> above it.');

    return api;
}

const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const POSITIONS: readonly ToastPosition[] = ['bottom-right', 'bottom-left', 'top-right', 'top-left'];
const NONE: core.Toast[] = [];

/** The page side of the stack: measuring, moving and animating the cards. */
function createToastView(stack: core.ToastStack, options: { max: number; fromBottom: boolean }) {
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
            // After React has taken the card out.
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

        // `el` is the card: under React's event delegation, the native event's currentTarget is the root.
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

type ToastView = ReturnType<typeof createToastView>;

const paths: Record<ToastType, string> = {
    info: 'm11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z',
    success: 'M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
    error: 'm9.75 9.75 4.5 4.5m0-4.5-4.5 4.5M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
    warning: 'M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z',
};

function ToastCard({ toast, view, className }: { toast: core.Toast; view: ToastView; className: string }) {
    const { t } = useNeuraKit();
    const ref = useRef<HTMLElement>(null);
    const label = t(toast.type === 'info' ? 'information' : toast.type, {}, toast.type);

    useIsomorphicLayoutEffect(() => {
        const el = ref.current;
        if (!el) return;
        view.mount(el);

        return () => {
            view.unmount(el);
            view.removed();
        };
    }, [view]);

    return (
        <article
            ref={ref}
            className={className}
            data-toast=""
            tabIndex={-1}
            data-id={toast.id}
            data-type={toast.type}
            onPointerDown={(event) => view.down(event.nativeEvent, toast.id, event.currentTarget)}
            onPointerMove={(event) => view.movePointer(event.nativeEvent, event.currentTarget)}
            onPointerUp={(event) => view.up(event.nativeEvent, event.currentTarget)}
            onPointerCancel={(event) => view.up(event.nativeEvent, event.currentTarget)}
        >
            <span className="sr-only">{`${label}: `}</span>
            <span className="nk-toast-icon" aria-hidden="true">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.6" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d={paths[toast.type]} />
                </svg>
            </span>
            <p className="nk-toast-copy">{toast.content}</p>
            <button
                type="button"
                className="nk-toast-close"
                onClick={(event) => {
                    event.stopPropagation();
                    view.dismiss(toast.id);
                }}
                aria-label={t('closeNotification', { type: label.toLowerCase() }, 'Dismiss')}
            >
                <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor">
                    <path
                        fillRule="evenodd"
                        d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                        clipRule="evenodd"
                    />
                </svg>
            </button>
            {toast.showProgress !== false && toast.duration > 0 ? (
                <div className="nk-toast-timer" aria-hidden="true">
                    <span />
                </div>
            ) : null}
        </article>
    );
}

export interface ToastProviderProps extends HTMLAttributes<HTMLDivElement> {
    position?: ToastPosition;
    /** At most this many toasts; the oldest leaves when a new one comes. */
    maxToasts?: number;
    children?: ReactNode;
}

export function ToastProvider({ position = 'bottom-right', maxToasts = 5, className, children, ...rest }: ToastProviderProps) {
    const { config, t } = useNeuraKit();
    const place = POSITIONS.includes(position) ? position : 'bottom-right';
    const fromBottom = place.startsWith('bottom');
    const max = Math.max(1, Math.trunc(Number(maxToasts)) || 1);

    // One stack and one view for the provider's life; a new position or cap starts afresh.
    const [stack, setStack] = useState(() => core.createToastStack({ max, now: () => performance.now() }));
    const [shape, setShape] = useState({ max, fromBottom });
    if (shape.max !== max || shape.fromBottom !== fromBottom) {
        setShape({ max, fromBottom });
        setStack(core.createToastStack({ max, now: () => performance.now() }));
    }
    const view = useMemo(() => createToastView(stack, shape), [stack, shape]);

    const toasts = useSyncExternalStore(stack.subscribe, stack.list, () => NONE);
    const root = useRef<HTMLDivElement>(null);
    const pile = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (root.current && pile.current) view.attach(root.current, pile.current);
        return view.start();
    }, [view]);

    const api = useMemo<ToastApi>(() => {
        const add = (input: core.ToastInput) => stack.add(input)?.id ?? null;
        const show = (content: string, type: ToastType = 'info', duration: number = core.DEFAULT_DURATION) => add({ content, type, duration });

        return {
            add,
            show,
            success: (content, duration) => show(content, 'success', duration),
            error: (content, duration) => show(content, 'error', duration),
            warning: (content, duration) => show(content, 'warning', duration),
            info: (content, duration) => show(content, 'info', duration),
            dismiss: (id) => view.dismiss(id),
        };
    }, [stack, view]);

    const cardClass = cx(
        'nk-toast-card',
        roundedClass(componentDefault('toast', 'rounded', config), config),
        shadowClass(componentDefault('toast', 'shadow', config), config),
    );

    return (
        <ToastContext.Provider value={api}>
            {children}
            <div
                {...rest}
                ref={root}
                className={cx('nk-toast', className)}
                data-position={place}
                data-edge={fromBottom ? 'bottom' : 'top'}
                role="region"
                aria-label={t('notifications', {}, 'Notifications')}
                aria-live="polite"
                aria-relevant="additions text"
                onKeyDown={(event) => view.onKey(event.nativeEvent)}
            >
                <div
                    className="nk-toast-pile"
                    ref={pile}
                    onMouseEnter={() => view.expand(true)}
                    onMouseLeave={() => view.expand(false)}
                    onFocus={() => view.expand(true)}
                    onBlur={(event) => view.onFocusOut(event.relatedTarget)}
                >
                    {toasts.map((toast) => (
                        <ToastCard key={toast.id} toast={toast} view={view} className={cardClass} />
                    ))}
                </div>
            </div>
        </ToastContext.Provider>
    );
}
