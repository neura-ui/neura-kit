import { defineComponent, h, ref, watch, type Component, type PropType } from 'vue';

/**
 * When Alpine shows or hides what an x-show with no transition holds (xShow() in
 * shared/src/presence.ts, for a component that draws the style itself): at the next frame, a
 * microtask later to hide.
 */
function showLater(shown: boolean, draw: () => void): void {
    const later = () => (document.visibilityState === 'visible' ? requestAnimationFrame(() => draw()) : setTimeout(draw));
    if (shown) later();
    else queueMicrotask(later);
}

/** An element under an x-show with no transition: drawn hidden or not, then switched when Alpine would. */
export const Shown = defineComponent({
    name: 'NeuraShown',
    inheritAttrs: false,
    props: { as: { type: [String, Object] as PropType<string | Component>, required: true }, when: { type: Boolean, required: true } },
    setup(props, { attrs, slots }) {
        const drawn = ref(props.when);
        watch(
            () => props.when,
            (on) => showLater(on, () => (drawn.value = on)),
            { flush: 'post' },
        );

        return () => {
            const given = { ...attrs, style: drawn.value ? undefined : { display: 'none' } };
            return typeof props.as === 'string' ? h(props.as, given, slots.default?.()) : h(props.as, given, slots);
        };
    },
});
