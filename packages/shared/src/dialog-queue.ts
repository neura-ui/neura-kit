/**
 * The dialogs opened from code (<neura::dialog-manager>), for the component packages: the
 * queue, the promises, and what confirm and cancel do. The framework renders `list()` and
 * calls `confirm`, `cancel`, `input` and `gone`; `subscribe` tells it when to render again.
 *
 * Where the Blade manager calls a Livewire method, `onConfirm` and `onCancel` are plain
 * functions; while an `onConfirm` promise runs, the dialog is `loading`. A failing callback
 * is logged and the dialog closes unconfirmed, as the Blade manager does.
 */

export interface QueueOptions {
    showCancel?: boolean;
    /** A text field, for prompt(). */
    showInput?: boolean;
    inputValue?: string;
    /** Runs on confirm, with the typed text or true; the dialog waits for a promise. */
    onConfirm?: (value: string | true) => unknown;
    onCancel?: () => unknown;
}

export interface DialogResult {
    confirmed: boolean;
    /** The typed text, for a dialog with a field. */
    value?: string;
}

export interface DialogEntry<O> {
    id: number;
    options: O;
    value: string;
    loading: boolean;
    /** Answered: leaving the page, through its leave transition. */
    closing: boolean;
}

export interface DialogApi<O> {
    open(options: O): Promise<DialogResult>;
    /** True when confirmed. */
    confirm(options: O): Promise<boolean>;
    /** One button; resolves when it is closed. */
    alert(options: O): Promise<void>;
    /** The typed text, or null when cancelled. */
    prompt(options: O): Promise<string | null>;
}

export function createDialogQueue<O extends QueueOptions>() {
    let entries: Array<DialogEntry<O>> = [];
    const resolvers = new Map<number, (result: DialogResult) => void>();
    const listeners = new Set<() => void>();
    let seq = 0;

    const set = (next: Array<DialogEntry<O>>) => {
        entries = next;
        for (const listener of listeners) listener();
    };
    const find = (id: number) => entries.find((entry) => entry.id === id);
    const update = (id: number, change: Partial<DialogEntry<O>>) =>
        set(entries.map((entry) => (entry.id === id ? { ...entry, ...change } : entry)));

    const finish = (id: number, result: DialogResult) => {
        const entry = find(id);
        if (!entry || entry.closing) return;
        update(id, { closing: true, loading: false });
        resolvers.get(id)?.(result);
        resolvers.delete(id);
    };

    const open = (options: O) =>
        new Promise<DialogResult>((resolve) => {
            const id = ++seq;
            resolvers.set(id, resolve);
            set([...entries, { id, options, value: options.inputValue ?? '', loading: false, closing: false }]);
        });

    const api: DialogApi<O> = {
        open,
        confirm: async (options) => (await open(options)).confirmed,
        alert: async (options) => {
            await open({ showCancel: false, ...options });
        },
        prompt: async (options) => {
            const result = await open({ showInput: true, ...options });
            return result.confirmed ? (result.value ?? '') : null;
        },
    };

    return {
        api,
        /** The same array until something changes. */
        list: () => entries,
        subscribe(listener: () => void) {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
        /** Some dialog is showing and not yet answered. */
        isOpen: () => entries.some((entry) => !entry.closing),
        /** The unanswered dialog in front, the one Escape cancels. */
        front: () => [...entries].reverse().find((entry) => !entry.closing),

        async confirm(id: number) {
            const entry = find(id);
            if (!entry || entry.loading || entry.closing) return;
            const value = entry.options.showInput ? entry.value : true;
            update(id, { loading: true });
            try {
                await entry.options.onConfirm?.(value);
                finish(id, entry.options.showInput ? { confirmed: true, value: entry.value } : { confirmed: true });
            } catch (error) {
                console.error('Error executing dialog onConfirm callback:', error);
                finish(id, { confirmed: false });
            }
        },

        async cancel(id: number) {
            const entry = find(id);
            if (!entry || entry.loading || entry.closing) return;
            try {
                await entry.options.onCancel?.();
            } catch (error) {
                console.error('Error executing dialog onCancel callback:', error);
            } finally {
                finish(id, { confirmed: false });
            }
        },

        input(id: number, value: string) {
            update(id, { value });
        },

        /** Its leave transition is over: off the page. */
        gone(id: number) {
            set(entries.filter((entry) => entry.id !== id));
        },
    };
}

export type DialogQueue<O extends QueueOptions> = ReturnType<typeof createDialogQueue<O>>;
