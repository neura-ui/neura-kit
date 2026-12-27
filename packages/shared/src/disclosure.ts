import { componentDefault, roundedClass, tabsIndicator, tabsVariant, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { cx, prefersReducedMotion } from './utils';

/**
 * The accordion, the tabs and the timeline, for the component packages: their classes as
 * the views write them, and the two behaviours the views take from Alpine, x-collapse
 * (createCollapse) and the tab list's sliding indicator (createTabIndicator), as plain DOM
 * code each package drives the same way.
 */

// packages/laravel/resources/views/neura/accordion
export const ACCORDION_CLASS = 'w-full flex flex-col';
export const accordionItemClass = (disabled: boolean) => cx('text-fg not-last:border-b border-edge text-start', disabled && 'opacity-50');
export const accordionTriggerClass = (disabled: boolean, reverse: boolean) =>
    cx('flex w-full items-center gap-2 justify-start px-6 py-4 text-xl font-bold dark:text-white', !disabled && 'cursor-pointer', reverse && 'flex-row-reverse');
export const ACCORDION_LABEL_CLASS = 'flex-1 text-start font-normal text-base';
export const ACCORDION_CHEVRON_CLASS = 'size-5';
export const ACCORDION_CONTENT_CLASS = 'px-6 pb-4 pt-2';

// packages/laravel/resources/views/neura/tabs
export const TABS_CLASS = 'w-full';
const TABS_TRIGGER_BASE =
    'relative inline-flex items-center justify-center whitespace-nowrap text-sm font-medium transition-all duration-fast ease-standard focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50 focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50';

/** `$variant ?? neura_config('tabs', 'variant')`: what the list and a trigger draw. */
export const tabsVariantName = (variant: string | null | undefined, config: NeuraKitStyleConfig) =>
    variant ?? (componentDefault('tabs', 'variant', config) as string | null | undefined);

const tabsRadius = (config: NeuraKitStyleConfig) => roundedClass(componentDefault('tabs', 'rounded', config), config);

/** tabs/list.blade.php, for a variant tabsVariantName() gave. */
export function tabsListClass(variant: string | null | undefined, config: NeuraKitStyleConfig): string {
    if (variant === 'pills') return `relative inline-flex h-10 items-center justify-center ${tabsRadius(config)} bg-surface-inset p-1 text-fg-secondary`;

    return 'relative inline-flex h-10 items-center justify-start border-b border-edge w-full';
}

/** The list's indicator, or null where the variant has none. */
export function tabsIndicatorClass(variant: string | null | undefined, config: NeuraKitStyleConfig): string | null {
    const indicator = tabsIndicator(variant, config);
    if (indicator === null) return null;

    return cx('pointer-events-none absolute', variant === 'pills' && tabsRadius(config), indicator);
}

/** tabs/trigger.blade.php. */
export function tabsTriggerClass(variant: string | null | undefined, config: NeuraKitStyleConfig): string {
    const rounded = variant === 'pills' ? tabsRadius(config) : '';

    return `${TABS_TRIGGER_BASE} ${rounded} ${tabsVariant(variant, config)}`.trim();
}

export const TABS_CONTENT_CLASS = 'mt-6';

/** tabs/content.blade.php's x-transition: it comes in, and leaves at once. */
export const TAB_MOTION = {
    enter: 'transition-[opacity,translate] duration-standard ease-enter motion-reduce:transition-none',
    enterFrom: 'opacity-0 translate-x-[calc(var(--nk-tab-dir,1)*0.5rem)]',
    enterTo: 'opacity-100 translate-x-0',
    leave: '',
    leaveFrom: '',
    leaveTo: '',
};

/** A tab's value as its trigger writes it (data-tab-trigger), so `1` and `"1"` are one tab. */
export const tabKey = (value: unknown): string | null => (value === null || value === undefined ? null : String(value));

/** Every trigger under `root`, nested tabs' included, as the view's init() finds them. */
export const tabTriggers = (root: ParentNode): HTMLElement[] => [...root.querySelectorAll<HTMLElement>('[data-tab-trigger]')];

/** The trigger of a tab under `root`. */
export const findTabTrigger = (root: ParentNode, value: unknown): HTMLElement | undefined =>
    tabTriggers(root).find((el) => el.dataset.tabTrigger === tabKey(value));

/**
 * The side the next panel comes in from (--nk-tab-dir): 1 when its trigger is right of or
 * below the last one, -1 when left or above; null when either trigger is not there.
 */
export function tabDirection(from: { left: number; top: number } | undefined, to: { left: number; top: number } | undefined): number | null {
    if (!from || !to) return null;

    return Math.sign(to.left - from.left || to.top - from.top) || 1;
}

export interface TabBox {
    x: number;
    y: number;
    w: number;
    h: number;
}

/** The indicator's glide (tabs/list.blade.php). */
export const TAB_GLIDE = {
    duration: 260,
    easing: 'linear(0, 0.18 12%, 0.42 24%, 0.64 38%, 0.82 52%, 0.94 66%, 1.02 78%, 1.035 88%, 1.01 94%, 1)',
};

type Rect = { left: number; top: number; width: number; height: number };
type Box = { offsetWidth: number; offsetHeight: number; clientLeft: number; clientTop: number; scrollLeft: number; scrollTop: number };

/**
 * Where a trigger sits in its list, in layout pixels: a list in a popup that scales while it
 * opens would leave the indicator small and off its tab. offsetWidth is rounded, so within a
 * pixel the list is not scaled. Null while either has no width (not laid out).
 */
export function measureTab(outer: Rect, list: Box, inner: Rect): TabBox | null {
    if (!outer.width || !inner.width) return null;
    const scaleX = Math.abs(outer.width - list.offsetWidth) > 1 ? outer.width / list.offsetWidth : 1;
    const scaleY = Math.abs(outer.height - list.offsetHeight) > 1 ? outer.height / list.offsetHeight : 1;

    return {
        x: (inner.left - outer.left) / scaleX - list.clientLeft + list.scrollLeft,
        y: (inner.top - outer.top) / scaleY - list.clientTop + list.scrollTop,
        w: inner.width / scaleX,
        h: inner.height / scaleY,
    };
}

const SIDES = ['x', 'y', 'w', 'h'] as const;

/** Within half a pixel on every side: no new box. */
export const sameTabBox = (a: TabBox, b: TabBox) => SIDES.every((key) => Math.abs(a[key] - b[key]) < 0.5);

/** The indicator's style for a box, as the view's :style writes it. */
export const tabBoxStyle = (box: TabBox): Record<string, string> => ({
    '--nk-tab-x': `${box.x}px`,
    '--nk-tab-y': `${box.y}px`,
    '--nk-tab-w': `${box.w}px`,
    '--nk-tab-h': `${box.h}px`,
});

export interface TabIndicator {
    /** Measure the active trigger again; `animate`: glide there. */
    sync(active: unknown, animate: boolean): void;
    destroy(): void;
}

/**
 * The tab list's indicator (tabs/list.blade.php's x-data): it follows the active trigger of
 * this list (not a nested one's), glides when the tab changes, and keeps up when the list or
 * a trigger resizes. `show(box)` gets the box to draw, null to hide the indicator.
 */
export function createTabIndicator(list: HTMLElement, indicator: () => HTMLElement | null, show: (box: TabBox | null) => void): TabIndicator {
    let box: TabBox | null = null;
    let glide: Animation | null = null;
    let current: unknown = null;
    const triggers = () => tabTriggers(list).filter((node) => node.closest('[data-slot=tab-list]') === list);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => sync(current, false));

    function sync(active: unknown, animate: boolean) {
        current = active;
        const element = indicator();
        const trigger = triggers().find((node) => node.dataset.tabTrigger === tabKey(active));
        if (!trigger || !element) {
            box = null;
            show(null);
            return;
        }
        observer?.observe(trigger);

        const next = measureTab(list.getBoundingClientRect(), list, trigger.getBoundingClientRect());
        const last = box;
        if (!next || (last && sameTabBox(last, next))) return;

        // A resize in the middle of a glide retargets it rather than cutting it short.
        const gliding = glide?.playState === 'running';
        const now = getComputedStyle(element);
        const from: Record<string, string> = {};
        const to: Record<string, string> = {};
        for (const key of SIDES) {
            from[`--nk-tab-${key}`] = now.getPropertyValue(`--nk-tab-${key}`);
            to[`--nk-tab-${key}`] = `${next[key]}px`;
        }

        box = next;
        show(next);
        glide?.cancel();
        if (!last || !(animate || gliding) || prefersReducedMotion() || typeof element.animate !== 'function') return;

        glide = element.animate([from, to], TAB_GLIDE);
    }

    if (observer) {
        observer.observe(list);
        triggers().forEach((trigger) => observer.observe(trigger));
    }

    return {
        sync,
        destroy() {
            observer?.disconnect();
        },
    };
}

/**
 * Alpine's x-show with x-collapse (@alpinejs/collapse), on the element the accordion's
 * content renders: shut, it is display: none, height 0, overflow hidden and `hidden`; it
 * opens to its height over 250ms, then lets its height be auto; it shuts the same way. A
 * change in the middle of a move goes on from the height the panel has, as Alpine's does.
 *
 * The element starts as the view renders it: display: none when shut, no style when open.
 */
export interface Collapse {
    /** `instant`: where the move would end, at once (an accordion settling on its open item). */
    set(shown: boolean, instant?: boolean): void;
    destroy(): void;
}

const COLLAPSE_DURING = {
    'transition-property': 'height',
    'transition-duration': '0.25s',
    'transition-timing-function': 'cubic-bezier(0.4, 0.0, 0.2, 1)',
};

/** Alpine.setStyles(): set them, and give back what puts the last values back. */
function setStyles(el: HTMLElement, styles: Record<string, string>): () => void {
    const previous: Record<string, string> = {};
    for (const [name, value] of Object.entries(styles)) {
        previous[name] = el.style.getPropertyValue(name);
        el.style.setProperty(name, value);
    }
    setTimeout(() => {
        if (el.style.length === 0) el.removeAttribute('style');
    });

    return () => {
        setStyles(el, previous);
    };
}

/** Alpine's transition() with performTransition(): start, a frame, before, a frame, end, wait, after. */
function transition(
    el: HTMLElement,
    set: (el: HTMLElement, styles: Record<string, string>) => () => void,
    stages: { during: Record<string, string>; start: Record<string, string>; end: Record<string, string> },
    before: () => void,
    after: () => void,
): { finish: () => void; stop: () => void } {
    let undoStart = () => {};
    let undoDuring = () => {};
    let undoEnd = () => {};
    let interrupted = false;
    let reachedBefore = false;
    let reachedEnd = false;
    let done = false;
    let frame = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const end = () => {
        undoStart();
        undoEnd = set(el, stages.end);
    };
    const finish = () => {
        if (done) return;
        done = true;
        interrupted = true;
        if (frame) cancelAnimationFrame(frame);
        if (timer) clearTimeout(timer);
        if (!reachedBefore) before();
        if (!reachedEnd) end();
        after();
        if (el.isConnected) {
            undoDuring();
            undoEnd();
        }
    };

    undoStart = set(el, stages.start);
    undoDuring = set(el, stages.during);
    frame = requestAnimationFrame(() => {
        if (interrupted) return;
        const style = getComputedStyle(el);
        // As Alpine reads them: the first duration, in seconds.
        let duration = Number(style.transitionDuration.replace(/,.*/, '').replace('s', '')) * 1000;
        const delay = Number(style.transitionDelay.replace(/,.*/, '').replace('s', '')) * 1000;
        if (duration === 0) duration = Number(style.animationDuration.replace('s', '')) * 1000;
        before();
        reachedBefore = true;
        frame = requestAnimationFrame(() => {
            frame = 0;
            if (interrupted) return;
            end();
            timer = setTimeout(finish, duration + delay);
            reachedEnd = true;
        });
    });

    return {
        finish,
        // Unmounted: nothing more to do to an element that left.
        stop() {
            done = true;
            interrupted = true;
            if (frame) cancelAnimationFrame(frame);
            if (timer) clearTimeout(timer);
        },
    };
}

export function createCollapse(el: HTMLElement, shown: boolean): Collapse {
    let isShown = shown;
    let moving: ReturnType<typeof transition> | null = null;
    const floor = 0;

    if (!isShown) {
        el.style.height = `${floor}px`;
        el.hidden = true;
        el.style.overflow = 'hidden';
    }

    // Once a move ends, unless the element shuts while it closes.
    const keepHeight = (target: HTMLElement, styles: Record<string, string>) => {
        const revert = setStyles(target, styles);

        return styles.height ? () => {} : revert;
    };

    // As collapse's in() and out() then Alpine.transition(): measure where the panel is, then
    // end the move in progress, then go on from there (no jump to its full height).
    function open() {
        el.hidden = false;
        el.style.display = null as unknown as string;
        let current = el.getBoundingClientRect().height;
        el.style.height = 'auto';
        const full = el.getBoundingClientRect().height;
        if (current === full) current = floor;
        moving?.finish();
        // A shut ended in its first two frames hides the panel and sets it to 0px as it ends:
        // Alpine's then opens it hidden and leaves it at 0px (a toggle within ~30ms). This one
        // shows it again, at the height it opens to.
        el.hidden = false;
        el.style.display = null as unknown as string;
        el.style.height = 'auto';

        moving = transition(el, setStyles, { during: COLLAPSE_DURING, start: { height: `${current}px` }, end: { height: `${full}px` } }, () => {
            isShown = true;
        }, () => {
            if (Math.abs(el.getBoundingClientRect().height - full) < 1) el.style.overflow = null as unknown as string;
        });
    }

    function shut() {
        const full = el.getBoundingClientRect().height;
        moving?.finish();

        moving = transition(el, keepHeight, { during: COLLAPSE_DURING, start: { height: `${full}px` }, end: { height: `${floor}px` } }, () => {
            el.style.overflow = 'hidden';
        }, () => {
            isShown = false;
            if (el.style.height === `${floor}px`) {
                el.style.display = 'none';
                el.hidden = true;
            }
        });
    }

    let wanted = shown;

    // Where open() and shut() end.
    function jump(next: boolean) {
        isShown = next;
        if (next) {
            el.hidden = false;
            el.style.removeProperty('display');
            el.style.height = 'auto';
            el.style.removeProperty('overflow');
        } else {
            el.style.height = `${floor}px`;
            el.style.overflow = 'hidden';
            el.style.display = 'none';
            el.hidden = true;
        }
    }

    return {
        set(next: boolean, instant = false) {
            if (next === wanted) return;
            wanted = next;
            if (instant) {
                moving?.finish();
                moving = null;
                jump(next);
            } else if (next) open();
            else shut();
        },
        destroy() {
            moving?.stop();
            moving = null;
        },
    };
}

// packages/laravel/resources/views/neura/timeline
export const TIMELINE_CLASS = 'relative';
export const timelineLineClass = (horizontal: boolean) =>
    horizontal ? 'absolute top-5 left-0 right-0 h-0.5 bg-edge' : 'absolute left-5 top-0 bottom-0 w-px -translate-x-1/2 bg-edge';
export const timelineListClass = (horizontal: boolean) => (horizontal ? 'flex items-start justify-between gap-4' : 'space-y-8');
export const TIMELINE_ITEM_CLASS = 'relative pl-14';
export const TIMELINE_MARKER_CLASS = 'absolute left-0 top-0';

/** The dot, or the disc around an icon. */
export function timelineMarkerClass(active: boolean, completed: boolean, icon: boolean): string {
    const state = active ? 'bg-fg border-fg text-surface' : completed ? 'bg-surface-inset border-edge text-fg' : 'bg-surface border-edge text-fg-muted';

    return `flex items-center justify-center rounded-full border z-10 ${state} ${icon ? 'size-10' : 'size-3 mt-3.5'}`;
}

export const TIMELINE_ICON_CLASS = 'size-5';
export const TIMELINE_BODY_CLASS = 'pt-2';
export const TIMELINE_DATE_CLASS = 'text-xs text-fg-muted mb-1';
export const TIMELINE_TITLE_CLASS = 'font-semibold mb-1';
export const TIMELINE_DESCRIPTION_CLASS = 'text-sm text-fg-secondary';
export const TIMELINE_SLOT_CLASS = 'mt-2';

