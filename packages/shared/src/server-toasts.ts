/**
 * Toasts queued on the server (NeuraKit::toast()->success() in a controller), as Laravel
 * hands them to a page: the `neuraKit.toasts` prop that ShareWithInertia shares, or any JSON
 * built from NeuraKit::props().
 */
export interface ServerToast {
    id: string;
    content: string;
    type: 'success' | 'error' | 'warning' | 'info';
    /** Milliseconds; 0 stays until closed. */
    duration: number;
}

/** What NeuraKit::props() returns, shared by ShareWithInertia under `neuraKit`. */
export interface NeuraKitProps {
    toasts?: ServerToast[];
}

interface Input {
    content: string;
    type?: string;
    duration?: number;
}

/**
 * The server toasts shown since the page loaded, for every provider: page props come back
 * unchanged on a re-render or a history visit, and a layout that is not persistent mounts
 * a new provider on each visit. Only effects touch it, never a server render.
 */
const shown = new Set<string>();

/**
 * Adds the toasts of `list` not shown yet, oldest first, and marks them shown. The id keeps
 * a toast from showing twice (one without an id is known by its content, type and duration).
 * A hard reload starts the record again.
 */
export function showServerToasts(list: unknown, add: (input: Input) => unknown, seen: Set<string> = shown): void {
    if (!Array.isArray(list)) return;
    for (const toast of list) {
        if (!toast || typeof toast !== 'object') continue;
        const { id, content, type, duration } = toast as Partial<ServerToast>;
        if (typeof content !== 'string' || content === '') continue;
        const key = typeof id === 'string' && id !== '' ? id : JSON.stringify([content, type, duration]);
        if (seen.has(key)) continue;
        seen.add(key);
        add({ content, type: typeof type === 'string' ? type : undefined, duration: typeof duration === 'number' ? duration : undefined });
    }
}
