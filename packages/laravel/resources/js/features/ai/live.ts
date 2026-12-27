/**
 * The AI widgets' live props, and the tree's items, for a server that renders them again (a Livewire update).
 *
 * The view keeps them out of `x-data`, in the root's `data-live` attribute: a changed `x-data`
 * makes Alpine build the component again, and the page then stays as it was (Livewire 3.7 and
 * 3.8.3) or the widget starts over (3.8.15, 4). Livewire rewrites `data-live` instead, and the
 * widget passes its own sync() what the new render changed, as the React and Vue components do
 * with their props: only the props that changed (what the user opened or closed stays so), and
 * with a new list the props that place it. The settings left in `x-data` (autoPlay, loop, the
 * delays, maxHeight) are the first render's: a render that changes them builds it again.
 */

export type Live = Record<string, unknown>;

/** Where a new list stands: the props sent along with it. */
export interface Place {
    list: string;
    with(now: Live): Live;
}

/** The props in the root's `data-live`, or none. */
export function readLive(el: Element | null | undefined): Live {
    const text = el?.getAttribute?.('data-live');
    if (!text) return {};
    try {
        const value = JSON.parse(text);

        return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    } catch {
        return {};
    }
}

/** The props given to the widget, with what `data-live` holds over them. */
export function withLive<T extends object>(config: T, magics: unknown): T {
    const el = (magics as { $el?: Element } | undefined)?.$el;

    return { ...config, ...readLive(el) };
}

const key = (value: unknown): string => (value === undefined ? 'undefined' : JSON.stringify(value));

/** The props that changed since `seen`, which then holds them; with a new list, the props that place it. */
export function changedLive(seen: Record<string, string>, now: Live, place: Place): Live | null {
    let next: Live | null = null;
    for (const [name, value] of Object.entries(now)) {
        const text = key(value);
        if (seen[name] === text) continue;
        seen[name] = text;
        (next ??= {})[name] = value;
    }
    if (next && place.list in next) Object.assign(next, place.with(now));

    return next;
}

/** Each new `data-live` on the root goes to sync(), changed props only. Returns the stop. */
export function watchLive(el: Element | undefined, place: Place, sync: (next: Live) => void): () => void {
    if (!el || typeof MutationObserver === 'undefined') return () => {};
    const seen: Record<string, string> = {};
    changedLive(seen, readLive(el), place);
    const observer = new MutationObserver(() => {
        const next = changedLive(seen, readLive(el), place);
        if (next) sync(next);
    });
    observer.observe(el, { attributes: true, attributeFilter: ['data-live'] });

    return () => observer.disconnect();
}

/** A new reasoning comes with where it stands: done, or so many steps shown. */
export const thinkingPlace: Place = {
    list: 'steps',
    with: (now) => (now.done ? { done: true } : typeof now.revealed === 'number' ? { revealed: now.revealed } : {}),
};

/** New sources come with done or not. */
export const searchPlace: Place = { list: 'sources', with: (now) => ({ done: Boolean(now.done) }) };

/** New items come with done and the current one. */
export const todoPlace: Place = {
    list: 'items',
    with: (now) => ({
        ...(now.done ? { done: true } : {}),
        ...(typeof now.current === 'number' ? { current: now.current } : {}),
    }),
};
