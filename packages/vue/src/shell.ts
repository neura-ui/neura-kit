import {
    computed,
    defineComponent,
    getCurrentInstance,
    h,
    inject,
    normalizeStyle,
    onBeforeUnmount,
    onMounted,
    provide,
    readonly,
    ref,
    shallowRef,
    ssrContextKey,
    watch,
    type ComputedRef,
    type InjectionKey,
    type PropType,
    type Ref,
    type ShallowRef,
    type VNode,
} from 'vue';
import {
    LAYOUT_AT_REST,
    LAYOUT_BAR_CLASS,
    LAYOUT_BAR_TOGGLE_CLASS,
    LAYOUT_HEADER_ACTIONS_CLASS,
    LAYOUT_HEADER_BRAND_CLASS,
    LAYOUT_HEADER_FOLD_CLASS,
    LAYOUT_HEADER_TOGGLE_CLASS,
    LAYOUT_MAIN_CLASS,
    LAYOUT_OVERLAY_CLASSES,
    LAYOUT_OVERLAY_FADE,
    SIDEBAR_BRAND_TOGGLE_CLASS,
    SIDEBAR_CLASS,
    SIDEBAR_HEADER_CLASS,
    SIDEBAR_SPACER_CLASS,
    SIDEBAR_TOGGLE_CLASS,
    SIDEBAR_TOGGLE_MOBILE_CLASS,
    SidebarEdge,
    applyLayoutAttributes,
    coarsePointer,
    createLayoutModel,
    dismissOnEscape,
    layoutAccentStyle,
    layoutClass,
    layoutHeaderBodyClass,
    layoutHeaderClass,
    layoutHeaderContainerClass,
    layoutRuntimeScript,
    layoutVariant,
    scrollToActiveWhenMarked,
    sidebarBrandClass,
    sidebarClick,
    sidebarContentClass,
    sidebarEdge,
    sidebarExpanded,
    sidebarFold,
    sidebarWidthScript,
    type LayoutModel,
    type LayoutState,
} from '../../shared/src/layout';
import { BARS_3_MICRO_PATH } from '../../shared/src/icons';
import { OutlineIcon } from './icons';
import { transitionClasses, usePresence } from './presence';
import { useNeuraKit } from './provider';
import { cx, isBlank, orProp } from './utils';

/**
 * The app shell (packages/laravel/resources/views/neura/layout, packages/laravel/resources/views/neura/sidebar): a grid with a
 * sidebar that folds to a rail on a desktop, is folded on a tablet and is a drawer on a
 * phone, a header and the main pane. The folded sidebar is remembered under the key Blade's
 * pages use, and the script Blade writes after the layout is written too, so a page served
 * from the server shows the remembered sidebar from its first paint.
 */

type Attributes = Record<string, unknown>;

interface Shell {
    model: LayoutModel;
    state: ShallowRef<LayoutState>;
    /** `collapsable` as the layout was given it: the sidebar's default when given (Blade's @aware). */
    collapsable: ComputedRef<boolean | undefined>;
}

const SHELL: InjectionKey<Shell> = Symbol('neura-shell');

/** The layout's state (read-only) and its two actions, for an app's own controls; null outside a layout. */
export function useLayout(): { state: Readonly<Ref<LayoutState>>; toggle: () => void; closeSidebar: () => void } | null {
    const shell = inject(SHELL, null);
    if (!shell) return null;

    return { state: readonly(shell.state) as Readonly<Ref<LayoutState>>, toggle: () => shell.model.toggle(), closeSidebar: () => shell.model.closeSidebar() };
}

const given = (nodes: VNode[] | undefined | string | null) => (typeof nodes === 'string' ? nodes.trim() !== '' : !!nodes && !isBlank(nodes));

export const Layout = defineComponent({
    name: 'NeuraLayout',
    inheritAttrs: false,
    props: {
        /** with-sidebar-only (also sidebar, and any unknown name), with-sidebar-header (also full), without-sidebar. */
        variant: { type: String, default: undefined },
        /** The sidebar folds to a rail (data-collapsed). */
        collapsable: { type: Boolean, default: undefined },
        /** default, contrast, muted or accent. */
        theme: { type: String, default: undefined },
        /** The surface the accent theme tints: blue, indigo, purple, rose, red, orange, green, teal or cyan. */
        accentColor: { type: String as PropType<string | null>, default: undefined },
    },
    setup(props, { attrs, slots }) {
        const kind = computed(() => layoutVariant(props.variant));
        const drawer = computed(() => kind.value !== 'without-sidebar');
        const folds = computed(() => drawer.value && !!props.collapsable);
        const model = createLayoutModel({ folds: folds.value });
        const state = shallowRef<LayoutState>(LAYOUT_AT_REST);
        const root = ref<HTMLElement | null>(null);
        const overlay = ref<HTMLElement | null>(null);
        // On the server, and while hydrating what it sent: the runtime script is for a page
        // read from the server, before Vue runs. A script Vue drew itself would run.
        // (renderToString gives the app its context; a hydrating component starts on its element.)
        const served = ref(inject(ssrContextKey, null) !== null || !!getCurrentInstance()?.vnode.el);

        let stop: (() => void) | null = null;
        let off: (() => void) | null = null;
        let deaf: (() => void) | null = null;
        const follow = (on: boolean) => {
            stop?.();
            off?.();
            deaf?.();
            stop = off = deaf = null;
            if (!on) return;
            off = model.subscribe((next) => (state.value = next));
            stop = model.start();
            if (root.value) deaf = dismissOnEscape(root.value, model);
            state.value = model.state;
        };
        // The state's attributes are the shell's to write, not Vue's: the server's script may
        // have written them before Vue hydrates, and a phone may unwrite what it wrote.
        const apply = () => {
            if (root.value) applyLayoutAttributes(root.value, drawer.value ? state.value : null, folds.value);
        };
        onMounted(() => {
            follow(drawer.value);
            apply();
            served.value = false;
        });
        watch(folds, (next) => model.setFolds(next));
        watch(drawer, follow);
        watch([state, drawer, folds], apply, { flush: 'post' });
        onBeforeUnmount(() => follow(false));

        provide(SHELL, { model, state, collapsable: computed(() => props.collapsable) });
        const presence = usePresence(() => drawer.value && state.value.isMobile && state.value.sidebarOpen, overlay);

        return () => {
            const style = normalizeStyle([layoutAccentStyle(props.accentColor), attrs.style as never]);
            const own: Record<string, unknown> = { ...attrs, ref: root, class: layoutClass(kind.value, props.theme, attrs.class as string | undefined), 'data-collapsable': folds.value ? 'true' : undefined, 'data-slot': 'layout' };
            // No key at all without a style: the server writes style="" for one left undefined.
            delete own.style;
            if (style && Object.keys(style).length) own.style = style;

            return [
                h(
                    'div',
                    own,
                    [
                        kind.value === 'with-sidebar-only'
                            ? h('div', { class: LAYOUT_BAR_CLASS, 'data-slot': 'layout-bar' }, [h('div', { class: LAYOUT_BAR_TOGGLE_CLASS }, [h(SidebarToggle, { mobile: true })])])
                            : null,
                        slots.default?.(),
                        drawer.value
                            ? h('div', {
                                  ref: overlay,
                                  style: presence.mounted.value ? undefined : { display: 'none' },
                                  class: cx(transitionClasses(presence.stage.value, LAYOUT_OVERLAY_FADE), LAYOUT_OVERLAY_CLASSES[kind.value as 'with-sidebar-only']),
                                  onClick: () => model.closeSidebar(),
                              })
                            : null,
                    ],
                ),
                served.value ? h('script', { innerHTML: layoutRuntimeScript(!!props.collapsable) }) : null,
            ];
        };
    },
});

export const LayoutHeader = defineComponent({
    name: 'NeuraLayoutHeader',
    inheritAttrs: false,
    props: {
        sticky: { type: Boolean, default: true },
        /** Text, or the `brand` slot. */
        brand: { type: String, default: undefined },
        /** The brand box's attributes (Blade's <x-slot:brand class="…">). */
        brandProps: { type: Object as PropType<Attributes>, default: undefined },
        /** Text, or the `actions` slot. */
        actions: { type: String, default: undefined },
        actionsProps: { type: Object as PropType<Attributes>, default: undefined },
        /** The sidebar's toggle: the drawer's on a phone, the fold's elsewhere when the sidebar has no brand row. */
        withSidebarToggle: { type: Boolean, default: true },
        /** The row's width: xs … 9xl, or full. */
        size: { type: String, default: 'full' },
        centered: { type: Boolean, default: true },
        direction: { type: String, default: 'horizontal' },
    },
    setup(props, { attrs, slots }) {
        const box = (slot: 'brand' | 'actions', classes: string, extra: Attributes | undefined) => {
            const content = orProp(slots[slot]?.(), props[slot]);
            if (!given(content as VNode[] | string | undefined)) return null;
            const { class: own, ...rest } = extra ?? {};

            return h('div', { 'data-slot': `header-${slot}`, ...rest, class: cx(classes, own as string | undefined) }, content as VNode[] | string);
        };

        return () =>
            h('div', { ...attrs, class: cx(layoutHeaderClass(props.sticky), attrs.class as string | undefined), 'data-slot': 'header' }, [
                h('div', { class: layoutHeaderContainerClass(props.size, props.centered) }, [
                    props.withSidebarToggle ? h('div', { class: LAYOUT_HEADER_TOGGLE_CLASS }, [h(SidebarToggle, { mobile: true })]) : null,
                    props.withSidebarToggle ? h('div', { class: LAYOUT_HEADER_FOLD_CLASS }, [h(SidebarToggle)]) : null,
                    box('brand', LAYOUT_HEADER_BRAND_CLASS, props.brandProps),
                    h('div', { class: layoutHeaderBodyClass(props.direction) }, slots.default?.()),
                    box('actions', LAYOUT_HEADER_ACTIONS_CLASS, props.actionsProps),
                ]),
            ]);
    },
});

export const LayoutMain = defineComponent({
    name: 'NeuraLayoutMain',
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
        return () => h('div', { ...attrs, class: cx(LAYOUT_MAIN_CLASS, attrs.class as string | undefined), 'data-slot': 'main' }, slots.default?.());
    },
});

/** The edge of a `resizable` sidebar (sidebar/resizer.blade.php): a double click brings its first width back. */
const SidebarResizer = defineComponent({
    name: 'NeuraSidebarResizer',
    props: {
        width: { type: Number, required: true },
        min: { type: Number, required: true },
        max: { type: Number, required: true },
    },
    setup(props) {
        const kit = useNeuraKit();
        const shell = inject(SHELL, null);
        const handle = ref<HTMLElement | null>(null);
        const size = ref(props.width);
        // As the layout's own: for a page read from the server, before Vue runs.
        const served = ref(inject(ssrContextKey, null) !== null || !!getCurrentInstance()?.vnode.el);
        const edge = new SidebarEdge({ handle: () => handle.value!, layout: () => sidebarFold(shell?.model ?? null), sized: (width) => (size.value = width) }, { ...props });
        onMounted(() => {
            edge.start();
            served.value = false;
        });
        watch(() => ({ ...props }), (options) => {
            edge.options = options;
            edge.start();
        });
        onBeforeUnmount(() => edge.stop());

        return () => [
            h('div', {
                ref: handle,
                class: 'nk-sidebar-resizer',
                'data-slot': 'sidebar-resizer',
                role: 'separator',
                tabindex: '0',
                'aria-orientation': 'vertical',
                'aria-label': kit.value.t('resizeSidebar'),
                'aria-valuemin': props.min,
                'aria-valuemax': props.max,
                'aria-valuenow': size.value,
                onPointerdown: (event: PointerEvent) => edge.grab(event),
                onDblclick: () => edge.reset(),
                onKeydown: (event: KeyboardEvent) => edge.key(event),
            }),
            served.value ? h('script', { innerHTML: sidebarWidthScript(props) }) : null,
        ];
    },
});

export const Sidebar = defineComponent({
    name: 'NeuraSidebar',
    inheritAttrs: false,
    props: {
        /** The brand row stays in place; off, it scrolls away with the menu. */
        stickyHeader: { type: Boolean, default: true },
        scrollable: { type: Boolean, default: true },
        /** Folds with the layout; by default as the layout was given it, else yes. */
        collapsable: { type: Boolean, default: undefined },
        /** Text, or the `brand` slot. */
        brand: { type: String, default: undefined },
        /** Brings the active link into view once it is there. */
        scrollToActive: { type: Boolean, default: false },
        /** Its edge is dragged, or moved with the arrows; the visitor's width is remembered. */
        resizable: { type: Boolean, default: false },
        /** With `resizable`, in pixels: the width it starts at (256), and the least (200) and most (420) it can have. */
        width: { type: Number, default: undefined },
        minWidth: { type: Number, default: undefined },
        maxWidth: { type: Number, default: undefined },
    },
    setup(props, { attrs, slots }) {
        const shell = inject(SHELL, null);
        const folds = computed(() => props.collapsable ?? shell?.collapsable.value ?? true);
        const root = ref<HTMLElement | null>(null);
        let unwatch: (() => void) | null = null;
        // The view's listener, on the element itself: a click in a teleport is not the sidebar's.
        const click = (event: MouseEvent) => sidebarClick(event.target, shell?.model ?? null, { collapsable: folds.value, coarse: coarsePointer() });
        onMounted(() => {
            root.value?.addEventListener('click', click);
            if (props.scrollToActive && root.value) unwatch = scrollToActiveWhenMarked(root.value);
        });
        onBeforeUnmount(() => {
            root.value?.removeEventListener('click', click);
            unwatch?.();
        });

        return () => {
            const brand = orProp(slots.brand?.(), props.brand);
            const row = given(brand as VNode[] | string | undefined) ? h(SidebarBrand, { collapsable: folds.value }, () => brand) : null;

            return h('div', { ...attrs, ref: root, class: cx(SIDEBAR_CLASS, attrs.class as string | undefined), 'data-slot': 'sidebar' }, [
                props.stickyHeader ? row : null,
                h('div', { class: sidebarContentClass(props.scrollable), 'data-slot': 'sidebar-content' }, [props.stickyHeader ? null : row, slots.default?.()]),
                props.resizable ? h(SidebarResizer, sidebarEdge(props.width, props.minWidth, props.maxWidth)) : null,
            ]);
        };
    },
});

export const SidebarBrand = defineComponent({
    name: 'NeuraSidebarBrand',
    inheritAttrs: false,
    props: {
        /** The toggle in the row, which takes the mark's place in the rail on hover. */
        collapsable: { type: Boolean, default: true },
    },
    setup(props, { attrs, slots }) {
        return () =>
            h('div', { ...attrs, class: cx(SIDEBAR_HEADER_CLASS, attrs.class as string | undefined), 'data-slot': 'sidebar-header' }, [
                h('div', { class: sidebarBrandClass(props.collapsable), 'data-slot': 'sidebar-brand' }, slots.default?.()),
                props.collapsable ? h(SidebarToggle, { class: SIDEBAR_BRAND_TOGGLE_CLASS }) : null,
            ]);
    },
});

export const SidebarToggle = defineComponent({
    name: 'NeuraSidebarToggle',
    inheritAttrs: false,
    props: {
        /** The phone's drawer button: three bars. */
        mobile: { type: Boolean, default: false },
        /** Taken and unused, as in the view. */
        tooltip: { type: String, default: undefined },
    },
    setup(props, { attrs }) {
        const kit = useNeuraKit();
        const shell = inject(SHELL, null);
        const toggle = () => shell?.model.toggle();

        return () => {
            const { class: own, onClick, ...rest } = attrs;

            return h(
                'button',
                {
                    type: 'button',
                    'aria-label': kit.value.t('toggleSidebar', undefined, 'Toggle sidebar'),
                    'aria-expanded': sidebarExpanded(shell?.state.value),
                    ...rest,
                    class: cx(props.mobile ? SIDEBAR_TOGGLE_MOBILE_CLASS : SIDEBAR_TOGGLE_CLASS, own as string | undefined),
                    'data-slot': 'sidebar-toggle',
                    onClick: onClick ? [toggle, onClick] : toggle,
                },
                [
                    props.mobile
                        ? h('svg', { 'data-slot': 'icon', class: 'size-4', fill: 'currentColor', xmlns: 'http://www.w3.org/2000/svg', width: '16', height: '16', viewBox: '0 0 16 16' }, [
                              h('path', { 'fill-rule': 'evenodd', 'clip-rule': 'evenodd', d: BARS_3_MICRO_PATH }),
                          ])
                        : h(OutlineIcon, { name: 'code-bracket-square', 'data-slot': 'icon', 'aria-hidden': undefined, class: 'size-6' }),
                ],
            );
        };
    },
});

/** Room that pushes what follows to the sidebar's foot. */
export const SidebarPush = defineComponent({
    name: 'NeuraSidebarPush',
    inheritAttrs: false,
    setup(_, { attrs }) {
        return () => h('div', { ...attrs, class: cx(SIDEBAR_SPACER_CLASS, attrs.class as string | undefined), 'data-slot': 'sidebar-spacer' });
    },
});
