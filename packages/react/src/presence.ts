import { useEffect, useRef, useState, type RefObject } from 'react';
import { transitionTime, type Stage } from '../../shared/src/presence';
import { useIsomorphicLayoutEffect } from './utils';

export { FADE, RISE, transitionClasses, type Stage } from '../../shared/src/presence';

/** The stage of an x-transition (see shared/src/presence.ts); `mounted`: render at all. */
export interface Presence {
    mounted: boolean;
    stage: Stage;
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
