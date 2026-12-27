import { defineComponent, h, normalizeClass, type PropType, type VNode } from 'vue';
import { BRAND_INITIAL_CLASS, BRAND_NAME_CLASS, boxClass, brandClass, brandInitial, brandLogoAlt, colAttributes, elementTag, formMethod, gridClass, gridTemplate, stackClass } from '../../shared/src/classes';
import { cx } from '../../shared/src/utils';
import { isBlank } from './utils';

/**
 * The building blocks: <neura::box>, <neura::stack>, <neura::grid>, <neura::col>,
 * <neura::form> and <neura::brand> in Vue, with the views' classes
 * (packages/shared/src/classes.ts). The caller's attributes and class fall through to the root.
 */

const numeric = [Number, String] as PropType<number | string>;

export const Box = defineComponent({
    name: 'NeuraBox',
    props: {
        /** The element to draw: `ul`, `header`, `span`, `a`… A div by default. */
        as: { type: String, default: undefined },
        padding: { type: String, default: undefined },
        variant: { type: String as PropType<'default' | 'bordered' | 'muted' | 'card'>, default: undefined },
        width: { type: String, default: undefined },
        gap: { type: String, default: undefined },
        display: { type: String as PropType<'block' | 'flex' | 'inline' | 'inline-flex' | 'grid'>, default: undefined },
        direction: { type: String as PropType<'vertical' | 'horizontal'>, default: undefined },
        position: { type: String, default: undefined },
        rounded: { type: String, default: undefined },
    },
    setup(props, { slots, attrs }) {
        return () => h(elementTag(props.as), { class: boxClass(props, normalizeClass(attrs.class)), 'data-slot': 'box' }, slots.default?.());
    },
});

/** A class passed here wins over the matching prop, as in Blade: `gap-…` drops `gap`, and so on. */
export const Stack = defineComponent({
    name: 'NeuraStack',
    props: {
        /** The element to draw: `ul`, `header`, `span`, `a`… A div by default. */
        as: { type: String, default: undefined },
        align: { type: String, default: undefined },
        direction: { type: String as PropType<'vertical' | 'horizontal'>, default: undefined },
        gap: { type: String, default: undefined },
        justify: { type: String, default: undefined },
        padding: { type: String, default: undefined },
        margin: { type: String, default: undefined },
        rounded: { type: String, default: undefined },
        display: { type: String as PropType<'flex' | 'inline-flex' | 'block' | 'grid' | 'contents'>, default: undefined },
        position: { type: String, default: undefined },
        /** full, auto or fit. */
        width: { type: String, default: undefined },
    },
    setup(props, { slots, attrs }) {
        return () => h(elementTag(props.as), { class: stackClass(props, normalizeClass(attrs.class)), 'data-slot': 'stack' }, slots.default?.());
    },
});

/** `xxl` is Blade's `2xl`. A list of tracks (`cols="200px 1fr"`, with brackets or `repeat`) goes in the style. */
export const Grid = defineComponent({
    name: 'NeuraGrid',
    props: {
        /** The element to draw: `ul`, `header`, `span`, `a`… A div by default. */
        as: { type: String, default: undefined },
        cols: { type: numeric, default: undefined },
        gap: { type: String, default: undefined },
        responsive: { type: Boolean, default: true },
        align: { type: String, default: undefined },
        justify: { type: String, default: undefined },
        colStart: { type: numeric, default: undefined },
        colEnd: { type: numeric, default: undefined },
        sm: { type: numeric, default: undefined },
        md: { type: numeric, default: undefined },
        lg: { type: numeric, default: undefined },
        xl: { type: numeric, default: undefined },
        xxl: { type: numeric, default: undefined },
    },
    setup(props, { slots, attrs }) {
        return () => {
            const gridTemplateColumns = gridTemplate(props.cols, props.responsive);

            return h(elementTag(props.as), { class: gridClass(props, normalizeClass(attrs.class)), style: gridTemplateColumns ? { gridTemplateColumns } : undefined, 'data-slot': 'grid' }, slots.default?.());
        };
    },
});

/** Where it sits in a `Grid`: `span`, `start`, `end`, and a span per breakpoint. `xxl` is Blade's `2xl`. */
export const Col = defineComponent({
    name: 'NeuraCol',
    props: {
        span: { type: numeric, default: undefined },
        start: { type: numeric, default: undefined },
        end: { type: numeric, default: undefined },
        responsive: { type: Boolean, default: true },
        sm: { type: numeric, default: undefined },
        md: { type: numeric, default: undefined },
        lg: { type: numeric, default: undefined },
        xl: { type: numeric, default: undefined },
        xxl: { type: numeric, default: undefined },
        rowSpan: { type: numeric, default: undefined },
        rowStart: { type: numeric, default: undefined },
        rowEnd: { type: numeric, default: undefined },
    },
    setup(props, { slots }) {
        return () => {
            const { className, data, style } = colAttributes(props);

            return h('div', { class: className || undefined, style, ...data, 'data-slot': 'col' }, slots.default?.());
        };
    },
});

export const Form = defineComponent({
    name: 'NeuraForm',
    props: {
        /** GET, POST, or PUT, PATCH and DELETE, sent as POST with a `_method` field (Laravel's method spoofing). */
        method: { type: String, default: 'POST' },
        action: { type: String, default: undefined },
        /** The spacing class between the fields. */
        spacing: { type: String, default: 'space-y-6' },
        /**
         * The `_token` field Blade's @csrf fills from the session: the token (Laravel's
         * csrf-token meta, say), or false for no field. Empty by default, as Blade without a session.
         */
        csrf: { type: [String, Boolean] as PropType<string | false>, default: '' },
    },
    setup(props, { slots }) {
        return () => {
            const sent = formMethod(props.method);

            return h('form', { ...(props.action ? { action: props.action } : {}), method: sent.method, class: props.spacing }, [
                sent.method !== 'GET' && props.csrf !== false ? h('input', { type: 'hidden', name: '_token', value: props.csrf, autocomplete: 'off' }) : null,
                sent.spoofed ? h('input', { type: 'hidden', name: '_method', value: props.method }) : null,
                slots.default?.(),
            ]);
        };
    },
});

/**
 * Your class goes on the link and on each logo image, as in Blade. The logos are props (an
 * image address) or slots (logo, logoLight, logoDark), as Blade's named slots.
 */
export const Brand = defineComponent({
    name: 'NeuraBrand',
    inheritAttrs: false,
    props: {
        href: { type: String, default: '#' },
        target: { type: String, default: '_self' },
        logo: { type: String, default: undefined },
        logoLight: { type: String, default: undefined },
        logoDark: { type: String, default: undefined },
        name: { type: String, default: '' },
        /** The image's alt, before " Logo"; without one, the image is silent beside a name. */
        alt: { type: String, default: '' },
        align: { type: String as PropType<'left' | 'center' | 'right'>, default: 'left' },
    },
    setup(props, { slots, attrs }) {
        return () => {
            const own = normalizeClass(attrs.class);
            const name = slots.name?.() ?? props.name;
            const named = typeof name === 'string' ? name !== '' : !isBlank(name);
            const slot = (name: 'logo' | 'logoLight' | 'logoDark') => {
                const content = slots[name]?.();
                return isBlank(content) ? undefined : content;
            };
            const draw = (source: string | VNode[] | undefined) =>
                typeof source === 'string' ? h('img', { src: source, alt: brandLogoAlt(props.alt, named), class: cx('h-8 w-auto', own) }) : (source ?? null);
            const logo = props.logo || slot('logo');
            const logoLight = props.logoLight || slot('logoLight');
            const logoDark = props.logoDark || slot('logoDark');

            return h('a', { href: props.href, target: props.target, ...attrs, class: cx(brandClass(props.align), own) }, [
                logo || logoLight || logoDark
                    ? h('div', { class: 'shrink-0' }, [
                          logoLight || logo ? h('div', { class: 'dark:hidden' }, [draw(logoLight ?? logo)]) : null,
                          logoDark || logo ? h('div', { class: 'hidden dark:block' }, [draw(logoDark ?? logo)]) : null,
                      ])
                    : null,
                !logo && !logoLight && !logoDark && typeof name === 'string' && name
                    ? h('span', { 'data-slot': 'brand-initial', 'aria-hidden': 'true', class: BRAND_INITIAL_CLASS }, brandInitial(name))
                    : null,
                named
                    ? typeof name === 'string'
                        ? h('div', { 'data-slot': 'brand-name', class: BRAND_NAME_CLASS }, name)
                        : h('div', { 'data-slot': 'brand-name', class: BRAND_NAME_CLASS }, name)
                    : null,
            ]);
        };
    },
});
