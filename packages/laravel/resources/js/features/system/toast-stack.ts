/**
 * Toast behaviour without a page: the queue, the countdown, the stacked layout and the swipe
 * rule. The Alpine stack (./toast.ts) drives it from the `notify` event and animation frames;
 * a React or Vue stack drives it the same way and renders `list()` its own way. Nothing here
 * touches the DOM, Alpine, Livewire or the clock: time comes in through `now`.
 *
 * Re-exported by @neura-kit/core as `toast`.
 */

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastInput {
    content?: string;
    type?: string;
    /** Milliseconds on screen; 0 keeps the toast until it is closed. */
    duration?: number;
    showProgress?: boolean;
}

/** One toast as a view renders it. */
export interface Toast {
    id: number;
    type: ToastType;
    content: string;
    duration: number;
    showProgress: boolean;
}

export const TOAST_TYPES: readonly ToastType[] = ['success', 'error', 'warning', 'info'];
export const DEFAULT_DURATION = 4000;
export const DEFAULT_MAX = 5;

/** How far each card behind the front one peeks out, collapsed. */
export const PEEK = 14;
/** How much smaller each card behind the front one is, collapsed. */
export const SCALE_STEP = 0.05;
/** Space between cards, expanded. */
export const GAP = 10;
/** Cards shown at most; the rest wait behind the last one. */
export const VISIBLE = 3;
/** A swipe further than this (px), or faster than SWIPE_SPEED (px/ms), dismisses. */
export const SWIPE_DISTANCE = 72;
export const SWIPE_SPEED = 0.55;
/** A drag to the left follows the pointer this much, to say it leads nowhere. */
export const LEFT_RESISTANCE = 0.28;

export function toastType(type: string | undefined): ToastType {
    return (TOAST_TYPES as readonly string[]).includes(type ?? '') ? (type as ToastType) : 'info';
}

export interface CardPlace {
    /** Vertical offset from the stack's edge, px. */
    y: number;
    scale: number;
    opacity: number;
    zIndex: number;
    /** Whether the card takes the pointer and focus (collapsed, only the front one does). */
    interactive: boolean;
}

export interface StackLayout {
    cards: CardPlace[];
    /** Height the stack takes, px. */
    height: number;
}

/**
 * Where each card goes, newest first. `heights` are the cards' heights in px; `fromBottom`
 * stacks upward from the bottom edge.
 */
export function layout(
    heights: number[],
    options: { expanded: boolean; fromBottom: boolean; max?: number },
): StackLayout {
    const shown = Math.min(VISIBLE, options.max ?? VISIBLE, heights.length);
    const direction = options.fromBottom ? -1 : 1;
    const expanded = options.expanded;
    let cursor = 0;

    const cards = heights.map((height, index): CardPlace => {
        const hidden = index >= shown;
        const y = hidden
            ? direction * PEEK * Math.max(0, shown - 1)
            : expanded
                ? direction * cursor
                : direction * PEEK * index;
        const scale = hidden ? 0.92 : expanded ? 1 : 1 - SCALE_STEP * index;
        if (!hidden && expanded) cursor += height + GAP;

        return {
            y: y === 0 ? 0 : y,
            scale,
            opacity: hidden ? 0 : 1,
            zIndex: hidden ? 0 : shown - index,
            interactive: expanded || index === 0,
        };
    });

    const front = heights[0] ?? 0;
    const height = heights.length
        ? expanded ? Math.max(front, cursor - GAP) : front + Math.max(0, shown - 1) * PEEK
        : 0;

    return { cards, height };
}

/** What a released swipe does: `dx` px to the right over `ms` milliseconds. */
export function swipeOutcome(dx: number, ms: number): 'dismiss' | 'return' {
    const velocity = dx / Math.max(16, ms);
    return dx > SWIPE_DISTANCE || velocity > SWIPE_SPEED ? 'dismiss' : 'return';
}

/** How far a dragged card follows the pointer. */
export function dragOffset(dx: number): number {
    return dx < 0 ? dx * LEFT_RESISTANCE : dx;
}

export interface ToastStack {
    /** The toasts on screen, newest first. A new array after every change. */
    list(): Toast[];
    /** Add a toast in front; the oldest leaves past `max`. Null when there is nothing to show. */
    add(input: ToastInput): Toast | null;
    /** Start closing a toast; false when it is gone or already closing. */
    close(id: number): boolean;
    /** Take a toast off the stack, closing or not. */
    remove(id: number): void;
    closing(id: number): boolean;
    /** Hold the countdown (hovered, focused, dragged, page hidden) or let it run. */
    hold(held: boolean): void;
    readonly held: boolean;
    /**
     * Run the countdown to `at` (by default `now()`, and on the same clock); returns the toasts
     * whose time ran out, once each. Closing them is the caller's move.
     */
    tick(at?: number): Toast[];
    /** What is left of a toast's time, 1 to 0; 1 for a toast that stays. */
    remaining(id: number): number;
    /** Called after every change to `list()`. Returns the unsubscribe. */
    subscribe(listener: (toasts: Toast[]) => void): () => void;
}

/** `now` is the clock the countdown runs on: Date.now by default, performance.now in a page. */
export function createToastStack(options: { max?: number; now?: () => number } = {}): ToastStack {
    const max = Math.max(1, Number(options.max) || DEFAULT_MAX);
    const now = options.now ?? (() => Date.now());
    // The countdown lives beside the toasts, not in them: it changes every frame.
    // `mark` is when the countdown last ran; null until the first tick.
    const timers = new Map<number, { left: number; mark: number | null }>();
    const closingIds = new Set<number>();
    const listeners = new Set<(toasts: Toast[]) => void>();
    let toasts: Toast[] = [];
    let seq = 0;
    let held = false;

    const changed = () => {
        for (const listener of listeners) listener(toasts);
    };

    const remove = (id: number) => {
        closingIds.delete(id);
        timers.delete(id);
        const next = toasts.filter((toast) => toast.id !== id);
        if (next.length === toasts.length) return;
        toasts = next;
        changed();
    };

    return {
        list: () => toasts,

        add(input) {
            if (!input?.content) return null;
            const duration = Number(input.duration ?? DEFAULT_DURATION);
            const toast: Toast = {
                id: ++seq,
                type: toastType(input.type),
                content: input.content,
                duration,
                showProgress: input.showProgress !== false,
            };
            timers.set(toast.id, { left: duration, mark: null });
            toasts = [toast, ...toasts];
            const dropped = toasts.length > max ? toasts[toasts.length - 1] : null;
            if (dropped) {
                toasts = toasts.slice(0, max);
                timers.delete(dropped.id);
                closingIds.delete(dropped.id);
            }
            changed();
            return toast;
        },

        close(id) {
            if (closingIds.has(id) || !toasts.some((toast) => toast.id === id)) return false;
            closingIds.add(id);
            return true;
        },

        remove,

        closing: (id) => closingIds.has(id),

        hold(next) {
            if (next === held) return;
            held = next;
            // Time spent held does not count.
            const at = now();
            for (const timer of timers.values()) if (timer.mark !== null) timer.mark = at;
        },

        get held() {
            return held;
        },

        tick(at = now()) {
            const expired: Toast[] = [];
            for (const toast of toasts) {
                const timer = timers.get(toast.id);
                if (!timer || !toast.duration || timer.left <= 0 || closingIds.has(toast.id)) continue;
                if (timer.mark === null || held) {
                    timer.mark = at;
                    continue;
                }
                timer.left -= at - timer.mark;
                timer.mark = at;
                if (timer.left <= 0) expired.push(toast);
            }
            return expired;
        },

        remaining(id) {
            const toast = toasts.find((item) => item.id === id);
            const timer = timers.get(id);
            if (!toast || !timer || !toast.duration) return 1;
            return Math.max(0, timer.left / toast.duration);
        },

        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
    };
}
