import { cloneVNode, computed, defineComponent, h, inject, isVNode, onBeforeUnmount, onMounted, provide, ref, useId, watch, type ComputedRef, type InjectionKey, type PropType, type VNode } from 'vue';
import {
    NAVLIST_BADGE_CLASS,
    NAVLIST_CLASS,
    NAVLIST_GROUP_CARD_CLASS,
    NAVLIST_GROUP_LABEL_BOX_CLASS,
    NAVLIST_LIST_CLASS,
    NAVLIST_SEPARATOR_CLASS,
    NAVLIST_TEXT_CLASS,
    NAVLIST_TIP_BOX_CLASS,
    createNavlistTip,
    navlistActive,
    unfoldNavlistList,
    navlistGroupClass,
    navlistGroupLabel,
    navlistGroupListClass,
    navlistItemClass,
    navlistItemLabel,
    navlistLabelClass,
    navlistSeparatedLabelClass,
} from '../../shared/src/navlist';
import { createCollapse, type Collapse } from '../../shared/src/disclosure';
import { cx, phpTruthy } from '../../shared/src/utils';
import { Badge } from './badge';
import { iconNode, type Icon } from './icon';
import { OutlineIcon } from './icons';
import { useNeuraKit } from './provider';
import { isBlank } from './utils';

/**
 * <neura::navlist> and its parts in Vue: the same markup and classes as
 * packages/laravel/resources/views/neura/navlist. An item marks the current page with `active`; without it,
 * once mounted, it compares its `href` (and `activePattern`) with `currentUrl`, else the
 * page's address, as the view compares them with the request's. A group with `collapsable`
 * folds its items as x-collapse folds them. In a collapsed sidebar (`data-collapsed` on an
 * ancestor), an item's icon shows its label in a tooltip.
 */

interface NavlistScope {
    size?: string;
    variant?: string;
    collapsible?: boolean;
    currentUrl?: string;
}

/** What an item takes from around it, as Blade's @aware does (a group's look excepted). */
const NAVLIST: InjectionKey<ComputedRef<NavlistScope>> = Symbol('neura-navlist');
const NO_SCOPE = computed<NavlistScope>(() => ({}));

export const Navlist = defineComponent({
    name: 'NeuraNavlist',
    inheritAttrs: false,
    props: {
        /** The items' size (md). */
        size: { type: String, default: undefined },
        /** The items' look: default, ghost, soft or rail. */
        variant: { type: String, default: undefined },
        /** The list's accessible name (Navigation). */
        label: { type: String, default: undefined },
        /** The icons show their label in a tooltip once the sidebar collapses (true). */
        collapsible: { type: Boolean, default: undefined },
        /** The page's address, for the items' current-page test: on the server, or from a router. */
        currentUrl: { type: String, default: undefined },
    },
    setup(props, { attrs, slots }) {
        const outer = inject(NAVLIST, NO_SCOPE);
        provide(
            NAVLIST,
            computed(() => ({
                size: props.size ?? outer.value.size,
                variant: props.variant ?? outer.value.variant,
                collapsible: props.collapsible ?? outer.value.collapsible,
                currentUrl: props.currentUrl ?? outer.value.currentUrl,
            })),
        );

        return () =>
            h('nav', { ...attrs, class: cx(NAVLIST_CLASS, attrs.class as string | undefined), 'data-slot': 'navlist', 'aria-label': props.label ?? 'Navigation' }, [
                h('ul', { role: 'list', class: NAVLIST_LIST_CLASS }, slots.default?.()),
            ]);
    },
});

/** has-tooltip: the box around an item's icon. */
const TipBox = defineComponent({
    name: 'NeuraNavlistTipBox',
    props: { label: { type: String, default: '' } },
    setup(props, { slots }) {
        const box = ref<HTMLElement | null>(null);
        let tip: ReturnType<typeof createNavlistTip> | null = null;
        onMounted(() => {
            if (box.value) tip = createNavlistTip(box.value, () => props.label);
        });
        onBeforeUnmount(() => {
            tip?.destroy();
            tip = null;
        });

        return () => h('div', { ref: box, class: NAVLIST_TIP_BOX_CLASS, onMouseenter: () => tip?.show(), onMouseleave: () => tip?.hide() }, slots.default?.());
    },
});

/** The icon, sized for the item and hidden from assistive technology (the label names it). */
function itemIcon(icon: Icon | undefined, nodes: VNode[] | undefined, className: string): VNode | null {
    const sized = iconNode(icon, nodes, className, 'icon');
    return sized && isVNode(sized) ? cloneVNode(sized, { 'aria-hidden': 'true' }) : sized;
}

export const NavlistItem = defineComponent({
    name: 'NeuraNavlistItem',
    inheritAttrs: false,
    props: {
        /** The text, and the item's accessible name. */
        label: { type: String, default: undefined },
        /** From any icon set, or the `icon` slot. */
        icon: { type: [Object, Function, String] as PropType<Icon>, default: undefined },
        /** A count after the text (a badge, size sm), also read in the accessible name. */
        badge: { type: [String, Number], default: undefined },
        href: { type: String, default: '#' },
        /** Marks the current page; without it, the item compares its address with the page's once mounted. */
        active: { type: Boolean, default: undefined },
        /** Also current for any page under this one ("/orders/*"). */
        activePattern: { type: String, default: undefined },
        /** Its own size, else the list's or its group's, else the config's. */
        size: { type: String, default: undefined },
        /** Its own look, else the list's, else the config's. */
        variant: { type: String, default: undefined },
        /** primary, success, warning or danger: a coloured item, in place of the look. */
        color: { type: String, default: undefined },
        collapsible: { type: Boolean, default: undefined },
        /** The page's address, for the current-page test; the list's by default. */
        currentUrl: { type: String, default: undefined },
    },
    setup(props, { attrs, slots }) {
        const kit = useNeuraKit();
        const scope = inject(NAVLIST, NO_SCOPE);
        const page = () => props.currentUrl ?? scope.value.currentUrl;
        // Without `active`: the given page at once, else the page's address once mounted.
        const given = page();
        const here = ref(given === undefined ? false : navlistActive(props.href, props.activePattern, given));
        const compare = () => {
            const known = page();
            if (known !== undefined) here.value = navlistActive(props.href, props.activePattern, known);
            else if (typeof location !== 'undefined' && /^https?:$/.test(location.protocol)) here.value = navlistActive(props.href, props.activePattern, location.href);
        };
        onMounted(compare);
        watch(() => [props.href, props.activePattern, page()], compare);

        return () => {
            const look = navlistItemClass({ size: props.size ?? scope.value.size, variant: props.variant ?? scope.value.variant, color: props.color }, kit.value.config);
            const current = props.active === undefined || props.active === null ? here.value : props.active;
            const tipped = props.collapsible ?? scope.value.collapsible ?? true;
            const nodes = slots.icon?.();
            const icon = nodes && !isBlank(nodes) ? itemIcon(undefined, nodes, look.icon) : itemIcon(props.icon, undefined, look.icon);

            return h('li', null, [
                h(
                    'a',
                    {
                        href: props.href,
                        'data-slot': 'navlist-item',
                        'aria-label': navlistItemLabel(props.label, props.badge),
                        'data-active-link': current ? '' : undefined,
                        'aria-current': current ? 'page' : undefined,
                        ...attrs,
                        class: cx(look.className, attrs.class as string | undefined),
                    },
                    [
                        icon ? (tipped ? h(TipBox, { label: props.label ?? '' }, () => [icon]) : icon) : null,
                        h('span', { 'aria-hidden': 'true', class: cx(look.text, NAVLIST_TEXT_CLASS) }, props.label),
                        phpTruthy(props.badge) ? h('span', { 'aria-hidden': 'true' }, [h(Badge, { size: 'sm', tabindex: -1, class: NAVLIST_BADGE_CLASS }, () => String(props.badge))]) : null,
                    ],
                ),
            ]);
        };
    },
});

export const NavlistGroup = defineComponent({
    name: 'NeuraNavlistGroup',
    inheritAttrs: false,
    props: {
        /** A label button folds and unfolds the items. */
        collapsable: { type: Boolean, default: false },
        /** default, compact, separated or card. */
        variant: { type: String, default: 'default' },
        /** The label's size, and the items' when given. */
        size: { type: String, default: undefined },
        /** The label; the `label` slot when not given. */
        label: { type: String, default: undefined },
        /** From any icon set, or the `icon` slot, before the label. */
        icon: { type: [Object, Function, String] as PropType<Icon>, default: undefined },
    },
    setup(props, { attrs, slots }) {
        const outer = inject(NAVLIST, NO_SCOPE);
        provide(
            NAVLIST,
            computed(() => ({ ...outer.value, size: props.size ?? outer.value.size })),
        );
        const id = `navlist-group-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
        const expanded = ref(true);
        const list = ref<HTMLElement | null>(null);
        let collapse: Collapse | null = null;

        const foldable = (on: boolean) => {
            if (on && !collapse && list.value) collapse = createCollapse(list.value, expanded.value);
            else if (!on && collapse) {
                // No longer foldable: the items show again.
                collapse.destroy();
                collapse = null;
                if (list.value) unfoldNavlistList(list.value);
                expanded.value = true;
            }
        };
        onMounted(() => foldable(props.collapsable));
        watch(() => props.collapsable, foldable, { flush: 'post' });
        watch(expanded, (shown) => collapse?.set(shown), { flush: 'post' });
        onBeforeUnmount(() => {
            collapse?.destroy();
            collapse = null;
        });

        return () => {
            const own = props.size ?? 'md';
            const classes = navlistGroupLabel(props.variant, own);
            const slotted = slots.label?.();
            const label = slotted && !isBlank(slotted) ? slotted : props.label;
            const labelled = Array.isArray(label) ? true : label !== undefined && label !== null && label.trim() !== '';
            const iconNodes = slots.icon?.();
            const icon = () => iconNode(props.icon, iconNodes, classes.icon, 'icon');
            const heading = labelled
                ? h('div', { class: NAVLIST_GROUP_LABEL_BOX_CLASS, 'data-slot': 'navlist-group-label' }, [
                      props.collapsable
                          ? h('button', { type: 'button', id, 'aria-expanded': expanded.value ? 'true' : 'false', class: classes.button, onClick: () => (expanded.value = !expanded.value) }, [
                                h('span', { class: classes.inner }, [icon(), label]),
                                h(OutlineIcon, { name: 'chevron-right', 'data-slot': 'icon', 'aria-hidden': undefined, class: cx(classes.chevron, expanded.value ? 'rotate-90' : 'rotate-0') }),
                            ])
                          : h('span', { id, class: classes.span }, [icon(), label]),
                  ])
                : null;
            const items = h('ul', { ref: list, role: 'list', class: navlistGroupListClass(props.variant, own) }, slots.default?.());
            const body =
                props.variant === 'card'
                    ? [h('div', { 'data-slot': 'navlist-group-card', class: NAVLIST_GROUP_CARD_CLASS }, [heading, items])]
                    : props.variant === 'separated'
                      ? [h('div', { class: navlistSeparatedLabelClass(labelled) }, [heading]), items]
                      : [heading, items];

            return h(
                'div',
                {
                    ...attrs,
                    class: cx(navlistGroupClass(props.variant), attrs.class as string | undefined),
                    'data-slot': 'navlist-group',
                    'data-variant': props.variant,
                    role: 'group',
                    'aria-labelledby': labelled ? id : undefined,
                },
                body,
            );
        };
    },
});

/** <neura::navlist.label>: a heading among the items. */
export const NavlistLabel = defineComponent({
    name: 'NeuraNavlistLabel',
    inheritAttrs: false,
    props: { size: { type: String, default: 'md' } },
    setup(props, { attrs, slots }) {
        return () => h('li', { ...attrs, class: cx(navlistLabelClass(props.size), attrs.class as string | undefined) }, slots.default?.());
    },
});

/** <neura::navlist.separator>: a line between items. */
export const NavlistSeparator = defineComponent({
    name: 'NeuraNavlistSeparator',
    inheritAttrs: false,
    setup(_, { attrs }) {
        return () => h('li', { role: 'separator', ...attrs, class: cx(NAVLIST_SEPARATOR_CLASS, attrs.class as string | undefined) }, [h('hr', { class: 'border-separator' })]);
    },
});
