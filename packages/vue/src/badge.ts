import { defineComponent, h, type PropType } from 'vue';
import { badgeClasses } from '@neura-kit/tokens';
import { naturalIconSize } from '../../shared/src/utils';
import { iconNode, type Icon } from './icon';
import { useNeuraKit } from './provider';

/**
 * <neura::badge> in Vue. The classes come from badgeClasses() in @neura-kit/tokens, the twin
 * of PackResolver::badgeColor() and badgeSize(); the defaults from the provider's config, as
 * Blade reads config/neura-kit.php.
 *
 * Icons from any set: the `icon` and `icon-after` slots, or the `icon` and `iconAfter` props
 * (a component or a vnode). `icon-variant="outline"` gives them the size Blade gives an
 * outline icon (size-4); the default, micro, adds none.
 */
export const Badge = defineComponent({
    name: 'NeuraBadge',
    props: {
        /** solid, outline or soft. */
        variant: { type: String, default: undefined },
        /** A design-system colour (primary, danger…) or a Tailwind one (teal…). */
        color: { type: String, default: undefined },
        size: { type: String, default: undefined },
        rounded: { type: String, default: undefined },
        /** Fully rounded, with more room on the sides. */
        pill: { type: Boolean, default: false },
        icon: { type: [Object, Function, String] as PropType<Icon>, default: undefined },
        iconAfter: { type: [Object, Function, String] as PropType<Icon>, default: undefined },
        iconVariant: { type: String, default: undefined },
        /** The element: a button by default, a link with `href`; a `span` inside a link or a button of yours. */
        as: { type: String as PropType<'button' | 'a' | 'div' | 'span' | 'form'>, default: undefined },
        href: { type: String, default: undefined },
        type: { type: String as PropType<'button' | 'submit' | 'reset'>, default: undefined },
    },
    setup(props, { slots }) {
        const kit = useNeuraKit();

        return () => {
            const styles = badgeClasses(
                { variant: props.variant, color: props.color, size: props.size, rounded: props.rounded, pill: props.pill, iconVariant: props.iconVariant },
                kit.value.config,
            );
            const natural = naturalIconSize(props.iconVariant ?? 'micro');
            const inner = [
                iconNode(props.icon, slots.icon?.(), styles.iconClass, 'badge-icon', natural),
                slots.default?.(),
                iconNode(props.iconAfter, (slots.iconAfter ?? slots['icon-after'])?.(), styles.iconClass, 'badge-icon:after', natural),
            ];
            // The caller's attributes (class, listeners, target) fall through to the root.
            const shared = { class: styles.class, 'data-slot': 'badge' };

            // The element <neura::button.abstract> picks.
            if (props.as === 'form') return h('form', shared, inner);
            if (props.as === 'div' && !props.href) return h('div', shared, inner);
            if (props.as === 'span' && !props.href) return h('span', shared, inner);
            if (props.as === 'a' || props.href) return h('a', { ...shared, href: props.href }, inner);

            return h('button', { ...shared, type: props.type ?? 'button' }, inner);
        };
    },
});
