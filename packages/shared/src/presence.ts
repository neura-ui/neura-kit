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

/** The classes of one x-transition for a stage. */
export function transitionClasses(
    stage: Stage,
    classes: { enter: string; enterFrom: string; enterTo: string; leave: string; leaveFrom: string; leaveTo: string },
): string {
    switch (stage) {
        case 'enter-from':
            return `${classes.enter} ${classes.enterFrom}`;
        case 'enter-to':
            return `${classes.enter} ${classes.enterTo}`;
        case 'leave-from':
            return `${classes.leave} ${classes.leaveFrom}`;
        case 'leave-to':
            return `${classes.leave} ${classes.leaveTo}`;
        default:
            return '';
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
