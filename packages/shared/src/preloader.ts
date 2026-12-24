/**
 * <neura::preloader> for the packages: what preloader/index.blade.php works out in PHP, and its
 * script (packages/laravel/resources/js/features/system/preloader.ts) step for step: shown at once, hidden once
 * the page is read (DOMContentLoaded, or at once if it already is) and `minDuration` has gone
 * by, or after `maxWait` at most; a full-page overlay leaves the page 350ms after it hides.
 * `window.NeuraKitPreloader` hides and shows it, as on a Blade page.
 *
 * Two things the script does that the packages do not copy (Blade findings): a `show()` within
 * `maxWait` of the start is hidden again when `maxWait` runs out, and a `show()` within 350ms
 * of a hide is taken off the page anyway. Here the page's readiness hides it once, and a
 * `show()` keeps it.
 */
import { componentDefault, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { phpText } from './orb';
import { filledValue, phpInt } from './utils';

/** filter_var($value, FILTER_VALIDATE_BOOLEAN). */
const validateBoolean = (value: unknown) => {
    if (value === true) return true;
    if (typeof value === 'number') return value === 1;
    return typeof value === 'string' && ['1', 'true', 'on', 'yes'].includes(value.trim().toLowerCase());
};

/** PHP's falsiness, for `$a ?: $b`. */
const falsy = (value: unknown) => value === null || value === undefined || value === false || value === '' || value === 0 || value === '0' || (Array.isArray(value) && !value.length);
const or = (value: unknown, fallback: unknown) => (falsy(value) ? fallback : value);

export interface PreloaderProps {
    label?: unknown;
    indicator?: unknown;
    orbState?: unknown;
    orbSize?: unknown;
    spinnerVariant?: unknown;
    logo?: unknown;
    logoLight?: unknown;
    logoDark?: unknown;
    brand?: unknown;
    autoHide?: unknown;
    minDuration?: unknown;
    zIndex?: unknown;
    overlay?: unknown;
}

export interface PreloaderSettings {
    indicator: string;
    orbState: string;
    /** (int) $orbSize, as the view hands it to the orb. */
    orbSize: number;
    spinnerVariant: string;
    minDuration: number;
    autoHide: boolean;
    overlay: boolean;
    /** null when there is none to write (filled() fails). */
    label: string | null;
    hasBrand: boolean;
    brand: string | null;
    markLight: unknown;
    markDark: unknown;
    shellClass: string;
    /** The overlay's z-index style, as the view merges it. */
    style: string | null;
}

/** The view's @php block. `loading` is the kit's string (neura_trans('loading')). */
export function preloaderSettings(props: PreloaderProps, config: NeuraKitStyleConfig = {}, loading = 'Loading…'): PreloaderSettings {
    const indicator = String(or(props.indicator, or(componentDefault('preloader', 'indicator', config), 'mark')));
    const orbState = String(or(props.orbState, or(componentDefault('preloader', 'orbState', config), 'working')));
    const orbSize = or(props.orbSize, or(componentDefault('preloader', 'orbSize', config), 72));
    const minDuration = props.minDuration !== null && props.minDuration !== undefined ? phpInt(props.minDuration) : phpInt(or(componentDefault('preloader', 'minDuration', config), 400));
    const configured = componentDefault('preloader', 'autoHide', config);
    const autoHide = props.autoHide !== null && props.autoHide !== undefined ? validateBoolean(props.autoHide) : !falsy(configured === null || configured === undefined || configured === '' ? true : configured);
    const overlay = props.overlay !== null && props.overlay !== undefined ? validateBoolean(props.overlay) : true;
    const label = props.label !== null && props.label !== undefined ? props.label : loading;

    const hasBrand = filledValue(props.brand) || filledValue(props.logo) || filledValue(props.logoLight) || filledValue(props.logoDark);
    const markLight = or(props.logoLight, props.logo);
    const markDark = or(props.logoDark, or(props.logo, props.logoLight));

    const shellClass = [
        'nk-preloader flex flex-col items-center justify-center gap-6',
        'bg-surface text-fg',
        'transition-opacity duration-standard ease-enter motion-reduce:transition-none',
        overlay ? 'fixed inset-0' : 'relative min-h-72 w-full overflow-hidden rounded-2xl border border-dashed border-edge',
    ].join(' ');
    const zIndex = props.zIndex === undefined ? 100 : props.zIndex;

    return {
        indicator,
        orbState,
        orbSize: phpInt(orbSize),
        spinnerVariant: props.spinnerVariant === undefined || props.spinnerVariant === null ? 'ring' : String(props.spinnerVariant),
        minDuration,
        autoHide,
        overlay,
        label: filledValue(label) ? phpText(label) : null,
        hasBrand,
        brand: filledValue(props.brand) ? phpText(props.brand) : null,
        markLight: falsy(markLight) ? null : markLight,
        markDark: falsy(markDark) ? null : markDark,
        shellClass,
        style: overlay ? `z-index: ${phpText(zIndex)}` : null,
    };
}

/** The leave transition the view gives x-show. */
export const PRELOADER_LEAVE = {
    enter: '',
    enterFrom: '',
    enterTo: '',
    leave: 'transition ease-standard duration-standard motion-reduce:transition-none',
    leaveFrom: 'opacity-100',
    leaveTo: 'opacity-0',
};

export const PRELOADER_TEXT = 'font-mono uppercase tracking-[0.18em] text-fg-muted';

/** The mark's glyph, as the view draws it. */
export const PRELOADER_GLYPH = [
    'M1 58 L1 14 L15 1 L32 13 L49 1 L63 12 L63 58 L49 67 L32 56 L15 67 Z',
    'M1 14 L63 58',
    'M49 1 L49 26 L32 13 L15 67',
];

export interface PreloaderOptions {
    autoHide?: boolean;
    minDuration?: number;
    /** The longest it stays up from the start (ms): 2.5s. */
    maxWait?: number;
    /** Leave the page after hiding (a full-page overlay). */
    remove?: boolean;
}

export interface PreloaderHost {
    el(): HTMLElement | null;
    /** x-show's value. */
    visible(on: boolean): void;
    /** $el.remove(): the component draws nothing from now on. */
    removed(): void;
}

export interface PreloaderApi {
    hide(): void;
    show(): void;
    el: HTMLElement | null;
}

declare global {
    interface Window {
        NeuraKitPreloader?: PreloaderApi;
    }
}

const DEFAULTS: Required<PreloaderOptions> = { autoHide: true, minDuration: 400, maxWait: 2500, remove: true };

/** The script's neuraPreloader(): `start()` is its init(), `stop()` what unmounting clears. */
export function createPreloader(options: PreloaderOptions, host: PreloaderHost) {
    const config = { ...DEFAULTS, ...Object.fromEntries(Object.entries(options).filter(([, value]) => value !== undefined)) } as Required<PreloaderOptions>;
    let visible = true;
    let startedAt = Date.now();
    let done = false;
    let hideTimer: ReturnType<typeof setTimeout> | 0 = 0;
    let removeTimer: ReturnType<typeof setTimeout> | 0 = 0;
    let waitTimer: ReturnType<typeof setTimeout> | 0 = 0;
    let finished = false;
    let api: PreloaderApi | null = null;
    let onReady: (() => void) | null = null;

    const scheduleHide = () => {
        if (done || hideTimer) return;
        const wait = Math.max(0, config.minDuration - (Date.now() - startedAt));
        hideTimer = setTimeout(() => hide(), wait);
    };

    // The page read, or maxWait gone: once.
    const finish = () => {
        if (finished) return;
        finished = true;
        scheduleHide();
    };

    const hide = () => {
        if (!visible) return;
        done = true;
        visible = false;
        host.visible(false);
        if (!config.remove) return;
        removeTimer = setTimeout(() => {
            removeTimer = 0;
            host.removed();
        }, 350);
    };

    const show = () => {
        if (hideTimer) {
            clearTimeout(hideTimer);
            hideTimer = 0;
        }
        if (removeTimer) {
            clearTimeout(removeTimer);
            removeTimer = 0;
        }
        done = false;
        visible = true;
        startedAt = Date.now();
        host.visible(true);
    };

    return {
        hide,
        show,
        start() {
            api = { hide, show, el: host.el() };
            window.NeuraKitPreloader = api;
            if (!config.autoHide) return;
            if (document.readyState === 'loading') {
                onReady = finish;
                document.addEventListener('DOMContentLoaded', finish, { once: true });
            } else {
                finish();
            }
            waitTimer = setTimeout(finish, config.maxWait);
        },
        stop() {
            for (const timer of [hideTimer, removeTimer, waitTimer]) if (timer) clearTimeout(timer);
            hideTimer = removeTimer = waitTimer = 0;
            if (onReady) document.removeEventListener('DOMContentLoaded', onReady);
            onReady = null;
            if (api && window.NeuraKitPreloader === api) delete window.NeuraKitPreloader;
            api = null;
        },
    };
}
