import {
    computed,
    defineComponent,
    h,
    inject,
    markRaw,
    nextTick,
    onBeforeUnmount,
    onMounted,
    onUpdated,
    provide,
    ref,
    shallowRef,
    useId,
    watch,
    type Component,
    type ComputedRef,
    type InjectionKey,
    type PropType,
} from 'vue';
import {
    MODAL_MANAGER_BACKDROP_CLASS,
    MODAL_MANAGER_CENTRE_CLASS,
    MODAL_MANAGER_CLASS,
    MODAL_MANAGER_DIALOG_CLASS,
    MODAL_MANAGER_FADE,
    MODAL_MANAGER_LOADING_CLASS,
    MODAL_MANAGER_STEP,
    MODAL_MANAGER_ZOOM,
    SIDEOVER_FADE,
    SIDEOVER_HEADER_CLASS,
    SIDEOVER_HOLD,
    SIDEOVER_MANAGER_BACKDROP_CLASS,
    SIDEOVER_MANAGER_CLASS,
    SIDEOVER_SLIDE,
    createOverlayManager,
    modalManagerLoaderClass,
    modalManagerPanel,
    overlayDefaults,
    sideoverBodyClass,
    sideoverFooterClass,
    sideoverManagerPanel,
    type CloseOptions,
    type ModalAttributes,
    type OverlayApi,
    type OverlayAttributes,
    type OverlayEntry,
    type OverlayKind,
    type OverlayManager,
    type SideoverAttributes,
} from '../../shared/src/overlay-manager';
import { xShow } from '../../shared/src/presence';
import { Button } from './button';
import { XMarkIcon } from './icons';
import { ModalKey } from './modal';
import { transitionClasses, usePresence } from './presence';
import { useNeuraKit } from './provider';
import { Spinner } from './spinner';
import { cx, safeId } from './utils';

/**
 * <neura::modal-manager> and <neura::sideover-manager> in Vue, with <neura::sideover>'s
 * header, body and footer: modals and sideovers opened from code, one over another.
 *
 *     <ModalManagerProvider :components="{ invoice: InvoiceModal }"><App /></ModalManagerProvider>
 *     const modals = useModalManager();
 *     modals.open('invoice', { id: 12 }, { maxWidth: '2xl' });
 *
 * Same markup, classes and motion as packages/laravel/resources/views/neura/{modal-manager,sideover-manager};
 * what Livewire holds on the server is held here (shared/src/overlay-manager.ts). The manager
 * draws its markup in place, after its slot. A defineAsyncComponent() is waited for, behind
 * the modal manager's spinner.
 */

export type { CloseOptions, ModalAttributes, SideoverAttributes };

interface ManagerApi<A extends OverlayAttributes> extends OverlayApi<Component, A> {
    /** What is open, from the first to the one in front. */
    ids: ComputedRef<string[]>;
    /** The one in front. */
    active: ComputedRef<string | null>;
}

export type ModalManagerApi = ManagerApi<ModalAttributes>;
export type SideoverManagerApi = ManagerApi<SideoverAttributes>;

type Engine<A extends OverlayAttributes> = OverlayManager<Component, A>;

const ModalManagerKey: InjectionKey<ModalManagerApi> = Symbol('neura-kit-modal-manager');
const SideoverManagerKey: InjectionKey<SideoverManagerApi> = Symbol('neura-kit-sideover-manager');
const SideoverKey: InjectionKey<{ close(): void }> = Symbol('neura-kit-sideover');

function useManager<A extends OverlayAttributes>(key: InjectionKey<ManagerApi<A>>, missing: string): ManagerApi<A> {
    const api = inject(key, null);
    if (!api) throw new Error(missing);

    return api;
}

/** Opens and closes the modals of the <ModalManagerProvider> above, and says what is open. */
export const useModalManager = (): ModalManagerApi => useManager(ModalManagerKey, 'useModalManager() needs a <ModalManagerProvider> above it.');

/** Opens and closes the sideovers of the <SideoverManagerProvider> above, and says what is open. */
export const useSideoverManager = (): SideoverManagerApi => useManager(SideoverManagerKey, 'useSideoverManager() needs a <SideoverManagerProvider> above it.');

const hidden = (shown: boolean) => (shown ? undefined : { display: 'none' });

/** The engine, what draws it again (`drawn` counts), and the app's side of it. */
function useEngine<A extends OverlayAttributes>(kind: OverlayKind, components: () => Record<string, Component> | undefined) {
    const kit = useNeuraKit();
    const drawn = ref(0);
    const engine: Engine<A> = createOverlayManager<Component, A>({
        kind,
        find: (name) => {
            const known = components() ?? {};
            return Object.prototype.hasOwnProperty.call(known, name) ? known[name] : undefined;
        },
        defaults: () => overlayDefaults(kind, kit.value.config),
        notify: () => void drawn.value++,
    });
    const opened = shallowRef(engine.opened());
    const off = engine.subscribe(() => {
        opened.value = engine.opened();
    });
    onBeforeUnmount(off);
    const api: ManagerApi<A> = { ...engine.api, ids: computed(() => opened.value.ids), active: computed(() => opened.value.active) };

    return { engine: markRaw(engine), drawn, api };
}

/** The manager's root: it takes the engine to the page, and says when it has drawn. */
function useHost<A extends OverlayAttributes>(engine: Engine<A>) {
    const root = ref<HTMLElement | null>(null);
    onMounted(() => {
        engine.attach(root.value);
        engine.drawn();
    });
    onUpdated(() => engine.drawn());
    onBeforeUnmount(() => engine.destroy());

    return root;
}

/** One panel's presence and its component. */
function usePanel<A extends OverlayAttributes>(props: { engine: Engine<A>; entry: OverlayEntry<Component, A>; shown: boolean }) {
    const { engine } = props;
    const { key } = props.entry;
    const el = ref<HTMLElement | null>(null);
    const presence = usePresence(() => props.shown, el, false, true, true);
    onMounted(() => {
        engine.panel(key, { el: el.value!, held: presence.held });
        // An async component: once it has loaded, and is drawn.
        const { __asyncLoader: load, __asyncResolved: loaded } = props.entry.component as { __asyncLoader?: () => Promise<unknown>; __asyncResolved?: unknown };
        if (!load || loaded) engine.ready(key);
        else load().then(() => nextTick(() => engine.ready(key)), () => engine.failed(key));
    });
    onBeforeUnmount(() => engine.panel(key, null));
    watch([() => props.entry.leaving, presence.stage], ([leaving, stage]) => {
        if (leaving && stage === 'hidden') engine.gone(key);
    });
    const context = { close: () => engine.closeFrom(key) };

    return { el, presence, context, content: () => h(props.entry.component, props.entry.props) };
}

const ModalPanel = defineComponent({
    name: 'NeuraModalManagerPanel',
    props: {
        engine: { type: Object as PropType<Engine<ModalAttributes>>, required: true },
        entry: { type: Object as PropType<OverlayEntry<Component, ModalAttributes>>, required: true },
        shown: { type: Boolean, required: true },
        /** It moves against another one; the first is simply there, and the dialog zooms. */
        stacked: Boolean,
    },
    setup(props) {
        const kit = useNeuraKit();
        const { el, presence, context, content } = usePanel(props);
        provide(ModalKey, context);

        return () => {
            const look = modalManagerPanel(kit.value.config, props.entry.attributes);

            return h(
                'div',
                {
                    ref: el,
                    'data-modal-id': props.entry.id,
                    class: cx(look.class, props.stacked ? transitionClasses(presence.stage.value, MODAL_MANAGER_STEP) : ''),
                    style: { ...look.style, ...hidden(presence.mounted.value) },
                    onClick: (event: MouseEvent) => event.stopPropagation(),
                },
                [content()],
            );
        };
    },
});

const ModalManagerHost = defineComponent({
    name: 'NeuraModalManager',
    props: {
        engine: { type: Object as PropType<Engine<ModalAttributes>>, required: true },
        drawn: { type: Number, required: true },
    },
    setup(props) {
        const kit = useNeuraKit();
        const { engine } = props;
        const dialog = ref<HTMLElement | null>(null);
        const loader = ref<HTMLElement | null>(null);
        onMounted(() => engine.dialog(dialog.value));
        onBeforeUnmount(() => engine.dialog(null));
        const root = useHost(engine);
        const view = computed(() => (props.drawn, engine.view()));
        const fade = usePresence(() => view.value.show, root, false, true, true);
        const zoom = usePresence(() => view.value.content, dialog, false, true, true);
        // x-show with no transition on the spinner.
        watch(() => view.value.loading, (loading) => xShow(loader.value, loading), { flush: 'post' });

        return () =>
            h('div', { ref: root, class: cx(MODAL_MANAGER_CLASS, transitionClasses(fade.stage.value, MODAL_MANAGER_FADE)), style: hidden(fade.mounted.value) }, [
                h('div', { class: MODAL_MANAGER_BACKDROP_CLASS, onClick: engine.clickAway, 'aria-hidden': 'true' }),
                h('div', { class: MODAL_MANAGER_CENTRE_CLASS }, [
                    h('div', { ref: loader, class: MODAL_MANAGER_LOADING_CLASS, style: HIDDEN }, [
                        h('div', { class: modalManagerLoaderClass(kit.value.config) }, [h(Spinner, { variant: 'ring', size: 'md', color: 'current', 'data-slot': 'loading-indicator' })]),
                    ]),
                    h(
                        'div',
                        {
                            ref: dialog,
                            onClick: engine.clickAway,
                            class: cx(MODAL_MANAGER_DIALOG_CLASS, transitionClasses(zoom.stage.value, MODAL_MANAGER_ZOOM)),
                            style: hidden(zoom.mounted.value),
                            'data-stack': view.value.direction ?? undefined,
                            role: 'dialog',
                            'aria-modal': 'true',
                            tabindex: '-1',
                        },
                        view.value.entries.map((entry) => h(ModalPanel, { key: entry.key, engine, entry, shown: engine.isActive(entry), stacked: view.value.direction !== null })),
                    ),
                ]),
            ]);
    },
});

const HIDDEN = { display: 'none' };

/** The modals opened from code: useModalManager() below it opens them. */
export const ModalManagerProvider = defineComponent({
    name: 'NeuraModalManagerProvider',
    props: {
        /** The components open() finds by name. */
        components: { type: Object as PropType<Record<string, Component>>, default: undefined },
    },
    setup(props, { slots }) {
        const { engine, drawn, api } = useEngine<ModalAttributes>('modal', () => props.components);
        provide(ModalManagerKey, api);

        return () => [slots.default?.(), h(ModalManagerHost, { engine, drawn: drawn.value })];
    },
});

const SideoverPanel = defineComponent({
    name: 'NeuraSideoverManagerPanel',
    props: {
        engine: { type: Object as PropType<Engine<SideoverAttributes>>, required: true },
        entry: { type: Object as PropType<OverlayEntry<Component, SideoverAttributes>>, required: true },
        shown: { type: Boolean, required: true },
    },
    setup(props) {
        const kit = useNeuraKit();
        const { el, presence, context, content } = usePanel(props);
        provide(SideoverKey, context);

        return () => {
            const look = sideoverManagerPanel(kit.value.config, props.entry.attributes);

            return h(
                'div',
                {
                    ref: el,
                    'data-sideover-id': props.entry.id,
                    'data-sideover-push-width': look.push,
                    'data-sideover-side': look.side,
                    'data-sideover-mode': look.mode,
                    class: cx(look.class, transitionClasses(presence.stage.value, SIDEOVER_SLIDE)),
                    style: { ...look.style, ...hidden(presence.mounted.value) },
                    role: 'dialog',
                    'aria-modal': 'true',
                    tabindex: '-1',
                    onClick: (event: MouseEvent) => event.stopPropagation(),
                },
                [content()],
            );
        };
    },
});

const SideoverManagerHost = defineComponent({
    name: 'NeuraSideoverManager',
    props: {
        engine: { type: Object as PropType<Engine<SideoverAttributes>>, required: true },
        drawn: { type: Number, required: true },
    },
    setup(props) {
        const { engine } = props;
        const backdrop = ref<HTMLElement | null>(null);
        const root = useHost(engine);
        const view = computed(() => (props.drawn, engine.view()));
        const hold = usePresence(() => view.value.show, root, false, true, true);
        const fade = usePresence(() => view.value.backdrop, backdrop, false, true, true);

        return () =>
            h(
                'div',
                {
                    ref: root,
                    class: cx(SIDEOVER_MANAGER_CLASS, transitionClasses(hold.stage.value, SIDEOVER_HOLD)),
                    style: hidden(hold.mounted.value),
                    'data-stack': view.value.direction ?? undefined,
                },
                [
                    h('div', {
                        ref: backdrop,
                        class: cx(SIDEOVER_MANAGER_BACKDROP_CLASS, transitionClasses(fade.stage.value, SIDEOVER_FADE)),
                        style: hidden(fade.mounted.value),
                        onClick: engine.clickAway,
                    }),
                    ...view.value.entries.map((entry) => h(SideoverPanel, { key: entry.key, engine, entry, shown: view.value.content && engine.isActive(entry) })),
                ],
            );
    },
});

/** The sideovers opened from code: useSideoverManager() below it opens them. */
export const SideoverManagerProvider = defineComponent({
    name: 'NeuraSideoverManagerProvider',
    props: {
        /** The components open() finds by name. */
        components: { type: Object as PropType<Record<string, Component>>, default: undefined },
    },
    setup(props, { slots }) {
        const { engine, drawn, api } = useEngine<SideoverAttributes>('sideover', () => props.components);
        provide(SideoverManagerKey, api);

        return () => [slots.default?.(), h(SideoverManagerHost, { engine, drawn: drawn.value })];
    },
});

export const SideoverHeader = defineComponent({
    name: 'NeuraSideoverHeader',
    props: {
        /** Shows the close button: it closes the sideover the header is in. */
        closeable: { type: Boolean, default: true },
    },
    setup(props, { slots }) {
        const sideover = inject(SideoverKey, null);
        const kit = useNeuraKit();
        const id = 'nk-dialog-title-' + safeId(useId());

        return () =>
            h('div', { class: SIDEOVER_HEADER_CLASS }, [
                h('div', { id, class: 'flex-1 min-w-0', 'data-dialog-title': '' }, slots.default?.()),
                props.closeable
                    ? h(Button, {
                          icon: XMarkIcon,
                          variant: 'ghost',
                          size: 'sm',
                          'aria-label': kit.value.t('close', {}, 'Close'),
                          class: 'rounded-full -m-1',
                          onClick: () => sideover?.close(),
                      })
                    : null,
            ]);
    },
});

export const SideoverBody = defineComponent({
    name: 'NeuraSideoverBody',
    props: { padding: { type: Boolean, default: true } },
    setup(props, { slots }) {
        return () => h('div', { class: sideoverBodyClass(props.padding) }, slots.default?.());
    },
});

export const SideoverFooter = defineComponent({
    name: 'NeuraSideoverFooter',
    props: { align: { type: String as PropType<'left' | 'center' | 'right' | 'between'>, default: 'right' } },
    setup(props, { slots }) {
        return () => h('div', { class: sideoverFooterClass(props.align) }, slots.default?.());
    },
});
