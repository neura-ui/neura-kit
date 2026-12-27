import {
    defineComponent,
    h,
    inject,
    onMounted,
    onUpdated,
    provide,
    ref,
    Teleport,
    useId,
    watch,
    watchEffect,
    type InjectionKey,
    type PropType,
    type Ref,
    type VNodeChild,
} from 'vue';
import { dialogPanelClass, modalFooterClass, modalPanel } from '../../shared/src/classes';
import { focused, holdDialog, isFront, nameDialog } from '../../shared/src/dialog-focus';
import { Button } from './button';
import { XMarkIcon } from './icons';
import { FADE, RISE, transitionClasses, usePresence } from './presence';
import { useNeuraKit } from './provider';
import { canUseDOM, orProp, safeId } from './utils';

/**
 * <neura::modal> (with its header, body and footer) and <neura::dialog> in Vue: same
 * markup, classes and transitions as packages/laravel/resources/views/neura/{modal,dialog}. The app holds
 * the open state: `v-model:open`. A request to close (the backdrop, Escape, the header's
 * close button) emits `update:open` with false, then `close`; `persistent` ignores it.
 *
 * Rendered into document.body (pass `inline` to keep it in place), with role="dialog" and
 * aria-modal. As in the Blade views, the focus goes into the one in front and stays in,
 * Escape is for that one, and its header's title names it.
 */

/** Into document.body once mounted (nothing on the server or while hydrating), or in place. */
export function useLayer() {
    const client = ref(false);
    onMounted(() => {
        client.value = true;
    });

    return (inline: boolean, content: () => VNodeChild) => {
        if (inline) return content();
        if (!client.value) return null;

        return h(Teleport, { to: 'body' }, [content()]);
    };
}

/** Escape anywhere on the page, while `active()` and with no other dialog in front. */
function useEscape(active: () => boolean, panel: Ref<HTMLElement | null>, handler: () => void) {
    watchEffect((onCleanup) => {
        if (!active() || !canUseDOM) return;
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && isFront(panel.value)) handler();
        };
        window.addEventListener('keydown', onKey);
        onCleanup(() => window.removeEventListener('keydown', onKey));
    });
}

/** The focus held in `panel` while it is open and on the page, then given back where it was. */
export function useHeldFocus(open: () => boolean, panel: Ref<HTMLElement | null>) {
    let opener: Element | null = null;
    watch(open, (now) => {
        if (now) opener = focused();
    }, { immediate: true });
    watchEffect(
        (onCleanup) => {
            if (open() && panel.value) onCleanup(holdDialog(panel.value, opener));
        },
        { flush: 'post' },
    );
}

/** Names `panel` by its title each time it is drawn: its header may come, go or change. */
function useDialogName(panel: Ref<HTMLElement | null>, given: Record<string, unknown>, titled: () => boolean = () => false) {
    const name = () => {
        if (!titled()) nameDialog(panel.value, given);
    };
    watch(panel, name, { flush: 'post' });
    onUpdated(name);
}

/** What a header closes: the modal it is in. The modal manager gives its panels one, too. */
export const ModalKey: InjectionKey<{ close(): void }> = Symbol('neura-kit-modal');

export const Modal = defineComponent({
    name: 'NeuraModal',
    inheritAttrs: false,
    props: {
        open: { type: Boolean, default: false },
        /** xs to 7xl or full; md by default. */
        size: { type: String, default: 'md' },
        /** A size name, or any CSS length ("42rem"); wins over `size`. */
        maxWidth: { type: String, default: undefined },
        /** Ignores every request to close: the app closes it by setting `open`. */
        persistent: { type: Boolean, default: false },
        closeOnBackdrop: { type: Boolean, default: true },
        closeOnEscape: { type: Boolean, default: true },
        /** Render in place instead of into document.body. */
        inline: { type: Boolean, default: false },
    },
    emits: { 'update:open': (open: boolean) => typeof open === 'boolean', close: () => true },
    setup(props, { attrs, slots, emit }) {
        const kit = useNeuraKit();
        const root = ref<HTMLElement | null>(null);
        const panel = ref<HTMLElement | null>(null);
        const presence = usePresence(() => props.open, root);
        const layer = useLayer();

        const close = () => {
            if (props.persistent) return;
            emit('update:open', false);
            emit('close');
        };
        provide(ModalKey, { close });
        useEscape(() => props.open && props.closeOnEscape && !props.persistent, panel, close);
        useHeldFocus(() => props.open, panel);
        useDialogName(panel, attrs);

        return () => {
            if (!presence.mounted.value) return null;
            const stage = presence.stage.value;
            const look = modalPanel(kit.value.config, props.size, props.maxWidth);

            return layer(props.inline, () =>
                h('div', { ref: root, class: ['fixed inset-0 overflow-y-auto', transitionClasses(stage, FADE)], style: { zIndex: 100 }, 'data-slot': 'modal' }, [
                    h('div', { class: 'fixed inset-0 bg-surface-overlay', onClick: props.closeOnBackdrop ? close : undefined }),
                    h('div', { class: 'flex min-h-full items-center justify-center p-4' }, [
                        h(
                            'div',
                            {
                                ...attrs,
                                ref: panel,
                                role: 'dialog',
                                'aria-modal': 'true',
                                tabindex: -1,
                                class: [look.class, transitionClasses(stage, RISE), attrs.class],
                                style: [look.maxWidth ? { maxWidth: look.maxWidth } : null, attrs.style],
                                onClick: (event: MouseEvent) => event.stopPropagation(),
                            },
                            slots.default?.(),
                        ),
                    ]),
                ]),
            );
        };
    },
});

export const ModalHeader = defineComponent({
    name: 'NeuraModalHeader',
    props: {
        /** Shows the close button. */
        closeable: { type: Boolean, default: true },
    },
    setup(props, { slots }) {
        const modal = inject(ModalKey, null);
        const kit = useNeuraKit();
        const id = 'nk-dialog-title-' + safeId(useId());

        return () =>
            h('div', { class: 'flex items-center justify-between gap-4 px-6 py-2 border-b border-edge' }, [
                h('div', { id, class: 'flex-1 min-w-0', 'data-dialog-title': '' }, slots.default?.()),
                props.closeable
                    ? h(Button, {
                          icon: XMarkIcon,
                          variant: 'ghost',
                          size: 'sm',
                          'aria-label': kit.value.t('close', {}, 'Close'),
                          onClick: (event: MouseEvent) => {
                              event.stopPropagation();
                              modal?.close();
                          },
                      })
                    : null,
            ]);
    },
});

export const ModalBody = defineComponent({
    name: 'NeuraModalBody',
    props: { padding: { type: Boolean, default: true } },
    setup(props, { slots }) {
        // Blade's @class writes class="" without padding: so does this.
        return () => h('div', { class: props.padding ? 'px-6 py-2' : '' }, slots.default?.());
    },
});

export const ModalFooter = defineComponent({
    name: 'NeuraModalFooter',
    props: { align: { type: String as PropType<'left' | 'center' | 'right' | 'between'>, default: 'right' } },
    setup(props, { slots }) {
        return () => h('div', { class: modalFooterClass(props.align) }, slots.default?.());
    },
});

/** The open state of one modal or dialog: `<Modal v-model:open="open">`, `show()`. */
export function useModal(initial = false) {
    const open = ref(initial);

    return {
        open,
        show: () => {
            open.value = true;
        },
        hide: () => {
            open.value = false;
        },
        toggle: () => {
            open.value = !open.value;
        },
    };
}

export type UseModal = ReturnType<typeof useModal>;

/** <neura::dialog>: a small panel with a title and a description; Escape and the backdrop close it. */
export const Dialog = defineComponent({
    name: 'NeuraDialog',
    inheritAttrs: false,
    props: {
        open: { type: Boolean, default: false },
        title: { type: String, default: undefined },
        description: { type: String, default: undefined },
        inline: { type: Boolean, default: false },
    },
    emits: { 'update:open': (open: boolean) => typeof open === 'boolean', close: () => true },
    setup(props, { attrs, slots, emit }) {
        const kit = useNeuraKit();
        const root = ref<HTMLElement | null>(null);
        const panel = ref<HTMLElement | null>(null);
        const presence = usePresence(() => props.open, root);
        const layer = useLayer();
        const close = () => {
            emit('update:open', false);
            emit('close');
        };
        const id = 'nk-dialog-' + safeId(useId());
        const titled = () => Boolean(props.title || slots.title);
        useEscape(() => props.open, panel, close);
        useHeldFocus(() => props.open, panel);
        useDialogName(panel, attrs, titled);

        return () => {
            if (!presence.mounted.value) return null;
            const stage = presence.stage.value;
            const title = orProp(slots.title?.(), props.title);
            const description = orProp(slots.description?.(), props.description);

            return layer(props.inline, () =>
                h('div', { ref: root, class: ['fixed inset-0 overflow-y-auto', transitionClasses(stage, FADE)], style: { zIndex: 100 }, 'data-slot': 'dialog' }, [
                    h('div', { class: 'fixed inset-0 bg-surface-overlay', onClick: close }),
                    h('div', { class: 'flex min-h-full items-center justify-center p-4' }, [
                        h(
                            'div',
                            {
                                'aria-labelledby': title && !attrs['aria-label'] ? `${id}-title` : undefined,
                                'aria-describedby': description ? `${id}-description` : undefined,
                                ...attrs,
                                ref: panel,
                                role: 'dialog',
                                'aria-modal': 'true',
                                tabindex: -1,
                                class: [dialogPanelClass(kit.value.config), transitionClasses(stage, RISE), attrs.class],
                                onClick: (event: MouseEvent) => event.stopPropagation(),
                            },
                            [
                                title ? h('h3', { id: `${id}-title`, class: 'text-lg font-heading font-semibold text-fg mb-2' }, title) : null,
                                description ? h('p', { id: `${id}-description`, class: 'text-sm text-fg-secondary mb-6' }, description) : null,
                                slots.default?.(),
                            ],
                        ),
                    ]),
                ]),
            );
        };
    },
});
