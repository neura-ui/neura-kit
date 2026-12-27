import { defineComponent, h, type PropType } from 'vue';
import { linkClasses } from '@neura-kit/tokens';
import { elementTag, headingClass, headingTag, kbdClass, textClass } from '../../shared/src/classes';
import { useNeuraKit } from './provider';

/**
 * The text components: <neura::heading>, <neura::text>, <neura::description>, <neura::kbd>
 * and <neura::link> in Vue. The classes are the views', in packages/shared/src/classes.ts
 * and, for the link, linkClasses() in @neura-kit/tokens. The caller's attributes and class
 * fall through to the root.
 */

export const Heading = defineComponent({
    name: 'NeuraHeading',
    props: {
        /** h1 to h6; anything else is an h2. */
        level: { type: String, default: undefined },
        size: { type: String, default: undefined },
        align: { type: String as PropType<'left' | 'center' | 'right'>, default: undefined },
    },
    setup(props, { slots }) {
        return () => h(headingTag(props.level), { class: headingClass(props.size, props.align), 'data-slot': 'heading' }, slots.default?.());
    },
});

/**
 * A paragraph has a size and a colour of its own. With `as`, any other element (a span, a dt, a li)
 * is a part of the text around it, and looks like it until `size` or `color` say otherwise.
 */
const textProps = {
    as: { type: String, default: undefined },
    size: { type: String, default: undefined },
    color: { type: String as PropType<'default' | 'fg' | 'secondary' | 'muted' | 'inherit'>, default: undefined },
    align: { type: String as PropType<'left' | 'center' | 'right' | 'justify'>, default: undefined },
};

export const Text = defineComponent({
    name: 'NeuraText',
    props: textProps,
    setup(props, { slots }) {
        return () => h(elementTag(props.as), { class: textClass('text', props), 'data-slot': 'text' }, slots.default?.());
    },
});

export const Description = defineComponent({
    name: 'NeuraDescription',
    props: textProps,
    setup(props, { slots }) {
        return () => h(elementTag(props.as), { class: textClass('description', props), 'data-slot': 'description' }, slots.default?.());
    },
});

export const Kbd = defineComponent({
    name: 'NeuraKbd',
    props: {
        variant: { type: String as PropType<'default' | 'primary'>, default: undefined },
        size: { type: String as PropType<'xs' | 'sm' | 'md' | 'lg'>, default: undefined },
    },
    setup(props, { slots }) {
        return () => h('kbd', { class: kbdClass(props.variant, props.size) }, slots.default?.());
    },
});

export const Link = defineComponent({
    name: 'NeuraLink',
    props: {
        /** default, ghost or soft. */
        variant: { type: String, default: undefined },
        /** The primary colour; false for the neutral one. Defaults to the config's. */
        primary: { type: Boolean, default: undefined },
        /** target="_blank" with rel="noopener noreferrer". */
        openInNewTab: { type: Boolean, default: false },
    },
    setup(props, { slots }) {
        const kit = useNeuraKit();

        return () =>
            h(
                'a',
                {
                    class: linkClasses({ variant: props.variant, primary: props.primary }, kit.value.config),
                    'data-slot': 'link',
                    ...(props.openInNewTab ? { target: '_blank', rel: 'noopener noreferrer' } : {}),
                },
                slots.default?.(),
            );
    },
});
