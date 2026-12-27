import { computed, defineComponent, h, inject, provide, useId, type ComputedRef, type InjectionKey, type PropType, type VNode } from 'vue';
import {
    CALLOUT_HEADING_ICON,
    CALLOUT_HEADING_ICON_DEFAULT,
    CALLOUT_LINK,
    CALLOUT_LINK_DEFAULT,
    ERROR_CLASS,
    alertStyles,
    calloutStyles,
    emptyStateStyles,
    errorMessages,
    progressStyles,
    skeletonStyles,
} from '../../shared/src/classes';
import { cx, own, phpNumber } from '../../shared/src/utils';
import { iconNode, type Icon } from './icon';
import { OutlineIcon } from './icons';
import { useNeuraKit } from './provider';
import { isBlank } from './utils';

/**
 * <neura::alerts>, <neura::callout> (and its heading, text and link), <neura::error>,
 * <neura::empty-state>, <neura::skeleton> and <neura::progress> in Vue, with the views'
 * classes (packages/shared/src/classes.ts) and their config defaults from the provider.
 * The caller's attributes and class fall through to the root.
 *
 * Icons: Blade takes a Heroicon name; here the `icon` slot or prop takes one from any set,
 * which gets the classes and data-slot Blade gives the icon. The alert and the error draw
 * their own.
 */

const iconProp = { type: [Object, Function, String] as PropType<Icon>, default: undefined };
const shows = (nodes: VNode[] | undefined): nodes is VNode[] => nodes !== undefined && !isBlank(nodes);

export const Alert = defineComponent({
    name: 'NeuraAlert',
    props: {
        /** info, success, warning, danger or error. */
        type: { type: String, default: undefined },
        /** The same as `type`, and wins over it. */
        color: { type: String, default: undefined },
        rounded: { type: String, default: undefined },
        shadow: { type: String, default: undefined },
        /** In place of the type's icon (Blade's `icon-name`); or the `icon` slot. False: none. */
        icon: { type: [Object, Function, String, Boolean] as PropType<Icon | boolean>, default: undefined },
        iconClass: { type: String, default: undefined },
    },
    setup(props, { slots }) {
        const kit = useNeuraKit();

        return () => {
            const styles = alertStyles({ type: props.type, color: props.color, rounded: props.rounded, shadow: props.shadow }, kit.value.config);
            const iconClasses = cx(styles.iconColor, props.iconClass);
            const custom = iconNode(typeof props.icon === 'boolean' ? undefined : props.icon, slots.icon?.(), iconClasses, 'icon');
            const content = slots.content?.();
            const actions = slots.actions?.();

            return h('div', { class: styles.class }, [
                h('div', { class: 'flex items-center gap-x-1', 'data-slot': 'alert-heading' }, [
                    props.icon === false && !custom
                        ? null
                        : h('div', { class: 'shrink-0 size-7 grid place-items-center' }, [custom ?? h(OutlineIcon, { name: styles.iconName, class: iconClasses, 'data-slot': 'icon' })]),
                    // The `heading` slot, or the default one.
                    h('div', { class: 'flex-1 text-start' }, slots.heading ? slots.heading() : slots.default?.()),
                ]),
                shows(content) ? h('div', { class: 'text-start', 'data-slot': 'alert-content' }, content) : null,
                shows(actions) ? h('div', { 'data-slot': 'alert-actions' }, actions) : null,
            ]);
        };
    },
});

/** The variant a callout was given, for its heading and links (Blade's @aware). */
const CALLOUT: InjectionKey<ComputedRef<string | undefined>> = Symbol('neura-kit-callout');

export const Callout = defineComponent({
    name: 'NeuraCallout',
    props: {
        /** primary, secondary, success, warning, danger or info. */
        variant: { type: String, default: undefined },
        /** Or the `icon` slot. */
        icon: iconProp,
        /** On one line, the actions at the end. */
        inline: { type: Boolean, default: false },
    },
    setup(props, { slots }) {
        const kit = useNeuraKit();
        provide(CALLOUT, computed(() => props.variant));

        return () => {
            const styles = calloutStyles(props.variant, props.inline, kit.value.config);
            const icon = iconNode(props.icon, slots.icon?.(), styles.iconClass, 'icon');
            const inline = props.inline;
            // Blade's isset(): a slot given, even empty.
            const actions = slots.actions ? slots.actions() : null;
            const controls = slots.controls ? h('div', { class: 'shrink-0' }, slots.controls()) : null;

            if (icon && !inline) {
                return h('div', { class: styles.class }, [
                    h('div', { class: 'flex gap-3' }, [
                        h('div', { class: 'shrink-0' }, [icon]),
                        h('div', { class: 'flex-1 space-y-2' }, [slots.default?.(), actions ? h('div', { class: 'flex gap-2 flex-wrap mt-3' }, actions) : null]),
                        controls,
                    ]),
                ]);
            }

            return h('div', { class: styles.class }, [
                h('div', { class: 'flex gap-3 items-start flex-1' }, [
                    icon ? h('div', { class: 'shrink-0' }, [icon]) : null,
                    h('div', { class: cx('flex-1', inline ? 'flex items-center gap-3 flex-wrap' : 'space-y-2') }, slots.default?.()),
                    actions && inline ? h('div', { class: 'flex gap-2 shrink-0 flex-wrap' }, actions) : null,
                    controls,
                ]),
                actions && !inline ? h('div', { class: 'flex gap-2 flex-wrap mt-3' }, actions) : null,
            ]);
        };
    },
});

export const CalloutHeading = defineComponent({
    name: 'NeuraCalloutHeading',
    props: { icon: iconProp },
    setup(props, { slots }) {
        const variant = inject(CALLOUT, computed(() => undefined));

        return () =>
            h('div', { class: 'flex items-center gap-2' }, [
                iconNode(props.icon, slots.icon?.(), cx('size-5 shrink-0', own(CALLOUT_HEADING_ICON, variant.value, CALLOUT_HEADING_ICON_DEFAULT)), 'icon'),
                h('h3', { class: 'text-sm font-heading font-semibold text-neutral-900 dark:text-neutral-100' }, slots.default?.()),
            ]);
    },
});

export const CalloutText = defineComponent({
    name: 'NeuraCalloutText',
    setup(_, { slots }) {
        return () => h('div', { class: 'text-sm text-fg-secondary' }, slots.default?.());
    },
});

export const CalloutLink = defineComponent({
    name: 'NeuraCalloutLink',
    props: { href: { type: String, default: '#' } },
    setup(props, { slots }) {
        const variant = inject(CALLOUT, computed(() => undefined));

        return () => h('a', { href: props.href, class: cx('hover:underline font-medium', own(CALLOUT_LINK, variant.value, CALLOUT_LINK_DEFAULT)) }, slots.default?.());
    },
});

/**
 * <neura::error>. Blade also reads a field's messages from Laravel's error bag (`name`);
 * here the app passes them. Renders nothing when there is none.
 */
export const ErrorMessage = defineComponent({
    name: 'NeuraErrorMessage',
    props: {
        /** One message or several, shown in place of the slot. */
        messages: { type: [String, Array] as PropType<string | readonly string[]>, default: undefined },
    },
    setup(props, { slots }) {
        return () => {
            const list = errorMessages(props.messages);
            const slot = slots.default?.();
            if (list.length === 0 && !shows(slot)) return null;

            const body = list.length === 0 ? slot : list.length === 1 ? h('span', list[0]) : h('ul', { class: 'list-disc list-inside space-y-1' }, list.map((message) => h('li', { key: message }, message)));

            return h('div', { 'aria-live': 'polite', role: 'alert', class: ERROR_CLASS, 'data-slot': 'error' }, [
                h(OutlineIcon, { name: 'exclamation-circle', class: 'w-4 h-4 mt-0.5', 'data-slot': 'icon' }),
                h('div', { class: 'flex-1' }, body),
            ]);
        };
    },
});

export const EmptyState = defineComponent({
    name: 'NeuraEmptyState',
    props: {
        /** Or the `icon` slot. */
        icon: iconProp,
        /** An image's address, in place of the icon. */
        image: { type: String, default: undefined },
        /** Or the `title` slot. */
        title: { type: String, default: undefined },
        /** Or the `description` slot. */
        description: { type: String, default: undefined },
        size: { type: String as PropType<'sm' | 'md' | 'lg'>, default: undefined },
        variant: { type: String as PropType<'default' | 'bordered' | 'card' | 'ghost'>, default: undefined },
        /** Without the maximum width. */
        compact: { type: Boolean, default: false },
    },
    setup(props, { slots }) {
        const kit = useNeuraKit();

        return () => {
            const { sizes, class: root } = emptyStateStyles(props.size, props.variant, props.compact, kit.value.config);
            const icon = iconNode(props.icon, slots.icon?.(), cx(sizes.icon, 'text-fg-disabled'), 'icon');
            const title = slots.title?.() ?? props.title;
            const description = slots.description?.() ?? props.description;
            const content = slots.default?.();
            let picture: VNode | null = null;
            if (props.image) picture = h('div', { class: 'shrink-0' }, [h('img', { src: props.image, alt: '', class: 'max-w-[120px] max-h-[120px] object-contain' })]);
            else if (icon) picture = h('div', { class: cx('shrink-0 flex items-center justify-center rounded-full', sizes.iconWrapper, 'bg-surface-inset') }, [icon]);
            else if (slots.illustration) picture = h('div', { class: 'shrink-0' }, slots.illustration());

            return h('div', { class: root }, [
                picture,
                h('div', { class: 'space-y-2' }, [
                    title && (typeof title === 'string' ? title.trim() : shows(title)) ? h('h3', { class: cx('font-heading font-semibold text-fg', sizes.title) }, title) : null,
                    description && (typeof description === 'string' ? description.trim() : shows(description))
                        ? h('p', { class: cx('text-fg-muted max-w-sm mx-auto', sizes.description) }, description)
                        : null,
                    shows(content) ? h('div', { class: 'text-fg-muted' }, content) : null,
                ]),
                slots.actions ? h('div', { class: 'flex flex-wrap items-center justify-center gap-3 mt-2' }, slots.actions()) : null,
                slots.footer ? h('div', { class: cx('text-fg-disabled', sizes.description) }, slots.footer()) : null,
            ]);
        };
    },
});

export const Skeleton = defineComponent({
    name: 'NeuraSkeleton',
    props: {
        /** text, heading, title, paragraph, avatar, circle, button, card, image or badge. */
        variant: { type: String, default: undefined },
        /** full, 3/4, 1/2, 1/3, 1/4, xs to xl, or a CSS length. */
        width: { type: String, default: undefined },
        /** xs to 2xl, or a CSS length. */
        height: { type: String, default: undefined },
        rounded: { type: String, default: undefined },
        animate: { type: Boolean, default: true },
    },
    setup(props, { slots }) {
        const kit = useNeuraKit();

        return () => {
            const styles = skeletonStyles(props, kit.value.config);

            return h('div', { class: styles.class, style: styles.style }, slots.default?.());
        };
    },
});

export const Progress = defineComponent({
    name: 'NeuraProgress',
    inheritAttrs: false,
    props: {
        value: { type: Number, default: undefined },
        max: { type: Number, default: undefined },
        size: { type: String as PropType<'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl'>, default: undefined },
        variant: { type: String as PropType<'default' | 'soft' | 'bordered'>, default: undefined },
        /** primary, secondary, success, danger, warning, info, or gradient (and gradient-success…). */
        color: { type: String, default: undefined },
        /** Shows the percentage. */
        showValue: { type: Boolean, default: false },
        valuePosition: { type: String as PropType<'right' | 'top' | 'bottom'>, default: 'right' },
        /** Or the `label` slot. */
        label: { type: String, default: undefined },
        rounded: { type: String as PropType<'none' | 'sm' | 'md' | 'lg' | 'full'>, default: undefined },
        animated: { type: Boolean, default: false },
        striped: { type: Boolean, default: false },
        indeterminate: { type: Boolean, default: false },
    },
    setup(props, { attrs, slots }) {
        const kit = useNeuraKit();
        const id = useId();

        return () => {
            const styles = progressStyles(props, kit.value.config);
            const shown = (extra?: string) => h('span', { class: cx(styles.valueClass, extra) }, styles.shown);
            const top = props.showValue && props.valuePosition === 'top';
            const slotted = slots.label?.();
            const label = shows(slotted) ? slotted : props.label?.trim() ? props.label : null;

            // Its name for screen readers is the bar's, which has the role; the label it shows names it otherwise.
            const { 'aria-label': ariaLabel, 'aria-labelledby': labelledBy, ...rest } = attrs;
            const labelId = label && !ariaLabel && !labelledBy ? `progress-${id}-label` : undefined;

            return h('div', { ...rest, class: ['w-full', attrs.class] }, [
                label || top ? h('div', { class: 'flex justify-between items-center mb-1.5' }, [label ? h('span', { id: labelId, class: styles.label }, label) : null, top ? shown() : null]) : null,
                h('div', { class: 'flex items-center gap-3' }, [
                    h('div', { class: styles.track, role: 'progressbar', 'aria-label': ariaLabel || undefined, 'aria-labelledby': labelledBy || labelId, 'aria-valuenow': phpNumber(styles.value), 'aria-valuemin': '0', 'aria-valuemax': phpNumber(styles.max) }, [
                        props.indeterminate ? h('div', { class: styles.bar }) : h('div', { class: styles.bar, style: { width: styles.width } }),
                    ]),
                    props.showValue && props.valuePosition === 'right' ? shown('min-w-[3ch] text-right') : null,
                ]),
                props.showValue && props.valuePosition === 'bottom' ? h('div', { class: 'flex justify-end mt-1' }, [shown()]) : null,
            ]);
        };
    },
});
