import { button as buttonTokens, componentDefault, globalStyle, roundedClass, shadowClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { cx, filledValue, phpInt, phpIsNumeric, phpLower, phpNumber, phpTruthy, prefersReducedMotion, trimChars } from './utils';

/**
 * The button groups: <neura::button-group> (packages/laravel/resources/views/neura/button-group) and
 * <neura::expanding-button-group> (packages/laravel/resources/views/neura/expanding-button-group), with their
 * scripts packages/laravel/resources/js/features/actions/{button-group,expanding-button-group}.ts, step for
 * step. The views' markup is drawn by React and Vue; what the scripts do to the page (the
 * highlight gliding, the counters rolling, the widths, the glyphs and words swapped) is done
 * here, on the elements, in the order the scripts do it, so tests/fixtures/group-states.json
 * holds all three to the same calls.
 */

type Value = string | number | boolean | null | undefined;

/* ------------------------------------------------------------------------------------------ */
/* <neura::expanding-button-group>                                                              */
/* ------------------------------------------------------------------------------------------ */

export const EBG_MORPH = 'linear(0, 0.16 12%, 0.4 24%, 0.65 40%, 0.84 56%, 0.96 72%, 1.03 86%, 1)';
export const EBG_CHECK_PATH = 'M4 12.5l5 5L20 6.5';
export const EBG_DEFAULTS = { label: 'Actions', confirmDuration: 1400 } as const;
const EBG_HYSTERESIS = 4;
const EBG_SIZES = ['xs', 'sm', 'md', 'lg', 'xl'];
const EBG_STYLES = ['solid', 'dark', 'outline', 'soft', 'ghost'];
/** How long the script waits for a method with no $wire on the page. */
export const EBG_NO_WIRE_WAIT = 420;

interface Metrics {
    h: number;
    icon: number;
    start: number;
    gap: number;
    end: number;
}

const FALLBACK: Metrics = { h: 40, icon: 18, start: 11, gap: 7, end: 14 };

export interface ExpandingGroupLook {
    size?: string | null;
    variant?: string | null;
    color?: string | null;
    rounded?: string | null;
    shadow?: string | null;
}

/** `--nk-ebg-tone…` for a colour, as the views write it; none for no colour or neutral. */
export function ebgTone(color: string): string {
    return color !== '' && color !== 'neutral' ? `--nk-ebg-tone: var(--color-${color}-600); --nk-ebg-tone-strong: var(--color-${color}-900); --nk-ebg-tone-soft: var(--color-${color}-100);` : '';
}

/** A colour as the views keep it: lower case, letters, digits and dashes, or none. */
export function ebgColor(color: Value): string {
    const lower = phpLower(color === null || color === undefined || color === false ? '' : String(color === true ? '1' : color));

    return /^[a-z0-9-]+$/.test(lower) ? lower : '';
}

/**
 * The group's look as the view resolves it: a size and a style it knows (md, soft), a colour
 * from the variant ("danger-outline") only when none was given. The kit's default colour is
 * one, so a colour named in the variant gives way to it, as in the view.
 */
export function expandingGroupLook(look: ExpandingGroupLook, config: NeuraKitStyleConfig = {}) {
    const fallback = (value: Value, property: string, otherwise: Value) => (value === null || value === undefined ? (componentDefault('expanding-button-group', property, config) ?? otherwise) : value);
    let size = fallback(look.size, 'size', 'md');
    let variant = fallback(look.variant, 'variant', 'soft');
    let color = fallback(look.color, 'color', null);
    const rounded = fallback(look.rounded, 'rounded', null);
    const shadow = fallback(look.shadow, 'shadow', null);

    const text = variant === null || variant === undefined || variant === false ? '' : String(variant);
    if (text.includes('-')) {
        const at = text.indexOf('-');
        const maybeColor = text.slice(0, at);
        const maybeVariant = text.slice(at + 1);
        if (EBG_STYLES.includes(maybeVariant)) {
            color = filledText(color) ? color : maybeColor;
            variant = maybeVariant;
        }
    }

    size = typeof size === 'string' && EBG_SIZES.includes(size) ? size : 'md';
    variant = typeof variant === 'string' && EBG_STYLES.includes(variant) ? variant : 'soft';
    const tone = ebgColor(color);

    return {
        size: String(size),
        variant: String(variant),
        /** The colour the items take when they name none ('' or neutral: none). */
        color: tone,
        dataColor: tone !== '' ? tone : 'neutral',
        className: cx('nk-ebg', roundedClass(rounded as never, config), shadowClass(shadow as never, config)),
        tone: ebgTone(tone),
    };
}

/** PHP's truthiness of `$color ?: …`: '' and '0' are not a colour. */
function filledText(value: Value): boolean {
    return value !== null && value !== undefined && value !== false && value !== '' && value !== '0' && value !== 0;
}

export interface ExpandingGroupItem<Icon = unknown> {
    /** Names the item (`data-id`); the label when none, as in the view. */
    id?: string;
    label?: string;
    icon?: Icon;
    /** The view's method: what the item runs; a promise holds it busy. */
    onSelect?: () => unknown;
    /** Drawn with a check once the item has run. */
    doneLabel?: string;
    color?: string;
    disabled?: boolean;
}

/** An item's id, as the view takes it: its id, its label or "action". */
export function ebgItemId(item: ExpandingGroupItem): string {
    return String(item.id ?? item.label ?? 'action');
}

/** The colour an item of `items` takes: its own, or the group's (not neutral). */
export function ebgItemColor(color: Value, group: string): string {
    return ebgColor(color ?? (group !== '' && group !== 'neutral' ? group : null));
}

/**
 * The item at rest as the view picks it: the one named, or the first enabled item's id. An
 * item with no id has none (null), so on the server every item with no id is drawn open
 * (`data-expanded`) until the script runs; as in the view.
 */
export function ebgRest(items: ExpandingGroupItem[], defaultExpanded: Value): string | null {
    if (filledValue(defaultExpanded)) return String(defaultExpanded);
    for (const item of items) if (!item.disabled) return item.id ?? null;

    return null;
}

export interface ExpandingGroupOptions {
    defaultExpanded: string | null;
    confirmDuration: number;
}

/** What the group's options are once the view has read them: the duration a whole number. */
export function ebgConfirmDuration(value: Value): number {
    return phpInt(value ?? EBG_DEFAULTS.confirmDuration);
}

export interface ExpandingGroupHost {
    announce(text: string): void;
    /** What an item runs (its `onSelect`), or none: found by its button. */
    action(button: HTMLButtonElement): (() => unknown) | null | undefined;
}

type Tracked = HTMLButtonElement & { _nkAnim?: Animation };

/**
 * neuraExpandingGroup, outside Alpine. One departure: an item done while another still shows
 * its check puts the other back at rest at once (the view's clears the other's timer, and its
 * check stays for good).
 */
export function expandingGroupMachine(options: () => ExpandingGroupOptions, host: ExpandingGroupHost) {
    let root: HTMLElement | null = null;
    let intent: string | null = null;
    let focused: string | null = null;
    let doneId: string | null = null;
    let doneButton: HTMLButtonElement | null = null;
    let busyId: string | null = null;
    let pointerOver: string | null = null;
    let pointerAt: { x: number; y: number } | null = null;
    let keyFocus: string | null = null;
    let touchOpen: string | null = null;
    let press: { id: string; kind: string; wasExpanded: boolean } | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let seq = 0;
    let live = false;

    const metrics = (): Metrics => {
        const styles = getComputedStyle(root!);
        const read = (name: string, fallback: number) => {
            const value = parseFloat(styles.getPropertyValue(name));
            return Number.isFinite(value) ? value : fallback;
        };
        return { h: read('--nk-ebg-h', FALLBACK.h), icon: read('--nk-ebg-icon', FALLBACK.icon), start: read('--nk-ebg-start', FALLBACK.start), gap: read('--nk-ebg-gap', FALLBACK.gap), end: read('--nk-ebg-end', FALLBACK.end) };
    };
    const buttons = (): HTMLButtonElement[] => (root ? [...root.querySelectorAll<HTMLButtonElement>('[data-ebg-item]')] : []);
    const restId = (): string | null => {
        const list = buttons();
        const named = options().defaultExpanded;
        if (named && list.some((button) => button.dataset.id === named)) return named;
        return list.find((button) => button.getAttribute('aria-disabled') !== 'true')?.dataset.id ?? list[0]?.dataset.id ?? null;
    };
    const expandedId = (): string | null => {
        if (intent && buttons().some((button) => button.dataset.id === intent)) return intent;
        return restId();
    };
    const tabStop = (): string | null => {
        if (focused && buttons().some((button) => button.dataset.id === focused)) return focused;
        return restId();
    };
    const glide = (button: Tracked, target: number, jump: boolean) => {
        const from = button.getBoundingClientRect().width || target;
        const anim = button._nkAnim;
        if (jump || Math.abs(from - target) < 0.5) {
            anim?.cancel();
            button.style.width = `${target}px`;
            return;
        }
        const current = getComputedStyle(button).width;
        anim?.cancel();
        const next = button.animate([{ width: current }, { width: `${target}px` }], { duration: 420, easing: EBG_MORPH, fill: 'forwards' });
        button._nkAnim = next;
        next.onfinish = () => {
            button.style.width = `${target}px`;
            next.cancel();
        };
    };
    const syncWidths = (jump: boolean) => {
        if (!root) return;
        const reduced = prefersReducedMotion();
        const m = metrics();
        const expanded = expandedId();
        const tab = tabStop();
        for (const button of buttons()) {
            const open = button.dataset.id === expanded;
            const sizer = button.querySelector<HTMLElement>('[data-sizer]');
            const text = sizer?.offsetWidth ?? 0;
            const target = open && text > 0 ? m.start + m.icon + m.gap + text + m.end : m.h;
            glide(button, target, jump || reduced || button.dataset.ready !== '1');
            button.dataset.ready = '1';
            if (open) button.setAttribute('data-expanded', '');
            else button.removeAttribute('data-expanded');
            button.tabIndex = button.dataset.id === tab ? 0 : -1;
        }
    };
    const showGlyph = (button: HTMLButtonElement, name: 'icon' | 'check' | 'busy') => {
        button.querySelectorAll<HTMLElement>('[data-glyph]').forEach((glyph) => {
            if (glyph.dataset.glyph === name) glyph.setAttribute('data-on', '');
            else glyph.removeAttribute('data-on');
        });
    };
    const showWord = (button: HTMLButtonElement, name: 'rest' | 'done') => {
        button.querySelectorAll<HTMLElement>('[data-word]').forEach((word) => {
            if (word.dataset.word === name) word.setAttribute('data-on', '');
            else word.removeAttribute('data-on');
        });
    };
    const confirm = (button: HTMLButtonElement) => {
        if (!button.dataset.done) return;
        if (timer !== null) clearTimeout(timer);
        // The departure: the item still done goes back at rest (the view's would stay done).
        if (doneButton && doneButton !== button && doneButton.dataset.state === 'done') {
            doneButton.dataset.state = 'idle';
            showGlyph(doneButton, 'icon');
            showWord(doneButton, 'rest');
        }
        seq += 1;
        doneId = button.dataset.id ?? null;
        doneButton = button;
        intent = doneId;
        button.dataset.state = 'done';
        showGlyph(button, 'check');
        showWord(button, 'done');
        host.announce(`${button.dataset.done}${seq % 2 ? '' : '\u200b'}`);
        syncWidths(false);
        const id = doneId;
        timer = setTimeout(() => {
            timer = null;
            doneId = null;
            doneButton = null;
            button.dataset.state = 'idle';
            showGlyph(button, 'icon');
            showWord(button, 'rest');
            if (pointerOver !== id && keyFocus !== id) {
                if (touchOpen === id) touchOpen = null;
                if (intent === id) intent = pointerOver ?? keyFocus;
            }
            syncWidths(false);
        }, options().confirmDuration);
    };
    const activate = async (button: HTMLButtonElement) => {
        const id = button.dataset.id ?? '';
        if (button.getAttribute('aria-disabled') === 'true' || busyId === id || doneId === id) return;
        intent = id;
        syncWidths(false);
        const action = host.action(button);
        if (action) {
            busyId = id;
            button.setAttribute('aria-busy', 'true');
            showGlyph(button, 'busy');
            try {
                await action();
            } catch {
                if (!live) return;
                busyId = null;
                button.removeAttribute('aria-busy');
                showGlyph(button, 'icon');
                return;
            }
            if (!live) return;
            busyId = null;
            button.removeAttribute('aria-busy');
            showGlyph(button, 'icon');
        }
        confirm(button);
    };
    const outside = (event: PointerEvent) => {
        if (!touchOpen || !root || root.contains(event.target as Node)) return;
        touchOpen = null;
        intent = doneId ?? keyFocus;
        syncWidths(false);
    };

    return {
        /**
         * As Alpine's init(): the outside press heard and the widths where they belong. The
         * view's script sets them at $nextTick, a task later, over what its CSS draws as the
         * server drew it; here before the page is painted.
         */
        attach(el: HTMLElement) {
            root = el;
            live = true;
            syncWidths(true);
            document.addEventListener('pointerdown', outside, true);
        },
        detach() {
            live = false;
            if (timer !== null) clearTimeout(timer);
            timer = null;
            for (const button of buttons()) (button as Tracked)._nkAnim?.cancel();
            document.removeEventListener('pointerdown', outside, true);
            root = null;
        },
        /** The items changed: the widths and the tab stop follow, without a glide where they come. */
        refresh() {
            syncWidths(false);
        },
        /** An item's handlers take its button: the view's listen on it (its event's currentTarget). */
        notePress(event: PointerEvent, button: HTMLButtonElement) {
            press = { id: button.dataset.id ?? '', kind: event.pointerType, wasExpanded: expandedId() === button.dataset.id };
        },
        itemClick(button: HTMLButtonElement) {
            const last = press;
            press = null;
            if (last && last.id === button.dataset.id && last.kind === 'touch' && !last.wasExpanded) {
                touchOpen = button.dataset.id ?? null;
                intent = touchOpen;
                syncWidths(false);
                return;
            }
            if (last?.kind === 'touch') touchOpen = button.dataset.id ?? null;
            void activate(button);
        },
        noteFocus(button: HTMLButtonElement) {
            focused = button.dataset.id ?? null;
            let visible = true;
            try {
                visible = button.matches(':focus-visible');
            } catch {
                visible = true;
            }
            if (!visible) {
                syncWidths(false);
                return;
            }
            keyFocus = button.dataset.id ?? null;
            intent = keyFocus;
            syncWidths(false);
        },
        focusOut(event: FocusEvent) {
            const next = event.relatedTarget as Node | null;
            if (next && root?.contains(next)) return;
            keyFocus = null;
            focused = null;
            touchOpen = null;
            intent = pointerOver ?? doneId;
            syncWidths(false);
        },
        pointerMove(event: PointerEvent) {
            if (event.pointerType !== 'mouse') return;
            const at = pointerAt;
            if (at && Math.abs(at.x - event.clientX) < 1 && Math.abs(at.y - event.clientY) < 1) return;
            pointerAt = { x: event.clientX, y: event.clientY };
            const button = (event.target as HTMLElement).closest<HTMLElement>('[data-ebg-item]');
            const id = button?.dataset.id;
            if (!button || !id || id === pointerOver) return;
            if (pointerOver) {
                const box = button.getBoundingClientRect();
                if (event.clientX < box.left + EBG_HYSTERESIS || event.clientX > box.right - EBG_HYSTERESIS) return;
            }
            pointerOver = id;
            intent = id;
            syncWidths(false);
        },
        pointerLeave(event: PointerEvent) {
            if (event.pointerType !== 'mouse') return;
            pointerAt = null;
            pointerOver = null;
            intent = doneId ?? keyFocus;
            syncWidths(false);
        },
        keyDown(event: KeyboardEvent) {
            const list = buttons();
            const index = list.findIndex((button) => button === document.activeElement);
            if (index < 0) return;
            const last = list.length - 1;
            const target = event.key === 'ArrowRight' ? (index === last ? 0 : index + 1) : event.key === 'ArrowLeft' ? (index === 0 ? last : index - 1) : event.key === 'Home' ? 0 : event.key === 'End' ? last : -1;
            if (target < 0) return;
            event.preventDefault();
            list[target]?.focus();
        },
    };
}

export type ExpandingGroupMachine = ReturnType<typeof expandingGroupMachine>;

/* ------------------------------------------------------------------------------------------ */
/* <neura::button-group>                                                                        */
/* ------------------------------------------------------------------------------------------ */

/** The menu's trigger, as a segment: its key. */
export const BG_MENU_KEY = 'button-group-menu';
export const BG_DEFAULTS = { label: 'Actions', menuLabel: 'More actions', resetAfter: 1800 } as const;
export const BG_CHEVRON_PATH = 'm6 9 6 6 6-6';
/** Heroicons' outline check, <neura::icon name="check">: an item's confirmation by default. */
export const BG_CHECK_PATH = 'M4.5 12.75L10.5 18.75L19.5 5.25';
export const BG_MENU_CLASS = 'nk-group-menu nk-menu-motion isolate bg-surface-raised text-fg border border-black/[0.06] dark:border-white/[0.08] ring-1 ring-black/[0.02] dark:ring-white/[0.03]';
const BG_SIZES = ['xs', 'sm', 'md', 'lg', 'xl'];
/** Short spring with a little settle, close to a 260ms snappy curve. */
const BG_SNAPPY = 'linear(0, 0.18 12%, 0.42 24%, 0.64 38%, 0.82 52%, 0.94 66%, 1.02 78%, 1.035 88%, 1.01 94%, 1)';
const BG_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const DIGIT_MS = 400;
const PLACE_MS = 420;
const PLACE_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const MORPH_EASE = 'linear(0, 0.16 12%, 0.4 24%, 0.65 40%, 0.84 56%, 0.96 72%, 1.03 86%, 1)';
const ENTER_EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';

const BUTTON_COLORS = buttonTokens.colorAll as unknown as Record<string, Record<string, { base?: string }>>;
const BUTTON_STYLES = buttonTokens.styles;
const ownKey = <T>(table: Record<string, T>, key: Value): T | undefined => (key !== null && key !== undefined && Object.prototype.hasOwnProperty.call(table, String(key)) ? table[String(key)] : undefined);
const given = (value: Value, fallback: Value): Value => (value === null || value === undefined ? fallback : value);

/** PHP's (string) cast: true '1', false and null '', a number as PHP writes it. */
export function phpString(value: unknown): string {
    if (value === null || value === undefined || value === false) return '';
    if (value === true) return '1';
    if (typeof value === 'number') return phpNumber(value);

    return String(value);
}

/** json_encode() with PHP's flags: "/" escaped, and every character past ASCII as \u. */
export function phpJson(value: unknown): string {
    return JSON.stringify(value)
        .replace(/[\u0080-\uffff]/g, (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`)
        .replace(/\//g, '\\/');
}

export interface ButtonGroupLook {
    variant?: string | null;
    color?: string | null;
    size?: string | null;
    rounded?: string | null;
    shadow?: string | null;
}

/**
 * The group's classes, as the view resolves them: its own variant rules (outline by default,
 * a colour alone solid, primary and secondary dark), the button's colour without its shadow
 * and its hovers, a clear border when the colour has none; the menu's, the dropdown's radius
 * and shadow. A size it does not know is sm.
 */
export function buttonGroupLook(look: ButtonGroupLook, config: NeuraKitStyleConfig = {}) {
    let size = given(look.size, given(componentDefault('button-group', 'size', config), 'sm'));
    if (typeof size !== 'string' || !BG_SIZES.includes(size)) size = 'sm';
    const rounded = given(look.rounded, componentDefault('button-group', 'rounded', config));
    const shadow = given(look.shadow, componentDefault('button-group', 'shadow', config));
    const variant = given(look.variant, given(componentDefault('button-group', 'variant', config), 'outline'));
    const defaultStyle = BUTTON_STYLES.defaultStyle as Record<string, string>;
    let color: Value = look.color ?? null;
    let style: string;

    const text = phpString(variant);
    if (text.includes('-')) {
        const at = text.indexOf('-');
        color = color ?? text.slice(0, at);
        style = text.slice(at + 1);
    } else if (typeof variant === 'string' && ([...BUTTON_STYLES.semanticColors, ...BUTTON_STYLES.tailwindColors] as readonly string[]).includes(variant)) {
        color = color ?? variant;
        style = ownKey(defaultStyle, color) ?? 'solid';
    } else if (typeof variant === 'string' && (BUTTON_STYLES.styles as readonly string[]).includes(variant)) {
        color = color ?? given(componentDefault('button-group', 'color', config), 'primary');
        style = variant;
    } else {
        color = color ?? 'primary';
        style = ownKey(defaultStyle, color) ?? 'solid';
    }

    const colorName = filledText(color) ? String(color) : globalStyle('color', config);
    const colors = ownKey(ownKey(BUTTON_COLORS, colorName) ?? {}, style) ?? ownKey(BUTTON_COLORS.primary, style) ?? BUTTON_STYLES.fallbackColor;
    const base = String(colors.base ?? '')
        .replace(/\s*shadow-[^\s]+/g, '')
        .replace(/\s*(?:[\w-]+:)*hover:[^\s]+/g, '')
        .trim();

    return {
        size,
        className: cx('nk-group font-medium', base, base.includes('border') ? '' : 'border border-transparent', roundedClass(rounded as never, config), style === 'ghost' || style === 'soft' ? 'shadow-none' : shadowClass(shadow as never, config)),
        menu: cx(BG_MENU_CLASS, roundedClass(componentDefault('dropdown', 'rounded', config) as never, config), shadowClass(componentDefault('dropdown', 'shadow', config) as never, config)),
    };
}

/** A menu item's colour as the view keeps it: lower case, a letter first, or none. */
export function bgTone(color: unknown): string {
    const tone = phpLower(phpString(color));

    return /^[a-z][a-z0-9-]{0,30}$/.test(tone) ? tone : '';
}

/** A menu item's style: its place in the stagger (`--i`, the dropdown's items only) and its colour. */
export function bgItemStyle(index: number | null, color: unknown): string | undefined {
    const tone = bgTone(color);
    const parts = index === null ? [] : [`--i: ${index}`];
    if (tone !== '') parts.push(`--nk-item: var(--color-${tone}-600); --nk-item-soft: var(--color-${tone}-400)`);

    return parts.length ? parts.join('; ') : undefined;
}

/** An item of the group: a segment, as `items` takes it or as <ButtonGroupItem> does. */
export interface ButtonGroupItem<Icon = unknown> {
    id?: string;
    label?: string;
    icon?: Icon;
    /** The view's method; a step's new value when the item steps a counter. */
    onSelect?: (value?: number) => unknown;
    href?: string | null;
    disabled?: boolean;
    iconOnly?: boolean;
    /** A value drawn in place of the label: a number rolls, a text morphs. */
    content?: string | number | null;
    /** Drawn with its icon once the item is pressed, for `resetAfter` ms. */
    confirm?: string | null;
    confirmIcon?: Icon;
    /** Texts the segment keeps room for. */
    reserve?: readonly unknown[];
    resetAfter?: number | string;
}

/** What only an item of the slot takes (<neura::button-group.item>): `items` drops it, as the view's normalize does. */
export interface ButtonGroupStep {
    /** Steps the counter of the item named by `reel` (the first in the group when none) by this much. */
    step?: number | string | null;
    reel?: string | null;
    min?: number | string | null;
    max?: number | string | null;
    /** A text counter's values, in order. */
    values?: unknown;
}

/** What a press runs: the view's select() payload, with the item's callback. */
export interface BgSelect {
    id: string;
    label: string;
    disabled: boolean;
    confirm: string | null;
    resetAfter: number;
    step?: number;
    reel?: string;
    onSelect?: (value?: number) => unknown;
}

export interface BgMorphGlyph {
    char: string;
    key: string;
}

/** A text's glyphs, each keyed by its character and its count so far ("a-0", "a-1"). */
export function bgMorphGlyphs(text: string): BgMorphGlyph[] {
    const seen = new Map<string, number>();
    return [...text].map((char) => {
        const count = seen.get(char) ?? 0;
        seen.set(char, count + 1);
        return { char, key: `${char}-${count}` };
    });
}

const utf8Length = (text: string) => new TextEncoder().encode(text).length;
/** PHP's trim() characters. */
const PHP_SPACE = ' \t\n\r\0\x0B';

/**
 * The `items` prop as the view normalizes it: an id ("item-N" when none), the flags as
 * booleans, the reset a whole number; a step, its counter, bounds and values are dropped (only
 * an item of the slot steps).
 */
export function bgItems<Icon>(items: readonly ButtonGroupItem<Icon>[] | null | undefined): ButtonGroupItem<Icon>[] {
    return (Array.isArray(items) ? items : []).map((item, index) => ({
        id: phpString(item.id ?? `item-${index}`),
        label: phpString(item.label ?? ''),
        icon: item.icon,
        onSelect: item.onSelect,
        href: item.href ?? null,
        disabled: phpTruthy(item.disabled ?? false),
        iconOnly: phpTruthy(item.iconOnly ?? false),
        content: item.content ?? null,
        confirm: item.confirm ?? null,
        confirmIcon: item.confirmIcon,
        reserve: [...(item.reserve ?? [])],
        resetAfter: phpInt(item.resetAfter ?? BG_DEFAULTS.resetAfter),
    }));
}

/** A segment as segment.blade.php draws it. */
export interface BgSegmentModel {
    id: string;
    label: string;
    tag: 'a' | 'button';
    href: string | null;
    disabled: boolean;
    iconOnly: boolean;
    collapsible: boolean;
    /** Named by aria-label and title (an icon alone, a value): no sr-only text. */
    named: boolean;
    /** The texts it keeps room for, one sizer each (none for an icon alone or a value). */
    sizers: string[];
    confirm: string | null;
    hasConfirm: boolean;
    reel: { value: number; suffix: string; digits: number[]; min: number | null; max: number | null } | null;
    morph: { text: string; glyphs: BgMorphGlyph[]; values: string[] } | null;
    /** The sr-only text, the item confirming or not. */
    spoken: (confirming: boolean) => string;
    payload: BgSelect;
}

const bound = (value: unknown) => (value === undefined || value === null || value === '' ? null : phpInt(value));

/** A segment's model: what it draws and what a press runs, as the view reads its item. */
export function bgSegment(item: ButtonGroupItem<unknown> & ButtonGroupStep, hasIcon: boolean): BgSegmentModel {
    const id = phpString(item.id ?? '');
    const label = phpString(item.label ?? '');
    const iconOnly = phpTruthy(item.iconOnly ?? false);
    const content = item.content === null || item.content === undefined ? null : phpString(item.content);
    const confirm = item.confirm === null || item.confirm === undefined ? null : phpString(item.confirm);
    const href = item.href === null || item.href === undefined ? null : phpString(item.href);
    const disabled = phpTruthy(item.disabled ?? false);
    const collapsible = hasIcon && !iconOnly && content === null;
    const named = iconOnly || content !== null;

    // collect([$label])->merge($reserve)->push($confirm)->filter(filled)->unique(): loosely,
    // as PHP compares ("1" and "01" are one).
    const sizers: string[] = [];
    if (!iconOnly && content === null) {
        for (const text of [label, ...(item.reserve ?? []), confirm]) {
            if (!filledValue(text)) continue;
            const drawn = phpString(text);
            if (sizers.some((kept) => kept === drawn || (phpIsNumeric(kept) && phpIsNumeric(drawn) && Number(kept) === Number(drawn)))) continue;
            sizers.push(drawn);
        }
    }

    const payload: BgSelect = { id, label, disabled, confirm, resetAfter: phpInt(item.resetAfter ?? BG_DEFAULTS.resetAfter), onSelect: item.onSelect };
    if (item.step !== undefined && item.step !== null && item.step !== '') {
        payload.step = phpInt(item.step);
        if (filledValue(item.reel)) payload.reel = phpString(item.reel);
    }

    let reel: BgSegmentModel['reel'] = null;
    if (content !== null) {
        const match = /^(\d+)(\D*)$/.exec(trimChars(content, PHP_SPACE));
        if (match && utf8Length(match[2]) <= 4) {
            const value = phpInt(match[1]);
            reel = { value, suffix: match[2], digits: [...String(value)].map(Number), min: bound(item.min), max: bound(item.max) };
        }
    }
    let morph: BgSegmentModel['morph'] = null;
    if (reel === null && content !== null) {
        const raw = item.values === undefined || item.values === null ? [] : Array.isArray(item.values) ? item.values : [item.values];
        const values = raw.filter((value) => typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean').map(phpString).filter((value) => value !== '');
        morph = { text: content, glyphs: bgMorphGlyphs(content), values };
    }

    return {
        id,
        label,
        tag: filledValue(href) && !disabled ? 'a' : 'button',
        href,
        disabled,
        iconOnly,
        collapsible,
        named,
        sizers,
        confirm,
        hasConfirm: filledValue(confirm),
        reel,
        morph,
        spoken: (confirming) => (confirming ? (confirm !== null && confirm !== '' && confirm !== '0' ? confirm : label) : label),
        payload,
    };
}

/* The counters: a number's digits roll, a text's glyphs morph, as the script does it. */

interface DigitColumn {
    el: HTMLElement;
    glyphs: HTMLElement[];
    digit: number;
    position: number;
    target: number;
    frame: number;
}

interface Reel {
    node: HTMLElement;
    value: number;
    columns: DigitColumn[];
    stop: () => void;
    nudge: (step: number) => number | null;
}

interface TextMorph {
    node: HTMLElement;
    nudge: (step: number) => boolean;
    stop: () => void;
}

const reels = new WeakMap<HTMLElement, Reel>();
const morphs = new WeakMap<HTMLElement, TextMorph>();

function placesOf(value: number): number[] {
    return [...String(Math.abs(Math.trunc(value)))].map((char) => Number(char));
}

function glyphOffset(digit: number, position: number): number {
    return ((((digit - position) % 10) + 15) % 10) - 5;
}

function paintColumn(column: DigitColumn): void {
    column.glyphs.forEach((glyph, digit) => {
        const offset = glyphOffset(digit, column.position);
        const distance = Math.abs(offset);
        glyph.style.transform = `translateY(${offset}em)`;
        glyph.style.opacity = String(Math.max(0, 1 - distance));
        glyph.style.visibility = distance >= 1 ? 'hidden' : 'visible';
        glyph.style.filter = distance < 0.02 || distance >= 1 ? 'none' : `blur(${(distance * 4).toFixed(2)}px)`;
    });
}

function springColumn(column: DigitColumn): void {
    window.cancelAnimationFrame(column.frame);
    const from = column.position;
    const to = column.target;
    if (prefersReducedMotion() || from === to) {
        column.position = to;
        paintColumn(column);
        return;
    }

    const start = performance.now();
    const tick = (now: number) => {
        const progress = Math.min(1, (now - start) / DIGIT_MS);
        const time = progress * 5.8;
        const eased = 1 - (1 + time) * Math.exp(-time);
        column.position = from + (to - from) * eased;
        paintColumn(column);
        column.frame = progress < 1 ? window.requestAnimationFrame(tick) : 0;
        if (progress >= 1) {
            column.position = to;
            paintColumn(column);
        }
    };
    column.frame = window.requestAnimationFrame(tick);
}

function stepColumn(column: DigitColumn, digit: number, direction: number): void {
    if (column.digit === digit) return;
    const delta = direction < 0 ? -((column.digit - digit + 10) % 10) : (digit - column.digit + 10) % 10;
    column.target += delta;
    column.digit = digit;
    column.el.dataset.digit = String(digit);
    springColumn(column);
}

function createColumn(digit: number): DigitColumn {
    const el = document.createElement('span');
    el.className = 'nk-group-reel-column';
    el.dataset.digit = String(digit);
    const sizer = document.createElement('span');
    sizer.className = 'nk-group-reel-sizer';
    sizer.textContent = '0';
    el.append(sizer);
    const glyphs = Array.from({ length: 10 }, (_, index) => {
        const glyph = document.createElement('span');
        glyph.className = 'nk-group-reel-glyph';
        glyph.textContent = String(index);
        el.append(glyph);
        return glyph;
    });
    const column: DigitColumn = { el, glyphs, digit, position: digit, target: digit, frame: 0 };
    paintColumn(column);
    return column;
}

function adoptColumn(el: HTMLElement): DigitColumn {
    const digit = Number(el.dataset.digit || 0);
    const glyphs = [...el.querySelectorAll<HTMLElement>('.nk-group-reel-glyph')];
    const column: DigitColumn = { el, glyphs, digit, position: digit, target: digit, frame: 0 };
    paintColumn(column);
    return column;
}

function presentColumn(el: HTMLElement): void {
    if (prefersReducedMotion()) return;
    const width = el.getBoundingClientRect().width;
    const animation = el.animate([{ width: '0px', opacity: 0 }, { width: `${width}px`, opacity: 1 }], { duration: PLACE_MS, easing: PLACE_EASE, fill: 'both' });
    animation.onfinish = () => {
        animation.cancel();
        el.style.width = '';
        el.style.opacity = '';
    };
}

function dismissColumn(column: DigitColumn): void {
    window.cancelAnimationFrame(column.frame);
    const el = column.el;
    if (prefersReducedMotion()) {
        el.remove();
        return;
    }
    const width = el.getBoundingClientRect().width;
    const animation = el.animate([{ width: `${width}px`, opacity: 1 }, { width: '0px', opacity: 0 }], { duration: PLACE_MS, easing: PLACE_EASE, fill: 'forwards' });
    animation.onfinish = () => el.remove();
}

/**
 * A number's reel: its columns adopted, a column added or taken away as the number grows or
 * shrinks, each digit springing the short way round. The view's script also remembers each
 * reel's value by its segment's key, page-wide, to roll from it when Livewire draws the
 * segment anew; a component keeps its own DOM, so there is nothing to remember.
 */
function mountReel(node: HTMLElement): Reel {
    const track = node.querySelector<HTMLElement>('.nk-group-reel-track') ?? node;
    const existing = [...track.querySelectorAll<HTMLElement>(':scope > .nk-group-reel-column')];
    const reel: Reel = { node, value: Number(node.dataset.reel || 0), columns: existing.map(adoptColumn), stop: () => undefined, nudge: () => null };

    const go = (next: number): void => {
        if (!Number.isFinite(next) || next === reel.value) return;
        const direction = next > reel.value ? 1 : -1;
        const digits = placesOf(next);

        while (reel.columns.length < digits.length) {
            const digit = digits[digits.length - reel.columns.length - 1] ?? 0;
            const column = createColumn(0);
            track.insertBefore(column.el, track.firstChild);
            reel.columns.unshift(column);
            presentColumn(column.el);
            stepColumn(column, digit, direction);
        }

        while (reel.columns.length > digits.length) {
            const column = reel.columns.shift();
            if (column) dismissColumn(column);
        }

        reel.columns.forEach((column, index) => stepColumn(column, digits[index] ?? 0, direction));
        reel.value = next;
        if (node.dataset.reel !== String(next)) node.dataset.reel = String(next);
    };

    reel.nudge = (step: number): number | null => {
        const min = node.dataset.min === undefined ? -Infinity : Number(node.dataset.min);
        const max = node.dataset.max === undefined ? Infinity : Number(node.dataset.max);
        const next = Math.min(max, Math.max(min, reel.value + step));
        if (next === reel.value) return null;
        go(next);
        return next;
    };

    const observer = new MutationObserver(() => {
        const next = Number(node.dataset.reel);
        if (Number.isFinite(next)) go(next);
    });
    observer.observe(node, { attributes: true, attributeFilter: ['data-reel'] });

    reel.stop = () => {
        observer.disconnect();
        reel.columns.forEach((column) => window.cancelAnimationFrame(column.frame));
        reels.delete(node);
    };
    reels.set(node, reel);
    return reel;
}

/** A text's morph: the glyphs both texts share glide to their place, the others fade out and in. */
function mountMorph(node: HTMLElement): TextMorph {
    const frame = node.querySelector<HTMLElement>('.nk-group-morph-frame');
    const track = node.querySelector<HTMLElement>('.nk-group-morph-track');
    let text = node.dataset.morph ?? '';
    let width = 0;
    let settling = false;
    let generation = 0;

    const fit = (next: number, animateWidth: boolean, done?: () => void): void => {
        if (!frame) {
            done?.();
            return;
        }
        const from = width || frame.getBoundingClientRect().width;
        width = next;
        if (!animateWidth || prefersReducedMotion() || Math.abs(next - from) < 0.5) {
            frame.getAnimations().forEach((animation) => animation.cancel());
            frame.style.width = `${next}px`;
            done?.();
            return;
        }
        frame.style.width = `${from}px`;
        const animation = frame.animate([{ width: `${from}px` }, { width: `${next}px` }], { duration: PLACE_MS, easing: MORPH_EASE, fill: 'forwards' });
        animation.onfinish = () => {
            frame.style.width = `${next}px`;
            animation.cancel();
            done?.();
        };
    };

    const go = (next: string): void => {
        if (!track || next === text) return;
        const mine = ++generation;
        const previous = bgMorphGlyphs(text);
        const upcoming = bgMorphGlyphs(next);
        const previousKeys = new Set(previous.map((glyph) => glyph.key));
        const nextKeys = new Set(upcoming.map((glyph) => glyph.key));
        const existing = new Map<string, HTMLElement>();
        track.querySelectorAll<HTMLElement>('.nk-group-morph-glyph').forEach((el) => {
            existing.set(el.dataset.glyph ?? '', el);
        });
        const spots = new Map<string, { left: number; top: number }>();
        existing.forEach((el, key) => spots.set(key, { left: el.offsetLeft, top: el.offsetTop }));

        settling = true;
        existing.forEach((el, key) => {
            if (nextKeys.has(key)) {
                el.getAnimations().forEach((animation) => animation.cancel());
                return;
            }
            const spot = spots.get(key);
            el.style.position = 'absolute';
            el.style.left = `${spot?.left ?? 0}px`;
            el.style.top = `${spot?.top ?? 0}px`;
            if (prefersReducedMotion()) {
                el.remove();
                return;
            }
            const animation = el.animate(
                [
                    { opacity: 1, transform: 'translateY(0) scale(1)', filter: 'blur(0px)' },
                    { opacity: 0, transform: 'translateY(-0.1em) scale(0.86)', filter: 'blur(8px)' },
                ],
                { duration: 140, easing: BG_EASE, fill: 'forwards' },
            );
            animation.onfinish = () => el.remove();
        });

        let entering = 0;
        for (const glyph of upcoming) {
            let el = existing.get(glyph.key);
            const fresh = !el || !previousKeys.has(glyph.key);
            if (!el) {
                el = document.createElement('span');
                el.className = 'nk-group-morph-glyph';
                el.dataset.glyph = glyph.key;
                el.textContent = glyph.char === ' ' ? '\u00a0' : glyph.char;
            }
            track.append(el);
            if (fresh && !prefersReducedMotion()) {
                const order = entering;
                entering += 1;
                el.animate(
                    [
                        { opacity: 0, transform: 'translateY(0.14em) scale(0.8)', filter: 'blur(8px)' },
                        { opacity: 1, transform: 'translateY(0) scale(1)', filter: 'blur(0px)' },
                    ],
                    { duration: 280, delay: 50 + Math.min(order, 8) * 24, easing: ENTER_EASE, fill: 'backwards' },
                );
            }
        }

        if (!prefersReducedMotion()) {
            for (const glyph of upcoming) {
                if (!previousKeys.has(glyph.key)) continue;
                const el = existing.get(glyph.key);
                const spot = spots.get(glyph.key);
                if (!el || !spot) continue;
                const dx = spot.left - el.offsetLeft;
                const dy = spot.top - el.offsetTop;
                if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
                el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0px, 0px)' }], { duration: PLACE_MS, easing: MORPH_EASE, fill: 'both' });
            }
        }

        text = next;
        if (node.dataset.morph !== next) node.dataset.morph = next;
        fit(track.offsetWidth, true, () => {
            if (mine === generation) settling = false;
        });
    };

    if (frame && track) fit(track.offsetWidth, false);

    const observer = new MutationObserver(() => {
        if (settling) return;
        const next = node.dataset.morph ?? '';
        if (next !== text) go(next);
    });
    observer.observe(node, { attributes: true, attributeFilter: ['data-morph'] });

    let resizeObserver: ResizeObserver | null = null;
    if (track && typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(() => {
            if (settling || !track) return;
            const next = track.offsetWidth;
            if (Math.abs(next - width) < 0.5) return;
            fit(next, false);
        });
        resizeObserver.observe(track);
    }

    const morph: TextMorph = {
        node,
        nudge: (step: number): boolean => {
            let values: string[] = [];
            try {
                const parsed = JSON.parse(node.dataset.values || '[]') as unknown;
                if (Array.isArray(parsed)) values = parsed.map((value) => String(value));
            } catch {
                values = [];
            }
            if (values.length < 2) return false;
            const index = values.indexOf(text);
            const from = index < 0 ? 0 : index;
            const next = values[(((from + step) % values.length) + values.length) % values.length] ?? text;
            if (next === text) return false;
            go(next);
            return true;
        },
        stop: () => {
            observer.disconnect();
            resizeObserver?.disconnect();
            morphs.delete(node);
        },
    };
    morphs.set(node, morph);
    return morph;
}

function inside(node: HTMLElement, x: number, y: number): boolean {
    const rect = node.getBoundingClientRect();
    return x >= rect.left && x < rect.right && y >= rect.top && y < rect.bottom;
}

interface Box {
    x: number;
    y: number;
    w: number;
    h: number;
}

function boxOf(group: HTMLElement, node: HTMLElement): Box {
    const outer = group.getBoundingClientRect();
    const inner = node.getBoundingClientRect();
    const scale = group.offsetWidth && Math.abs(outer.width - group.offsetWidth) > 1 ? outer.width / group.offsetWidth : 1;

    return {
        x: (inner.left - outer.left) / scale - group.clientLeft + group.scrollLeft,
        y: (inner.top - outer.top) / scale - group.clientTop + group.scrollTop,
        w: inner.width / scale,
        h: inner.height / scale,
    };
}

export interface ButtonGroupOptions {
    disabled: boolean;
    orientation: 'horizontal' | 'vertical';
    collapse: boolean;
}

export interface ButtonGroupHost {
    /** What the component draws from the machine changed (`view()`, `quiet()`). */
    changed(): void;
    menu(): HTMLElement | null;
    trigger(): HTMLElement | null;
    /**
     * Alpine holds every $nextTick while an x-show transition starts, until its "to" classes
     * are on: the menu's presence takes `fn` then and returns true (useMenuPresence's `held`).
     */
    held?(fn: () => void): boolean;
}

/** A menu item's press: choose(). */
export interface BgChoice {
    disabled: boolean;
    onSelect?: () => unknown;
}

type Watched = 'hover' | 'pressed' | 'focused' | 'open';

/**
 * neuraButtonGroup, outside Alpine. What its bindings draw (the quiet segments, the item
 * confirming, the menu open, the compact look, what is announced) is `view()` and `quiet()`,
 * for the component to draw; what its script does to the page (the highlight, the counters,
 * the radius) it does here, on the elements. Its watchers keep Alpine's timing: a change to
 * hover, pressed, focused or open moves the highlight two microtasks later, once for each of
 * them that changed (and each time for one set back to null), as $watch does.
 */
export function buttonGroupMachine(options: () => ButtonGroupOptions, host: ButtonGroupHost) {
    const state = { hover: null as string | null, pressed: null as string | null, focused: null as string | null, open: false, compact: false, announcement: '', confirmId: null as string | null };
    const seen: Record<Watched, unknown> = { hover: null, pressed: null, focused: null, open: false };
    let queue: Watched[] = [];
    let flushPending = false;
    let root: HTMLElement | null = null;
    let live = false;
    let shown: string | null = null;
    let fullWidth = 0;
    let blockedAt = 0;
    let highlightAnim: Animation | null = null;
    const timers: Record<string, ReturnType<typeof setTimeout>> = {};
    let mountedReels: Reel[] = [];
    let mountedMorphs: TextMorph[] = [];
    let resizeObserver: ResizeObserver | null = null;
    let collapseObserver: ResizeObserver | null = null;
    const observed = new Set<HTMLElement>();
    // The look the radius was read for: read again when the classes or the size change.
    let looked = '';

    const highlightEl = () => root?.querySelector<HTMLElement>(':scope > .nk-group-highlight') ?? null;
    const segments = (): HTMLElement[] => (root ? [...root.querySelectorAll<HTMLElement>(':scope > [data-key]')] : []);
    const segment = (key: string) => segments().find((node) => node.dataset.key === key);
    const activeKey = () => state.hover ?? state.pressed ?? (state.open ? BG_MENU_KEY : null) ?? state.focused;
    const inert = (node: HTMLElement) => node.hasAttribute('disabled') || node.getAttribute('aria-disabled') === 'true';

    // Alpine's scheduler and $watch: the watcher runs at the flush (a microtask), its callback a
    // microtask after it, if the value changed or is null.
    const flush = () => {
        flushPending = false;
        const due = queue;
        queue = [];
        for (const name of due) {
            const value = state[name];
            if (typeof value === 'object' || value !== seen[name]) queueMicrotask(() => live && syncHighlight());
            seen[name] = value;
        }
    };
    const set = <K extends keyof typeof state>(name: K, value: (typeof state)[K]) => {
        if (Object.is(state[name], value)) return;
        state[name] = value;
        host.changed();
        if (name !== 'hover' && name !== 'pressed' && name !== 'focused' && name !== 'open') return;
        if (!queue.includes(name)) queue.push(name);
        if (!flushPending) {
            flushPending = true;
            queueMicrotask(flush);
        }
    };
    // Alpine's $nextTick: a microtask, then a timer; held while the menu's transition starts.
    const nextTick = (fn: () => void) =>
        queueMicrotask(() => {
            const run = () => live && fn();
            if (!host.held?.(run)) setTimeout(run);
        });
    const release = () => set('pressed', null);

    const syncRadius = () => {
        if (!root) return;
        looked = `${root.className}|${root.dataset.size ?? ''}`;
        const style = getComputedStyle(root);
        const radius = parseFloat(style.borderTopLeftRadius) || 0;
        const border = parseFloat(style.borderTopWidth) || 0;
        root.style.setProperty('--nk-group-radius', `${radius}px`);
        root.style.setProperty('--nk-group-inset', `${border + 3}px`);
    };

    const fade = (highlight: HTMLElement, opacity: number, reduced: boolean) => {
        const from = getComputedStyle(highlight).opacity;
        highlightAnim?.cancel();
        const animation = highlight.animate([{ opacity: from }, { opacity }], { duration: reduced ? 0 : 160, easing: BG_EASE, fill: 'forwards' });
        highlightAnim = animation;
        animation.onfinish = () => {
            highlight.style.opacity = String(opacity);
            highlightAnim?.cancel();
        };
    };
    const jump = (highlight: HTMLElement, box: Box, fadeIn = false) => {
        highlightAnim?.cancel();
        highlight.style.transform = `translate(${box.x}px, ${box.y}px)`;
        highlight.style.width = `${box.w}px`;
        highlight.style.height = `${box.h}px`;
        if (!fadeIn) {
            highlight.style.opacity = '1';
            return;
        }
        fade(highlight, 1, prefersReducedMotion());
    };
    const glide = (highlight: HTMLElement, box: Box) => {
        const from = getComputedStyle(highlight);
        const fromTransform = from.transform === 'none' ? 'translate(0px, 0px)' : from.transform;
        const fromWidth = `${highlight.offsetWidth}px`;
        const fromHeight = `${highlight.offsetHeight}px`;
        highlightAnim?.cancel();
        const next = { transform: `translate(${box.x}px, ${box.y}px)`, width: `${box.w}px`, height: `${box.h}px`, opacity: '1' };
        const animation = highlight.animate([{ transform: fromTransform, width: fromWidth, height: fromHeight, opacity: 1 }, next], { duration: 260, easing: BG_SNAPPY, fill: 'forwards' });
        highlightAnim = animation;
        animation.onfinish = () => {
            highlight.style.transform = next.transform;
            highlight.style.width = next.width;
            highlight.style.height = next.height;
            highlight.style.opacity = '1';
            highlightAnim?.cancel();
        };
    };
    const syncHighlight = () => {
        const highlight = highlightEl();
        if (!root || !highlight) return;
        const key = activeKey();
        const node = key ? segment(key) : undefined;
        const reduced = prefersReducedMotion();
        const skip = node && inert(node) && key !== state.focused;

        if (!node || skip) {
            if (shown) fade(highlight, 0, reduced);
            shown = null;
            highlight.removeAttribute('data-pressed');
            return;
        }

        const box = boxOf(root, node);
        if (!shown || reduced) jump(highlight, box, shown === null);
        else glide(highlight, box);
        shown = key;

        if (state.pressed && state.pressed === key) highlight.setAttribute('data-pressed', '');
        else highlight.removeAttribute('data-pressed');
    };

    const hit = (event: PointerEvent): string | null => {
        for (const node of segments()) {
            if (!inside(node, event.clientX, event.clientY)) continue;
            return inert(node) ? null : (node.dataset.key ?? null);
        }
        return null;
    };

    const menuItems = (): HTMLElement[] => [...(host.menu()?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])') ?? [])];
    const focusEdge = (edge: 'first' | 'last') => {
        const items = menuItems();
        (edge === 'last' ? items[items.length - 1] : items[0])?.focus();
    };
    const focusMove = (delta: number) => {
        const items = menuItems();
        if (!items.length) return;
        const current = items.indexOf(document.activeElement as HTMLElement);
        const next = current === -1 ? (delta > 0 ? 0 : items.length - 1) : (current + delta + items.length) % items.length;
        items[next]?.focus();
    };
    const openMenu = (focus: 'first' | 'last' | false = false) => {
        if (options().disabled) return;
        set('open', true);
        if (focus) nextTick(() => focusEdge(focus));
    };
    const closeMenu = (restore = false) => {
        if (!state.open) return;
        set('open', false);
        if (restore) host.trigger()?.focus();
    };

    const perform = (fn: ((value?: number) => unknown) | undefined, value?: number) => {
        if (!fn) return;
        // The view's perform() is async and its caller does not wait: what the method throws
        // or rejects goes uncaught, as there.
        void (async () => {
            if (value === undefined) await fn();
            else await fn(value);
        })();
    };
    const reelAt = (id: string | undefined): HTMLElement | null => (root ? (id ? root.querySelector<HTMLElement>(`[data-key="${CSS.escape(id)}"] [data-reel]`) : root.querySelector<HTMLElement>('[data-reel]')) : null);
    const morphAt = (id: string | undefined): HTMLElement | null => (root ? (id ? root.querySelector<HTMLElement>(`[data-key="${CSS.escape(id)}"] [data-morph]`) : root.querySelector<HTMLElement>('[data-morph]')) : null);

    /**
     * The view's watchCollapse(), at init. Its props never change; a component's do: asked
     * again as it draws anew, it starts watching once there is something to fold, and stops
     * (the labels back) once there is not.
     */
    const watchCollapse = () => {
        const group = root;
        const parent = group?.parentElement;
        const wanted = !!group && !!parent && options().collapse && options().orientation !== 'vertical' && segments().some((node) => node.hasAttribute('data-collapsible'));
        if (!wanted || !group || !parent) {
            collapseObserver?.disconnect();
            collapseObserver = null;
            set('compact', false);
            return;
        }
        if (collapseObserver) return;

        const check = () => {
            const box = getComputedStyle(parent);
            const available = parent.clientWidth - parseFloat(box.paddingLeft) - parseFloat(box.paddingRight);
            if (!state.compact) {
                if (group.scrollWidth > group.clientWidth + 1) {
                    fullWidth = group.scrollWidth + 2;
                    blockedAt = available;
                    set('compact', true);
                }
                return;
            }
            if (available > blockedAt && available >= fullWidth) set('compact', false);
        };

        collapseObserver = new ResizeObserver(check);
        collapseObserver.observe(group);
        collapseObserver.observe(parent);
    };

    /** The counters on the page now: the new ones mounted, those taken away let go. */
    const mountCounters = () => {
        if (!root) return;
        const reelNodes = [...root.querySelectorAll<HTMLElement>('[data-reel]')];
        const morphNodes = [...root.querySelectorAll<HTMLElement>('[data-morph]')];
        mountedReels = mountedReels.filter((reel) => (reelNodes.includes(reel.node) ? true : (reel.stop(), false)));
        mountedMorphs = mountedMorphs.filter((morph) => (morphNodes.includes(morph.node) ? true : (morph.stop(), false)));
        for (const node of reelNodes) if (!reels.has(node)) mountedReels.push(mountReel(node));
        for (const node of morphNodes) if (!morphs.has(node)) mountedMorphs.push(mountMorph(node));
    };
    const observeSegments = () => {
        for (const node of segments()) {
            if (observed.has(node)) continue;
            observed.add(node);
            resizeObserver?.observe(node);
        }
    };

    return {
        /** What the bindings draw. */
        view() {
            return { open: state.open, compact: state.compact, announcement: state.announcement, confirmId: state.confirmId };
        },
        /** x-bind:data-quiet: the segment under the highlight and the one after it ('' or null). */
        quiet(key: string): '' | null {
            const keys = segments().map((node) => node.dataset.key ?? '');
            const index = keys.indexOf(activeKey() ?? '');
            const mine = keys.indexOf(key);
            if (index < 0) return null;
            return mine === index || mine === index + 1 ? '' : null;
        },
        /** As Alpine's init(). */
        attach(el: HTMLElement) {
            root = el;
            live = true;
            window.addEventListener('pointerup', release);
            window.addEventListener('pointercancel', release);
            root.addEventListener('pointerleave', pointerLeave);
            syncRadius();
            mountCounters();
            if (typeof ResizeObserver === 'undefined') return;

            const group = el;
            resizeObserver = new ResizeObserver(() => {
                syncRadius();
                if (!shown) return;
                const node = segment(shown);
                const highlight = highlightEl();
                if (!node || !highlight) return;
                jump(highlight, boxOf(group, node));
            });
            resizeObserver.observe(group);
            observeSegments();
            watchCollapse();
        },
        detach() {
            live = false;
            window.removeEventListener('pointerup', release);
            window.removeEventListener('pointercancel', release);
            root?.removeEventListener('pointerleave', pointerLeave);
            mountedReels.forEach((reel) => reel.stop());
            mountedMorphs.forEach((morph) => morph.stop());
            mountedReels = [];
            mountedMorphs = [];
            resizeObserver?.disconnect();
            collapseObserver?.disconnect();
            resizeObserver = null;
            collapseObserver = null;
            observed.clear();
            highlightAnim?.cancel();
            for (const timer of Object.values(timers)) clearTimeout(timer);
            root = null;
        },
        /**
         * Drawn anew (the view's never are): the new counters mounted, the new segments' boxes
         * watched, the radius read again for a new look, the labels' folding asked again.
         */
        refresh() {
            if (!live || !root) return;
            mountCounters();
            observeSegments();
            if (`${root.className}|${root.dataset.size ?? ''}` !== looked) syncRadius();
            if (typeof ResizeObserver !== 'undefined') watchCollapse();
        },
        pointerMove(event: PointerEvent) {
            if (event.pointerType === 'touch') return;
            set('hover', hit(event));
        },
        pointerDown(event: PointerEvent) {
            if (event.button !== 0) return;
            set('pressed', hit(event));
        },
        focusIn(event: FocusEvent) {
            const target = event.target as HTMLElement | null;
            const key = target?.dataset?.key;
            if (!target || key === undefined) return;
            let visible = true;
            try {
                visible = target.matches(':focus-visible');
            } catch {
                visible = true;
            }
            set('focused', visible ? key : null);
        },
        focusOut(event: FocusEvent) {
            const next = event.relatedTarget as Node | null;
            if (!root?.contains(next)) set('focused', null);
        },
        /** The root's keys: x-on:keydown, then x-on:keydown.escape. */
        keyDown(event: KeyboardEvent) {
            onKeyDown(event);
            if (event.key === 'Escape' && state.open) {
                event.preventDefault();
                closeMenu(true);
            }
        },
        triggerClick(event: MouseEvent) {
            if (options().disabled) return;
            if (state.open) {
                closeMenu(false);
                return;
            }
            openMenu(event.detail === 0 ? 'first' : false);
        },
        /** The menu's keys (each .prevent.stop). */
        menuKey(event: KeyboardEvent) {
            const moves: Record<string, () => void> = {
                ArrowDown: () => focusMove(1),
                ArrowUp: () => focusMove(-1),
                Home: () => focusEdge('first'),
                End: () => focusEdge('last'),
                Escape: () => closeMenu(true),
            };
            const move = moves[event.key];
            if (!move) return;
            event.preventDefault();
            event.stopPropagation();
            move();
        },
        /** x-on:click.away on the menu: a click outside the menu and the group shuts it. */
        clickAway(event: MouseEvent) {
            const target = event.target as Node | null;
            if (!state.open || !target || !target.isConnected) return;
            if (host.menu()?.contains(target) || root?.contains(target)) return;
            closeMenu(false);
        },
        select(item: BgSelect) {
            if (options().disabled || item.disabled) return;
            let rolled: number | undefined;
            if (typeof item.step === 'number') {
                const reelNode = reelAt(item.reel);
                if (reelNode) {
                    const next = reels.get(reelNode)?.nudge(item.step) ?? null;
                    if (next === null) return;
                    rolled = next;
                } else {
                    const morphNode = morphAt(item.reel);
                    if (!(morphNode ? (morphs.get(morphNode)?.nudge(item.step) ?? false) : false)) return;
                }
            }
            if (item.confirm) {
                const id = item.id;
                set('confirmId', id);
                set('announcement', item.confirm);
                clearTimeout(timers[id]);
                timers[id] = setTimeout(() => {
                    if (state.confirmId === id) set('confirmId', null);
                }, item.resetAfter || BG_DEFAULTS.resetAfter);
            }
            perform(item.onSelect, rolled);
        },
        choose(action: BgChoice) {
            if (options().disabled || action.disabled) return;
            closeMenu(true);
            perform(action.onSelect);
        },
    };

    function pointerLeave() {
        set('hover', null);
    }

    function onKeyDown(event: KeyboardEvent) {
        if (event.defaultPrevented || options().disabled || !root) return;
        const active = document.activeElement as HTMLElement | null;
        if (event.key === 'ArrowDown' && active?.dataset.key === BG_MENU_KEY) {
            event.preventDefault();
            if (state.open) focusEdge('first');
            else openMenu('first');
            return;
        }

        const list = segments().filter((node) => !node.hasAttribute('disabled'));
        const index = list.findIndex((node) => node === active);
        if (index < 0) return;

        const vertical = options().orientation === 'vertical';
        const rtl = !vertical && getComputedStyle(root).direction === 'rtl';
        const forward = vertical ? 'ArrowDown' : rtl ? 'ArrowLeft' : 'ArrowRight';
        const backward = vertical ? 'ArrowUp' : rtl ? 'ArrowRight' : 'ArrowLeft';
        const last = list.length - 1;
        const target = event.key === forward ? (index === last ? 0 : index + 1) : event.key === backward ? (index === 0 ? last : index - 1) : event.key === 'Home' ? 0 : event.key === 'End' ? last : -1;
        if (target < 0) return;
        event.preventDefault();
        list[target]?.focus();
    }
}

export type ButtonGroupMachine = ReturnType<typeof buttonGroupMachine>;
