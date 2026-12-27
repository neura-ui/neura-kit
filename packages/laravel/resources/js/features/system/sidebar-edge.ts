/**
 * The edge of a `resizable` sidebar: dragged, or moved with the arrows, it sets the sidebar's width.
 *
 * The width is a variable of the page (`--nk-sidebar-size`), read by themes/sidebar.css: a layout
 * drawn again by the server keeps it. It is remembered as the fold is, and set before the first
 * paint by the script beside the handle (`sidebarWidthScript`, sidebar/resizer.blade.php).
 *
 * No framework in it: every version of the kit runs this file.
 */

export const SIDEBAR_WIDTH_KEY = '_x_sidebarWidth';

/** Under this part of its least width, a sidebar that folds is folded. */
const FOLDS_UNDER = 0.6;
const STEP = 16;
const BIG_STEP = 64;

export interface SidebarLimits {
    min: number;
    max: number;
}

export interface SidebarEdgeOptions extends SidebarLimits {
    /** The width it starts at, and goes back to. */
    width: number;
}

export type SidebarMove = { width: number } | { folded: true };

/** Where a drag leaves the sidebar: a width it can have, or folded when it is dragged past its least. */
export function dragTo(wanted: number, { min, max }: SidebarLimits, folds: boolean): SidebarMove {
    if (folds && wanted < min * FOLDS_UNDER) return { folded: true };

    return { width: Math.round(Math.min(max, Math.max(min, wanted))) };
}

/** The width a key gives; null for a key that is not the handle's. */
export function keyTo(key: string, shift: boolean, width: number, { min, max }: SidebarLimits, rtl = false): number | null {
    const step = (shift ? BIG_STEP : STEP) * (rtl ? -1 : 1);
    const wanted = { ArrowRight: width + step, ArrowLeft: width - step, Home: min, End: max }[key];

    return wanted === undefined ? null : Math.min(max, Math.max(min, wanted));
}

/** What the sidebar is in: a layout that may fold it. */
export interface SidebarFold {
    folds: boolean;
    folded: boolean;
    toggle(): void;
}

export interface SidebarEdgeHost {
    handle(): HTMLElement;
    /** Null outside a layout. */
    layout(): SidebarFold | null;
    /** Its width now, to be told to a screen reader. */
    sized(width: number): void;
}

export class SidebarEdge {
    size: number;
    options: SidebarEdgeOptions;
    private readonly host: SidebarEdgeHost;
    /** Where the sidebar's other edge is while it is dragged; null at rest. */
    private drag: { edge: number; rtl: boolean } | null = null;
    private letGo: (() => void) | null = null;

    constructor(host: SidebarEdgeHost, options: SidebarEdgeOptions) {
        this.host = host;
        this.options = options;
        this.size = options.width;
    }

    start(): void {
        let kept = NaN;
        try {
            kept = Number(localStorage.getItem(SIDEBAR_WIDTH_KEY) ?? NaN);
        } catch { /* No storage: it starts at its width. */ }
        this.resize(Number.isFinite(kept) ? kept : this.options.width, false);
    }

    stop(): void {
        this.drop();
    }

    resize(width: number, keep = true): void {
        const { min, max } = this.options;
        this.size = Math.min(max, Math.max(min, Math.round(width)));
        document.documentElement.style.setProperty('--nk-sidebar-size', `${this.size}px`);
        this.host.sized(this.size);
        if (!keep) return;
        try {
            localStorage.setItem(SIDEBAR_WIDTH_KEY, String(this.size));
        } catch { /* Kept for this page alone. */ }
    }

    /** Back to the width it starts at. */
    reset(): void {
        this.resize(this.options.width);
    }

    private fold(fold: boolean): void {
        const layout = this.host.layout();
        if (layout?.folds && layout.folded !== fold) layout.toggle();
    }

    grab(event: PointerEvent): void {
        if (event.button !== 0 || this.drag) return;
        const handle = this.host.handle();
        const box = (handle.closest('[data-slot=sidebar]') as HTMLElement).getBoundingClientRect();
        const rtl = getComputedStyle(handle).direction === 'rtl';
        // From where the edge is, not the pointer: it does not jump when it is taken.
        this.drag = { edge: rtl ? box.right + (event.clientX - box.left) : box.left + (event.clientX - box.right), rtl };
        // The capture keeps the pointer over an iframe and out of the window. It may be refused, without a
        // word: the pointer is followed from the window.
        try { handle.setPointerCapture(event.pointerId); } catch { /* A pointer already gone. */ }
        const follow = (moved: PointerEvent) => { if (moved.pointerId === event.pointerId) this.pull(moved); };
        const end = (ended: PointerEvent) => { if (ended.pointerId === event.pointerId) this.drop(); };
        window.addEventListener('pointermove', follow);
        window.addEventListener('pointerup', end);
        window.addEventListener('pointercancel', end);
        this.letGo = () => {
            window.removeEventListener('pointermove', follow);
            window.removeEventListener('pointerup', end);
            window.removeEventListener('pointercancel', end);
        };
        document.documentElement.setAttribute('data-nk-sidebar-dragged', '');
        // Else the page's text is selected on the way; the focus, which this stops too, is given.
        event.preventDefault();
        handle.focus({ preventScroll: true });
    }

    private pull(event: PointerEvent): void {
        if (!this.drag) return;
        const { edge, rtl } = this.drag;
        const to = dragTo(rtl ? edge - event.clientX : event.clientX - edge, this.options, !!this.host.layout()?.folds);
        this.fold('folded' in to);
        if ('width' in to) this.resize(to.width);
    }

    private drop(): void {
        if (!this.drag) return;
        this.drag = null;
        this.letGo?.();
        this.letGo = null;
        document.documentElement.removeAttribute('data-nk-sidebar-dragged');
    }

    key(event: KeyboardEvent): void {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const layout = this.host.layout();
        if (event.key === 'Enter' && layout?.folds) {
            event.preventDefault();
            layout.toggle();
            return;
        }
        const width = keyTo(event.key, event.shiftKey, this.size, this.options, getComputedStyle(this.host.handle()).direction === 'rtl');
        if (width === null) return;
        event.preventDefault();
        this.fold(false);
        this.resize(width);
    }
}
