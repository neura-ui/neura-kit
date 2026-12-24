import { cloneVNode, defineComponent, h, nextTick, onMounted, ref, watch, type PropType, type VNode } from 'vue';
import { AVATAR_GROUP_CLASS, ICON_STACK_BADGE_CLASS, avatarInitials, avatarStyles, brokenAlready, iconStackStyles } from '../../shared/src/classes';
import { ICON_STACK_LAYERS, ICON_STACK_PANEL_PATHS } from '../../shared/src/icons';
import { cx } from '../../shared/src/utils';
import { iconNode, type Icon } from './icon';
import { OutlineIcon } from './icons';
import { useNeuraKit } from './provider';
import { isBlank } from './utils';

/**
 * <neura::avatar>, <neura::avatar.group> and <neura::icon-stack> in Vue, with the views'
 * classes (packages/shared/src/classes.ts) and their config defaults from the provider.
 */

const iconProp = { type: [Object, Function, String] as PropType<Icon>, default: undefined };
const shows = (nodes: VNode[] | undefined): nodes is VNode[] => nodes !== undefined && !isBlank(nodes);
const blank = (text: string | undefined) => text === undefined || text.trim() === '';

/** The text of a slot, for `color="auto"`: what Blade hashes when there is nothing else. */
function slotText(nodes: VNode[] | undefined): string {
    return (nodes ?? []).map((node) => (typeof node.children === 'string' ? node.children : '')).join('');
}

/**
 * The caller's class and attributes go on the avatar itself, inside the wrapper that
 * holds the badge, as in Blade.
 */
export const Avatar = defineComponent({
    name: 'NeuraAvatar',
    inheritAttrs: false,
    props: {
        /** Gives the initials, the image's alt text and the `auto` colour. */
        name: { type: String, default: undefined },
        initials: { type: String, default: undefined },
        /** One initial from the name, not two (Blade's `initials:single`). */
        initialsSingle: { type: Boolean, default: false },
        src: { type: String, default: undefined },
        alt: { type: String, default: undefined },
        /** From any icon set, or the `icon` slot; a user icon when there is nothing else to show. */
        icon: iconProp,
        /** A colour of the avatar pack, or `auto`: one picked from the name, as Blade picks it. */
        color: { type: String, default: undefined },
        /** What `auto` picks the colour from, when not the name (Blade's `color:seed`). */
        colorSeed: { type: String, default: undefined },
        size: { type: String as PropType<'xs' | 'sm' | 'md' | 'lg' | 'xl'>, default: undefined },
        rounded: { type: String, default: undefined },
        shadow: { type: String, default: undefined },
        circle: { type: Boolean, default: false },
        href: { type: String, default: undefined },
        as: { type: String as PropType<'div' | 'a' | 'button' | 'form'>, default: 'div' },
        iconClass: { type: String, default: undefined },
        /** Classes of the initials (Blade's `slot:class`). */
        slotClass: { type: String, default: undefined },
        /** A dot (`true`) or a count in the corner; or the `badge` slot. */
        badge: { type: [Boolean, String, Number], default: undefined },
        badgeColor: { type: String, default: undefined },
        badgeVariant: { type: String as PropType<'solid' | 'outline' | 'soft'>, default: undefined },
        badgePosition: { type: String as PropType<'top left' | 'top right' | 'bottom left' | 'bottom right'>, default: undefined },
        badgeClass: { type: String, default: undefined },
    },
    setup(props, { slots, attrs }) {
        const kit = useNeuraKit();
        // The image hides itself when it fails to load, as Blade's onerror="this.remove()" does.
        const failed = ref<string>();
        const image = ref<HTMLImageElement | null>(null);
        const check = () => {
            const src = props.src;
            brokenAlready(image.value, () => (failed.value = src));
        };
        onMounted(check);
        watch(
            () => props.src,
            () => {
                failed.value = undefined;
                void nextTick(check);
            },
        );

        return () => {
            const { class: className, ...rest } = attrs;
            const content = slots.default?.();
            const slotIcon = slots.icon?.();
            const hasIcon = shows(slotIcon) || (props.icon !== undefined && props.icon !== '');
            const initials = props.initials || (props.name ? avatarInitials(props.name, props.initialsSingle) : props.initials);
            const hasImage = !blank(props.src);
            const fallbackIcon = !hasImage && !hasIcon && blank(initials) && !shows(content);
            const iconName = fallbackIcon ? 'user' : typeof props.icon === 'string' ? props.icon : undefined;
            const seed = props.name ?? iconName ?? props.initials ?? slotText(content);
            const styles = avatarStyles({ ...props, className: cx(className as string | undefined) }, seed, kit.value.config);
            const hidden = hasImage ? 'true' : undefined;

            let fallback: VNode | null = null;
            if (fallbackIcon) fallback = h(OutlineIcon, { name: 'user', class: styles.icon, 'data-slot': 'icon' });
            else if (hasIcon) {
                fallback = iconNode(props.icon, slotIcon, styles.icon, 'icon');
                // Behind an image, the icon is hidden from screen readers, as the rest of the fallback.
                if (hasImage && fallback) fallback = cloneVNode(fallback, { 'aria-hidden': 'true' });
            }
            else if (shows(content)) fallback = h('div', { class: styles.icon, 'aria-hidden': hidden }, content);
            else if (!blank(initials)) fallback = h('span', { class: styles.initials, 'aria-hidden': hidden }, initials);

            const inner = [
                fallback,
                hasImage && failed.value !== props.src
                    ? h('img', {
                          ref: image,
                          src: props.src,
                          alt: props.alt ?? props.name ?? '',
                          class: 'absolute inset-0 size-full object-cover',
                          loading: 'lazy',
                          decoding: 'async',
                          onError: () => (failed.value = props.src),
                      })
                    : null,
            ];
            const shared = { ...rest, class: styles.container };

            // The element <neura::button.abstract> picks.
            let element: VNode;
            if (props.as === 'form') element = h('form', shared, inner);
            else if (props.as === 'div' && !props.href) element = h('div', shared, inner);
            else if (props.as === 'a' || props.href) element = h('a', { ...shared, href: props.href }, inner);
            else element = h('button', { ...shared, type: 'button' }, inner);

            const slotBadge = slots.badge?.();
            const badge = shows(slotBadge) ? slotBadge : props.badge === true ? [] : props.badge !== undefined && props.badge !== false && String(props.badge).trim() !== '' ? String(props.badge) : null;

            return h('div', { class: styles.root, 'data-slot': 'avatar', 'data-size': styles.size ?? '' }, [
                element,
                badge !== null ? h('div', { class: styles.badge, 'aria-hidden': 'true' }, badge) : null,
            ]);
        };
    },
});

export const AvatarGroup = defineComponent({
    name: 'NeuraAvatarGroup',
    setup(_, { slots }) {
        return () => h('div', { class: AVATAR_GROUP_CLASS }, slots.default?.());
    },
});

export const IconStack = defineComponent({
    name: 'NeuraIconStack',
    props: {
        /** From any icon set, or the `icon` slot, on the front panel; or the default slot. */
        icon: iconProp,
        size: { type: String as PropType<'xs' | 'sm' | 'md' | 'lg' | 'xl'>, default: undefined },
        color: { type: String, default: undefined },
        iconClass: { type: String, default: undefined },
    },
    setup(props, { slots }) {
        const kit = useNeuraKit();

        return () => {
            const styles = iconStackStyles({ size: props.size, color: props.color, iconClass: props.iconClass }, kit.value.config);
            const icon = iconNode(props.icon, slots.icon?.(), styles.icon, 'icon');
            const content = slots.default?.();
            const badge = slots.badge?.();

            return h('div', { class: styles.container, 'data-slot': 'icon-stack', 'data-size': styles.size ?? '' }, [
                h('svg', { 'aria-hidden': 'true', viewBox: '0 0 72 81', fill: 'none', class: 'h-full w-full overflow-visible' }, [
                    h('ellipse', { cx: '36', cy: '76', rx: '30', ry: '7', fill: 'currentColor', 'fill-opacity': '0.055', class: 'blur-[4px]' }),
                    ...ICON_STACK_LAYERS.map((layer) =>
                        h(
                            'g',
                            { opacity: layer.opacity, transform: layer.transform },
                            ICON_STACK_PANEL_PATHS.map((d) =>
                                h('path', {
                                    'data-slot': 'icon-stack-layer',
                                    class: 'fill-surface',
                                    d,
                                    stroke: 'currentColor',
                                    'stroke-opacity': layer.stroke,
                                    'stroke-width': '0.5',
                                    'stroke-linecap': 'round',
                                    'stroke-linejoin': 'round',
                                }),
                            ),
                        ),
                    ),
                ]),
                icon || shows(content) ? h('div', { 'data-slot': 'icon-stack-content', class: styles.content }, [icon ?? h('div', { class: styles.icon }, content)]) : null,
                shows(badge) ? h('div', { 'data-slot': 'icon-stack-badge', class: ICON_STACK_BADGE_CLASS }, badge) : null,
            ]);
        };
    },
});
