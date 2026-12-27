import { SIDEBAR_WIDTH_KEY, SidebarEdge, type SidebarEdgeOptions, type SidebarFold } from '../../laravel/resources/js/features/system/sidebar-edge';
import { cx } from './utils';

export { SidebarEdge, type SidebarEdgeOptions };

/**
 * The app shell: <neura::layout> (packages/laravel/resources/views/neura/layout) and <neura::sidebar>
 * (packages/laravel/resources/views/neura/sidebar). The classes are the views' own; the state is the one
 * their x-data keeps, under the same storage key, so a page drawn by Blade and one drawn by
 * React or Vue remember the same folded sidebar.
 */

export type LayoutVariant = 'with-sidebar-header' | 'with-sidebar-only' | 'without-sidebar';
export type LayoutVariantName = LayoutVariant | 'full' | 'sidebar';
export type LayoutTheme = 'default' | 'contrast' | 'muted' | 'accent';
export type LayoutAccent = 'blue' | 'indigo' | 'purple' | 'rose' | 'red' | 'orange' | 'green' | 'teal' | 'cyan';

/** The variant drawn: `full` is the one with a header, `sidebar` and any other the sidebar only. */
export function layoutVariant(variant: string | undefined): LayoutVariant {
    if (variant === 'with-sidebar-header' || variant === 'full') return 'with-sidebar-header';
    if (variant === 'without-sidebar') return 'without-sidebar';
    return 'with-sidebar-only';
}

const SIDEBAR_ONLY = [
    '[--sidebar-width:16rem]',
    'data-[collapsed]:[--sidebar-width:4rem]',
    '[--header-height:4rem]',

    'grid items-start h-screen overflow-hidden min-h-screen text-fg',
    'grid-cols-1 grid-rows-[auto_1fr]',
    "[grid-template-areas:'bar'_'main']",

    '[&_[data-slot=sidebar]]:fixed [&_[data-slot=sidebar]]:inset-y-0 [&_[data-slot=sidebar]]:left-0',
    '[&_[data-slot=sidebar]]:z-50 [&_[data-slot=sidebar]]:w-[var(--sidebar-width)]',
    '[&_[data-slot=sidebar]]:transition-[translate,visibility] [&_[data-slot=sidebar]]:duration-standard [&_[data-slot=sidebar]]:ease-standard',
    '[&_[data-slot=sidebar]]:-translate-x-full',
    'data-[sidebar-open]:[&_[data-slot=sidebar]]:translate-x-0',
    // A shut drawer is out of reach of the keyboard, not only out of sight.
    'max-md:[&_[data-slot=sidebar]]:invisible max-md:data-[sidebar-open]:[&_[data-slot=sidebar]]:visible',

    'md:grid-cols-[var(--sidebar-width)_1fr] md:grid-rows-[1fr]',
    'md:data-[collapsed]:grid-cols-[var(--sidebar-width)_1fr]',
    "md:[grid-template-areas:'sidebar_main']",
    'md:[&_[data-slot=sidebar]]:relative md:[&_[data-slot=sidebar]]:translate-x-0',
    'md:[&_[data-slot=sidebar]]:z-auto md:[&_[data-slot=sidebar]]:overflow-visible',
    'md:data-[collapsed]:[&_[data-slot=sidebar]]:w-[var(--sidebar-width)]',

    'lg:grid-cols-[var(--sidebar-width)_1fr] lg:grid-rows-1',
    "lg:[grid-template-areas:'sidebar_main']",
    'lg:[&_[data-slot=sidebar]]:w-auto lg:grid-cols-[var(--sidebar-width)_1fr]',
    'data-[collapsed]:lg:grid-cols-[var(--sidebar-width)_1fr]',
    "data-[collapsed]:lg:[grid-template-areas:'sidebar_main']",
    'data-[collapsed]:[&_[data-slot=sidebar]]:lg:w-[var(--sidebar-width)]',
    'data-[collapsed]:[&_[data-slot=sidebar]]:lg:overflow-visible',
];

const SIDEBAR_HEADER = [
    '[--sidebar-width:16rem]',
    'data-[collapsed]:[--sidebar-width:4rem]',
    '[--header-height:4rem]',

    'grid h-screen overflow-hidden min-h-screen text-fg',
    'grid-cols-1 grid-rows-[var(--header-height)_1fr]',
    "[grid-template-areas:'header'_'main']",

    '[&_[data-slot=header]]:sticky [&_[data-slot=header]]:top-0 [&_[data-slot=header]]:z-50 [&_[data-slot=header]]:h-[var(--header-height)]',

    '[&_[data-slot=sidebar]]:fixed [&_[data-slot=sidebar]]:inset-y-0 [&_[data-slot=sidebar]]:left-0',
    '[&_[data-slot=sidebar]]:top-[var(--header-height)] [&_[data-slot=sidebar]]:h-[calc(100vh-var(--header-height))]',
    '[&_[data-slot=sidebar]]:z-40 [&_[data-slot=sidebar]]:w-[var(--sidebar-width)]',
    '[&_[data-slot=sidebar]]:transition-[translate,visibility] [&_[data-slot=sidebar]]:duration-standard [&_[data-slot=sidebar]]:ease-standard',
    '[&_[data-slot=sidebar]]:-translate-x-full',
    'data-[sidebar-open]:[&_[data-slot=sidebar]]:translate-x-0',
    // A shut drawer is out of reach of the keyboard, not only out of sight.
    'max-md:[&_[data-slot=sidebar]]:invisible max-md:data-[sidebar-open]:[&_[data-slot=sidebar]]:visible',

    'md:grid-cols-[var(--sidebar-width)_1fr] md:grid-rows-[var(--header-height)_1fr]',
    "md:[grid-template-areas:'header_header'_'sidebar_main']",
    'md:[&_[data-slot=header]]:col-span-2',
    'md:[&_[data-slot=sidebar]]:relative md:[&_[data-slot=sidebar]]:translate-x-0',
    'md:[&_[data-slot=sidebar]]:z-auto md:[&_[data-slot=sidebar]]:h-auto',
    'md:[&_[data-slot=sidebar]]:top-0 md:[&_[data-slot=sidebar]]:inset-y-auto',
    'md:[&_[data-slot=sidebar]]:overflow-visible',

    'lg:grid-cols-[var(--sidebar-width)_1fr] lg:grid-rows-[var(--header-height)_1fr]',
    "lg:[grid-template-areas:'header_header'_'sidebar_main']",
    'data-[collapsed]:lg:grid-cols-[var(--sidebar-width)_1fr]',
    'lg:[&_[data-slot=header]]:col-span-2',
    'lg:[&_[data-slot=sidebar]]:overflow-visible',
];

const WITHOUT_SIDEBAR = [
    '[--header-height:4rem]',
    'grid h-screen overflow-hidden min-h-screen text-fg',
    'grid-cols-1 grid-rows-[var(--header-height)_1fr]',
    "[grid-template-areas:'header'_'main']",
    '[&_[data-slot=header]]:sticky [&_[data-slot=header]]:top-0 [&_[data-slot=header]]:z-50 [&_[data-slot=header]]:h-[var(--header-height)]',
];

export const LAYOUT_CLASSES: Record<LayoutVariant, string> = {
    'with-sidebar-only': SIDEBAR_ONLY.join(' '),
    'with-sidebar-header': SIDEBAR_HEADER.join(' '),
    'without-sidebar': WITHOUT_SIDEBAR.join(' '),
};

const THEMES: Record<string, string> = { contrast: 'nk-layout--contrast', muted: 'nk-layout--muted', accent: 'nk-layout--accent' };
const theme = (name: string | undefined) => (name && Object.prototype.hasOwnProperty.call(THEMES, name) ? THEMES[name] : undefined);

/** The theme's class, after the variant's and before the app's own; none for an unknown theme. */
export function layoutClass(variant: LayoutVariant, themeName: string | undefined, className?: string): string {
    return cx(LAYOUT_CLASSES[variant], theme(themeName), className);
}

const ACCENTS: Record<LayoutAccent, { light: string; dark: string; sep: string }> = {
    blue: { light: 'oklch(0.97 0.012 260)', dark: 'oklch(0.16 0.025 260)', sep: 'oklch(0.90 0.02 260)' },
    indigo: { light: 'oklch(0.97 0.012 275)', dark: 'oklch(0.16 0.025 275)', sep: 'oklch(0.90 0.02 275)' },
    purple: { light: 'oklch(0.97 0.012 295)', dark: 'oklch(0.16 0.025 295)', sep: 'oklch(0.90 0.02 295)' },
    rose: { light: 'oklch(0.97 0.012 350)', dark: 'oklch(0.16 0.025 350)', sep: 'oklch(0.90 0.02 350)' },
    red: { light: 'oklch(0.97 0.012 25)', dark: 'oklch(0.16 0.025 25)', sep: 'oklch(0.90 0.02 25)' },
    orange: { light: 'oklch(0.97 0.012 55)', dark: 'oklch(0.16 0.025 55)', sep: 'oklch(0.90 0.02 55)' },
    green: { light: 'oklch(0.97 0.012 145)', dark: 'oklch(0.16 0.025 145)', sep: 'oklch(0.90 0.02 145)' },
    teal: { light: 'oklch(0.97 0.012 175)', dark: 'oklch(0.16 0.025 175)', sep: 'oklch(0.90 0.02 175)' },
    cyan: { light: 'oklch(0.97 0.012 210)', dark: 'oklch(0.16 0.025 210)', sep: 'oklch(0.90 0.02 210)' },
};

/** The accent colour's three variables, which the `accent` theme reads; none for an unknown colour. */
export function layoutAccentStyle(accent: string | null | undefined): Record<string, string> {
    const colour = accent && Object.prototype.hasOwnProperty.call(ACCENTS, accent) ? ACCENTS[accent as LayoutAccent] : undefined;
    if (!colour) return {};

    return { '--nk-accent-surface': colour.light, '--nk-accent-surface-dark': colour.dark, '--nk-accent-separator': colour.sep };
}

/**
 * The sidebar-only layout's way to its drawer on a phone, unless the page brings its own (a
 * header, or a toggle in the main pane).
 */
export const LAYOUT_BAR_CLASS =
    '[grid-area:bar] flex min-h-(--header-height) items-center border-b border-separator bg-surface px-3 sm:px-6 md:hidden in-[[data-slot=layout]:is(:not(:has([data-slot=sidebar])),:has([data-slot=header],[data-slot=main]_[data-slot=sidebar-toggle]))]:hidden';
export const LAYOUT_BAR_TOGGLE_CLASS = 'shrink-0 -ml-1';

/** The dimmed page behind the open drawer, on a phone. */
export const LAYOUT_OVERLAY_CLASSES: Record<Exclude<LayoutVariant, 'without-sidebar'>, string> = {
    'with-sidebar-only': 'fixed inset-0 bg-surface-overlay z-40 md:hidden',
    'with-sidebar-header': 'fixed inset-0 top-[var(--header-height)] bg-surface-overlay z-30 md:hidden',
};

/** The overlay's x-transition. */
export const LAYOUT_OVERLAY_FADE = {
    enter: 'transition-opacity duration-standard ease-enter',
    enterFrom: 'opacity-0',
    enterTo: 'opacity-100',
    leave: 'transition-opacity duration-fast ease-standard',
    leaveFrom: 'opacity-100',
    leaveTo: 'opacity-0',
};

/**
 * <neura::layout.runtime>: the script Blade writes after the layout, which runs as the page
 * is read, before any framework does: a drawer on a phone, folded on a tablet, as it was left
 * on a desktop, so the first paint is already right. Word for word.
 */
export function layoutRuntimeScript(collapsable: boolean): string {
    // Line by line, with the view's indentation (its blank lines keep their spaces).
    const restore = collapsable
        ? [
              '                            // A drawer on a phone, folded on a tablet, as it was left on a desktop.',
              "                const folded = !mqMobile.matches && (mqTablet.matches || localStorage.getItem('_x_collapsedSidebar') === 'true');",
              '',
              '                if (folded) {',
              "                    layout.setAttribute('data-collapsed', 'true');",
              '                } else {',
              "                    layout.removeAttribute('data-collapsed');",
              '                }',
          ]
        : [];

    return [
        '',
        '    (function () {',
        '        try {',
        '            const layout = document.querySelector(\'[data-slot="layout"]\');',
        '            if (!layout) return;',
        '    ',
        "            const mqMobile = window.matchMedia('(max-width: 767px)');",
        "            const mqTablet = window.matchMedia('(min-width: 768px) and (max-width: 1023px)');",
        '',
        ...restore,
        '            ',
        '            if (mqMobile.matches) {',
        "                layout.setAttribute('data-in-mobile', 'true');",
        '            }',
        '    ',
        '            if (mqTablet.matches) {',
        "                layout.setAttribute('data-in-tablet', 'true');",
        '            }',
        '        } catch (e) {',
        "            console.warn('Init layout failed:', e);",
        '        }',
        '    })();',
        '    ',
    ].join('\n');
}

export const SIDEBAR_CLASS =
    'isolate [grid-area:sidebar] z-40 flex flex-col self-stretch min-h-0 bg-surface backdrop-blur-xl border-r border-separator transition-[width] duration-considered ease-standard overflow-x-visible';

export function sidebarContentClass(scrollable: boolean): string {
    return cx('flex flex-col flex-1 min-h-0', scrollable && 'overflow-y-auto overflow-x-hidden');
}

export const SIDEBAR_HEADER_CLASS =
    'group/brand relative flex shrink-0 items-center justify-between gap-2 w-full min-h-(--header-height) px-4 in-data-collapsed:justify-center in-data-collapsed:px-0';

export function sidebarBrandClass(collapsable: boolean): string {
    return cx(
        'grow min-w-0 max-w-full',
        'in-data-collapsed:flex in-data-collapsed:grow-0 in-data-collapsed:justify-center',
        'in-data-collapsed:[&_[data-slot=brand-name]]:sr-only',
        collapsable && 'in-data-collapsed:group-hover/brand:opacity-0 in-data-collapsed:group-has-[[data-slot=sidebar-toggle]:focus-visible]/brand:opacity-0',
    );
}

/**
 * The brand row's toggle: shown on hover, to the keyboard and to a finger, and over the mark
 * once folded. In a layout that does not fold it is only there on a phone, to shut the drawer.
 */
export const SIDEBAR_BRAND_TOGGLE_CLASS =
    'opacity-0 group-hover/brand:opacity-100 focus-visible:opacity-100 [[data-slot=layout]:not([data-collapsed])_&]:pointer-coarse:opacity-100 transition-opacity duration-fast ease-standard in-data-collapsed:absolute in-data-collapsed:inset-0 in-data-collapsed:m-auto md:in-[[data-slot=layout]:not([data-collapsable])]:hidden';

export const SIDEBAR_TOGGLE_CLASS =
    'relative inline-flex items-center justify-center size-7 rounded-md cursor-pointer text-neutral-400 dark:text-neutral-500 hover:text-neutral-600 dark:hover:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/[0.06] active:bg-neutral-200 dark:active:bg-white/10 transition-all duration-fast ease-standard';

export const SIDEBAR_TOGGLE_MOBILE_CLASS =
    'relative inline-flex items-center justify-center size-9 rounded-lg cursor-pointer text-fg-muted hover:text-fg hover:bg-neutral-100 dark:hover:bg-white/5 transition-colors duration-fast ease-standard';

/** The toggle's name: the view writes it in English, whatever the page's language. */

export const SIDEBAR_SPACER_CLASS = 'flex-1 pointer-events-none';

export function layoutHeaderClass(sticky: boolean): string {
    return cx('[grid-area:header]', 'z-40 min-h-[var(--header-height)]', 'border-b flex items-center', 'border-separator', sticky && 'sticky top-0 bg-surface backdrop-blur-xl');
}

const HEADER_SIZES: Record<string, string> = {
    xs: 'max-w-xl',
    sm: 'max-w-2xl',
    md: 'max-w-4xl',
    lg: 'max-w-6xl',
    xl: 'max-w-7xl',
    '2xl': 'max-w-8xl',
    '3xl': 'max-w-9xl',
    '4xl': 'max-w-10xl',
    '5xl': 'max-w-11xl',
    '6xl': 'max-w-12xl',
    '7xl': 'max-w-13xl',
    '8xl': 'max-w-14xl',
    '9xl': 'max-w-15xl',
    full: 'max-w-full',
};

/** The header's row: an unknown size is max-w-5xl, as in the view. */
export function layoutHeaderContainerClass(size: string, centered: boolean): string {
    return cx('w-full px-3 sm:px-6 lg:px-8', centered && 'mx-auto', Object.prototype.hasOwnProperty.call(HEADER_SIZES, size) ? HEADER_SIZES[size] : 'max-w-5xl', 'flex items-center gap-2 sm:gap-4 min-w-0');
}

/** The header's own content: a row, a column, or neither for an unknown direction. */
export function layoutHeaderBodyClass(direction: string): string {
    const flow = direction === 'horizontal' ? 'flex flex-row items-center' : direction === 'vertical' ? 'flex flex-col' : '';

    return cx('flex-1 min-w-0 overflow-hidden', flow);
}

/** The header's toggles: the drawer's on a phone, and the fold's where the sidebar's brand row has none. */
export const LAYOUT_HEADER_TOGGLE_CLASS = 'md:hidden shrink-0 -ml-1 in-[[data-slot=layout]:not(:has([data-slot=sidebar]))]:hidden';
export const LAYOUT_HEADER_FOLD_CLASS =
    'hidden shrink-0 -ml-1 md:in-[[data-slot=layout][data-collapsable]:has([data-slot=sidebar]):not(:has([data-slot=sidebar-header]_[data-slot=sidebar-toggle]))]:flex';
export const LAYOUT_HEADER_BRAND_CLASS = 'flex items-center shrink-0 gap-2';
export const LAYOUT_HEADER_ACTIONS_CLASS = 'flex items-center gap-1.5 sm:gap-2 shrink-0';

export const LAYOUT_MAIN_CLASS = /*#__PURE__*/ cx(
    '[grid-area:main]',
    'relative',
    'overflow-y-auto',
    'min-h-0',
    'bg-surface',
    '[&>:has([data-slot=header])]:p-0',
    '[:where(&>:not(:has([data-slot=header])))]:p-2',
);

/* ---------------------------------------------------------------- the state ---- */

/** Where the folded sidebar is remembered: Alpine's $persist key for `collapsedSidebar`. */
export const LAYOUT_STORAGE_KEY = '_x_collapsedSidebar';
export const LAYOUT_MOBILE_QUERY = '(max-width: 767px)';
export const LAYOUT_TABLET_QUERY = '(min-width: 768px) and (max-width: 1023px)';

export interface LayoutState {
    /** The sidebar folded to its rail (not on a phone). */
    collapsedSidebar: boolean;
    /** The drawer open, on a phone. */
    sidebarOpen: boolean;
    isMobile: boolean;
    isTablet: boolean;
}

/** The state before the page is known: the markup the server sends. */
export const LAYOUT_AT_REST: LayoutState = /*#__PURE__*/ Object.freeze({ collapsedSidebar: false, sidebarOpen: false, isMobile: false, isTablet: false });

type Media = (query: string) => Pick<MediaQueryList, 'matches' | 'addEventListener' | 'removeEventListener'> | null;

export interface LayoutModelOptions {
    storage?: Pick<Storage, 'getItem' | 'setItem'> | null;
    media?: Media | null;
    /** The sidebar folds to a rail (`collapsable`); by default not, as the layout. */
    folds?: boolean;
}

export interface LayoutModel {
    readonly state: LayoutState;
    /** Called after each change; returns the unsubscribe. */
    subscribe(listener: (state: LayoutState) => void): () => void;
    /** On a phone the drawer opens or shuts; elsewhere a sidebar that folds is folded or unfolded. */
    toggle(): void;
    /** Shuts the drawer, on a phone only. */
    closeSidebar(): void;
    /** Whether it folds to a rail. */
    readonly folds: boolean;
    /** Whether the sidebar folds, when the layout's `collapsable` changes. */
    setFolds(folds: boolean): void;
    updateBreakpoints(): void;
    /** Reads the page (storage, screen) and follows it; returns the stop. */
    start(): () => void;
}

function pageStorage(): LayoutModelOptions['storage'] {
    try {
        return typeof localStorage === 'undefined' ? null : localStorage;
    } catch {
        return null;
    }
}

function pageMedia(): Media | null {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? (query) => window.matchMedia(query) : null;
}

/**
 * The layout's x-data (layout/frame.blade.php), outside Alpine:
 * - on a phone the sidebar is a drawer, whether the layout folds or not;
 * - on a tablet it opens folded, and is folded or unfolded for that page only;
 * - on a desktop it is as the visitor left it, read from and written back to
 *   LAYOUT_STORAGE_KEY as JSON, as $persist does (what it starts with is written at once).
 * Only a fold made on a desktop is remembered: a narrower window hides that choice, and
 * never changes it. A layout that does not fold remembers nothing.
 */
export function createLayoutModel(options: LayoutModelOptions = {}): LayoutModel {
    const storage = options.storage === undefined ? pageStorage() : options.storage;
    const media = options.media === undefined ? pageMedia() : options.media;
    const listeners = new Set<(state: LayoutState) => void>();
    let state: LayoutState = LAYOUT_AT_REST;
    let folds = !!options.folds;
    let foldedByChoice = false;
    let foldedOnTablet = true;
    let started = false;

    const write = () => {
        try {
            storage?.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(foldedByChoice));
        } catch {
            // Storage full or refused: the page still folds, it just forgets.
        }
    };
    const read = () => {
        try {
            const value = storage?.getItem(LAYOUT_STORAGE_KEY);
            foldedByChoice = value === null || value === undefined ? false : Boolean(JSON.parse(value));
        } catch {
            foldedByChoice = false;
        }
        write();
    };
    const set = (next: Partial<LayoutState>) => {
        const merged = { ...state, ...next };
        if (Object.keys(merged).every((key) => merged[key as keyof LayoutState] === state[key as keyof LayoutState])) return;
        state = Object.freeze(merged);
        for (const listener of [...listeners]) listener(state);
    };
    const matches = (query: string) => Boolean(media?.(query)?.matches);

    const model: LayoutModel = {
        get state() {
            return state;
        },
        get folds() {
            return folds;
        },
        subscribe(listener) {
            listeners.add(listener);

            return () => listeners.delete(listener);
        },
        toggle() {
            if (state.isMobile) return set({ sidebarOpen: !state.sidebarOpen });
            if (!folds) return;

            const collapsedSidebar = !state.collapsedSidebar;
            if (state.isTablet) foldedOnTablet = collapsedSidebar;
            else {
                foldedByChoice = collapsedSidebar;
                write();
            }
            set({ collapsedSidebar });
        },
        closeSidebar() {
            if (state.isMobile) set({ sidebarOpen: false });
        },
        setFolds(next) {
            if (next === folds) return;
            folds = next;
            if (!started) return;
            if (folds) read();
            model.updateBreakpoints();
        },
        updateBreakpoints() {
            const isMobile = matches(LAYOUT_MOBILE_QUERY);
            const isTablet = matches(LAYOUT_TABLET_QUERY);
            set({
                isMobile,
                isTablet,
                collapsedSidebar: folds && !isMobile && (isTablet ? foldedOnTablet : foldedByChoice),
                ...(isMobile ? {} : { sidebarOpen: false }),
            });
        },
        start() {
            if (folds) read();
            started = true;
            // The page is known from here on, even one that looks like LAYOUT_AT_REST.
            state = Object.freeze({ ...state });
            model.updateBreakpoints();

            const follow = () => model.updateBreakpoints();
            const queries = [LAYOUT_MOBILE_QUERY, LAYOUT_TABLET_QUERY].map((query) => media?.(query) ?? null);
            for (const query of queries) query?.addEventListener('change', follow);

            return () => {
                started = false;
                for (const query of queries) query?.removeEventListener('change', follow);
            };
        },
    };

    return model;
}

/** A toggle's aria-expanded, once the page is known: the drawer on a phone, the sidebar elsewhere. */
export function sidebarExpanded(state: LayoutState | null | undefined): 'true' | 'false' | undefined {
    if (!state || state === LAYOUT_AT_REST) return undefined;

    return (state.isMobile ? state.sidebarOpen : !state.collapsedSidebar) ? 'true' : 'false';
}

/** Escape shuts the drawer, and hands the focus back to the toggle outside it. Returns the stop. */
export function dismissOnEscape(root: HTMLElement, model: LayoutModel): () => void {
    const escape = (event: KeyboardEvent) => {
        if (event.key !== 'Escape' || !model.state.isMobile || !model.state.sidebarOpen) return;
        model.closeSidebar();
        [...root.querySelectorAll<HTMLElement>('[data-slot=sidebar-toggle]')].find((toggle) => !toggle.closest('[data-slot=sidebar]') && toggle.offsetParent)?.focus();
    };
    window.addEventListener('keydown', escape);

    return () => window.removeEventListener('keydown', escape);
}

/**
 * The state on the layout's element, as the view's x-bind writes it: "true", or nothing.
 * `state` null: a layout without a sidebar, which writes none; `folds`: data-collapsed is
 * bound (a layout that folds). The components write these themselves, after the server's
 * script may have: it marks the page before they hydrate, and they correct it (a phone
 * never shows the rail the storage remembers).
 */
export function applyLayoutAttributes(el: Element, state: LayoutState | null, folds: boolean): void {
    const put = (name: string, on: boolean) => {
        if (on) {
            if (el.getAttribute(name) !== 'true') el.setAttribute(name, 'true');
        } else if (el.hasAttribute(name)) {
            el.removeAttribute(name);
        }
    };
    put('data-in-mobile', !!state?.isMobile);
    put('data-in-tablet', !!state?.isTablet);
    put('data-collapsed', !!state && folds && state.collapsedSidebar);
    put('data-sidebar-open', !!state?.sidebarOpen);
}

/* -------------------------------------------------------------- the sidebar ---- */

/**
 * What marks a popover's trigger, whose links leave the drawer open: Blade's
 * x-ref="popoverTrigger"; the packages' triggers put themselves in this set.
 */
export const POPOVER_TRIGGERS = new WeakSet<Element>();

function inPopoverTrigger(target: Element): boolean {
    for (let el: Element | null = target; el; el = el.parentElement) {
        if (POPOVER_TRIGGERS.has(el) || el.getAttribute('x-ref') === 'popoverTrigger') return true;
    }

    return false;
}

/** On a touch screen. */
export function coarsePointer(): boolean {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
}

/** What a finger presses for itself: never the sidebar's empty room. */
const SIDEBAR_CONTROLS = 'a, button, input, select, textarea, label, summary, [role=button], [data-slot=sidebar-brand], [data-slot=sidebar-resizer]';

/**
 * A click in the sidebar (`press` in sidebar/index.blade.php):
 * - on a phone, on a link outside a popover's trigger, it shuts the drawer;
 * - elsewhere, on a touch screen, the empty room folds or unfolds a sidebar that can fold.
 */
export function sidebarClick(target: EventTarget | null, layout: LayoutModel | null, options: { collapsable: boolean; coarse: boolean }): void {
    if (!layout || !(target instanceof Element)) return;
    if (layout.state.isMobile) {
        if (target.closest('a') && !inPopoverTrigger(target)) layout.closeSidebar();
        return;
    }
    if (options.collapsable && options.coarse && !target.closest(SIDEBAR_CONTROLS)) layout.toggle();
}

/**
 * `scroll-to-active`: the active link brought near the top of the box that scrolls, unless
 * it is already in view. Returns whether there was a link to look at.
 */
export function scrollToActiveLink(sidebar: Element): boolean {
    // A link written in plain HTML says it with aria-current alone.
    const link = sidebar.querySelector('[data-active-link]') ?? sidebar.querySelector('[aria-current="page"]');
    if (!link) return false;

    // The nearest box that actually scrolls: the content column, or the app's own scroller inside it.
    let scroller = link.parentElement;
    while (scroller && sidebar.contains(scroller)) {
        const overflow = getComputedStyle(scroller).overflowY;
        if ((overflow === 'auto' || overflow === 'scroll') && scroller.scrollHeight > scroller.clientHeight) break;
        scroller = scroller.parentElement;
    }
    if (!scroller || !sidebar.contains(scroller)) return true;

    const box = scroller.getBoundingClientRect();
    const rect = link.getBoundingClientRect();
    if (rect.top >= box.top && rect.bottom <= box.bottom) return true;
    scroller.scrollTop = Math.max(0, scroller.scrollTop + rect.top - box.top - 20);

    return true;
}

/**
 * Scrolls to the active link once it is there: Blade marks it on the server, the packages
 * may mark it once they know the page's address, after they mount. Returns the stop.
 */
export function scrollToActiveWhenMarked(sidebar: Element): () => void {
    if (scrollToActiveLink(sidebar) || typeof MutationObserver === 'undefined') return () => {};
    const observer = new MutationObserver(() => {
        if (scrollToActiveLink(sidebar)) observer.disconnect();
    });
    observer.observe(sidebar, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-active-link', 'aria-current'] });

    return () => observer.disconnect();
}

/* ------------------------------------------------- a sidebar that is resized ---- */

/** The handle's limits, as sidebar/resizer.blade.php reads them: 256 wide, from 200 to 420. */
export function sidebarEdge(width: number | string | null | undefined, min: number | string | null | undefined, max: number | string | null | undefined): SidebarEdgeOptions {
    const whole = (value: number | string | null | undefined, otherwise: number) => {
        const number = Number.parseInt(String(value ?? otherwise), 10);

        return Number.isNaN(number) ? otherwise : number;
    };
    const least = Math.max(64, whole(min, 200));
    const most = Math.max(least, whole(max, 420));

    return { width: Math.min(most, Math.max(least, whole(width, 256))), min: least, max: most };
}

/** What a sidebar's handle folds: the layout it is in, if any. */
export const sidebarFold = (model: LayoutModel | null): SidebarFold | null => model && { folds: model.folds, folded: model.state.collapsedSidebar, toggle: () => model.toggle() };

/**
 * The script Blade writes beside the handle, for a page read from a server: the width the visitor
 * chose is there from the first paint. Word for word.
 */
export function sidebarWidthScript({ width, min, max }: SidebarEdgeOptions): string {
    return [
        '',
        '    // Before the first paint: the page does not move when its scripts come.',
        '    (function () {',
        '        var kept = NaN;',
        `        try { kept = parseFloat(localStorage.getItem('${SIDEBAR_WIDTH_KEY}')); } catch (e) {}`,
        `        document.documentElement.style.setProperty('--nk-sidebar-size', Math.min(${max}, Math.max(${min}, isNaN(kept) ? ${width} : kept)) + 'px');`,
        '    })();',
        '',
    ].join('\n');
}
