import { useEffect, useRef, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { installMenuMorph } from '../../shared/src/menu-morph';
import { transitionTime, type Stage } from '../../shared/src/presence';
import { useIsomorphicLayoutEffect } from './utils';

export { FADE, RISE, transitionClasses, type Stage } from '../../shared/src/presence';

/** The stage of an x-transition (see shared/src/presence.ts); `mounted`: render at all. */
export interface Presence {
    mounted: boolean;
    stage: Stage;
    /**
     * Alpine's $nextTick, asked once React has drawn: with `hold`, while the transition starts
     * (until its "to" classes are on) `fn` waits for them, as Alpine holds every $nextTick
     * then, and this returns true; otherwise it returns false and the caller runs `fn`.
     */
    held(fn: () => void): boolean;
}

/**
 * `appear`: run the enter transition when the element first shows open, too. `leave: false`:
 * an x-transition with only `enter` classes, which Alpine hides at once. `hold`: see
 * useMenuPresence.
 */
export function usePresence(open: boolean, ref: RefObject<Element | null>, appear = false, leave = true, hold: boolean | 'at-once' = false): Presence {
    const [stage, setStage] = useState<Stage>(open ? (appear ? 'enter-from' : 'shown') : 'hidden');
    // With `hold`, the frame between a pair's first classes and Alpine's `before` step: an
    // element entering from hidden is not shown in it yet.
    const [waiting, setWaiting] = useState<false | 'hidden' | 'shown'>(false);
    const now = useRef({ stage, waiting, open });
    now.current = { stage, waiting, open };
    const ticks = useRef<Array<() => void>>([]);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const release = () => {
        for (const fn of ticks.current.splice(0)) fn();
    };

    // The kit's popup motion, on the page from the first panel on (menu-morph.ts).
    useIsomorphicLayoutEffect(() => installMenuMorph(), []);

    // Open or close: start the matching pair.
    useIsomorphicLayoutEffect(() => {
        const current = now.current.stage;
        // Shut before it showed: it stays hidden, as Alpine's interrupted transition leaves it.
        if (!open && now.current.waiting === 'hidden') {
            setWaiting(false);
            setStage('hidden');
            return;
        }
        let next: Stage;
        if (open) next = current === 'shown' || current === 'enter-to' ? current : 'enter-from';
        else if (!leave) next = 'hidden';
        else next = current === 'hidden' || current === 'leave-to' ? current : 'leave-from';
        if (hold && next !== current && (next === 'enter-from' || next === 'leave-from')) setWaiting(current === 'hidden' && hold !== 'at-once' ? 'hidden' : 'shown');
        setStage(next);
    }, [open, leave, hold]);

    // From the first class of a pair to the second, one frame later (two with `hold`, showing
    // in between, each change drawn within its frame as Alpine's are); then wait for the end.
    useIsomorphicLayoutEffect(() => {
        if (stage !== 'enter-from' && stage !== 'leave-from') return;
        const draw = (change: () => void) => (hold ? flushSync(change) : change());
        if (waiting) {
            const frame = requestAnimationFrame(() => draw(() => setWaiting(false)));

            return () => cancelAnimationFrame(frame);
        }
        // Apply the "from" state before the "to" classes go on.
        void (ref.current as HTMLElement | null)?.offsetWidth;
        const frame = requestAnimationFrame(() => draw(() => setStage(stage === 'enter-from' ? 'enter-to' : 'leave-to')));

        return () => cancelAnimationFrame(frame);
    }, [stage, waiting, hold, ref]);

    // The "to" classes on (or the transition over): what Alpine held runs.
    useIsomorphicLayoutEffect(() => {
        if (stage !== 'enter-from' && stage !== 'leave-from') release();
    }, [stage]);
    useEffect(() => () => void ticks.current.splice(0), []);

    useEffect(() => {
        if (stage !== 'enter-to' && stage !== 'leave-to') return;
        const done = stage === 'enter-to' ? 'shown' : 'hidden';
        const wait = transitionTime(ref.current);
        timer.current = setTimeout(() => setStage(done), wait);

        return () => {
            if (timer.current) clearTimeout(timer.current);
        };
    }, [stage, ref]);

    const held = (fn: () => void) => {
        if (!hold) return false;
        const { stage: current, open: wanted } = now.current;
        const starting = wanted ? current !== 'shown' && current !== 'enter-to' : current !== 'hidden' && current !== 'leave-to';
        if (starting) ticks.current.push(fn);

        return starting;
    };

    return { mounted: stage !== 'hidden' && !(waiting === 'hidden' && stage === 'enter-from'), stage, held };
}

/**
 * A menu panel's presence: x-show with x-transition as Alpine plays it. The first classes of a
 * pair go on at once, the panel (entering from hidden) shows the next frame, where its anchor
 * places it, and the second classes go on the frame after, each change drawn within its frame;
 * a $nextTick asked meanwhile waits for them (`held`). The kit's popup motion (menu-morph)
 * waits out the hidden frame, then measures the panel shown, placed and in its "to" classes,
 * as on a Blade page.
 *
 * `atOnce`: a panel whose view binds its whole style (the context menu's `:style` string, its
 * top and left) shows the frame its first classes go on, x-show's `display: none` gone with
 * the rest; its second classes still go on two frames later, and the motion starts at once.
 */
export function useMenuPresence(open: boolean, ref: RefObject<Element | null>, atOnce = false): Presence {
    return usePresence(open, ref, false, true, atOnce ? 'at-once' : true);
}
