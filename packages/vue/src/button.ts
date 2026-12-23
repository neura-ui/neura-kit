import { defineComponent, h, type PropType, type VNode } from 'vue';
import { buttonClasses } from '@neura-kit/tokens';
import { useNeuraKit } from './provider';
import { iconNode, type Icon } from './icon';
import { buttonOrbSettings } from '../../shared/src/orb';
import { Orb } from './orb';
import { Spinner } from './spinner';
import { isBlank } from './utils';

/**
 * <neura::button> in Vue. The classes come from buttonClasses() in @neura-kit/tokens, the
 * twin of packages/laravel/src/Support/Styles/ButtonStyles.php, so both render the same button for the same
 * props (test/button.test.mjs checks the Blade fixture).
 *
 * Icons from any set, sized as Blade sizes <neura::icon>: the `icon` and `icon-after`
 * slots, or the `icon` and `iconAfter` props (a component or a vnode).
 */

/** A slot only counts when it renders something: a false v-if leaves a comment. */
const filled = (nodes: VNode[] | undefined) => !!nodes && !isBlank(nodes);

export const Button = defineComponent({
    name: 'NeuraButton',
    props: {
        /** "danger-outline", a colour ("red"), a style ("ghost") or nothing for the default. */
        variant: { type: String, default: undefined },
        color: { type: String, default: undefined },
        size: { type: String, default: undefined },
        rounded: { type: String, default: undefined },
        shadow: { type: String, default: undefined },
        icon: { type: [Object, Function, String] as PropType<Icon>, default: undefined },
        iconAfter: { type: [Object, Function, String] as PropType<Icon>, default: undefined },
        /** Extra classes for the icons. */
        iconClasses: { type: String, default: undefined },
        /** Shows the spinner over the label and marks the button busy. */
        loading: { type: Boolean, default: false },
        /** What shows while loading: the spinner (the default) or a CSS orb (`orb`). */
        loadingIndicator: { type: String, default: undefined },
        /** The loading orb: its variant (S3), size (the button's icon size) and colour (current). */
        orbVariant: { type: String, default: undefined },
        orbSize: { type: Number, default: undefined },
        orbColor: { type: String, default: undefined },
        /** The element: a button by default, a link with `href`. */
        as: { type: String as PropType<'button' | 'a' | 'div'>, default: undefined },
        href: { type: String, default: undefined },
        type: { type: String as PropType<'button' | 'submit' | 'reset'>, default: undefined },
        disabled: { type: Boolean, default: false },
    },
    setup(props, { slots }) {
        const kit = useNeuraKit();

        return () => {
            const content = slots.default?.();
            const squared = isBlank(content);
            const loader = buttonOrbSettings({ loadingIndicator: props.loadingIndicator, orbVariant: props.orbVariant, orbColor: props.orbColor }, kit.value.config);
            const before = slots.icon?.();
            const after = (slots.iconAfter ?? slots['icon-after'])?.();
            const styles = buttonClasses(
                {
                    variant: props.variant ?? null,
                    color: props.color ?? null,
                    size: props.size ?? null,
                    rounded: props.rounded ?? null,
                    shadow: props.shadow ?? null,
                    // The resolver only needs to know whether there is an icon.
                    icon: props.icon || filled(before) ? 'icon' : null,
                    iconAfter: props.iconAfter || filled(after) ? 'icon' : null,
                    iconClasses: props.iconClasses ?? null,
                    orbSize: props.orbSize ?? null,
                    squared,
                },
                kit.value.button,
            );

            const inner = [
                h('div', { class: 'absolute inset-0 hidden items-center justify-center', 'data-loading': props.loading ? 'true' : undefined }, [
                    loader.orb
                        ? h(Orb, { variant: String(loader.variant), size: styles.orbSize as number, color: String(loader.color), 'data-slot': 'loading-indicator' })
                        : h(Spinner, { variant: 'ring', size: 'sm', color: 'current', 'data-slot': 'loading-indicator' }),
                ]),
                iconNode(props.icon, before, styles.iconClass, 'left-icon'),
                squared ? null : h('span', { class: 'inline-flex items-center' }, content),
                iconNode(props.iconAfter, after, styles.iconClass, 'right-icon'),
            ];
            const shared = {
                class: styles.class,
                'aria-busy': props.loading ? 'true' : 'false',
                'aria-disabled': props.disabled ? 'true' : 'false',
                'data-slot': 'button',
            };

            // The caller's attributes (class, listeners, target, a role) fall through to the root.
            const element = props.as === 'div' && !props.href ? 'div' : props.as === 'a' || props.href ? 'a' : 'button';
            if (element === 'a') return h('a', { ...shared, href: props.href, role: props.href ? undefined : 'button' }, inner);
            if (element === 'div') return h('div', shared, inner);

            return h('button', { ...shared, type: props.type ?? 'button', disabled: props.disabled }, inner);
        };
    },
});
