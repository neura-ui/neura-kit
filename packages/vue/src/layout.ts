import { defineComponent, h, normalizeClass, type PropType } from 'vue';
import { DIVIDER_ORIENTATIONS, SPACER_SIZES, cardClass, containerClass, sectionClass, separatorLineClass } from '../../shared/src/classes';
import { cx, own } from '../../shared/src/utils';
import { useNeuraKit } from './provider';
import { isBlank } from './utils';

/**
 * The layout components: <neura::divider>, <neura::separator>, <neura::spacer>,
 * <neura::container>, <neura::section> and <neura::card> in Vue, with the views' classes
 * (packages/shared/src/classes.ts). The caller's attributes and class fall through to the root.
 */

export const Divider = defineComponent({
    name: 'NeuraDivider',
    props: {
        orientation: { type: String as PropType<'horizontal' | 'vertical'>, default: 'horizontal' },
        /** Text in the middle of the line. */
        label: { type: String, default: undefined },
    },
    setup(props) {
        return () =>
            props.label
                ? h('div', { class: 'relative flex items-center' }, [
                      h('div', { class: 'flex-1 border-t border-edge' }),
                      h('span', { class: 'px-3 text-xs font-medium text-fg-secondary bg-surface' }, props.label),
                      h('div', { class: 'flex-1 border-t border-edge' }),
                  ])
                : h('div', { class: own(DIVIDER_ORIENTATIONS, props.orientation, DIVIDER_ORIENTATIONS.horizontal), 'data-slot': 'divider', role: 'separator' });
    },
});

/**
 * The caller's class goes on the root. Blade also adds it to each line inside (it merges
 * `$attributes->only('class')` there): not copied, as it draws the caller's margins twice.
 */
export const Separator = defineComponent({
    name: 'NeuraSeparator',
    props: {
        vertical: { type: Boolean, default: false },
        /** Text between two lines; the `label` slot takes markup. */
        label: { type: String, default: undefined },
    },
    setup(props, { slots, attrs }) {
        return () => {
            const orientation = props.vertical ? 'vertical' : 'horizontal';
            const slotted = slots.label?.();
            const label = slotted && !isBlank(slotted) ? slotted : props.label?.trim() ? props.label : null;
            const lineClass = separatorLineClass(props.vertical, label !== null);
            // As in Blade, the caller's class also goes on each line inside: a colour given
            // to the separator colours its lines. The root gets it by fallthrough.
            const line = cx(lineClass, normalizeClass(attrs.class));
            const shared = { role: 'separator', 'aria-orientation': orientation, 'data-slot': 'separator' };

            if (label === null) {
                return props.vertical
                    ? h('div', { ...shared, 'data-orientation': orientation, class: lineClass })
                    : h('div', { ...shared, 'data-orientation': orientation, class: 'w-full' }, [h('div', { class: line })]);
            }

            const text = typeof label === 'string' ? label : undefined;
            const lines = (middle: ReturnType<typeof h>) => [h('div', { class: line, 'aria-hidden': 'true' }), middle, h('div', { class: line, 'aria-hidden': 'true' })];

            return props.vertical
                ? h(
                      'div',
                      { ...shared, 'aria-label': text, class: 'flex flex-col justify-center items-center self-stretch mx-1' },
                      lines(h('div', { class: 'text-sm leading-none text-neutral-500 dark:text-neutral-300 pb-[0.22rem] whitespace-nowrap' }, label)),
                  )
                : h(
                      'div',
                      { ...shared, 'data-orientation': orientation, 'aria-label': text, class: 'flex items-center w-full my-4' },
                      lines(h('span', { class: 'shrink-0 mx-6 font-medium text-sm text-neutral-500 dark:text-neutral-300 whitespace-nowrap' }, label)),
                  );
        };
    },
});

export const Spacer = defineComponent({
    name: 'NeuraSpacer',
    props: { size: { type: String as PropType<'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl'>, default: undefined } },
    setup(props) {
        return () => h('div', { class: own(SPACER_SIZES, props.size, 'h-6'), 'data-slot': 'spacer' });
    },
});

export const Container = defineComponent({
    name: 'NeuraContainer',
    props: {
        /** xs to 9xl, or full; the default is max-w-5xl. */
        size: { type: String, default: undefined },
        centered: { type: Boolean, default: true },
        direction: { type: String as PropType<'none' | 'horizontal' | 'vertical'>, default: undefined },
    },
    setup(props, { slots }) {
        return () => h('div', { class: containerClass(props.size, props.centered, props.direction), 'data-slot': 'container' }, slots.default?.());
    },
});

export const Section = defineComponent({
    name: 'NeuraSection',
    props: {
        spacing: { type: String as PropType<'none' | 'sm' | 'md' | 'lg' | 'xl'>, default: undefined },
        variant: { type: String as PropType<'default' | 'muted' | 'bordered'>, default: undefined },
    },
    setup(props, { slots }) {
        return () => h('section', { class: sectionClass(props.spacing, props.variant), 'data-slot': 'section' }, slots.default?.());
    },
});

export const Card = defineComponent({
    name: 'NeuraCard',
    props: {
        /** The maximum width, xs to 7xl or full. */
        size: { type: String, default: undefined },
        variant: { type: String as PropType<'default' | 'outline' | 'soft' | 'elevated' | 'flat' | 'ghost'>, default: undefined },
        color: { type: String as PropType<'primary' | 'secondary' | 'success' | 'danger' | 'warning' | 'info'>, default: undefined },
        padding: { type: String, default: undefined },
        shadow: { type: String, default: undefined },
        rounded: { type: String, default: undefined },
    },
    setup(props, { slots }) {
        const kit = useNeuraKit();

        return () => h('div', { class: cardClass(props, kit.value.config) }, slots.default?.());
    },
});
