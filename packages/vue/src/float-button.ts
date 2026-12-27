import {
    computed,
    defineComponent,
    h,
    inject,
    nextTick,
    normalizeStyle,
    onBeforeUnmount,
    onMounted,
    provide,
    ref,
    useId,
    watch,
    type ComputedRef,
    type FunctionalComponent,
    type InjectionKey,
    type PropType,
    type VNode,
} from 'vue';
import {
    actionSide,
    BACK_TO_TOP_MOTION,
    BackToTop,
    floatCount,
    floatCountClass,
    floatDirection,
    floatLook,
    FloatMenu,
    floatPlace,
    floatPosition,
    floatTone,
    isUpright,
    withCount,
    type FloatBadge,
    type FloatDirection,
    type FloatLook,
    type FloatPosition,
} from '../../shared/src/float-button';
import { ARROW_UP_MINI_PATH, PLUS_MINI_PATH, X_MARK_PATH } from '../../shared/src/icons';
import { Button } from './button';
import { iconNode, type Icon } from './icon';
import { EllipsisMiniIcon } from './icons';
import { transitionClasses, usePresence, type Stage } from './presence';
import { useNeuraKit } from './provider';
import { textOf } from './select';
import { Tooltip } from './tooltip';
import { cx, isBlank } from './utils';

/**
 * <neura::float-button> in Vue: a button that stays in a corner of the screen while the page
 * scrolls, alone, in a column (FloatButtonGroup), opening on actions (FloatButtonMenu) or taking the
 * page back to its top (FloatButtonBackToTop).
 */

const DRAWINGS = {
    plus: { mini: PLUS_MINI_PATH, outline: 'M12 4.5V19.5M19.5 12L4.5 12' },
    'x-mark': { mini: X_MARK_PATH, outline: 'M6 18L18 6M6 6L18 18' },
    'arrow-up': { mini: ARROW_UP_MINI_PATH, outline: 'M4.5 10.5L12 3M12 3L19.5 10.5M12 3V21' },
};

/** The kit's own icons, in the drawing a button of this size has. */
const drawn = (name: keyof typeof DRAWINGS, variant: string): VNode =>
    variant === 'outline'
        ? h('svg', { stroke: 'currentColor', xmlns: 'http://www.w3.org/2000/svg', width: '24', height: '24', viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' }, [
              h('path', { d: DRAWINGS[name].outline, 'stroke-width': '1.5', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
          ])
        : h('svg', { fill: 'currentColor', xmlns: 'http://www.w3.org/2000/svg', width: '20', height: '20', viewBox: '0 0 20 20', 'aria-hidden': 'true' }, [
              h('path', { 'fill-rule': 'evenodd', 'clip-rule': 'evenodd', d: DRAWINGS[name].mini }),
          ]);

interface FaceProps {
    look: FloatLook;
    count: string | null;
    badgeColor?: string;
    hint?: string | number | null;
    kbd?: string | string[];
    side: string;
    ring?: number | null;
    /** What the button is given, and its icon and words. */
    button: Record<string, unknown>;
    inside: Record<string, () => VNode[] | VNode>;
}

/** What is pressed, over its shadow and under its count, with its tooltip. */
function face({ look, count, badgeColor, hint, kbd, side, ring = null, button, inside }: FaceProps): VNode {
    const pressed = h('span', { class: cx('nk-fab-face', look.shadow), style: { '--nk-fab-radius': look.radius }, 'data-look': look.look }, [
        h(Button, { ...button, variant: look.variant, color: look.color, size: look.size, rounded: look.rounded, shadow: 'none' }, inside),
        ring !== null ? h('span', { class: 'nk-fab-ring', style: { '--nk-fab-progress': String(ring) }, 'aria-hidden': 'true' }) : null,
        count !== null ? h('span', { class: floatCountClass(badgeColor), 'data-dot': count === '' ? '' : undefined, 'aria-hidden': 'true' }, count) : null,
    ]);
    const hinted = hint !== null && hint !== undefined && String(hint).trim() !== '';

    return hinted || kbd?.length ? h(Tooltip, { content: hinted ? hint! : undefined, kbd, position: side, offset: 10 }, { default: () => [pressed] }) : pressed;
}

const text = { type: String, default: undefined };
const away = { type: [Number, String], default: undefined };
const ICON = { type: [Object, Function, String] as PropType<Icon>, default: undefined };
const BADGE = { type: [Boolean, Number, String] as PropType<FloatBadge>, default: undefined };
const PLACE = {
    /** The corner: `bottom-right` (the config's), `bottom-left`, `top-right` or `top-left`. */
    position: text,
    /** How far from the edges: pixels, or a CSS length. */
    offset: away,
    offsetX: away,
    offsetY: away,
    /** In the closest box that is positioned, not the screen. */
    contained: { type: Boolean, default: false },
};
const LOOK = { variant: text, color: text, size: text, rounded: text, shadow: text };

const GROUP: InjectionKey<ComputedRef<FloatPosition>> = Symbol('neura-float-group');

const BUTTON = {
    icon: ICON,
    /** Names a button that is only an icon, and is its tooltip. */
    label: text,
    /** Another tooltip than the label; false: none. */
    tooltip: { type: [String, Boolean] as PropType<string | false>, default: undefined },
    /** The keys that do the same, in the tooltip. */
    kbd: { type: [String, Array] as PropType<string | string[]>, default: undefined },
    ...PLACE,
    /** A count ("99+" above 99), a word, or `true` for a dot. */
    badge: BADGE,
    badgeColor: text,
    ...LOOK,
};

interface CornerProps {
    icon?: Icon;
    label?: string;
    tooltip?: string | false;
    kbd?: string | string[];
    position?: string;
    offset?: number | string;
    offsetX?: number | string;
    offsetY?: number | string;
    contained?: boolean;
    badge?: FloatBadge;
    badgeColor?: string;
    variant?: string;
    color?: string;
    size?: string;
    rounded?: string;
    shadow?: string;
}

/** The button in its corner; the way back to the top gives what shows and hides it. */
function corner(props: CornerProps, more: { attrs: Record<string, unknown>; slots: Record<string, (() => VNode[]) | undefined>; config: Parameters<typeof floatPlace>[1]; group?: FloatPosition; el?: (el: unknown) => void; stage?: Stage; ring?: number | null }): VNode {
    const { class: own, style, ...rest } = more.attrs;
    const place = floatPlace({ ...props, position: props.position ?? more.group }, more.config);
    const look = floatLook(props, more.config);
    const count = floatCount(props.badge);
    const words = more.slots.default?.();
    const extended = !isBlank(words);
    const name = props.label ?? (extended ? null : 'Button');
    // The count is drawn beside the button: its name says it.
    const said = count ? withCount(name ?? textOf(words).trim(), count) : name;
    const inside: FaceProps['inside'] = {};
    if (extended) inside.default = () => words!;
    if (more.slots.icon) inside.icon = more.slots.icon;

    return h(
        'div',
        {
            ref: more.el as never,
            class: ['nk-fab', own, more.stage && transitionClasses(more.stage, BACK_TO_TOP_MOTION)],
            style: normalizeStyle([place.style, style as never, more.stage === 'hidden' ? { display: 'none' } : {}]),
            'data-slot': 'float-button',
            'data-position': place.position,
            'data-contained': props.contained ? '' : undefined,
        },
        [
            face({
                look,
                count,
                badgeColor: props.badgeColor,
                hint: props.tooltip === false ? null : (props.tooltip || (extended ? null : props.label)),
                kbd: props.kbd,
                side: place.side,
                ring: more.ring,
                button: { 'aria-label': said || undefined, ...rest, icon: props.icon },
                inside,
            }),
        ],
    );
}

/**
 * A button in a corner of the screen. It is a <Button>: same variants, colours, sizes and loading.
 * `class` and `style` go on the element in the corner, the rest (@click, href, disabled) on the button.
 */
export const FloatButton = defineComponent({
    name: 'NeuraFloatButton',
    inheritAttrs: false,
    props: BUTTON,
    setup(props, { attrs, slots }) {
        const kit = useNeuraKit();
        const group = inject(GROUP, null);

        return () => corner(props, { attrs, slots, config: kit.value.config, group: group?.value });
    },
});

/** A float button that comes once the page has scrolled, and takes it back to its top. */
export const FloatButtonBackToTop = defineComponent({
    name: 'NeuraFloatButtonBackToTop',
    inheritAttrs: false,
    props: {
        ...BUTTON,
        /** How far the page has gone, in pixels, before the button comes. */
        after: { type: Number, default: 400 },
        /** What scrolls, by a CSS selector: by default the box that scrolls around the button, or the page. */
        target: text,
        /** A line around the button says how far down the page is. */
        progress: { type: Boolean, default: false },
    },
    setup(props, { attrs, slots }) {
        const kit = useNeuraKit();
        const group = inject(GROUP, null);
        const root = ref<HTMLElement | null>(null);
        const shown = ref(false);
        const down = ref(0);
        const { stage } = usePresence(() => shown.value, root);
        const way = new BackToTop({
            root: () => root.value,
            turn: (now, to) => {
                shown.value = now;
                down.value = to;
            },
        });
        onMounted(() => {
            way.options = { after: props.after, target: props.target };
            way.start();
        });
        watch(() => [props.after, props.target] as const, ([after, target]) => {
            way.options = { after, target };
            way.read();
        });
        onBeforeUnmount(() => way.stop());
        const top = (event: MouseEvent) => {
            if (!event.defaultPrevented) way.top(event);
        };

        return () =>
            corner(
                {
                    ...props,
                    icon: props.icon ?? drawn('arrow-up', floatLook(props, kit.value.config).iconVariant),
                    label: props.label ?? kit.value.t('backToTop'),
                },
                {
                    attrs: { ...attrs, onClick: attrs.onClick ? [attrs.onClick, top].flat() : top },
                    slots,
                    config: kit.value.config,
                    group: group?.value,
                    el: (el) => (root.value = el as HTMLElement | null),
                    stage: stage.value,
                    ring: props.progress ? down.value : null,
                },
            );
    },
});

/** Several float buttons in one corner, one above the other. */
export const FloatButtonGroup = defineComponent({
    name: 'NeuraFloatButtonGroup',
    inheritAttrs: false,
    props: {
        ...PLACE,
        /** What these buttons are, for screen readers. */
        label: text,
    },
    setup(props, { attrs, slots }) {
        const kit = useNeuraKit();
        const place = computed(() => floatPlace(props, kit.value.config));
        provide(GROUP, computed(() => place.value.position));

        return () =>
            h(
                'div',
                {
                    ...attrs,
                    class: ['nk-fab-group', attrs.class],
                    style: normalizeStyle([place.value.style, attrs.style as never]),
                    'data-slot': 'float-button-group',
                    'data-position': place.value.position,
                    'data-contained': props.contained ? '' : undefined,
                    ...(props.label ? { role: 'group', 'aria-label': props.label } : null),
                },
                slots.default?.(),
            );
    },
});

/* ------------------------------------------------------------------------------- the menu ---- */

const MENU: InjectionKey<ComputedRef<{ position: FloatPosition; direction: FloatDirection }>> = Symbol('neura-float-menu');

/** An action of a menu given as data. */
export interface FloatButtonMenuItem {
    label: string;
    icon?: Icon;
    /** A colour's name: `danger`. */
    color?: string;
    badge?: FloatBadge;
    disabled?: boolean;
    href?: string;
    target?: string;
    onSelect?: () => void;
}

/** An action of a float button's menu, with what it does: `@click` or `href`. */
export const FloatButtonItem = defineComponent({
    name: 'NeuraFloatButtonItem',
    inheritAttrs: false,
    props: {
        label: text,
        icon: ICON,
        /** A colour's name: `danger`. */
        color: text,
        badge: BADGE,
        disabled: { type: Boolean, default: false },
        href: text,
    },
    setup(props, { attrs, slots }) {
        const kit = useNeuraKit();
        const menu = inject(MENU, null);

        return () => {
            const position = menu?.value.position ?? floatPosition(null, kit.value.config);
            const upright = isUpright(menu?.value.direction ?? floatDirection(null, position));
            const tone = floatTone(props.color);
            const count = floatCount(props.badge);
            const words = slots.default?.();
            const name = props.label ?? textOf(words).trim();
            const link = !!props.href && !props.disabled;
            const icon = iconNode(props.icon ?? (upright ? undefined : EllipsisMiniIcon), slots.icon?.(), 'size-4 shrink-0', 'icon');
            const action = h(
                link ? 'a' : 'button',
                {
                    ...(link ? { href: props.href } : { type: 'button' }),
                    role: 'menuitem',
                    tabindex: '-1',
                    'data-tone': tone ? '' : undefined,
                    'aria-label': upright ? undefined : withCount(name, count),
                    ...attrs,
                    ...(link ? null : { target: undefined, rel: undefined }),
                    class: ['nk-fab-action', attrs.class],
                    ...(tone || attrs.style ? { style: normalizeStyle([tone ?? {}, attrs.style as never]) } : null),
                    'data-square': upright ? undefined : 'data-square',
                    ...(props.disabled ? { disabled: true, 'aria-disabled': 'true' } : null),
                },
                upright
                    ? [
                          icon,
                          h('span', { class: 'nk-fab-name' }, props.label ?? words),
                          count ? h('span', { class: 'nk-fab-tally' }, count) : count === '' ? h('span', { class: 'nk-fab-tally', 'data-dot': '', 'aria-hidden': 'true' }) : null,
                      ]
                    : [icon],
            );

            return upright ? action : h(Tooltip, { content: name, position: actionSide(position), offset: 8 }, { default: () => [action] });
        };
    },
});

/** A float button that opens on several actions. */
export const FloatButtonMenu = defineComponent({
    name: 'NeuraFloatButtonMenu',
    inheritAttrs: false,
    props: {
        /** What the menu is for: the button's name, and its words with `extended`. */
        label: text,
        /** The actions as data; or written inside, as <FloatButtonItem>. */
        items: { type: Array as PropType<FloatButtonMenuItem[]>, default: () => [] },
        /** The button's icon, closed (a plus) and open (a cross). */
        icon: ICON,
        openIcon: ICON,
        /** The label is written beside the icon. */
        extended: { type: Boolean, default: false },
        tooltip: text,
        /** `hover`: a mouse over the button opens it too. */
        trigger: { type: String as PropType<'click' | 'hover'>, default: 'click' },
        /** Where the actions go: up, down, left or right; away from the edge of the screen by default. */
        direction: text,
        ...PLACE,
        badge: BADGE,
        badgeColor: text,
        ...LOOK,
        /** Open or closed (v-model:open); left out, the menu keeps it. */
        open: { type: Boolean, default: undefined },
        defaultOpen: { type: Boolean, default: false },
    },
    emits: {
        'update:open': (_open: boolean) => true,
        /** An action given as data was chosen. */
        select: (_item: FloatButtonMenuItem) => true,
    },
    setup(props, { attrs, slots, emit }) {
        const kit = useNeuraKit();
        const group = inject(GROUP, null);
        const id = 'nk-fab-menu-' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
        const place = computed(() => floatPlace({ ...props, position: props.position ?? group?.value }, kit.value.config));
        const direction = computed(() => floatDirection(props.direction, place.value.position));
        provide(MENU, computed(() => ({ position: place.value.position, direction: direction.value })));

        const own = ref(props.open ?? props.defaultOpen);
        watch(() => props.open, (now) => {
            if (now !== undefined) own.value = now;
        });
        const root = ref<HTMLElement | null>(null);
        const list = ref<HTMLElement | null>(null);
        let trigger: HTMLElement | null = null;
        const menu = new FloatMenu({
            root: () => root.value,
            trigger: () => trigger,
            list: () => list.value,
            isOpen: () => own.value,
            turn: (open) => {
                own.value = open;
                emit('update:open', open);
                // A page that keeps it as it was has the last word.
                void nextTick(() => {
                    if (props.open !== undefined) own.value = props.open;
                });
            },
            next: (run) => void nextTick(run),
        });
        watch(() => [props.trigger, direction.value] as const, ([how, way]) => (menu.options = { hover: how === 'hover', upright: isUpright(way) }), { immediate: true });
        onMounted(() => menu.start());
        onBeforeUnmount(() => menu.stop());

        const Glyphs: FunctionalComponent = () => {
            const look = floatLook(props, kit.value.config);
            const glyph = (given: Icon | undefined, slot: string, name: 'plus' | 'x-mark') => iconNode(given ?? drawn(name, look.iconVariant), slots[slot]?.(), look.iconClass, 'icon');

            return h('span', { class: 'nk-fab-glyphs', 'aria-hidden': 'true' }, [glyph(props.icon, 'icon', 'plus'), glyph(props.openIcon, 'openIcon', 'x-mark')]);
        };

        return () => {
            const look = floatLook(props, kit.value.config);
            const upright = isUpright(direction.value);
            const count = floatCount(props.badge);
            const name = props.label ?? kit.value.t('floatMenu');

            return h(
                'div',
                {
                    ...attrs,
                    ref: root,
                    class: ['nk-fab nk-fab-menu', attrs.class],
                    style: normalizeStyle([place.value.style, attrs.style as never]),
                    'data-open': own.value ? '' : undefined,
                    'data-slot': 'float-button-menu',
                    'data-position': place.value.position,
                    'data-direction': direction.value,
                    'data-size': look.size,
                    'data-contained': props.contained ? '' : undefined,
                    onPointerenter: [attrs.onPointerenter, (event: PointerEvent) => menu.enter(event)].filter(Boolean),
                    onPointerleave: [attrs.onPointerleave, (event: PointerEvent) => menu.leave(event)].filter(Boolean),
                    onPointerdown: [attrs.onPointerdown, (event: PointerEvent) => menu.down(event)].filter(Boolean),
                    onKeydown: [attrs.onKeydown, (event: KeyboardEvent) => menu.key(event)].filter(Boolean),
                },
                [
                    face({
                        look,
                        count,
                        badgeColor: props.badgeColor,
                        hint: props.tooltip,
                        side: place.value.side,
                        button: {
                            ref: (el: unknown) => (trigger = ((el as { $el?: HTMLElement } | null)?.$el ?? null)),
                            onClick: (event: MouseEvent) => menu.press(event),
                            'aria-expanded': own.value ? 'true' : 'false',
                            'aria-controls': id,
                            'aria-haspopup': 'menu',
                            'aria-label': withCount(name, count),
                            ...(props.extended ? null : { 'data-square': '' }),
                        },
                        inside: { default: () => [h(Glyphs), ...(props.extended ? [h('span', name)] : [])] },
                    }),
                    h(
                        'div',
                        {
                            ref: list,
                            id,
                            class: 'nk-fab-list',
                            role: 'menu',
                            'aria-label': name,
                            'aria-orientation': upright ? 'vertical' : 'horizontal',
                            style: { '--nk-fab-radius': look.radius },
                            onClick: (event: MouseEvent) => menu.picked(event),
                        },
                        [
                            props.items.map(({ onSelect, ...item }, index) =>
                                h(FloatButtonItem, {
                                    key: index,
                                    ...item,
                                    onClick: () => {
                                        onSelect?.();
                                        emit('select', props.items[index]);
                                    },
                                }),
                            ),
                            slots.default?.(),
                        ],
                    ),
                ],
            );
        };
    },
});
