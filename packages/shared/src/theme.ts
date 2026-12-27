/**
 * The page's theme, as the kit's `$theme` keeps it (packages/laravel/resources/js/features/system/theme.ts,
 * ported step for step): the choice in localStorage `theme` (light when there is none), the
 * mode it comes to (system follows prefers-color-scheme), drawn on <html> (its `dark` class and
 * color-scheme) and told to the page with a `theme-changed` event (`detail.theme`). A change of
 * mode goes through the kit's View Transition (theme-animation.ts, the kit's own script, not a
 * copy): the new page grows from what was pressed.
 *
 * One store a page, on the window, for every switcher and for the React and Vue packages
 * alike. It reads the page once, the first time it is asked (on the client); `install()` draws
 * that on <html>, follows the system's mode and the Livewire navigations, as the kit does once
 * Alpine starts. The server knows no theme: there the store is `UNREAD` and does nothing.
 */
import {
    configureThemeAnimation,
    getThemeAnimationConfig,
    withThemeTransition,
    type ThemeAnimationConfig,
    type ThemeAnimationType,
    type ThemeOrigin,
} from '../../laravel/resources/js/features/system/theme-animation';

export type { ThemeAnimationConfig, ThemeAnimationType, ThemeOrigin };

export type ThemeChoice = 'light' | 'dark' | 'system';
export type ThemeMode = 'light' | 'dark';

export interface ThemeState {
    /** What was chosen: light, dark or system (what storage holds); null until the page is read. */
    readonly stored: ThemeChoice | null;
    /** The mode the page is in; null until the page is read. */
    readonly current: ThemeMode | null;
}

/** The theme before the page is read: on the server, and in the markup it renders. */
export const UNREAD: ThemeState = /*#__PURE__*/ Object.freeze({ stored: null, current: null });

export interface ThemeStore {
    /** The theme now: the same object until it changes. */
    state(): ThemeState;
    /** Told after each change; returns what stops it. */
    subscribe(listener: () => void): () => void;
    /** Draws the theme on <html> and follows the system's mode, once a page. */
    install(): void;
    /** Chooses light, dark or system: stored at once, the page changed through the transition. */
    set(theme: ThemeChoice, origin?: ThemeOrigin): void;
    light(origin?: ThemeOrigin): void;
    dark(origin?: ThemeOrigin): void;
    system(origin?: ThemeOrigin): void;
    /** The other mode of the one the page is in. */
    toggle(origin?: ThemeOrigin): void;
    setLight(origin?: ThemeOrigin): void;
    setDark(origin?: ThemeOrigin): void;
    setSystem(origin?: ThemeOrigin): void;
    /** The transition's defaults for the page (type, duration, easing…), as `$theme.configure`. */
    configure(options: ThemeAnimationConfig): void;
    animation(): Readonly<ReturnType<typeof getThemeAnimationConfig>>;
    readonly isLight: boolean;
    readonly isDark: boolean;
    readonly isSystem: boolean;
    readonly resolvedLight: boolean;
    readonly resolvedDark: boolean;
    readonly isResolvedToLight: boolean;
    readonly isResolvedToDark: boolean;
}

const browser = () => typeof window !== 'undefined' && typeof document !== 'undefined';

const systemMode = (): ThemeMode => (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

/** What storage holds, as the kit reads it: any text is taken as it is. */
const readStored = (): ThemeChoice => (localStorage.getItem('theme') ?? 'light') as ThemeChoice;

/** The mode on <html>, and the page told. */
function apply(mode: ThemeMode): void {
    document.documentElement.style.colorScheme = mode;
    document.documentElement.classList.toggle('dark', mode === 'dark');
    dispatchEvent(new CustomEvent<{ theme: ThemeMode }>('theme-changed', { detail: { theme: mode } }));
}

function createThemeStore(): ThemeStore {
    let now: ThemeState | null = null;
    let installed = false;
    const listeners = new Set<() => void>();
    const read = (): ThemeState => {
        if (now) return now;
        if (!browser()) return UNREAD;
        const stored = readStored();
        now = { stored, current: stored === 'system' ? systemMode() : stored };

        return now;
    };
    const commit = (next: ThemeState) => {
        now = next;
        for (const listener of [...listeners]) listener();
    };
    // The mode the page comes to: through the transition, the page drawn and told inside it.
    const turn = (next: ThemeMode, options: { origin?: ThemeOrigin }) =>
        void withThemeTransition(
            () => {
                commit({ stored: read().stored, current: next });
                apply(next);
            },
            { ...options, willBeDark: next === 'dark' },
        );

    const store: ThemeStore = {
        state: read,
        subscribe(listener) {
            listeners.add(listener);

            return () => void listeners.delete(listener);
        },
        install() {
            if (installed || !browser()) return;
            installed = true;
            apply(read().current as ThemeMode);
            matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (event: MediaQueryListEvent) => {
                const at = read();
                if (at.stored !== 'system') return;
                const next: ThemeMode = event.matches ? 'dark' : 'light';
                if (next === at.current) return;
                turn(next, {});
            });
            // Livewire's navigation swaps the page: the stored theme drawn on it again.
            document.addEventListener('livewire:navigated', () => {
                const stored = readStored();
                apply(stored === 'system' ? systemMode() : stored);
            });
        },
        set(theme, origin) {
            store.install();
            const at = read();
            localStorage.setItem('theme', theme);
            // The choice is the store's at once: a switcher marks it even when the mode stays.
            commit({ stored: theme, current: at.current });
            const next = theme === 'system' ? systemMode() : theme;
            if (next === at.current) return;
            turn(next, { origin });
        },
        light: (origin) => store.set('light', origin),
        dark: (origin) => store.set('dark', origin),
        system: (origin) => store.set('system', origin),
        toggle: (origin) => store.set(read().current === 'dark' ? 'light' : 'dark', origin),
        setLight: (origin) => store.set('light', origin),
        setDark: (origin) => store.set('dark', origin),
        setSystem: (origin) => store.set('system', origin),
        configure: (options) => configureThemeAnimation(options),
        animation: () => getThemeAnimationConfig(),
        get isLight() {
            return read().stored === 'light';
        },
        get isDark() {
            return read().stored === 'dark';
        },
        get isSystem() {
            return read().stored === 'system';
        },
        get resolvedLight() {
            return read().current === 'light';
        },
        get resolvedDark() {
            return read().current === 'dark';
        },
        get isResolvedToLight() {
            return read().current === 'light';
        },
        get isResolvedToDark() {
            return read().current === 'dark';
        },
    };

    return store;
}

const server = /*#__PURE__*/ createThemeStore();

/** The page's store (one a window, whichever package asks first), or the server's, which reads nothing. */
export function themeStore(): ThemeStore {
    if (!browser()) return server;
    const holder = window as unknown as { __nkTheme?: ThemeStore };

    return (holder.__nkTheme ??= createThemeStore());
}

/** What the switchers write for a state: which choice is marked, which mode is shown. */
export function themeMarks(state: ThemeState) {
    return {
        isLight: state.stored === 'light',
        isDark: state.stored === 'dark',
        isSystem: state.stored === 'system',
        isResolvedToLight: state.current === 'light',
        isResolvedToDark: state.current === 'dark',
    };
}
