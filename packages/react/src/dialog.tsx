import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from 'react';
import { componentDefault, roundedClass, shadowClass } from '@neura-kit/tokens';
import { Button } from './button';
import { CheckCircleIcon, ExclamationCircleIcon, ExclamationTriangleIcon, InformationCircleIcon } from './icons';
import { FADE, RISE, transitionClasses, usePresence } from './presence';
import { useNeuraKit } from './provider';
import { Spinner } from './spinner';
import { canUseDOM, cx } from './utils';

/**
 * <neura::dialog-manager> in React: confirm, alert and prompt dialogs opened from code.
 *
 *     <DialogProvider><App /></DialogProvider>
 *     const dialog = useDialog();
 *     if (await dialog.confirm({ title: 'Delete?', type: 'danger' })) …
 *
 * Same markup and classes as resources/views/neura/dialog-manager/index.blade.php. Where
 * the Blade manager calls a Livewire method, `onConfirm` and `onCancel` are plain
 * functions; while an `onConfirm` promise runs, the buttons wait and the confirm button
 * spins. Unlike the Blade manager, Escape cancels only the dialog in front, and the
 * dialogs fade in and out.
 */

export type DialogType = 'info' | 'success' | 'warning' | 'danger';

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

export interface DialogResult {
    confirmed: boolean;
    /** The typed text, for a dialog with a field. */
    value?: string;
}

export interface DialogApi {
    open(options: DialogOptions): Promise<DialogResult>;
    /** True when confirmed. */
    confirm(options: DialogOptions): Promise<boolean>;
    /** One button; resolves when it is closed. */
    alert(options: DialogOptions): Promise<void>;
    /** The typed text, or null when cancelled. */
    prompt(options: DialogOptions): Promise<string | null>;
}

const DialogContext = createContext<DialogApi | null>(null);

export function useDialog(): DialogApi {
    const api = useContext(DialogContext);
    if (!api) throw new Error('useDialog() needs a <DialogProvider> above it.');

    return api;
}

interface Entry {
    id: number;
    options: DialogOptions;
    value: string;
    loading: boolean;
    closing: boolean;
    resolve(result: DialogResult): void;
}

const TYPES: Record<DialogType, { bg: string; Icon: typeof InformationCircleIcon; color: string }> = {
    info: { bg: 'bg-blue-100 dark:bg-blue-900/30', Icon: InformationCircleIcon, color: 'size-5 text-blue-500 dark:text-blue-400' },
    success: { bg: 'bg-green-100 dark:bg-green-900/30', Icon: CheckCircleIcon, color: 'size-5 text-green-500 dark:text-green-400' },
    warning: { bg: 'bg-amber-100 dark:bg-amber-900/30', Icon: ExclamationTriangleIcon, color: 'size-5 text-amber-500 dark:text-amber-400' },
    danger: { bg: 'bg-red-100 dark:bg-red-900/30', Icon: ExclamationCircleIcon, color: 'size-5 text-red-500 dark:text-red-400' },
};

const SIZES: Record<string, string> = { xs: 'max-w-xs', sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-lg', xl: 'max-w-xl' };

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
    const presence = usePresence(!entry.closing, root, true);
    const { options, loading } = entry;
    const type = TYPES[options.type ?? 'info'] ?? TYPES.info;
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
                    role="alertdialog"
                    aria-modal="true"
                    className={cx(
                        'relative bg-surface-raised backdrop-blur-xl w-full border border-edge overflow-hidden',
                        roundedClass(componentDefault('dialog', 'rounded', config), config),
                        shadowClass(componentDefault('dialog', 'shadow', config), config),
                        SIZES[options.size ?? 'md'] ?? 'max-w-md',
                        transitionClasses(presence.stage, RISE),
                    )}
                    onClick={(event) => event.stopPropagation()}
                >
                    <div className="p-6">
                        <div className="flex items-start gap-4">
                            <div className={cx('shrink-0 size-10 rounded-full flex items-center justify-center', type.bg)}>
                                <type.Icon className={type.color} data-slot="icon" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <h3 className="text-lg font-semibold text-fg mb-2">{options.title ?? ''}</h3>
                                {options.message ? <p className="text-sm text-fg-secondary mb-6">{options.message}</p> : null}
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
                                            className={cx(
                                                'w-full px-3 py-2 text-sm bg-surface-raised border border-edge-hover text-fg placeholder-neutral-400 dark:placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-primary-500/50 focus:border-transparent',
                                                roundedClass(componentDefault('input', 'rounded', config), config),
                                            )}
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
    const [entries, setEntries] = useState<Entry[]>([]);
    const seq = useRef(0);
    const latest = useRef(entries);
    latest.current = entries;

    const update = useCallback((id: number, change: Partial<Entry>) => {
        setEntries((list) => list.map((entry) => (entry.id === id ? { ...entry, ...change } : entry)));
    }, []);

    const finish = useCallback((id: number, result: DialogResult) => {
        const entry = latest.current.find((item) => item.id === id);
        if (!entry || entry.closing) return;
        update(id, { closing: true, loading: false });
        entry.resolve(result);
    }, [update]);

    const confirm = useCallback(async (id: number) => {
        const entry = latest.current.find((item) => item.id === id);
        if (!entry || entry.loading || entry.closing) return;
        const value = entry.options.showInput ? entry.value : true;
        update(id, { loading: true });
        try {
            await entry.options.onConfirm?.(value);
            finish(id, entry.options.showInput ? { confirmed: true, value: entry.value } : { confirmed: true });
        } catch (error) {
            // As the Blade manager does: log it and close.
            console.error('Error executing dialog onConfirm callback:', error);
            finish(id, { confirmed: false });
        }
    }, [finish, update]);

    const cancel = useCallback(async (id: number) => {
        const entry = latest.current.find((item) => item.id === id);
        if (!entry || entry.loading || entry.closing) return;
        try {
            await entry.options.onCancel?.();
        } catch (error) {
            console.error('Error executing dialog onCancel callback:', error);
        } finally {
            finish(id, { confirmed: false });
        }
    }, [finish]);

    const gone = useCallback((id: number) => {
        setEntries((list) => list.filter((entry) => entry.id !== id));
    }, []);

    // The page does not scroll under a dialog.
    const open = entries.some((entry) => !entry.closing);
    useEffect(() => {
        if (!open || !canUseDOM) return;
        const before = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        return () => {
            document.body.style.overflow = before;
        };
    }, [open]);

    // Escape cancels the dialog in front.
    useEffect(() => {
        if (!open) return;
        const onKey = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            const front = [...latest.current].reverse().find((entry) => !entry.closing);
            if (front) cancel(front.id);
        };
        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);
    }, [open, cancel]);

    const api = useMemo<DialogApi>(() => {
        const openDialog = (options: DialogOptions) =>
            new Promise<DialogResult>((resolve) => {
                const id = ++seq.current;
                setEntries((list) => [
                    ...list,
                    { id, options, value: options.inputValue ?? '', loading: false, closing: false, resolve },
                ]);
            });

        return {
            open: openDialog,
            confirm: async (options) => (await openDialog(options)).confirmed,
            alert: async (options) => {
                await openDialog({ showCancel: false, ...options });
            },
            prompt: async (options) => {
                const result = await openDialog({ showInput: true, ...options });
                return result.confirmed ? (result.value ?? '') : null;
            },
        };
    }, []);

    return (
        <DialogContext.Provider value={api}>
            {children}
            {entries.length ? (
                <div className="relative z-9999">
                    {entries.map((entry) => (
                        <DialogItem
                            key={entry.id}
                            entry={entry}
                            onConfirm={() => confirm(entry.id)}
                            onCancel={() => cancel(entry.id)}
                            onInput={(value) => update(entry.id, { value })}
                            onGone={() => gone(entry.id)}
                        />
                    ))}
                </div>
            ) : null}
        </DialogContext.Provider>
    );
}
