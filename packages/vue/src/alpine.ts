import { nextTick, onBeforeUnmount, onMounted, ref, type Ref } from 'vue';
import type { AlpineHostPage } from '../../shared/src/files-host';

/**
 * What an engine on shared/src/files-host.ts needs of Vue: `version`, read by the render
 * function, goes up with each change, and what waits for the drawing (Alpine's $nextTick:
 * drawn, then a task later). Nothing is asked of a component that is not in the page.
 */
export function useDrawing(): { version: Ref<number>; page: Omit<AlpineHostPage, 'dispatch'> } {
    const version = ref(0);
    let live = false;
    onMounted(() => (live = true));
    onBeforeUnmount(() => (live = false));

    return {
        version,
        page: {
            changed: () => void (live && version.value++),
            nextTick: (fn) => void nextTick(() => void setTimeout(fn)),
        },
    };
}
