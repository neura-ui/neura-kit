import { computed, onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue';
import { transitionTime, type Stage } from '../../shared/src/presence';

export { FADE, RISE, transitionClasses, type Stage } from '../../shared/src/presence';

/**
 * The stage of an x-transition (shared/src/presence.ts) for an element shown while
 * `open()` holds; `mounted`: render at all. `appear`: run the enter transition when it
 * first shows open, too. The Vue <Transition> drives one element; the modal's root and
 * panel must step together, as Alpine steps them, so this drives both.
 */
export function usePresence(open: () => boolean, el: Ref<Element | null>, appear = false) {
    const stage = ref<Stage>(open() ? (appear ? 'enter-from' : 'shown') : 'hidden');
    let frame = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let alive = false;

    const stop = () => {
        if (frame) cancelAnimationFrame(frame);
        if (timer) clearTimeout(timer);
        frame = 0;
        timer = null;
    };

    // From the first class of a pair to the second, one frame later; then wait for the end.
    const step = (current: Stage) => {
        if (!alive) return;
        stop();
        if (current === 'enter-from' || current === 'leave-from') {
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
        if (now) stage.value = current === 'shown' || current === 'enter-to' ? current : 'enter-from';
        else stage.value = current === 'hidden' || current === 'leave-to' ? current : 'leave-from';
    });
    watch(stage, step, { flush: 'post' });

    onMounted(() => {
        alive = true;
        step(stage.value);
    });
    onBeforeUnmount(() => {
        alive = false;
        stop();
    });

    return { stage, mounted: computed(() => stage.value !== 'hidden') };
}
