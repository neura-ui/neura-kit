import { componentDefault, input as inputPack, roundedClass, shadowClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { cx, own, phpTruthy } from './utils';

/**
 * <neura::color-picker> (packages/laravel/resources/views/neura/color-picker/index.blade.php): what the view
 * works out in PHP, and its Alpine script (packages/laravel/resources/js/features/forms/color-picker.ts), step
 * for step, outside Alpine. A field that reads a Tailwind token (red-500), a hex or an rgb(),
 * a swatch beside it, and a palette to pick from; what it holds is a hex.
 *
 * Departures from Blade, each a fault of the view or its script:
 * - a short hex typed stays short in the field (#EF4): Blade writes it out at once (#EEFF44),
 *   so a six-digit hex cannot be typed;
 * - a value given shows when disabled too (Blade's script reads nothing while disabled);
 * - the hidden input holds the value from the start (Blade's is empty until a change);
 * - a color of the palette with no token can be picked (Blade's does nothing);
 * - a change is sent once (Blade's input and change go out twice, its $wire.set too);
 * - the value the app gives is read, and its changes (Blade's x-model is never read);
 * - its listener on the page goes with it (Blade's stays).
 */

export interface ColorSwatch {
    token?: string | null;
    hex?: string | null;
}

export interface Rgb {
    r: number;
    g: number;
    b: number;
}

export interface ColorPickerProps {
    name?: string | null;
    disabled?: unknown;
    label?: string | null;
    hint?: string | null;
    leftIcon?: unknown;
    placeholder?: string | null;
    size?: string | null;
    rounded?: string | null;
    shadow?: string | null;
    popupVariant?: string | null;
    popupSize?: string | null;
    popupAlign?: string | null;
    colors?: ColorSwatch[] | null;
}

/** The view's Tailwind palette (a subset), when no `colors` are given. */
export const TAILWIND_COLORS: ColorSwatch[] = [
    // slate
    { token: 'slate-50', hex: '#f8fafc' }, { token: 'slate-100', hex: '#f1f5f9' }, { token: 'slate-200', hex: '#e2e8f0' }, { token: 'slate-300', hex: '#cbd5e1' }, { token: 'slate-400', hex: '#94a3b8' }, { token: 'slate-500', hex: '#64748b' }, { token: 'slate-600', hex: '#475569' }, { token: 'slate-700', hex: '#334155' }, { token: 'slate-800', hex: '#1e293b' }, { token: 'slate-900', hex: '#0f172a' },
    // zinc
    { token: 'zinc-50', hex: '#fafafa' }, { token: 'zinc-100', hex: '#f4f4f5' }, { token: 'zinc-200', hex: '#e4e4e7' }, { token: 'zinc-300', hex: '#d4d4d8' }, { token: 'zinc-400', hex: '#a1a1aa' }, { token: 'zinc-500', hex: '#71717a' }, { token: 'zinc-600', hex: '#52525b' }, { token: 'zinc-700', hex: '#3f3f46' }, { token: 'zinc-800', hex: '#27272a' }, { token: 'zinc-900', hex: '#18181b' },
    // red
    { token: 'red-50', hex: '#fef2f2' }, { token: 'red-100', hex: '#fee2e2' }, { token: 'red-200', hex: '#fecaca' }, { token: 'red-300', hex: '#fca5a5' }, { token: 'red-400', hex: '#f87171' }, { token: 'red-500', hex: '#ef4444' }, { token: 'red-600', hex: '#dc2626' }, { token: 'red-700', hex: '#b91c1c' }, { token: 'red-800', hex: '#991b1b' }, { token: 'red-900', hex: '#7f1d1d' },
    // orange
    { token: 'orange-50', hex: '#fff7ed' }, { token: 'orange-100', hex: '#ffedd5' }, { token: 'orange-200', hex: '#fed7aa' }, { token: 'orange-300', hex: '#fdba74' }, { token: 'orange-400', hex: '#fb923c' }, { token: 'orange-500', hex: '#f97316' }, { token: 'orange-600', hex: '#ea580c' }, { token: 'orange-700', hex: '#c2410c' }, { token: 'orange-800', hex: '#9a3412' }, { token: 'orange-900', hex: '#7c2d12' },
    // amber
    { token: 'amber-50', hex: '#fffbeb' }, { token: 'amber-100', hex: '#fef3c7' }, { token: 'amber-200', hex: '#fde68a' }, { token: 'amber-300', hex: '#fcd34d' }, { token: 'amber-400', hex: '#fbbf24' }, { token: 'amber-500', hex: '#f59e0b' }, { token: 'amber-600', hex: '#d97706' }, { token: 'amber-700', hex: '#b45309' }, { token: 'amber-800', hex: '#92400e' }, { token: 'amber-900', hex: '#78350f' },
    // yellow
    { token: 'yellow-50', hex: '#fefce8' }, { token: 'yellow-100', hex: '#fef9c3' }, { token: 'yellow-200', hex: '#fef08a' }, { token: 'yellow-300', hex: '#fde047' }, { token: 'yellow-400', hex: '#facc15' }, { token: 'yellow-500', hex: '#eab308' }, { token: 'yellow-600', hex: '#ca8a04' }, { token: 'yellow-700', hex: '#a16207' }, { token: 'yellow-800', hex: '#854d0e' }, { token: 'yellow-900', hex: '#713f12' },
    // green
    { token: 'green-50', hex: '#f0fdf4' }, { token: 'green-100', hex: '#dcfce7' }, { token: 'green-200', hex: '#bbf7d0' }, { token: 'green-300', hex: '#86efac' }, { token: 'green-400', hex: '#4ade80' }, { token: 'green-500', hex: '#22c55e' }, { token: 'green-600', hex: '#16a34a' }, { token: 'green-700', hex: '#15803d' }, { token: 'green-800', hex: '#166534' }, { token: 'green-900', hex: '#14532d' },
    // teal
    { token: 'teal-50', hex: '#f0fdfa' }, { token: 'teal-100', hex: '#ccfbf1' }, { token: 'teal-200', hex: '#99f6e4' }, { token: 'teal-300', hex: '#5eead4' }, { token: 'teal-400', hex: '#2dd4bf' }, { token: 'teal-500', hex: '#14b8a6' }, { token: 'teal-600', hex: '#0d9488' }, { token: 'teal-700', hex: '#0f766e' }, { token: 'teal-800', hex: '#115e59' }, { token: 'teal-900', hex: '#134e4a' },
    // cyan
    { token: 'cyan-50', hex: '#ecfeff' }, { token: 'cyan-100', hex: '#cffafe' }, { token: 'cyan-200', hex: '#a5f3fc' }, { token: 'cyan-300', hex: '#67e8f9' }, { token: 'cyan-400', hex: '#22d3ee' }, { token: 'cyan-500', hex: '#06b6d4' }, { token: 'cyan-600', hex: '#0891b2' }, { token: 'cyan-700', hex: '#0e7490' }, { token: 'cyan-800', hex: '#155e75' }, { token: 'cyan-900', hex: '#164e63' },
    // blue
    { token: 'blue-50', hex: '#eff6ff' }, { token: 'blue-100', hex: '#dbeafe' }, { token: 'blue-200', hex: '#bfdbfe' }, { token: 'blue-300', hex: '#93c5fd' }, { token: 'blue-400', hex: '#60a5fa' }, { token: 'blue-500', hex: '#3b82f6' }, { token: 'blue-600', hex: '#2563eb' }, { token: 'blue-700', hex: '#1d4ed8' }, { token: 'blue-800', hex: '#1e40af' }, { token: 'blue-900', hex: '#1e3a8a' },
    // indigo
    { token: 'indigo-50', hex: '#eef2ff' }, { token: 'indigo-100', hex: '#e0e7ff' }, { token: 'indigo-200', hex: '#c7d2fe' }, { token: 'indigo-300', hex: '#a5b4fc' }, { token: 'indigo-400', hex: '#818cf8' }, { token: 'indigo-500', hex: '#6366f1' }, { token: 'indigo-600', hex: '#4f46e5' }, { token: 'indigo-700', hex: '#4338ca' }, { token: 'indigo-800', hex: '#3730a3' }, { token: 'indigo-900', hex: '#312e81' },
    // violet
    { token: 'violet-50', hex: '#f5f3ff' }, { token: 'violet-100', hex: '#ede9fe' }, { token: 'violet-200', hex: '#ddd6fe' }, { token: 'violet-300', hex: '#c4b5fd' }, { token: 'violet-400', hex: '#a78bfa' }, { token: 'violet-500', hex: '#8b5cf6' }, { token: 'violet-600', hex: '#7c3aed' }, { token: 'violet-700', hex: '#6d28d9' }, { token: 'violet-800', hex: '#5b21b6' }, { token: 'violet-900', hex: '#4c1d95' },
    // pink
    { token: 'pink-50', hex: '#fdf2f8' }, { token: 'pink-100', hex: '#fce7f3' }, { token: 'pink-200', hex: '#fbcfe8' }, { token: 'pink-300', hex: '#f9a8d4' }, { token: 'pink-400', hex: '#f472b6' }, { token: 'pink-500', hex: '#ec4899' }, { token: 'pink-600', hex: '#db2777' }, { token: 'pink-700', hex: '#be185d' }, { token: 'pink-800', hex: '#9d174d' }, { token: 'pink-900', hex: '#831843' },
];

export const COLOR_PICKER_PLACEHOLDER = 'tailwind (ex: red-500), hex (ex: #ef4444) ou rgb(239, 68, 68)';
export const COLOR_SEARCH_PLACEHOLDER = 'Rechercher (token ou hex)…';
export const COLOR_CLEAR_LABEL = 'Effacer';

export const COLOR_GRID_CLASS = /*#__PURE__*/ cx(
    'w-full grid isolate',
    '[&:not(:has([data-slot=left-icon]))>[data-slot=input-actions]]:col-start-2',
    '[&:has([data-slot=left-icon])>[data-slot=input-actions]]:col-start-3',
    '[&>[data-slot=input-actions]]:row-start-1',
    '[&>[data-slot=input-actions]]:place-self-center',
    '[&>[data-slot=input-actions]]:z-10',
    '[&>[data-slot=control]]:col-start-1',
    '[&>[data-slot=control]]:row-start-1',
    '[&>[data-slot=control]]:col-span-3',
    '[&:has([data-slot=left-icon])>[data-slot=left-icon]]:col-start-1',
    '[&:has([data-slot=left-icon])>[data-slot=left-icon]]:row-start-1',
    '[&:has([data-slot=left-icon])>[data-slot=left-icon]]:place-self-center',
    '[&:has([data-slot=left-icon])>[data-slot=left-icon]]:!z-20',
    '[&:has([data-slot=left-icon])>[data-slot=control]]:pl-[2.2rem]',
    '[&:has([data-slot=input-actions])>[data-slot=control]]:pr-[4.5rem]',
);
export const COLOR_LABEL_CLASS = 'mb-1 block text-sm font-medium text-fg';
export const COLOR_LEFT_ICON_CLASS = 'text-fg-muted! size-[1.15rem]!';
export const COLOR_ACTIONS_CLASS = 'flex items-center justify-end h-full gap-1.5 pr-1.5';
export const COLOR_SWATCH_CLASS = 'w-5 h-5 rounded-md border border-edge shadow-sm shrink-0';
export const COLOR_TOGGLE_CLASS = 'text-fg-muted hover:text-neutral-700 dark:hover:text-neutral-200 transition-colors';
export const COLOR_TOGGLE_ICON_CLASS = 'text-fg-muted! size-[1.15rem]! shrink-0';
export const COLOR_HINT_CLASS = 'mt-1 text-xs text-fg-muted';
export const COLOR_SEARCH_ROW_CLASS = 'mb-2 pb-2 border-b border-separator';
export const COLOR_SWATCHES_CLASS = 'grid grid-cols-6 gap-2';
export const COLOR_OPTION_CLASS = 'group flex flex-col items-center gap-1 rounded-md p-2 hover:bg-hover focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-600';
export const COLOR_OPTION_CHIP_CLASS = 'size-7 rounded-md border border-edge shadow-sm';
export const COLOR_OPTION_TOKEN_CLASS = 'text-micro text-fg-secondary font-mono truncate w-full text-center';
export const COLOR_FOOTER_CLASS = 'mt-2 pt-2 border-t border-separator';
export const COLOR_FOOTER_ROW_CLASS = 'flex items-center justify-between gap-2 px-1';
export const COLOR_FOOTER_TEXT_CLASS = 'text-xs text-fg-secondary';
export const COLOR_DOT_CLASS = 'mx-2 text-neutral-300 dark:text-neutral-700';
export const COLOR_CLEAR_CLASS = 'text-xs text-fg-muted hover:text-neutral-700 dark:hover:text-neutral-200';

// The popup's sizes and looks (the view's own table, after neura::popup's).
const POPUP_SIZES: Record<string, { padding: string; text: string; minWidth: string; maxHeight: string }> = {
    xs: { padding: 'p-1', text: 'text-xs', minWidth: 'min-w-32', maxHeight: 'max-h-64' },
    sm: { padding: 'p-1.5', text: 'text-sm', minWidth: 'min-w-48', maxHeight: 'max-h-72' },
    md: { padding: 'p-1.5', text: 'text-sm', minWidth: 'min-w-56', maxHeight: 'max-h-80' },
    lg: { padding: 'p-2', text: 'text-base', minWidth: 'min-w-64', maxHeight: 'max-h-96' },
};
const POPUP_LOOK = { border: 'border border-edge', bg: 'bg-surface-raised backdrop-blur-xl' };

/** PHP's blank(): null, an empty or blank string, an empty array. */
const blank = (value: unknown) => value === null || value === undefined || (typeof value === 'string' && value.trim() === '') || (Array.isArray(value) && value.length === 0);

/** The view's settings: its classes, texts and palette. */
export function colorPickerSettings(props: ColorPickerProps, config: NeuraKitStyleConfig = {}) {
    const read = (name: string) => componentDefault('input', name, config) as string | null;
    const sizes = inputPack.size as Record<string, string>;
    const colors = inputPack.color.base;
    const size = own(sizes, (props.size ?? read('size')) || 'md', sizes.md);
    const rounded = roundedClass(props.rounded ?? read('rounded'), config);
    const shadow = shadowClass(props.shadow ?? read('shadow'), config);
    const popup = own(POPUP_SIZES, props.popupSize ?? 'md', POPUP_SIZES.md);
    const panel = cx(
        'absolute z-[100] mt-2',
        props.popupAlign === 'right' ? 'right-0' : 'left-0',
        popup.padding,
        popup.minWidth,
        popup.maxHeight,
        'overflow-y-auto',
        POPUP_LOOK.bg,
        roundedClass(componentDefault('popup', 'rounded', config) as string | null, config),
        POPUP_LOOK.border,
        shadowClass(componentDefault('popup', 'shadow', config) as string | null, config),
        popup.text,
        'text-neutral-950 dark:text-neutral-50',
        'scrollbar-thin scrollbar-thumb-neutral-300 dark:scrollbar-thumb-neutral-700',
        'scrollbar-track-transparent',
    );
    const leftIcon = blank(props.leftIcon) ? null : props.leftIcon;

    return {
        name: phpTruthy(props.name) ? String(props.name) : null,
        disabled: phpTruthy(props.disabled ?? false),
        label: phpTruthy(props.label) ? props.label! : null,
        hint: phpTruthy(props.hint) ? props.hint! : null,
        leftIcon: phpTruthy(leftIcon) ? leftIcon : null,
        columns: leftIcon === null ? '1fr 4.5rem' : '2.3rem 1fr 4.5rem',
        placeholder: props.placeholder ?? COLOR_PICKER_PLACEHOLDER,
        palette: Array.isArray(props.colors) && props.colors.length ? props.colors : TAILWIND_COLORS,
        frame: cx('isolate', 'relative flex items-stretch w-full disabled:shadow-none transition-colors duration-fast ease-standard', rounded),
        control: cx(
            'z-10',
            'inline-block border w-full text-fg disabled:text-fg-muted placeholder-neutral-400 disabled:placeholder-neutral-400/70 dark:placeholder-neutral-500 dark:disabled:placeholder-neutral-600',
            'bg-surface disabled:bg-neutral-50 dark:disabled:bg-neutral-900/60',
            'disabled:cursor-not-allowed transition-colors duration-fast ease-standard',
            shadow,
            'disabled:shadow-none',
            rounded,
            'focus:ring-offset-0 focus:outline-none',
            colors.border,
            colors.focus,
            size,
        ),
        panel: cx('nk-menu-motion', panel, 'w-full'),
        searchFrame: cx('isolate', 'relative flex items-stretch w-full transition-colors duration-fast ease-standard', rounded),
        search: cx(
            'z-10',
            'inline-block border w-full text-fg placeholder-neutral-400 dark:placeholder-neutral-500',
            'bg-surface',
            'transition-colors duration-fast ease-standard',
            shadow,
            rounded,
            'focus:ring-offset-0 focus:outline-none',
            colors.border,
            colors.focus,
            'text-sm',
            'px-2.5 py-2',
        ),
    };
}

export type ColorPickerSettings = ReturnType<typeof colorPickerSettings>;

// The script's conversions.
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const hex2 = (n: number) => n.toString(16).padStart(2, '0');
export const rgbToHex = (r: number, g: number, b: number) => `#${hex2(r)}${hex2(g)}${hex2(b)}`;
export function hexToRgb(hex?: string | null): Rgb | null {
    if (!hex) return null;
    const h = hex.replace('#', '').trim();
    if (![3, 6].includes(h.length)) return null;
    const full = h.length === 3 ? h.split('').map((ch) => ch + ch).join('') : h;
    const n = parseInt(full, 16);
    if (Number.isNaN(n)) return null;
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}
export const rgbToString = (rgb?: Rgb | null) => (rgb ? `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})` : '');

function normalizeToken(str?: string | null): string | null {
    if (!str) return null;
    let s = String(str).trim().toLowerCase();
    s = s.replace(/^bg-/, '').replace(/^text-/, '').replace(/^border-/, '');
    const m = s.match(/^([a-z]+)-(\d{2,3})$/);
    if (!m) return null;
    return `${m[1]}-${m[2]}`;
}

/** A hex read from text: the whole one, and the digits as written (3 or 6). */
function parseHex(str?: string | null): { hex: string; digits: string } | null {
    const s = String(str ?? '').trim();
    const m = s.match(/^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/);
    if (!m) return null;
    let h = m[1].toLowerCase();
    if (h.length === 3) h = h.split('').map((ch) => ch + ch).join('');
    return { hex: `#${h}`, digits: m[1] };
}

function parseRgb(str?: string | null): Rgb | null {
    const s = String(str ?? '').trim().toLowerCase();
    const m = s.match(/^rgba?\(\s*([0-9]{1,3})\s*,\s*([0-9]{1,3})\s*,\s*([0-9]{1,3})(?:\s*,\s*([0-9.]+))?\s*\)$/);
    if (!m) return null;
    return { r: clamp(parseInt(m[1], 10), 0, 255), g: clamp(parseInt(m[2], 10), 0, 255), b: clamp(parseInt(m[3], 10), 0, 255) };
}

export interface ColorPickerState {
    open: boolean;
    query: string;
    token: string | null;
    hex: string | null;
    rgb: Rgb | null;
    /** What the field shows (the view's x-model). */
    display: string;
}

/** Where the picker meets the page: the components' elements, a redraw, what the app hears. */
export interface ColorPickerHost {
    root(): HTMLElement | null;
    field(): HTMLInputElement | null;
    hidden(): HTMLInputElement | null;
    render(): void;
    /** A change made in the picker: its hex, or '' (the view's syncHidden and $wire.set). */
    changed(hex: string): void;
}

/** The swatches the search leaves (filteredPalette()). */
export function colorSwatches(palette: ColorSwatch[], query: string): ColorSwatch[] {
    const q = (query || '').toLowerCase().trim();
    if (!q) return palette;
    return palette.filter((c) => String(c.token || '').toLowerCase().includes(q) || String(c.hex || '').toLowerCase().includes(q));
}

/** A swatch's key in the list (the template's :key). */
export const colorSwatchKey = (color: ColorSwatch, index: number) => color.token || color.hex || index;

/** A swatch's title: the template's `color.token + ' ' + color.hex`, as JavaScript joins them. */
export const colorSwatchTitle = (color: ColorSwatch) => `${color.token} ${color.hex}`;

export function createColorPicker(host: ColorPickerHost, options: { palette: () => ColorSwatch[]; disabled: () => boolean; value?: string | null }) {
    const state: ColorPickerState = { open: false, query: '', token: null, hex: null, rgb: null, display: '' };
    let alive = true;

    const findByToken = (token?: string | null) => (token ? (options.palette().find((c) => (c.token || '').toLowerCase() === token.toLowerCase()) ?? null) : null);

    /** x-model's effect: the field shows `display`, written only where it differs. */
    const write = () => {
        const field = host.field();
        if (field && field.value !== state.display) field.value = state.display;
    };

    const ensureHex = () => {
        if (!state.hex && state.token) {
            const hit = findByToken(state.token);
            if (hit) {
                state.hex = hit.hex ?? null;
                state.rgb = hexToRgb(hit.hex);
            }
        }
        if (!state.hex && state.rgb) state.hex = rgbToHex(state.rgb.r, state.rgb.g, state.rgb.b);
    };

    /** syncHidden(), once: the hidden input holds the hex, and says so as the view's does. */
    const sync = () => {
        ensureHex();
        const value = state.hex || '';
        const hidden = host.hidden();
        if (hidden) {
            hidden.value = value;
            hidden.dispatchEvent(new Event('input', { bubbles: true }));
            hidden.dispatchEvent(new Event('change', { bubbles: true }));
        }
        host.changed(value);
    };

    const applyToken = (token?: string | null) => {
        const hit = findByToken(token);
        if (!hit) return false;
        state.token = hit.token ?? null;
        state.hex = hit.hex ?? null;
        state.rgb = hexToRgb(hit.hex);
        state.display = hit.token || '';
        return true;
    };

    /**
     * applyInput(): a token, then a hex, then an rgb(); anything else is kept as written, with no
     * color. `typed`: from the field, where a short hex stays short.
     */
    const apply = (raw: string | null | undefined, typed: boolean) => {
        const str = String(raw ?? '').trim();
        if (!str) {
            Object.assign(state, { token: null, hex: null, rgb: null, display: '' });
            return;
        }
        const token = normalizeToken(str);
        if (token && applyToken(token)) {
            ensureHex();
            return;
        }
        const hex = parseHex(str);
        const rgb = hex ? hexToRgb(hex.hex) : null;
        if (hex && rgb) {
            Object.assign(state, { token: null, hex: hex.hex, rgb, display: (typed && hex.digits.length === 3 ? `#${hex.digits}` : hex.hex).toUpperCase() });
            return;
        }
        const read = parseRgb(str);
        if (read) {
            Object.assign(state, { token: null, hex: rgbToHex(read.r, read.g, read.b), rgb: read, display: rgbToString(read) });
            return;
        }
        Object.assign(state, { token: null, hex: null, rgb: null, display: str });
    };

    if (options.value) apply(String(options.value), false);
    ensureHex();

    /** The capture listener on the page: a click outside shuts the palette. */
    const outside = (event: MouseEvent) => {
        if (!state.open) return;
        const target = event.target as Node | null;
        const root = host.root();
        if (!target || !root) return;
        if (!root.contains(target)) {
            state.open = false;
            host.render();
        }
    };

    const set = (open: boolean) => {
        if (state.open === open) return;
        state.open = open;
        host.render();
    };

    return {
        state,
        /** The field's own text, once the components drew it. */
        attach() {
            alive = true;
            write();
            document.addEventListener('click', outside, true);
        },
        destroy() {
            alive = false;
            document.removeEventListener('click', outside, true);
        },
        /** Typed in the field (its input event). */
        input(raw: string) {
            if (!alive || options.disabled()) return;
            state.display = raw;
            apply(raw, true);
            write();
            sync();
            host.render();
        },
        /** The app's value, when it changes (the view's $watch on $wire): its own hex comes back as it is. */
        setValue(value: string | null | undefined) {
            if (!alive || value === state.hex) return;
            apply(value === null || value === undefined ? '' : String(value), false);
            write();
            host.render();
        },
        /** The field focused or clicked. */
        reach() {
            if (!options.disabled()) set(true);
        },
        /** The swatch button. */
        toggle() {
            if (!options.disabled()) set(!state.open);
        },
        close() {
            set(false);
        },
        search(query: string) {
            state.query = query;
            host.render();
        },
        /** A swatch picked: its token, or its hex where it has no token. */
        choose(color: ColorSwatch | null | undefined) {
            if (!alive || !color || options.disabled()) return;
            if (!applyToken(color.token)) {
                const hex = parseHex(color.hex);
                const rgb = hex ? hexToRgb(hex.hex) : null;
                if (hex && rgb) Object.assign(state, { token: null, hex: hex.hex, rgb, display: hex.hex.toUpperCase() });
            }
            ensureHex();
            write();
            sync();
            state.query = '';
            state.open = false;
            host.render();
        },
        /** "Effacer": the field emptied, the palette shut. */
        clear() {
            if (!alive) return;
            state.display = '';
            if (!options.disabled()) {
                apply('', true);
                sync();
            }
            write();
            state.open = false;
            host.render();
        },
    };
}

export type ColorPickerEngine = ReturnType<typeof createColorPicker>;
