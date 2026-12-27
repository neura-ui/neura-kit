import { computed, onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue';
import { installMenuMorph } from '../../shared/src/menu-morph';
import { transitionTime, type Stage } from '../../shared/src/presence';

export { FADE, RISE, transitionClasses, type Stage } from '../../shared/src/presence';

/**
 * The stage of an x-transition (shared/src/presence.ts) for an element shown while
 * `open()` holds; `mounted`: render at all. `appear`: run the enter transition when it
 * first shows open, too. `leave: false`: an x-transition with only `enter` classes, which
 * Alpine hides at once. `hold`: see useMenuPresence. The Vue <Transition> drives one
 * element; the modal's root and panel must step together, as Alpine steps them, so this
 * drives both.
 *
 * `held(fn)`: Alpine's $nextTick, asked once Vue has drawn. With `hold`, while the
 * transition starts (until its "to" classes are on) `fn` waits for them, as Alpine holds
 * every $nextTick then, and this returns true; otherwise it returns false and the caller
 * runs `fn`.
 */
export function usePresence(open: () => boolean, el: Ref<Element | null>, appear = false, leave = true, hold: boolean | 'at-once' = false) {
    const stage = ref<Stage>(open() ? (appear ? 'enter-from' : 'shown') : 'hidden');
    // With `hold`, the frame between a pair's first classes and Alpine's `before` step: an
    // element entering from hidden is not shown in it yet.
    const waiting = ref<false | 'hidden' | 'shown'>(false);
    const ticks: Array<() => void> = [];
    let frame = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let alive = false;

    const stop = () => {
        if (frame) cancelAnimationFrame(frame);
        if (timer) clearTimeout(timer);
        frame = 0;
        timer = null;
    };
    const release = () => {
        for (const fn of ticks.splice(0)) fn();
    };

    // From the first class of a pair to the second, one frame later (two with `hold`, showing
    // in between); then wait for the end.
    const step = (current: Stage) => {
        if (!alive) return;
        stop();
        if ((current === 'enter-from' || current === 'leave-from') && waiting.value) {
            frame = requestAnimationFrame(() => {
                frame = 0;
                waiting.value = false;
            });
        } else if (current === 'enter-from' || current === 'leave-from') {
            // Apply the "from" state before the "to" classes go on.
            void (el.value as HTMLElement | null)?.offsetWidth;
            frame = requestAnimationFrame(() => {
                frame = 0;
                stage.value = current === 'enter-from' ? 'enter-to' : 'leave-to';
            });
        } else if (current === 'enter-to' || current === 'leave-to') {
            timer = setTimeout(() => {
                timer = null;
                stage.value = current === 'enter-to' ? 'shown' : 'hidden';
            }, transitionTime(el.value));
        }
    };

    // Open or close: start the matching pair.
    watch(open, (now) => {
        const current = stage.value;
        // Shut before it showed: it stays hidden, as Alpine's interrupted transition leaves it.
        if (!now && waiting.value === 'hidden') {
            waiting.value = false;
            stage.value = 'hidden';
            return;
        }
        let next: Stage;
        if (now) next = current === 'shown' || current === 'enter-to' ? current : 'enter-from';
        else if (!leave) next = 'hidden';
        else next = current === 'hidden' || current === 'leave-to' ? current : 'leave-from';
        if (hold && next !== current && (next === 'enter-from' || next === 'leave-from')) waiting.value = current === 'hidden' && hold !== 'at-once' ? 'hidden' : 'shown';
        stage.value = next;
    });
    watch([stage, waiting], () => step(stage.value), { flush: 'post' });
    // The "to" classes on (or the transition over): what Alpine held runs.
    watch(stage, (now) => {
        if (now !== 'enter-from' && now !== 'leave-from') release();
    }, { flush: 'post' });

    onMounted(() => {
        alive = true;
        // The kit's popup motion, on the page from the first panel on (menu-morph.ts).
        installMenuMorph();
        step(stage.value);
    });
    onBeforeUnmount(() => {
        alive = false;
        stop();
        ticks.splice(0);
    });

    const held = (fn: () => void) => {
        if (!hold) return false;
        const current = stage.value;
        const starting = open() ? current !== 'shown' && current !== 'enter-to' : current !== 'hidden' && current !== 'leave-to';
        if (starting) ticks.push(fn);

        return starting;
    };

    return { stage, mounted: computed(() => stage.value !== 'hidden' && !(waiting.value === 'hidden' && stage.value === 'enter-from')), held };
}

/**
 * A menu panel's presence: x-show with x-transition as Alpine plays it. The first classes of a
 * pair go on at once, the panel (entering from hidden) shows the next frame, where its anchor
 * places it, and the second classes go on the frame after; a $nextTick asked meanwhile waits
 * for them (`held`). The kit's popup motion (menu-morph) waits out the hidden frame, then
 * measures the panel shown, placed and in its "to" classes, as on a Blade page.
 *
 * `atOnce`: a panel whose view binds its whole style (the context menu's `:style` string, its
 * top and left) shows the frame its first classes go on, x-show's `display: none` gone with
 * the rest; its second classes still go on two frames later, and the motion starts at once.
 */
export function useMenuPresence(open: () => boolean, el: Ref<Element | null>, atOnce = false) {
    return usePresence(open, el, false, true, atOnce ? 'at-once' : true);
}
