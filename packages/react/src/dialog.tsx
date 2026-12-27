import { createContext, useContext, useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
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
 * <neura::dialog-manager> in React: confirm, alert and prompt dialogs opened from code.
 *
 *     <DialogProvider><App /></DialogProvider>
 *     const dialog = useDialog();
 *     if (await dialog.confirm({ title: 'Delete?', type: 'danger' })) …
 *
 * Same markup and classes as packages/laravel/resources/views/neura/dialog-manager/index.blade.php; the
 * queue and the promises are shared/src/dialog-queue.ts. While an `onConfirm` promise runs,
 * the buttons wait and the confirm button spins. Unlike the Blade manager, the dialogs fade in
 * and out.
 */

export type { DialogType };

export interface DialogOptions {
    type?: DialogType;
    title?: ReactNode;
    message?: ReactNode;
    /** "Confirm" and "Cancel" in the provider's locale by default. */
    confirmText?: ReactNode;
    cancelText?: ReactNode;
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

export type { DialogResult };
export type DialogApi = SharedDialogApi<DialogOptions>;

const DialogContext = createContext<DialogApi | null>(null);

export function useDialog(): DialogApi {
    const api = useContext(DialogContext);
    if (!api) throw new Error('useDialog() needs a <DialogProvider> above it.');

    return api;
}

type Entry = DialogEntry<DialogOptions>;

function DialogItem({
    entry,
    onConfirm,
    onCancel,
    onInput,
    onGone,
}: {
    entry: Entry;
    onConfirm(): void;
    onCancel(): void;
    onInput(value: string): void;
    onGone(): void;
}) {
    const { config, t } = useNeuraKit();
    const root = useRef<HTMLDivElement>(null);
    const panel = useRef<HTMLDivElement>(null);
    const presence = usePresence(!entry.closing, root, true);
    const id = 'nk-question-' + safeId(useId());
    useHeldFocus(!entry.closing, presence.mounted, panel);
    useEffect(() => reveal(root.current), []);
    const { options, loading } = entry;
    const type = DIALOG_TYPES[options.type ?? 'info'] ?? DIALOG_TYPES.info;
    const variant = options.confirmVariant ?? (options.type === 'danger' ? 'danger' : 'primary');

    useEffect(() => {
        if (entry.closing && !presence.mounted) onGone();
    }, [entry.closing, presence.mounted, onGone]);

    if (!presence.mounted) return null;

    return (
        <div ref={root} className={cx('fixed inset-0 overflow-y-auto', transitionClasses(presence.stage, FADE))} data-slot="dialog">
            <div className="fixed inset-0 bg-surface-overlay" onClick={onCancel} />
            <div className="flex min-h-full items-center justify-center p-4">
                <div
                    ref={panel}
                    role="alertdialog"
                    aria-modal="true"
                    aria-labelledby={options.title ? `${id}-title` : undefined}
                    aria-describedby={options.message ? `${id}-message` : undefined}
                    tabIndex={-1}
                    className={cx(dialogManagerPanelClass(config, options.size), transitionClasses(presence.stage, RISE))}
                    onClick={(event) => event.stopPropagation()}
                >
                    <div className="p-6">
                        <div className="flex items-start gap-4">
                            <div className={cx('shrink-0 size-10 rounded-full flex items-center justify-center', type.bg)}>
                                <OutlineIcon name={type.icon} className={type.color} data-slot="icon" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <h3 id={`${id}-title`} className="text-lg font-heading font-semibold text-fg mb-2">
                                    {options.title ?? ''}
                                </h3>
                                {options.message ? (
                                    <p id={`${id}-message`} className="text-sm text-fg-secondary mb-6">
                                        {options.message}
                                    </p>
                                ) : null}
                                {options.showInput ? (
                                    <div className="mb-6">
                                        <input
                                            type="text"
                                            value={entry.value}
                                            placeholder={options.inputPlaceholder ?? ''}
                                            onChange={(event) => onInput(event.target.value)}
                                            onKeyDown={(event) => {
                                                if (event.key === 'Enter') onConfirm();
                                            }}
                                            disabled={loading}
                                            className={dialogInputClass(config)}
                                        />
                                    </div>
                                ) : null}
                            </div>
                        </div>
                        <div className="flex items-center justify-end gap-3">
                            {options.showCancel !== false ? (
                                <Button variant="soft" size="sm" onClick={onCancel} disabled={loading}>
                                    <span>{options.cancelText ?? t('cancel', {}, 'Cancel')}</span>
                                </Button>
                            ) : null}
                            <Button variant={variant} size="sm" onClick={onConfirm} disabled={loading}>
                                {loading ? (
                                    <span className="absolute inset-0 flex items-center justify-center">
                                        <Spinner variant="ring" size="sm" color="current" />
                                    </span>
                                ) : null}
                                <span className={loading ? 'opacity-0' : ''}>{options.confirmText ?? t('confirm', {}, 'Confirm')}</span>
                            </Button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export function DialogProvider({ children }: { children?: ReactNode }) {
    const [queue] = useState(() => createDialogQueue<DialogOptions>());
    const entries = useSyncExternalStore(queue.subscribe, queue.list, queue.list);

    // The page does not scroll under a dialog.
    const open = entries.some((entry) => !entry.closing);
    useEffect(() => {
        if (!open || !canUseDOM) return;

        return holdStyle(document.body, 'overflow', 'hidden').release;
    }, [open]);

    // Escape cancels the dialog in front.
    useEffect(() => {
        if (!open) return;
        const onKey = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            const front = queue.front();
            if (front) queue.cancel(front.id);
        };
        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);
    }, [open, queue]);

    return (
        <DialogContext.Provider value={queue.api}>
            {children}
            {entries.length ? (
                <div className="relative z-9999">
                    {entries.map((entry) => (
                        <DialogItem
                            key={entry.id}
                            entry={entry}
                            onConfirm={() => queue.confirm(entry.id)}
                            onCancel={() => queue.cancel(entry.id)}
                            onInput={(value) => queue.input(entry.id, value)}
                            onGone={() => queue.gone(entry.id)}
                        />
                    ))}
                </div>
            ) : null}
        </DialogContext.Provider>
    );
}
