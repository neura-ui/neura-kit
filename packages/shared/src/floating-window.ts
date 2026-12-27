import { componentDefault, roundedClass, shadowClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { NativeWindow, WINDOW_EDGES, type WindowOptions, type WindowPlacement } from '../../laravel/resources/js/features/overlays/floating-window/NativeWindow';
import { described, identity } from './overlay-manager';
import { cx, own } from './utils';

/**
 * <neura::floating-window> and <neura::floating-window-manager> for the component packages.
 *
 * The window is the kit's own (packages/laravel/resources/js/features/overlays/floating-window/NativeWindow.ts),
 * the same file as on a Blade page: its place, its order among the others, its keys and its focus.
 * Here is what stands around it: the look, the settings from the kit's config, and the manager,
 * which holds what Livewire's does (src/Components/Atoms/FloatingWindowManager.php).
 */
export { NativeWindow, WINDOW_EDGES };
export type { WindowPlacement };

/** How a window opens and what it lets one do. */
export interface FloatingWindowOptions extends WindowOptions {
    /** Pixels, or a CSS length in px, rem, vw, vh or %: 480 by default. */
    width?: number | string | null;
    /** 600 by default. */
    height?: number | string | null;
    /** It gets no smaller: 280 by 200 by default. */
    minWidth?: number | string | null;
    minHeight?: number | string | null;
    /** bottom-right by default. */
    placement?: WindowPlacement | (string & {}) | null;
}

/** How one opening from code behaves. */
export interface FloatingWindowAttributes extends FloatingWindowOptions {
    /** Closed, its component goes (true); false keeps it, state and all, for the next time. */
    destroyOnClose?: boolean;
    /** It has closed. */
    onClose?: () => void;
}

/** WindowSettings::make(): what is given, else the kit's config. */
export function windowSettings(given: FloatingWindowOptions, config: NeuraKitStyleConfig): WindowOptions {
    const or = (value: unknown, name: string) => (value ?? componentDefault('floating-window', name, config)) as string | number | null;

    return {
        width: or(given.width, 'width'),
        height: or(given.height, 'height'),
        minWidth: or(given.minWidth, 'min-width'),
        minHeight: or(given.minHeight, 'min-height'),
        placement: or(given.placement, 'placement') as string,
        draggable: given.draggable ?? true,
        resizable: given.resizable ?? true,
        expandable: given.expandable ?? true,
        closeOnEscape: Boolean(or(given.closeOnEscape, 'close-on-escape')),
    };
}

export const windowClass = (config: NeuraKitStyleConfig): string =>
    cx('nk-window', roundedClass(componentDefault('floating-window', 'rounded', config), config), shadowClass(componentDefault('floating-window', 'shadow', config), config));

/** Its motion (packages/theme, floating-window.css). */
export const WINDOW_MOTION = { enter: 'nk-window-enter', enterFrom: 'nk-window-from', enterTo: 'nk-window-to', leave: 'nk-window-leave', leaveFrom: 'nk-window-to', leaveTo: 'nk-window-from' };

// packages/laravel/resources/views/neura/floating-window/{header,body,footer}.blade.php
export const windowBodyClass = (padding: boolean): string => cx('nk-window-body', padding && 'px-4 py-4');
export const WINDOW_ALIGN: Record<string, string> = { left: 'justify-start', center: 'justify-center', right: 'justify-end', between: 'justify-between' };
export const windowFooterClass = (align: string | undefined): string => cx('nk-window-footer', own(WINDOW_ALIGN, align, 'justify-end'));

export interface WindowEntry<C> {
    /** One opening: what the framework keys its window by. */
    key: string;
    /** The component and its props: the same ones, the same id. */
    id: string;
    component: C;
    props: Record<string, unknown>;
    attributes: FloatingWindowAttributes;
    open: boolean;
    /** How many times it was asked for: again, it comes to the front. */
    asked: number;
}

export interface OpenWindows {
    /** What is open, from the back to the front. */
    ids: string[];
    /** The one in front. */
    active: string | null;
}

export interface WindowApi<C> {
    /** Opens a component, or the name it is registered under, in a window; returns its id. The same one with the same props comes to the front as it is; closed and kept, it takes these attributes. */
    open(component: C | string, props?: Record<string, unknown>, attributes?: FloatingWindowAttributes): string;
    /** Closes the window of that id; the one in front without it. */
    close(id?: string): void;
    closeAll(): void;
}

export interface WindowManagerOptions<C> {
    /** The component a name is registered under. */
    find(name: string): C | undefined;
    /** Something changed: draw again. */
    notify(): void;
}

/** The windows opened from code: any number, each on its own, with no stack under the one in front. */
export function createWindowManager<C>({ find, notify }: WindowManagerOptions<C>) {
    const ids = new Map<string, string>();
    const listeners = new Set<() => void>();
    let entries: WindowEntry<C>[] = [];
    /** From the back to the front. */
    let order: string[] = [];
    let opened = 0;
    let now: OpenWindows = { ids: [], active: null };

    const changed = () => {
        if (order.join() !== now.ids.join()) {
            now = { ids: order, active: order.at(-1) ?? null };
            for (const listener of [...listeners]) listener();
        }
        notify();
    };
    const patch = (id: string, change: Partial<WindowEntry<C>>) => {
        entries = entries.map((entry) => (entry.id === id ? { ...entry, ...change } : entry));
    };

    const api: WindowApi<C> = {
        open(component, props = {}, attributes = {}) {
            const found = typeof component === 'string' ? find(component) : component;
            if (!found) throw new Error(`No floating window is registered as "${String(component)}".`);
            const what = `${typeof found === 'object' || typeof found === 'function' ? identity(found as object) : String(found)}${described(props)}`;
            if (!ids.has(what)) ids.set(what, `window-${ids.size + 1}`);
            const id = ids.get(what)!;
            const there = entries.find((entry) => entry.id === id);
            // One still open stays as it is; one that was closed takes what this opening gives.
            if (there) patch(id, { open: true, asked: there.asked + 1, ...(there.open ? null : { attributes: { ...there.attributes, ...attributes } }) });
            else entries = [...entries, { key: `${id}/${++opened}`, id, component: found, props, attributes, open: true, asked: 0 }];
            order = [...order.filter((one) => one !== id), id];
            changed();

            return id;
        },

        close(id = order.at(-1)) {
            const entry = entries.find((one) => one.id === id && one.open);
            if (!entry) return;
            patch(entry.id, { open: false });
            order = order.filter((one) => one !== entry.id);
            changed();
            entry.attributes.onClose?.();
        },

        closeAll() {
            for (const id of [...order].reverse()) api.close(id);
        },
    };

    return {
        api,
        /** What is open: the same object until it changes. */
        opened: () => now,
        subscribe(listener: () => void) {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
        entries: () => entries,
        /** Its window came to the front: pressed, or focused. */
        front(id: string) {
            if (order.at(-1) === id || !order.includes(id)) return;
            order = [...order.filter((one) => one !== id), id];
            changed();
        },
        /** A closed window has left the page. */
        gone(key: string) {
            const entry = entries.find((one) => one.key === key);
            if (!entry || entry.open || entry.attributes.destroyOnClose === false) return;
            entries = entries.filter((one) => one !== entry);
            changed();
        },
    };
}

export type WindowManager<C> = ReturnType<typeof createWindowManager<C>>;
