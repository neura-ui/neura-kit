import { computed, defineComponent, h, nextTick, onBeforeUnmount, onMounted, ref, useId, watch, type PropType } from 'vue';
import { anchor, type Placement } from '../../shared/src/anchor';
import { menuClass } from '../../shared/src/presence';
import { followSide, tooltipController, tooltipModel, tooltipWarmth } from '../../shared/src/tooltip';
import { usePresence } from './presence';
import { useNeuraKit } from './provider';
import { isBlank } from './utils';

/**
 * <neura::tooltip> in Vue: a short label for its trigger (the default slot), shown on hover
 * after a delay and on keyboard focus, placed as x-anchor places it (shared/src/anchor.ts).
 * The first tooltip waits; the next ones open at once within the kit's skip window, shared
 * with Blade's tooltips on the page. Rich content goes in the `content` slot.
 */
export const Tooltip = defineComponent({
    name: 'NeuraTooltip',
    props: {
        content: { type: [String, Number], default: undefined },
        /** Keys as a list, or one string split on spaces: "⌘ K" is two keys. */
        kbd: { type: [String, Array] as PropType<string | string[]>, default: undefined },
        /** top, bottom, left or right, with -start or -end. */
        position: { type: String, default: undefined },
        offset: { type: [Number, String], default: undefined },
        variant: { type: String, default: undefined },
        arrow: { type: [Boolean, String, Number], default: undefined },
        delay: { type: [Number, String], default: undefined },
        rounded: { type: String, default: undefined },
        /** Only when the trigger's text is cut short (a truncated label). */
        overflow: { type: Boolean, default: false },
        disabled: { type: Boolean, default: false },
    },
    setup(props, { slots }) {
        const kit = useNeuraKit();
        const model = computed(() => tooltipModel(props, kit.value.config));
        const root = ref<HTMLElement | null>(null);
        const tip = ref<HTMLElement | null>(null);
        const open = ref(false);
        const instant = ref(false);
        const side = ref(model.value.side);
        const id = 'nk-tooltip-' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
        const { stage, mounted } = usePresence(() => open.value, tip);
        let release: (() => void) | null = null;
        let observer: MutationObserver | null = null;

        const control = computed(() =>
            tooltipController(model.value, {
                root: () => root.value,
                hasTip: () => tip.value !== null,
                set: (now, quick) => {
                    if (now) instant.value = !!quick;
                    open.value = now;
                },
            }),
        );
        watch(control, (_, before) => before.destroy());
        watch(() => model.value.side, (now) => (side.value = now));
        watch(open, (now) => {
            const warmth = tooltipWarmth();
            if (now) warmth?.opened();
            else warmth?.closed();
        });

        // Placed from the start, open or not, and the side it lands on read back.
        const place = () => {
            release?.();
            observer?.disconnect();
            release = null;
            observer = null;
            if (!root.value || !tip.value) return;
            release = anchor(root.value, tip.value, { placement: model.value.position as Placement, offset: model.value.offset });
            observer = followSide(tip.value, () => root.value, (now) => (side.value = now), model.value.side);
        };
        onMounted(() => {
            place();
            // The trigger, the first element of the slot, is described by the tip.
            void nextTick(() => {
                const trigger = Array.from(root.value?.children ?? []).find((el) => el !== tip.value);
                if (!trigger || !tip.value) return;
                const ids = (trigger.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean);
                if (!ids.includes(id)) trigger.setAttribute('aria-describedby', [...ids, id].join(' '));
            });
        });
        watch(() => [model.value.position, model.value.offset], place, { flush: 'post' });
        onBeforeUnmount(() => {
            // One taken off the page open is closed too (Blade's stays counted, and the window never shuts).
            if (open.value) tooltipWarmth()?.closed();
            control.value.destroy();
            release?.();
            observer?.disconnect();
        });

        return () => {
            const { keys, arrow, align, variant, radius } = model.value;
            const slotted = slots.content?.();
            const body = slotted && !isBlank(slotted) ? slotted : props.content !== undefined && String(props.content).trim() !== '' ? String(props.content) : null;

            return h(
                'span',
                {
                    ref: root,
                    class: 'nk-tooltip-trigger relative inline-flex',
                    'data-slot': 'tooltip',
                    onPointerenter: (event: PointerEvent) => control.value.enter(event),
                    onPointerleave: () => control.value.leave(),
                    onFocusin: (event: FocusEvent) => control.value.focus(event),
                    onFocusout: () => control.value.leave(),
                    onPointerdown: () => control.value.leave(),
                    onKeydown: (event: KeyboardEvent) => {
                        if (event.key === 'Escape') control.value.leave();
                    },
                },
                [
                    slots.default?.(),
                    body !== null || keys.length
                        ? h(
                              'span',
                              {
                                  ref: tip,
                                  id,
                                  'data-instant': instant.value ? '' : undefined,
                                  role: 'tooltip',
                                  class: menuClass('nk-menu-motion nk-tooltip', stage.value),
                                  'data-side': side.value,
                                  'data-align': align,
                                  'data-variant': variant,
                                  'data-keys': keys.length ? '' : undefined,
                                  style: { display: mounted.value ? undefined : 'none', '--nk-tooltip-radius': radius },
                              },
                              [
                                  body !== null ? h('span', { class: 'nk-tooltip-body' }, body) : null,
                                  keys.length ? h('span', { class: 'nk-tooltip-keys' }, keys.map((key) => h('kbd', key))) : null,
                                  arrow ? h('span', { class: 'nk-tooltip-arrow', 'aria-hidden': 'true' }) : null,
                              ],
                          )
                        : null,
                ],
            );
        };
    },
});
