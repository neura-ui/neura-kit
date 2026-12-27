import { defineComponent, h, onMounted, ref, watch, type PropType, type VNode } from 'vue';
import { NAVBAR_CLASS, isCurrentPage, navbarItemClass } from '../../shared/src/classes';
import { cx } from '../../shared/src/utils';
import { Badge } from './badge';
import { iconNode, type Icon } from './icon';
import { useNeuraKit } from './provider';
import { isBlank } from './utils';

/** <neura::navbar> and <neura::navbar.item> in Vue, with the views' classes. */

export const Navbar = defineComponent({
    name: 'NeuraNavbar',
    setup(_, { slots }) {
        return () => h('div', { class: NAVBAR_CLASS, 'data-slot': 'navbar' }, slots.default?.());
    },
});

export const NavbarItem = defineComponent({
    name: 'NeuraNavbarItem',
    props: {
        /** The text; the default slot when not given. */
        label: { type: String, default: undefined },
        href: { type: String, default: undefined },
        /**
         * Marks the current page. Blade compares `href` with the request's address; here it
         * defaults to the same comparison with the page's (`location`), once mounted, so the
         * server's HTML and the first render agree. A client-side router should pass it:
         * nothing here follows its navigation.
         */
        active: { type: Boolean, default: undefined },
        variant: { type: String, default: undefined },
        /** From any icon set, or the `icon` slot. */
        icon: { type: [Object, Function, String] as PropType<Icon>, default: undefined },
        iconClass: { type: String, default: undefined },
        /** A count after the text, drawn by the badge (size sm). */
        badge: { type: [String, Number], default: undefined },
        /** The badge's props (Blade's `badge:*` attributes). */
        badgeProps: { type: Object as PropType<Record<string, unknown>>, default: undefined },
    },
    setup(props, { slots }) {
        const kit = useNeuraKit();
        const here = ref(false);
        onMounted(() => (here.value = isCurrentPage(props.href)));
        watch(
            () => props.href,
            (href) => (here.value = isCurrentPage(href)),
        );

        return () => {
            const current = props.active ?? here.value;
            const label: VNode[] | string | undefined = props.label ?? slots.default?.();
            const badge = props.badge == null || String(props.badge).trim() === '' ? null : String(props.badge);
            const shared = {
                class: navbarItemClass(props.variant, kit.value.config),
                'data-slot': 'navlist-item',
                'data-active-link': current ? 'true' : undefined,
            };
            const content = [
                iconNode(props.icon, slots.icon?.(), cx('[:where(&)]:size-5', props.iconClass), 'icon'),
                h('span', { class: 'text-base' }, Array.isArray(label) && isBlank(label) ? undefined : label),
                badge !== null ? h(Badge, { as: 'span', size: 'sm', ...props.badgeProps, class: cx('ml-auto', props.badgeProps?.class as string | undefined) }, () => badge) : null,
            ];

            // <neura::button.abstract>: a link with an address, a button without.
            return props.href ? h('a', { ...shared, href: props.href }, content) : h('button', { ...shared, type: 'button' }, content);
        };
    },
});
