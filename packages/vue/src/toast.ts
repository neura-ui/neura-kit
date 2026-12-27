import {
    computed,
    defineComponent,
    h,
    inject,
    onBeforeUnmount,
    onMounted,
    onUnmounted,
    provide,
    ref,
    shallowRef,
    toValue,
    watch,
    type InjectionKey,
    type MaybeRefOrGetter,
    type PropType,
} from 'vue';
import { toast as core } from '@neura-kit/core';
import { toastCardClass } from '../../shared/src/classes';
import { createToastView, POSITIONS, TOAST_CLOSE_PATH, TOAST_PATHS, type ToastPosition, type ToastView } from '../../shared/src/toast-view';
import { showServerToasts, type ServerToast } from '../../shared/src/server-toasts';
import { useNeuraKit } from './provider';

/**
 * <neura::toast> in Vue: a provider that renders the stack, and useToast() to add to it.
 *
 *     <ToastProvider position="bottom-right"><App /></ToastProvider>
 *     const toast = useToast(); toast.success('Saved');
 *
 * The queue, countdown, layout and swipe rule are the core's (createToastStack), shared with
 * the Alpine stack; the page side (shared/src/toast-view.ts) follows the Alpine adapter, as
 * in the React package. Vue renders the cards, with the markup and classes of
 * packages/laravel/resources/views/neura/toast/item.blade.php; the view moves them.
 */

export type ToastType = core.ToastType;
export type { ToastPosition };

export interface ToastApi {
    /** Adds a toast in front and returns its id, or null when there is nothing to show. */
    show(content: string, type?: ToastType, duration?: number): number | null;
    success(content: string, duration?: number): number | null;
    error(content: string, duration?: number): number | null;
    warning(content: string, duration?: number): number | null;
    info(content: string, duration?: number): number | null;
    /** The whole input: `showProgress: false` hides the timer bar; `duration: 0` stays. */
    add(input: core.ToastInput): number | null;
    /** Closes a toast, with its leave animation. */
    dismiss(id: number): void;
    /** Shows the toasts the server queued (the `neuraKit.toasts` page prop), each once. */
    fromServer(toasts: ServerToast[] | null | undefined): void;
}

export const ToastKey: InjectionKey<ToastApi> = Symbol('neura-kit-toast');

/** Adds toasts to the nearest <ToastProvider>. */
export function useToast(): ToastApi {
    const api = inject(ToastKey, null);
    if (!api) throw new Error('useToast() needs a <ToastProvider> above it.');

    return api;
}

/**
 * Shows the toasts a Laravel controller queued, once each, under a <ToastProvider>. With
 * Inertia: useServerToasts(() => usePage().props.neuraKit?.toasts) in the layout. Read once
 * the page is mounted: nothing runs on the server.
 */
export function useServerToasts(toasts: MaybeRefOrGetter<ServerToast[] | null | undefined>): void {
    const api = useToast();
    onMounted(() => {
        watch(() => toValue(toasts), (list) => api.fromServer(list), { immediate: true });
    });
}

/** useServerToasts() as a component: <ServerToasts :toasts="$page.props.neuraKit?.toasts" />. */
export const ServerToasts = defineComponent({
    name: 'NeuraServerToasts',
    props: { toasts: { type: Array as PropType<ServerToast[] | null>, default: null } },
    setup(props) {
        useServerToasts(() => props.toasts);

        return () => null;
    },
});

const ToastCard = defineComponent({
    name: 'NeuraToastCard',
    props: {
        toast: { type: Object as PropType<core.Toast>, required: true },
        view: { type: Object as PropType<ToastView>, required: true },
        cardClass: { type: String, required: true },
    },
    setup(props) {
        const kit = useNeuraKit();
        const el = ref<HTMLElement | null>(null);
        let mountedEl: HTMLElement | null = null;

        onMounted(() => {
            mountedEl = el.value;
            if (mountedEl) props.view.mount(mountedEl);
        });
        onBeforeUnmount(() => {
            if (mountedEl) props.view.unmount(mountedEl);
        });
        onUnmounted(() => props.view.removed());

        return () => {
            const { toast, view } = props;
            const { t } = kit.value;
            const label = t(toast.type === 'info' ? 'information' : toast.type, {}, toast.type);
            const card = (event: Event) => event.currentTarget as HTMLElement;

            return h(
                'article',
                {
                    ref: el,
                    class: props.cardClass,
                    'data-toast': '',
                    tabindex: '-1',
                    'data-id': toast.id,
                    'data-type': toast.type,
                    onPointerdown: (event: PointerEvent) => view.down(event, toast.id, card(event)),
                    onPointermove: (event: PointerEvent) => view.movePointer(event, card(event)),
                    onPointerup: (event: PointerEvent) => view.up(event, card(event)),
                    onPointercancel: (event: PointerEvent) => view.up(event, card(event)),
                },
                [
                    h('span', { class: 'sr-only' }, `${label}: `),
                    h('span', { class: 'nk-toast-icon', 'aria-hidden': 'true' }, [
                        h('svg', { xmlns: 'http://www.w3.org/2000/svg', fill: 'none', viewBox: '0 0 24 24', 'stroke-width': '1.6', stroke: 'currentColor' }, [
                            h('path', { 'stroke-linecap': 'round', 'stroke-linejoin': 'round', d: TOAST_PATHS[toast.type] }),
                        ]),
                    ]),
                    h('p', { class: 'nk-toast-copy' }, toast.content),
                    h(
                        'button',
                        {
                            type: 'button',
                            class: 'nk-toast-close',
                            onClick: (event: MouseEvent) => {
                                event.stopPropagation();
                                view.dismiss(toast.id);
                            },
                            'aria-label': t('closeNotification', { type: label.toLowerCase() }, 'Dismiss'),
                        },
                        [h('svg', { 'aria-hidden': 'true', viewBox: '0 0 20 20', fill: 'currentColor' }, [h('path', { 'fill-rule': 'evenodd', d: TOAST_CLOSE_PATH, 'clip-rule': 'evenodd' })])],
                    ),
                    toast.showProgress !== false && toast.duration > 0 ? h('div', { class: 'nk-toast-timer', 'aria-hidden': 'true' }, [h('span')]) : null,
                ],
            );
        };
    },
});

export const ToastProvider = defineComponent({
    name: 'NeuraToastProvider',
    inheritAttrs: false,
    props: {
        position: { type: String as PropType<ToastPosition>, default: 'bottom-right' },
        /** At most this many toasts; the oldest leaves when a new one comes. */
        maxToasts: { type: Number, default: 5 },
    },
    setup(props, { attrs, slots }) {
        const kit = useNeuraKit();
        const place = computed(() => (POSITIONS.includes(props.position) ? props.position : 'bottom-right'));
        const shape = computed(() => ({
            max: Math.max(1, Math.trunc(Number(props.maxToasts)) || 1),
            fromBottom: place.value.startsWith('bottom'),
        }));

        // One stack and one view for a shape; a new position or cap starts afresh.
        const make = () => {
            const stack = core.createToastStack({ max: shape.value.max, now: () => performance.now() });
            return { stack, view: createToastView(stack, shape.value) };
        };
        const current = shallowRef(make());
        const toasts = shallowRef<core.Toast[]>([]);
        const root = ref<HTMLElement | null>(null);
        const pile = ref<HTMLElement | null>(null);
        let stop: (() => void) | null = null;
        let unsubscribe: (() => void) | null = null;

        const start = () => {
            stop?.();
            unsubscribe?.();
            const { stack, view } = current.value;
            toasts.value = stack.list();
            unsubscribe = stack.subscribe(() => {
                toasts.value = stack.list();
            });
            if (root.value && pile.value) view.attach(root.value, pile.value);
            stop = view.start();
        };
        onMounted(start);
        watch(
            () => `${shape.value.max}:${shape.value.fromBottom}`,
            () => {
                current.value = make();
                start();
            },
            { flush: 'post' },
        );
        onBeforeUnmount(() => {
            stop?.();
            unsubscribe?.();
        });

        const api: ToastApi = {
            add: (input) => current.value.stack.add(input)?.id ?? null,
            show: (content, type = 'info', duration = core.DEFAULT_DURATION) => api.add({ content, type, duration }),
            success: (content, duration) => api.show(content, 'success', duration),
            error: (content, duration) => api.show(content, 'error', duration),
            warning: (content, duration) => api.show(content, 'warning', duration),
            info: (content, duration) => api.show(content, 'info', duration),
            dismiss: (id) => current.value.view.dismiss(id),
            fromServer: (toasts) => showServerToasts(toasts, (input) => api.add(input as core.ToastInput)),
        };
        provide(ToastKey, api);

        return () => {
            const { config, t } = kit.value;
            const view = current.value.view;
            const cardClass = toastCardClass(config);

            return [
                slots.default?.(),
                h(
                    'div',
                    {
                        ...attrs,
                        ref: root,
                        class: ['nk-toast', attrs.class],
                        'data-position': place.value,
                        'data-edge': shape.value.fromBottom ? 'bottom' : 'top',
                        role: 'region',
                        'aria-label': t('notifications', {}, 'Notifications'),
                        'aria-live': 'polite',
                        'aria-relevant': 'additions text',
                        onKeydown: (event: KeyboardEvent) => view.onKey(event),
                    },
                    [
                        h(
                            'div',
                            {
                                class: 'nk-toast-pile',
                                ref: pile,
                                onMouseenter: () => view.expand(true),
                                onMouseleave: () => view.expand(false),
                                onFocusin: () => view.expand(true),
                                onFocusout: (event: FocusEvent) => view.onFocusOut(event.relatedTarget),
                            },
                            toasts.value.map((toast) => h(ToastCard, { key: toast.id, toast, view, cardClass })),
                        ),
                    ],
                ),
            ];
        };
    },
});
