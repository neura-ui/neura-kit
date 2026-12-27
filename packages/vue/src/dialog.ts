import {
    defineComponent,
    h,
    inject,
    onBeforeUnmount,
    onMounted,
    provide,
    ref,
    shallowRef,
    useId,
    watch,
    watchEffect,
    type InjectionKey,
    type PropType,
    type VNodeChild,
} from 'vue';
import { DIALOG_TYPES, dialogInputClass, dialogManagerPanelClass, type DialogType } from '../../shared/src/classes';
import { reveal } from '../../shared/src/dialog-focus';
import { holdStyle } from '../../laravel/resources/js/shared/page-hold';
import { createDialogQueue, type DialogApi as SharedDialogApi, type DialogEntry, type DialogResult } from '../../shared/src/dialog-queue';
import { Button } from './button';
import { OutlineIcon } from './icons';
import { useHeldFocus } from './modal';
import { FADE, RISE, transitionClasses, usePresence } from './presence';
import { useNeuraKit } from './provider';
import { Spinner } from './spinner';
import { canUseDOM, cx, safeId } from './utils';

/**
 * <neura::dialog-manager> in Vue: confirm, alert and prompt dialogs opened from code.
 *
 *     <DialogProvider><App /></DialogProvider>
 *     const dialog = useDialog();
 *     if (await dialog.confirm({ title: 'Delete?', type: 'danger' })) …
 *
 * Same markup and classes as packages/laravel/resources/views/neura/dialog-manager/index.blade.php; the
 * queue and the promises are shared/src/dialog-queue.ts, as in the React package. While an
 * `onConfirm` promise runs, the buttons wait and the confirm button spins. Unlike the
 * Blade manager, the dialogs fade in and out.
 */

export type { DialogResult, DialogType };

/** Text, or a render function for richer content. */
type Content = string | (() => VNodeChild);

export interface DialogOptions {
    type?: DialogType;
    title?: Content;
    message?: Content;
    /** "Confirm" and "Cancel" in the locale by default. */
    confirmText?: Content;
    cancelText?: Content;
    showCancel?: boolean;
    /** A button variant; "danger" for a danger dialog, "primary" otherwise. */
    confirmVariant?: string;
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
    /** A text field, for prompt(). */
    showInput?: boolean;
    inputValue?: string;
    inputPlaceholder?: string;
    /** Runs on confirm, with the typed text or true; the dialog waits for a promise. */
    onConfirm?: (value: string | true) => unknown;
    onCancel?: () => unknown;
}

export type DialogApi = SharedDialogApi<DialogOptions>;

export const DialogKey: InjectionKey<DialogApi> = Symbol('neura-kit-dialog');

export function useDialog(): DialogApi {
    const api = inject(DialogKey, null);
    if (!api) throw new Error('useDialog() needs a <DialogProvider> above it.');

    return api;
}

/** As a child: text, or what the render function gives. */
const show = (content: Content | undefined) => (typeof content === 'function' ? [content()] : content);

type Entry = DialogEntry<DialogOptions>;

const DialogItem = defineComponent({
    name: 'NeuraDialogItem',
    props: { entry: { type: Object as PropType<Entry>, required: true } },
    emits: ['confirm', 'cancel', 'input', 'gone'],
    setup(props, { emit }) {
        const kit = useNeuraKit();
        const root = ref<HTMLElement | null>(null);
        const panel = ref<HTMLElement | null>(null);
        const presence = usePresence(() => !props.entry.closing, root, true);
        const id = 'nk-question-' + safeId(useId());
        useHeldFocus(() => !props.entry.closing, panel);
        onMounted(() => reveal(root.value));

        watch([() => props.entry.closing, presence.mounted], ([closing, mounted]) => {
            if (closing && !mounted) emit('gone');
        });

        return () => {
            if (!presence.mounted.value) return null;
            const { config, t } = kit.value;
            const { options, loading } = props.entry;
            const type = DIALOG_TYPES[options.type ?? 'info'] ?? DIALOG_TYPES.info;
            const variant = options.confirmVariant ?? (options.type === 'danger' ? 'danger' : 'primary');
            const stage = presence.stage.value;

            return h('div', { ref: root, class: ['fixed inset-0 overflow-y-auto', transitionClasses(stage, FADE)], 'data-slot': 'dialog' }, [
                h('div', { class: 'fixed inset-0 bg-surface-overlay', onClick: () => emit('cancel') }),
                h('div', { class: 'flex min-h-full items-center justify-center p-4' }, [
                    h(
                        'div',
                        {
                            ref: panel,
                            role: 'alertdialog',
                            'aria-modal': 'true',
                            'aria-labelledby': options.title ? `${id}-title` : undefined,
                            'aria-describedby': options.message ? `${id}-message` : undefined,
                            tabindex: -1,
                            class: cx(dialogManagerPanelClass(config, options.size), transitionClasses(stage, RISE)),
                            onClick: (event: MouseEvent) => event.stopPropagation(),
                        },
                        [
                            h('div', { class: 'p-6' }, [
                                h('div', { class: 'flex items-start gap-4' }, [
                                    h('div', { class: cx('shrink-0 size-10 rounded-full flex items-center justify-center', type.bg) }, [
                                        h(OutlineIcon, { name: type.icon, class: type.color, 'data-slot': 'icon' }),
                                    ]),
                                    h('div', { class: 'flex-1 min-w-0' }, [
                                        h('h3', { id: `${id}-title`, class: 'text-lg font-heading font-semibold text-fg mb-2' }, show(options.title) ?? ''),
                                        options.message ? h('p', { id: `${id}-message`, class: 'text-sm text-fg-secondary mb-6' }, show(options.message)) : null,
                                        options.showInput
                                            ? h('div', { class: 'mb-6' }, [
                                                  h('input', {
                                                      type: 'text',
                                                      value: props.entry.value,
                                                      placeholder: options.inputPlaceholder ?? '',
                                                      onInput: (event: Event) => emit('input', (event.target as HTMLInputElement).value),
                                                      onKeydown: (event: KeyboardEvent) => {
                                                          if (event.key === 'Enter') emit('confirm');
                                                      },
                                                      disabled: loading,
                                                      class: dialogInputClass(config),
                                                  }),
                                              ])
                                            : null,
                                    ]),
                                ]),
                                h('div', { class: 'flex items-center justify-end gap-3' }, [
                                    options.showCancel !== false
                                        ? h(Button, { variant: 'soft', size: 'sm', disabled: loading, onClick: () => emit('cancel') }, () =>
                                              h('span', null, show(options.cancelText) ?? t('cancel', {}, 'Cancel')),
                                          )
                                        : null,
                                    h(Button, { variant, size: 'sm', disabled: loading, onClick: () => emit('confirm') }, () => [
                                        loading
                                            ? h('span', { class: 'absolute inset-0 flex items-center justify-center' }, [
                                                  h(Spinner, { variant: 'ring', size: 'sm', color: 'current' }),
                                              ])
                                            : null,
                                        h('span', { class: loading ? 'opacity-0' : '' }, show(options.confirmText) ?? t('confirm', {}, 'Confirm')),
                                    ]),
                                ]),
                            ]),
                        ],
                    ),
                ]),
            ]);
        };
    },
});

export const DialogProvider = defineComponent({
    name: 'NeuraDialogProvider',
    setup(_, { slots }) {
        const queue = createDialogQueue<DialogOptions>();
        const entries = shallowRef(queue.list());
        const unsubscribe = queue.subscribe(() => {
            entries.value = queue.list();
        });
        onBeforeUnmount(unsubscribe);
        provide(DialogKey, queue.api);

        const open = () => entries.value.some((entry) => !entry.closing);

        // The page does not scroll under a dialog.
        watchEffect((onCleanup) => {
            if (!open() || !canUseDOM) return;
            onCleanup(holdStyle(document.body, 'overflow', 'hidden').release);
        });

        // Escape cancels the dialog in front.
        watchEffect((onCleanup) => {
            if (!open() || !canUseDOM) return;
            const onKey = (event: KeyboardEvent) => {
                if (event.key !== 'Escape') return;
                const front = queue.front();
                if (front) queue.cancel(front.id);
            };
            window.addEventListener('keydown', onKey);
            onCleanup(() => window.removeEventListener('keydown', onKey));
        });

        return () => [
            slots.default?.(),
            entries.value.length
                ? h(
                      'div',
                      { class: 'relative z-9999' },
                      entries.value.map((entry) =>
                          h(DialogItem, {
                              key: entry.id,
                              entry,
                              onConfirm: () => queue.confirm(entry.id),
                              onCancel: () => queue.cancel(entry.id),
                              onInput: (value: string) => queue.input(entry.id, value),
                              onGone: () => queue.gone(entry.id),
                          }),
                      ),
                  )
                : null,
        ];
    },
});
