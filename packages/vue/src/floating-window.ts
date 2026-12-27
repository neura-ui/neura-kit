import {
    computed,
    defineComponent,
    h,
    inject,
    markRaw,
    onBeforeUnmount,
    provide,
    ref,
    shallowRef,
    watch,
    type Component,
    type ComputedRef,
    type InjectionKey,
    type PropType,
    type VNode,
} from 'vue';
import {
    NativeWindow,
    WINDOW_EDGES,
    WINDOW_MOTION,
    createWindowManager,
    windowBodyClass,
    windowClass,
    windowFooterClass,
    windowSettings,
    type FloatingWindowAttributes,
    type FloatingWindowOptions,
    type WindowApi,
    type WindowEntry,
    type WindowManager,
    type WindowPlacement,
} from '../../shared/src/floating-window';
import { Button } from './button';
import { iconNode, type Icon } from './icon';
import { ArrowsMiniIcon, XMarkIcon } from './icons';
import { useLayer } from './modal';
import { transitionClasses, usePresence } from './presence';
import { useNeuraKit } from './provider';
import { isBlank } from './utils';

/**
 * <neura::floating-window> in Vue: a window over the page, which stays usable behind it. It is
 * moved by its bar and resized by its edges, and several can be open.
 *
 *     <FloatingWindow v-model:open="open" title="Notes">…</FloatingWindow>
 *
 * And opened from code, from anywhere (<neura::floating-window-manager>):
 *
 *     <FloatingWindowManagerProvider :components="{ note: NoteWindow }"><App /></FloatingWindowManagerProvider>
 *     const windows = useFloatingWindowManager();
 *     windows.open('note', { id: 12 }, { width: 420, placement: 'bottom-left' });
 */

export type { FloatingWindowAttributes, FloatingWindowOptions, WindowPlacement };

const FloatingWindowKey: InjectionKey<{ close(): void }> = Symbol('neura-kit-floating-window');

/** In a window's content: `close()`, for the window it is in. */
export function useFloatingWindow(): { close(): void } {
    const context = inject(FloatingWindowKey, null);
    if (!context) throw new Error('useFloatingWindow() needs a floating window around it.');

    return context;
}

const length = [Number, String] as PropType<number | string>;
/** A flag the config or the default answers for when it is not given. */
const flag = { type: Boolean as PropType<boolean | undefined>, default: undefined };

const optionProps = {
    /** Pixels, or a CSS length in px, rem, vw, vh or %: 480 by default. */
    width: { type: length, default: undefined },
    /** 600 by default. */
    height: { type: length, default: undefined },
    /** It gets no smaller: 280 by 200 by default. */
    minWidth: { type: length, default: undefined },
    minHeight: { type: length, default: undefined },
    /** bottom-right (the default), bottom-left, top-right, top-left or center. */
    placement: { type: String as PropType<WindowPlacement | (string & {})>, default: undefined },
    draggable: flag,
    resizable: flag,
    /** It can fill the screen, by its button or a double press on its bar. */
    expandable: flag,
    closeOnEscape: flag,
};

/** Whether a slot draws something. */
const shows = (nodes: VNode[] | undefined): boolean => Boolean(nodes && !isBlank(nodes));

/** The window itself: its element, with the engine that runs it. */
const Surface = defineComponent({
    name: 'NeuraFloatingWindowSurface',
    inheritAttrs: false,
    props: {
        open: { type: Boolean, required: true },
        options: { type: Object as PropType<FloatingWindowOptions>, required: true },
        /** Asked for again: it comes to the front. */
        asked: { type: Number, default: 0 },
        /** Closed, what it holds stays on the page, hidden. */
        kept: { type: Boolean, default: false },
        /** Open when the page comes: the focus stays where it is. */
        quiet: { type: Boolean, default: false },
    },
    emits: { close: () => true, front: () => true, gone: () => true },
    setup(props, { attrs, slots, emit }) {
        const kit = useNeuraKit();
        const el = shallowRef<HTMLElement | null>(null);
        // One opened from code comes in; one written on the page and open is there.
        const presence = usePresence(() => props.open, el, !props.quiet);
        const settings = computed(() => windowSettings(props.options, kit.value.config));
        // Held in a ref: what opens it waits for it.
        const engine = shallowRef<NativeWindow | null>(null);
        let first = true;

        const leave = () => {
            engine.value?.destroy();
            engine.value = null;
        };
        // Its element comes and goes with it, unless it is kept.
        watch(
            el,
            (now) => {
                leave();
                if (!now) return;
                engine.value = new NativeWindow(now, settings.value, (event) => {
                    if (event === 'close') emit('close');
                    else if (event === 'front') emit('front');
                });
            },
            { flush: 'post' },
        );
        watch(settings, (now) => engine.value?.setOptions(now), { flush: 'post' });
        watch(
            [() => props.open, presence.mounted, engine, () => props.asked] as const,
            ([open, mounted, engine]) => {
                if (open && mounted) engine?.open({ focus: !(props.quiet && first) });
                else if (!open) engine?.close();
                if (engine || !open) first = false;
            },
            { flush: 'post', immediate: true },
        );
        watch(
            [() => props.open, presence.stage],
            ([open, stage]) => {
                if (!open && stage === 'hidden') emit('gone');
            },
            { flush: 'post' },
        );
        onBeforeUnmount(leave);
        provide(FloatingWindowKey, { close: () => emit('close') });

        return () => {
            const mounted = presence.mounted.value;
            if (!mounted && !props.kept) return null;

            return h(
                'div',
                {
                    role: 'dialog',
                    'aria-modal': 'false',
                    tabindex: '-1',
                    'data-slot': 'floating-window',
                    ...attrs,
                    ref: el,
                    class: [windowClass(kit.value.config), transitionClasses(presence.stage.value, WINDOW_MOTION), attrs.class],
                    style: mounted ? attrs.style : [attrs.style, { display: 'none' }],
                },
                [
                    h('div', { class: 'nk-window-frame' }, slots.default?.()),
                    ...(settings.value.resizable ? WINDOW_EDGES.map((edge) => h('span', { key: edge, class: 'nk-window-edge', 'data-window-edge': edge, 'aria-hidden': 'true' })) : []),
                ],
            );
        };
    },
});

/** The bar: what moves the window, with a pointer, or with the arrows when it has the focus. */
export const FloatingWindowHeader = defineComponent({
    name: 'NeuraFloatingWindowHeader',
    props: {
        /** What names the window, or the `title` slot; the default slot comes after it, or is the title without it. */
        title: { type: String, default: undefined },
        /** Or the `icon` slot. */
        icon: { type: [Object, Function, String] as PropType<Icon>, default: undefined },
        /** The button that fills the screen with the window. */
        expandable: { type: Boolean, default: true },
        /** The close button: it closes the window the header is in. */
        closeable: { type: Boolean, default: true },
    },
    setup(props, { slots }) {
        const kit = useNeuraKit();

        return () => {
            const { t } = kit.value;
            const titled = props.title !== undefined || Boolean(slots.title);
            const icon = iconNode(props.icon, slots.icon?.(), '', 'icon');
            const actions = slots.actions?.();

            return h('div', { class: 'nk-window-bar', 'data-window-bar': '', role: 'group', tabindex: '0', 'aria-label': t('windowBar', {}, 'Window: the arrows move it, with Shift they resize it') }, [
                icon ? h('span', { class: 'nk-window-icon' }, [icon]) : null,
                h('div', { class: 'nk-window-title' }, [
                    h('span', { class: 'nk-window-name', 'data-window-title': '' }, titled ? (slots.title?.() ?? props.title) : slots.default?.()),
                    titled ? slots.default?.() : null,
                ]),
                shows(actions) ? h('div', { class: 'nk-window-actions' }, actions) : null,
                shows(actions) && (props.expandable || props.closeable) ? h('span', { class: 'nk-window-divider', 'aria-hidden': 'true' }) : null,
                props.expandable ? h(Button, { icon: h(ArrowsMiniIcon, { to: 'out' }), variant: 'ghost', size: 'sm', 'data-window-expand': 'on', 'aria-label': t('windowExpand', {}, 'Fill the screen') }) : null,
                props.expandable ? h(Button, { icon: h(ArrowsMiniIcon, { to: 'in' }), variant: 'ghost', size: 'sm', 'data-window-expand': 'off', 'aria-label': t('windowRestore', {}, 'Back to its size') }) : null,
                props.closeable ? h(Button, { icon: XMarkIcon, variant: 'ghost', size: 'sm', 'data-window-close': '', 'aria-label': t('close', {}, 'Close') }) : null,
            ]);
        };
    },
});

export const FloatingWindowBody = defineComponent({
    name: 'NeuraFloatingWindowBody',
    props: { padding: { type: Boolean, default: true } },
    setup(props, { slots }) {
        return () => h('div', { class: windowBodyClass(props.padding) }, slots.default?.());
    },
});

export const FloatingWindowFooter = defineComponent({
    name: 'NeuraFloatingWindowFooter',
    props: { align: { type: String as PropType<'left' | 'center' | 'right' | 'between'>, default: 'right' } },
    setup(props, { slots }) {
        return () => h('div', { class: windowFooterClass(props.align) }, slots.default?.());
    },
});

/**
 * With a `title` (or its slot) the window draws its bar, its body and its footer (the `icon`,
 * `actions` and `footer` slots); without one, its default slot holds the parts.
 */
export const FloatingWindow = defineComponent({
    name: 'NeuraFloatingWindow',
    inheritAttrs: false,
    props: {
        open: { type: Boolean, default: false },
        title: { type: String, default: undefined },
        icon: { type: [Object, Function, String] as PropType<Icon>, default: undefined },
        /** The close button. */
        closeable: { type: Boolean, default: true },
        /** Around the content. */
        padding: { type: Boolean, default: true },
        /** Render in place instead of into document.body. */
        inline: { type: Boolean, default: false },
        ...optionProps,
    },
    /** Asked to close, its button or Escape: `update:open` with false, then `close`. */
    emits: { 'update:open': (open: boolean) => typeof open === 'boolean', close: () => true },
    setup(props, { attrs, slots, emit }) {
        const layer = useLayer();
        const close = () => {
            emit('update:open', false);
            emit('close');
        };

        return () => {
            const { width, height, minWidth, minHeight, placement, draggable, resizable, expandable, closeOnEscape } = props;
            const content = () =>
                props.title !== undefined || slots.title
                    ? [
                          h(FloatingWindowHeader, { title: props.title, icon: props.icon, expandable: expandable !== false, closeable: props.closeable }, { ...(slots.title && { title: slots.title }), ...(slots.icon && { icon: slots.icon }), ...(slots.actions && { actions: slots.actions }) }),
                          h(FloatingWindowBody, { padding: props.padding }, () => slots.default?.()),
                          shows(slots.footer?.()) ? h(FloatingWindowFooter, null, () => slots.footer?.()) : null,
                      ]
                    : slots.default?.();

            return layer(props.inline, () =>
                h(Surface, { ...attrs, open: props.open, options: { width, height, minWidth, minHeight, placement, draggable, resizable, expandable, closeOnEscape }, quiet: true, onClose: close }, { default: content }),
            );
        };
    },
});

/* ------------------------------------------------------------------ opened from code */

type Engine = WindowManager<Component>;

export interface FloatingWindowManagerApi extends WindowApi<Component> {
    /** What is open, from the back to the front. */
    ids: ComputedRef<string[]>;
    /** The one in front. */
    active: ComputedRef<string | null>;
}

const ManagerKey: InjectionKey<FloatingWindowManagerApi> = Symbol('neura-kit-floating-window-manager');

/** Opens and closes the windows of the <FloatingWindowManagerProvider> above, and says what is open. */
export function useFloatingWindowManager(): FloatingWindowManagerApi {
    const api = inject(ManagerKey, null);
    if (!api) throw new Error('useFloatingWindowManager() needs a <FloatingWindowManagerProvider> above it.');

    return api;
}

/** The windows opened from code: useFloatingWindowManager() below it opens them. */
export const FloatingWindowManagerProvider = defineComponent({
    name: 'NeuraFloatingWindowManagerProvider',
    props: {
        /** The components open() finds by name. */
        components: { type: Object as PropType<Record<string, Component>>, default: undefined },
    },
    setup(props, { slots }) {
        const drawn = ref(0);
        const engine: Engine = markRaw(
            createWindowManager<Component>({
                find: (name) => (props.components && Object.prototype.hasOwnProperty.call(props.components, name) ? props.components[name] : undefined),
                notify: () => void drawn.value++,
            }),
        );
        const opened = shallowRef(engine.opened());
        onBeforeUnmount(
            engine.subscribe(() => {
                opened.value = engine.opened();
            }),
        );
        provide(ManagerKey, { ...engine.api, ids: computed(() => opened.value.ids), active: computed(() => opened.value.active) });
        const entries = computed((): WindowEntry<Component>[] => (void drawn.value, engine.entries()));

        return () => [
            slots.default?.(),
            h(
                'div',
                { class: 'contents', 'data-floating-window-manager': '' },
                entries.value.map((entry) =>
                    h(
                        Surface,
                        {
                            key: entry.key,
                            open: entry.open,
                            options: entry.attributes,
                            asked: entry.asked,
                            kept: entry.attributes.destroyOnClose === false,
                            'data-window-id': entry.id,
                            onClose: () => engine.api.close(entry.id),
                            onFront: () => engine.front(entry.id),
                            onGone: () => engine.gone(entry.key),
                        },
                        () => h(entry.component, entry.props),
                    ),
                ),
            ),
        ];
    },
});
