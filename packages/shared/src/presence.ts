import { canUseDOM } from './utils';

/**
 * Alpine's x-transition, for the component packages: while showing, the element gets its
 * `enter` and `from` classes for one frame, then `enter` and `to`; while hiding, `leave`
 * and `from`, then `leave` and `to`, and it leaves the page once its transition ends.
 *
 * `stage` says which pair applies.
 */
export type Stage = 'enter-from' | 'enter-to' | 'shown' | 'leave-from' | 'leave-to' | 'hidden';

/** The longest transition on `el` (duration plus delay), in ms. */
export function transitionTime(el: Element | null): number {
    if (!el || !canUseDOM) return 0;
    const style = getComputedStyle(el);
    const list = (value: string) => value.split(',').map((part) => {
        const text = part.trim();
        const number = parseFloat(text);
        if (!Number.isFinite(number)) return 0;
        return text.endsWith('ms') ? number : number * 1000;
    });
    const durations = list(style.transitionDuration || '0s');
    const delays = list(style.transitionDelay || '0s');

    return Math.max(0, ...durations.map((duration, index) => duration + (delays[index] ?? delays[0] ?? 0)));
}

/**
 * The classes of one x-transition for a stage, in Alpine's order: its first frame adds the
 * start classes, then the during ones; the next takes the start ones off and adds the end ones.
 */
export function transitionClasses(
    stage: Stage,
    classes: { enter: string; enterFrom: string; enterTo: string; leave: string; leaveFrom: string; leaveTo: string },
): string {
    // An empty part (no leave-start, say) adds no space: the class list reads as Alpine's.
    const join = (...parts: string[]) => parts.filter(Boolean).join(' ');
    switch (stage) {
        case 'enter-from':
            return join(classes.enterFrom, classes.enter);
        case 'enter-to':
            return join(classes.enter, classes.enterTo);
        case 'leave-from':
            return join(classes.leaveFrom, classes.leave);
        case 'leave-to':
            return join(classes.leave, classes.leaveTo);
        default:
            return '';
    }
}

/**
 * A bare `x-transition` (Alpine's transition helper, alpinejs registerTransitionsFromHelper):
 * the inline styles at each stage. Opacity and a scale from 0.95, from the centre, 150 ms in
 * and 75 ms out, Alpine's easing; nothing once shown, display none once hidden.
 */
export function alpineTransitionStyle(stage: Stage): Record<string, string | number> | undefined {
    const during = (duration: string) => ({
        transformOrigin: 'center',
        transitionDelay: '0s',
        transitionProperty: 'opacity, transform',
        transitionDuration: duration,
        transitionTimingFunction: 'cubic-bezier(0.4, 0.0, 0.2, 1)',
    });
    switch (stage) {
        case 'enter-from':
            return { opacity: 0, transform: 'scale(0.95)', ...during('0.15s') };
        case 'enter-to':
            return { ...during('0.15s'), opacity: 1, transform: 'scale(1)' };
        case 'leave-from':
            return { opacity: 1, transform: 'scale(1)', ...during('0.075s') };
        case 'leave-to':
            return { ...during('0.075s'), opacity: 0, transform: 'scale(0.95)' };
        case 'hidden':
            return { display: 'none' };
        default:
            return undefined;
    }
}

/** The fade and the rise the modal, the dialog and the dialog manager use. */
export const FADE = {
    enter: 'ease-enter duration-standard',
    enterFrom: 'opacity-0',
    enterTo: 'opacity-100',
    leave: 'ease-standard duration-fast',
    leaveFrom: 'opacity-100',
    leaveTo: 'opacity-0',
};

export const RISE = {
    enter: 'ease-enter duration-standard',
    enterFrom: 'opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95',
    enterTo: 'opacity-100 translate-y-0 sm:scale-100',
    leave: 'ease-standard duration-fast',
    leaveFrom: 'opacity-100 translate-y-0 sm:scale-100',
    leaveTo: 'opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95',
};

/** The menus' and the tooltip's motion (popup.css): x-transition with the nk-menu-* classes. */
export const MENU = {
    enter: 'nk-menu-motion',
    enterFrom: 'nk-menu-from',
    enterTo: 'nk-menu-to',
    leave: 'nk-menu-leaving',
    leaveFrom: 'nk-menu-to',
    leaveTo: 'nk-menu-out',
};

/**
 * The class of a panel with the MENU motion: the view's own classes and the stage's. Alpine
 * adds only the transition classes the panel lacks and takes those off again, so the
 * nk-menu-motion the view writes stays.
 */
export function menuClass(base: string, stage: Stage): string {
    return [...new Set(`${base} ${transitionClasses(stage, MENU)}`.split(/\s+/).filter(Boolean))].join(' ');
}

/**
 * An x-show with no x-transition, as Alpine plays it once running: shown at the next animation
 * frame (its "click-away compatible" show), hidden a microtask and a frame later; on a hidden
 * tab, a timer stands in for the frame. The element's display is this helper's alone: the
 * component draws it hidden once and leaves its style alone after.
 */
export function xShow(el: HTMLElement | null, shown: boolean): void {
    if (!el) return;
    const later = (fn: () => void) => (document.visibilityState === 'visible' ? requestAnimationFrame(() => fn()) : setTimeout(fn));
    if (shown) {
        later(() => {
            if (el.style.length === 1 && el.style.display === 'none') el.removeAttribute('style');
            else el.style.removeProperty('display');
        });
        return;
    }
    queueMicrotask(() => later(() => el.style.setProperty('display', 'none')));
}
