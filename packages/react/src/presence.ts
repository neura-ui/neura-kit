import { useEffect, useRef, useState, type RefObject } from 'react';
import { canUseDOM, useIsomorphicLayoutEffect } from './utils';

/**
 * Alpine's x-transition for React: while showing, the element gets its `enter` and `from`
 * classes for one frame, then `enter` and `to`; while hiding, `leave` and `from`, then
 * `leave` and `to`, and it leaves the page once its transition ends.
 *
 * `stage` says which pair applies; `mounted` whether to render at all.
 */
export type Stage = 'enter-from' | 'enter-to' | 'shown' | 'leave-from' | 'leave-to' | 'hidden';

export interface Presence {
    mounted: boolean;
    stage: Stage;
}

/** The longest transition on `el` (duration plus delay), in ms. */
function transitionTime(el: Element | null): number {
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

/** `appear`: run the enter transition when the element first shows open, too. */
export function usePresence(open: boolean, ref: RefObject<Element | null>, appear = false): Presence {
    const [stage, setStage] = useState<Stage>(open ? (appear ? 'enter-from' : 'shown') : 'hidden');
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

    // Open or close: start the matching pair.
    useIsomorphicLayoutEffect(() => {
        setStage((current) => {
            if (open) return current === 'shown' || current === 'enter-to' ? current : 'enter-from';
            return current === 'hidden' || current === 'leave-to' ? current : 'leave-from';
        });
    }, [open]);

    // From the first class of a pair to the second, one frame later; then wait for the end.
    useIsomorphicLayoutEffect(() => {
        if (stage !== 'enter-from' && stage !== 'leave-from') return;
        // Apply the "from" state before the "to" classes go on.
        void (ref.current as HTMLElement | null)?.offsetWidth;
        const frame = requestAnimationFrame(() => setStage(stage === 'enter-from' ? 'enter-to' : 'leave-to'));

        return () => cancelAnimationFrame(frame);
    }, [stage, ref]);

    useEffect(() => {
        if (stage !== 'enter-to' && stage !== 'leave-to') return;
        const done = stage === 'enter-to' ? 'shown' : 'hidden';
        const wait = transitionTime(ref.current);
        timer.current = setTimeout(() => setStage(done), wait);

        return () => {
            if (timer.current) clearTimeout(timer.current);
        };
    }, [stage, ref]);

    return { mounted: stage !== 'hidden', stage };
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
