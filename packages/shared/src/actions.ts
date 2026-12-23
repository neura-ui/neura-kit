import { button as buttonTokens, componentDefault, globalStyle, roundedClass, shadowClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { canUseDOM, cx, prefersReducedMotion } from './utils';
import { xShow } from './presence';

/**
 * The action buttons: <neura::action-button> (packages/laravel/resources/views/neura/action-button), its
 * script packages/laravel/resources/js/features/actions/action-button.ts, step for step. The views' markup is
 * drawn by React and Vue; what the script does to the page (the label's width springing, the
 * letters sliding, the wide mark) is done here, on the elements, in the order the script
 * does it, so tests/fixtures/action-states.json holds all three to the same calls.
 */

/** One letter of a label, drawn as its own span (x-for … :key="glyph.id"). */
export interface Glyph {
    id: string;
    char: string;
    order: number;
    /** Drawn by a change of label, not with the first one: it fades in. */
    fresh: boolean;
}

export function toGlyphs(chars: string[], seq: number): Glyph[] {
    return chars.map((char, order) => ({ id: `${seq}:${order}`, char, order, fresh: seq > 0 }));
}

/**
 * The letters of `nextText` where `prevGlyphs` drew `prevText`: a start and an end the two
 * share keep their letters, if each is two letters or more; the rest is drawn anew.
 */
export function morphGlyphs(prevGlyphs: Glyph[], prevText: string, nextText: string, seq: number): Glyph[] {
    const prev = [...prevText];
    const next = [...nextText];
    let start = 0;
    let end = 0;

    while (start < prev.length && start < next.length && prev[start] === next[start]) start += 1;
    while (end < prev.length - start && end < next.length - start && prev[prev.length - 1 - end] === next[next.length - 1 - end]) end += 1;

    if (start < 2) start = 0;
    if (end < 2) end = 0;

    return [...prevGlyphs.slice(0, start), ...toGlyphs(next.slice(start, next.length - end), seq), ...prevGlyphs.slice(prevGlyphs.length - end)];
}

export const SPRING_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

/** --nk-ease-spring, as the page sets it, or the scripts' own curve. */
export function springEase(): string {
    if (!canUseDOM) return SPRING_EASE;
    const value = getComputedStyle(document.documentElement).getPropertyValue('--nk-ease-spring').trim();

    return value || SPRING_EASE;
}

export interface WidthSpring {
    /** A label is changing: for 700ms, a new width springs there instead of jumping. */
    arm(): void;
    destroy(): void;
}

/**
 * The script's ResizeObserver on the label's row: the box around it (`morph`) takes the
 * row's width, at once the first time, with reduced motion, or when no label is changing;
 * else it springs there (420ms). `settled` runs once the box has its width (the action
 * button marks itself wide there).
 */
export function widthSpring(morph: HTMLElement, row: HTMLElement, settled?: () => void): WidthSpring {
    let armedUntil = 0;
    let measured = false;
    let anim: Animation | null = null;

    const jump = (next: number) => {
        anim?.cancel();
        morph.style.width = `${next}px`;
        delete morph.dataset.morphing;
        settled?.();
    };
    const spring = (next: number) => {
        const current = morph.getBoundingClientRect().width;
        if (Math.abs(current - next) < 0.5) {
            morph.style.width = `${next}px`;
            delete morph.dataset.morphing;
            return;
        }

        anim?.cancel();
        morph.dataset.morphing = '';
        morph.style.width = `${current}px`;
        const own = morph.animate([{ width: `${current}px` }, { width: `${next}px` }], { duration: 420, easing: springEase(), fill: 'forwards' });
        anim = own;
        own.onfinish = () => {
            morph.style.width = `${next}px`;
            own.cancel();
            delete morph.dataset.morphing;
            settled?.();
        };
    };

    if (typeof ResizeObserver === 'undefined') return { arm() {}, destroy() {} };
    const observer = new ResizeObserver(([entry]) => {
        const next = entry?.contentRect.width ?? 0;
        if (!next) return;

        const reduced = prefersReducedMotion();
        const armed = performance.now() < armedUntil;
        if (!measured || reduced || !armed) {
            measured = true;
            jump(next);
            return;
        }

        spring(next);
    });
    observer.observe(row);

    return {
        arm() {
            armedUntil = performance.now() + 700;
        },
        destroy() {
            observer.disconnect();
            anim?.cancel();
        },
    };
}

/** Where each letter of the row is now, before the label changes. */
export function glyphLefts(row: HTMLElement | null): Map<string, number> {
    const lefts = new Map<string, number>();
    if (!row) return lefts;
    for (const el of row.querySelectorAll<HTMLElement>('[data-glyph]')) lefts.set(el.dataset.glyph ?? '', el.getBoundingClientRect().left);

    return lefts;
}

/** The letters kept from the label before slide from where they were to where they are. */
export function slideGlyphs(row: HTMLElement | null, from: Map<string, number>): void {
    if (prefersReducedMotion() || !row) return;
    const easing = springEase();
    for (const el of row.querySelectorAll<HTMLElement>('[data-glyph]')) {
        const prev = from.get(el.dataset.glyph ?? '');
        if (prev === undefined) continue;
        const dx = prev - el.getBoundingClientRect().left;
        if (Math.abs(dx) < 0.5) continue;
        el.animate([{ transform: `translateX(${dx}px)` }, { transform: 'translateX(0px)' }], { duration: 420, easing });
    }
}

/** The error an action threw, as the script hands it on (action-error's detail.message). */
export function errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
}

/** $dispatch('action-error', { message }) from the component's root. */
export function dispatchActionError(el: Element | null, error: unknown): void {
    el?.dispatchEvent(new CustomEvent('action-error', { detail: { message: errorMessage(error) }, bubbles: true, composed: true, cancelable: true }));
}

/** What the press runs: the app's action, or, with none, a wait of `delay` ms, as the view waits with no $wire. */
export async function performAction(action: (() => unknown) | null | undefined, delay: number): Promise<void> {
    if (action) {
        await action();
        return;
    }
    await new Promise((resolve) => setTimeout(resolve, delay));
}

export type ActionPhase = 'idle' | 'pending' | 'success';

/** <neura::action-button>'s props, as the view defaults them. */
export interface ActionButtonOptions {
    label: string;
    pendingLabel: string;
    successLabel: string;
    /** How long the success shows, in ms; 0: it stays. */
    resetAfter: number;
    /** With no action, how long the press waits, in ms. */
    delay: number;
    /** What the press runs (the view's `method` or `wire:click`); a promise holds the button pending. */
    onAction?: (() => unknown) | null;
    /** The action failed: also sent as an `action-error` event from the button. */
    onActionError?: ((error: unknown) => void) | null;
}

export const ACTION_BUTTON_DEFAULTS = { label: 'Save changes', pendingLabel: 'Saving', successLabel: 'Saved', resetAfter: 2400, delay: 800 } as const;

/** What the component draws. */
export interface ActionView {
    state: ActionPhase;
    glyphs: Glyph[];
    announcement: string;
}

export interface ActionHost {
    /** Draw this, now. */
    draw(view: ActionView): void;
    /** Run `fn` once what was drawn last is on the page (Alpine's $nextTick). */
    drawn(fn: () => void): void;
}

/** The view's classes besides the button's: the root's, before the app's own. */
export const ACTION_BUTTON_CLASS = 'nk-action overflow-hidden';

/** The trailing arrow at rest, and the spinner and the check: x-show with these x-transitions. */
export const ACTION_ARROW_MOTION = { enter: 'nk-phase-enter', enterFrom: 'nk-arrow-from', enterTo: 'nk-phase-rest', leave: 'nk-phase-leave', leaveFrom: 'nk-phase-rest', leaveTo: 'nk-arrow-to' };
export const ACTION_ICON_MOTION = { enter: 'nk-phase-enter', enterFrom: 'nk-icon-from', enterTo: 'nk-phase-rest', leave: 'nk-phase-leave', leaveFrom: 'nk-phase-rest', leaveTo: 'nk-icon-to' };
export const ACTION_ARROW_PATHS = ['M5 12h14', 'm13 6 6 6-6 6'] as const;
export const ACTION_CHECK_PATH = 'M4 12l5 5L20 6';

/**
 * neuraActionButton, outside Alpine: a press runs the action once, the label going through
 * pending and success, then back after `resetAfter`; a failure brings it back at once and
 * sends `action-error`. Pending, the button stays focusable (aria-disabled). `attach` gives it
 * its elements once they are on the page; `detach` lets them go.
 */
export function actionButtonMachine(options: () => ActionButtonOptions, host: ActionHost) {
    let state: ActionPhase = 'idle';
    let text = options().label;
    let seq = 0;
    let glyphs = toGlyphs([...text], 0);
    let announcement = '';
    let resetTimer: ReturnType<typeof setTimeout> | null = null;
    let button: HTMLButtonElement | null = null;
    let row: HTMLElement | null = null;
    let spring: WidthSpring | null = null;
    let flipFrom = new Map<string, number>();

    const view = (): ActionView => ({ state, glyphs, announcement });
    const labelFor = (phase: ActionPhase) => {
        const now = options();
        if (phase === 'pending') return now.pendingLabel;
        if (phase === 'success') return now.successLabel;
        return now.label;
    };
    const markWide = () => {
        if (!button) return;
        if (button.offsetWidth > 220) button.dataset.wide = '';
        else delete button.dataset.wide;
    };
    const syncText = () => {
        const next = labelFor(state);
        announcement = state === 'idle' ? '' : next;
        const changed = next !== text;
        if (changed) {
            spring?.arm();
            flipFrom = glyphLefts(row);
            seq += 1;
            glyphs = morphGlyphs(glyphs, text, next, seq);
            text = next;
        }
        host.draw(view());
        // Once drawn (asked after the draw: Vue's nextTick follows the render it queued).
        if (changed) {
            const from = flipFrom;
            host.drawn(() => slideGlyphs(row, from));
        }
    };

    return {
        view,
        attach(el: HTMLButtonElement, morph: HTMLElement, glyphRow: HTMLElement) {
            button = el;
            row = glyphRow;
            spring = widthSpring(morph, glyphRow, markWide);
        },
        detach() {
            if (resetTimer !== null) clearTimeout(resetTimer);
            resetTimer = null;
            spring?.destroy();
            spring = null;
            button = null;
            row = null;
        },
        /** The props changed: at rest, a new label is drawn as a change of label is. */
        refresh() {
            if (state === 'idle' && labelFor(state) !== text) syncText();
        },
        async run() {
            if (state === 'pending' || button?.disabled) return;
            if (resetTimer !== null) clearTimeout(resetTimer);

            state = 'pending';
            syncText();

            try {
                await performAction(options().onAction, options().delay);
                state = 'success';
                syncText();
                const { resetAfter } = options();
                if (resetAfter > 0 && button) {
                    resetTimer = setTimeout(() => {
                        state = 'idle';
                        syncText();
                    }, resetAfter);
                }
            } catch (error) {
                state = 'idle';
                syncText();
                dispatchActionError(button, error);
                options().onActionError?.(error);
            }
        },
    };
}

export type ActionButtonMachine = ReturnType<typeof actionButtonMachine>;

/*
 * <neura::split-button> (packages/laravel/resources/views/neura/split-button) and its script
 * packages/laravel/resources/js/features/actions/split-button.ts.
 */

/** A choice of the menu: `actions` and <neura::split-button.item>. */
export interface SplitAction<Icon = unknown> {
    label: string;
    /** What choosing it runs (the view's `method`); a promise holds the button pending. */
    onSelect?: (() => unknown) | null;
    /** Shown in the main half once chosen. */
    icon?: Icon | null;
    /** A colour name for the item: --nk-item and --nk-item-soft. */
    color?: string | null;
    disabled?: boolean;
    /** Chosen, its label takes the main half's place (the default). */
    swap?: boolean;
    pendingLabel?: string | null;
    successLabel?: string | null;
    doneLabel?: string | null;
    resetAfter?: number | string | null;
}

/** What the view makes of an action: a bare string is a label; empty labels and timings are none. */
export interface SplitChoice<Icon = unknown> {
    label: string;
    onSelect: (() => unknown) | null;
    icon: Icon | null;
    color: string | null;
    disabled: boolean;
    swap: boolean;
    pendingLabel: string | null;
    successLabel: string | null;
    resetAfter: number | null;
}

const filledText = (value: unknown) => value !== null && value !== undefined && String(value).trim() !== '';

export function splitChoice<Icon>(action: SplitAction<Icon> | string): SplitChoice<Icon> {
    if (typeof action === 'string') return { label: action, onSelect: null, icon: null, color: null, disabled: false, swap: true, pendingLabel: null, successLabel: null, resetAfter: null };
    const success = action.successLabel ?? action.doneLabel ?? null;
    const reset = action.resetAfter;

    return {
        label: action.label ?? '',
        onSelect: action.onSelect ?? null,
        icon: action.icon ?? null,
        color: action.color ?? null,
        disabled: !!action.disabled,
        swap: action.swap === undefined ? true : !!action.swap,
        pendingLabel: filledText(action.pendingLabel) ? String(action.pendingLabel) : null,
        successLabel: filledText(success) ? String(success) : null,
        resetAfter: reset === null || reset === undefined || reset === '' ? null : Math.trunc(Number(reset)) || 0,
    };
}

/** An item's colour, as the view takes it: lower case, a plain name, or none. */
export function splitTone(color: string | null | undefined): string {
    const tone = String(color ?? '').toLowerCase();

    return /^[a-z][a-z0-9-]{0,30}$/.test(tone) ? tone : '';
}

/** An item's style: its place in the menu's stagger (`--i`, the `actions` only) and its colour. */
export function splitItemStyle(index: number | null, color: string | null | undefined): string | undefined {
    const tone = splitTone(color);
    const parts = index === null ? [] : [`--i: ${index}`];
    if (tone !== '') parts.push(`--nk-item: var(--color-${tone}-600); --nk-item-soft: var(--color-${tone}-400)`);

    return parts.length ? parts.join('; ') : undefined;
}

export const SPLIT_MENU_CLASS = 'nk-split-menu nk-menu-motion isolate bg-surface-raised text-fg border border-black/[0.06] dark:border-white/[0.08] ring-1 ring-black/[0.02] dark:ring-white/[0.03]';
export const SPLIT_CHEVRON_PATH = 'm6 9 6 6 6-6';
/** The main icon's x-show and its x-transition. */
export const SPLIT_ICON_MOTION = { enter: 'nk-split-icon-in', enterFrom: 'nk-split-icon-from', enterTo: 'nk-split-icon-rest', leave: 'nk-split-icon-out', leaveFrom: 'nk-split-icon-rest', leaveTo: 'nk-split-icon-from' };
/** The trigger's name: the view writes it in English, whatever the page's language. */
export const splitTriggerLabel = (label: string) => `${label} more actions`;

export type SplitPhase = ActionPhase;

/** <neura::split-button>'s props, as the view defaults them. */
export interface SplitButtonOptions {
    label: string;
    /** The main half's action (`method`, `wire:click`); after a swap, it is given the action swapped in. */
    onAction?: ((action?: SplitChoice) => unknown) | null;
    pendingLabel?: string | null;
    successLabel?: string | null;
    doneLabel?: string | null;
    resetAfter: number;
    delay: number;
    disabled: boolean;
    onActionError?: ((error: unknown) => void) | null;
}

export const SPLIT_BUTTON_DEFAULTS = { label: 'Merge', resetAfter: 2400, delay: 800 } as const;

export interface SplitView {
    state: SplitPhase;
    open: boolean;
    label: string;
    /** Which icon the main half shows (`icon === name`): a key the component gives its icons. */
    icon: string | null;
    glyphs: Glyph[];
    announcement: string;
}

export interface SplitHost {
    draw(view: SplitView): void;
    drawn(fn: () => void): void;
    /** The menu in the body, once there. */
    menu(): HTMLElement | null;
}

interface SplitElements {
    root: HTMLElement;
    morph: HTMLElement;
    /** The row the width follows: the icon, the letters and the spinner. */
    content: HTMLElement;
    glyphs: HTMLElement;
    /** The chevron, once there: the menu can come after the split button does. */
    trigger: () => HTMLElement | null;
}

/**
 * neuraSplitButton, outside Alpine: the main half runs its action, its label (and icon)
 * morphing in place while its width springs; the chevron opens the menu, from the keyboard
 * too, and a choice swaps its label in and runs its own action. One departure: after a swap,
 * the main half runs the action it shows (the view's runs its first method still).
 */
export function splitButtonMachine(options: () => SplitButtonOptions, host: SplitHost, icon: string | null = null) {
    const base = () => {
        const now = options();
        return { pending: now.pendingLabel || null, success: now.successLabel || now.doneLabel || null, reset: now.resetAfter };
    };
    let state: SplitPhase = 'idle';
    let open = false;
    let label = options().label;
    let shown = icon;
    let text = label;
    let seq = 0;
    let glyphs = toGlyphs([...text], 0);
    let announcement = '';
    let phase = { pending: base().pending, success: base().success, reset: base().reset };
    let resetTimer: ReturnType<typeof setTimeout> | null = null;
    let elements: SplitElements | null = null;
    let spring: WidthSpring | null = null;
    let flipFrom = new Map<string, number>();
    /** The action swapped in last, if any: the one the main half shows. */
    let swapped: SplitChoice | null = null;

    const view = (): SplitView => ({ state, open, label, icon: shown, glyphs, announcement });
    const draw = () => host.draw(view());
    const labelFor = (now: SplitPhase) => {
        if (now === 'pending' && phase.pending) return phase.pending;
        if (now === 'success' && phase.success) return phase.success;
        return label;
    };
    const syncText = () => {
        const next = labelFor(state);
        announcement = state === 'idle' ? '' : next;
        const changed = next !== text;
        if (changed) {
            spring?.arm();
            flipFrom = glyphLefts(elements?.glyphs ?? null);
            seq += 1;
            glyphs = morphGlyphs(glyphs, text, next, seq);
            text = next;
        }
        draw();
        if (changed) {
            const from = flipFrom;
            const row = elements?.glyphs ?? null;
            host.drawn(() => slideGlyphs(row, from));
        }
    };
    const setIcon = (key: string | null) => {
        if (!key || key === shown) return;
        spring?.arm();
        shown = key;
    };
    const items = () => [...(host.menu()?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not([disabled])') ?? [])];
    const focusEdge = (edge: 'first' | 'last') => {
        const list = items();
        (edge === 'last' ? list[list.length - 1] : list[0])?.focus();
    };
    const focusMove = (delta: number) => {
        const list = items();
        if (!list.length) return;
        const current = list.indexOf(document.activeElement as HTMLButtonElement);
        const next = current === -1 ? (delta > 0 ? 0 : list.length - 1) : (current + delta + list.length) % list.length;
        list[next]?.focus();
    };
    const openMenu = (focus: 'first' | 'last' | false = false) => {
        if (options().disabled || state === 'pending') return;
        open = true;
        draw();
        if (focus) host.drawn(() => focusEdge(focus));
    };
    const closeMenu = (restore = false) => {
        if (!open) return;
        open = false;
        draw();
        if (restore) elements?.trigger()?.focus();
    };
    const run = async (action: (() => unknown) | null, given: { pending: string | null; success: string | null; reset: number } | null) => {
        if (state === 'pending' || options().disabled) return;
        if (resetTimer !== null) clearTimeout(resetTimer);
        closeMenu(false);
        const fallback = base();
        phase = { pending: given?.pending ?? fallback.pending, success: given?.success ?? fallback.success, reset: given?.reset ?? fallback.reset };

        const back = label;
        spring?.arm();
        state = 'pending';
        syncText();

        try {
            await performAction(action, options().delay);
            spring?.arm();
            state = 'success';
            syncText();
            if (phase.reset > 0 && elements) {
                resetTimer = setTimeout(() => {
                    label = back;
                    spring?.arm();
                    state = 'idle';
                    syncText();
                }, phase.reset);
            }
        } catch (error) {
            label = back;
            state = 'idle';
            syncText();
            dispatchActionError(elements?.root ?? null, error);
            options().onActionError?.(error);
        }
    };
    const phaseOf = (choice: SplitChoice) => {
        const fallback = base();
        return { pending: choice.pendingLabel || fallback.pending, success: choice.successLabel || fallback.success, reset: choice.resetAfter ?? fallback.reset };
    };

    return {
        view,
        attach(given: SplitElements) {
            elements = given;
            spring = widthSpring(given.morph, given.content);
        },
        detach() {
            if (resetTimer !== null) clearTimeout(resetTimer);
            resetTimer = null;
            spring?.destroy();
            spring = null;
            elements = null;
        },
        /** The props changed: at rest, a new label is drawn as a change of label is. */
        refresh() {
            if (state !== 'idle' || swapped) return;
            const next = options().label;
            if (next === label) return;
            label = next;
            syncText();
        },
        /** The main half pressed: its own action, or the one swapped in. */
        press() {
            const main = options().onAction;
            if (swapped?.onSelect) return run(swapped.onSelect, phaseOf(swapped));
            const shownChoice = swapped;
            return run(main ? () => main(shownChoice ?? undefined) : null, null);
        },
        /** A choice of the menu; `key` names its icon among the main half's. */
        choose(choice: SplitChoice, key: string | null) {
            if (options().disabled || state === 'pending' || choice.disabled) return;
            closeMenu(true);
            if (choice.icon) setIcon(key);
            if (choice.swap && choice.label) {
                label = choice.label;
                swapped = choice;
            }
            if (choice.onSelect) {
                void run(choice.onSelect, phaseOf(choice));
                return;
            }
            if (choice.swap && choice.label) syncText();
            else draw();
        },
        toggle() {
            if (open) closeMenu(false);
            else openMenu(false);
        },
        closeMenu,
        /** The trigger's keys: arrows open on the first or last item, Enter and Space toggle. */
        triggerKey(event: KeyboardEvent) {
            if (options().disabled) return;
            const key = event.key;
            if (key === 'ArrowDown' || key === 'ArrowUp') {
                event.preventDefault();
                openMenu(key === 'ArrowUp' ? 'last' : 'first');
                return;
            }
            if (key === 'Enter' || key === ' ') {
                event.preventDefault();
                if (open) closeMenu(false);
                else openMenu('first');
            }
        },
        /** The menu's keys. */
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
        /** Escape in the split button shuts its menu (the view's stops every Escape there, open or not). */
        rootKey(event: KeyboardEvent) {
            if (event.key !== 'Escape' || !open) return;
            event.preventDefault();
            event.stopPropagation();
            closeMenu(true);
        },
        /** x-on:click.away on the menu: a click outside the menu and the split button shuts it. */
        clickAway(event: MouseEvent) {
            const target = event.target as Node | null;
            if (!open || !target || !target.isConnected) return;
            if (host.menu()?.contains(target) || elements?.root.contains(target)) return;
            closeMenu(false);
        },
    };
}

export type SplitButtonMachine = ReturnType<typeof splitButtonMachine>;

/** The split button's classes, as the view resolves them. */
export interface SplitButtonLook {
    variant?: string | null;
    color?: string | null;
    size?: string | null;
    rounded?: string | null;
    shadow?: string | null;
}

type Value = string | number | boolean | null | undefined;
const SIZES = buttonTokens.size as unknown as Record<string, { base: string; padding: string; paddingSquared: string; icon?: string }>;
const COLORS = buttonTokens.colorAll as unknown as Record<string, Record<string, { base?: string; hover?: string }>>;
const STYLES = buttonTokens.styles;
const own = <T>(table: Record<string, T>, key: Value) => (key !== null && key !== undefined && Object.prototype.hasOwnProperty.call(table, String(key)) ? table[String(key)] : undefined);
const stripShadow = (classes: string | null | undefined) => (classes ?? '').replace(/\s*shadow-[^\s]+/g, '').trim();
const given = (value: Value, fallback: Value) => (value === null || value === undefined ? fallback : value);

/**
 * The split button's classes: the size, colour and look as the view resolves them (its own
 * variant rules: dark by default, primary and secondary dark), the root's, the halves', the
 * menu's (the dropdown's radius and shadow) and the spinner's size.
 */
export function splitButtonClasses(look: SplitButtonLook, config: NeuraKitStyleConfig = {}) {
    const size = given(look.size, given(componentDefault('split-button', 'size', config), 'sm'));
    const rounded = given(look.rounded, componentDefault('split-button', 'rounded', config));
    const shadow = given(look.shadow, componentDefault('split-button', 'shadow', config));
    const variant = String(given(look.variant, given(componentDefault('split-button', 'variant', config), 'dark')));
    const defaultStyle = STYLES.defaultStyle as Record<string, string>;
    let color: Value = look.color ?? null;
    let style: string;

    if (variant.includes('-')) {
        const at = variant.indexOf('-');
        color = color ?? variant.slice(0, at);
        style = variant.slice(at + 1);
    } else if (([...STYLES.semanticColors, ...STYLES.tailwindColors] as readonly string[]).includes(variant)) {
        color = color ?? variant;
        style = own(defaultStyle, color) ?? 'solid';
    } else if ((STYLES.styles as readonly string[]).includes(variant)) {
        color = color ?? given(componentDefault('split-button', 'color', config), 'primary');
        style = variant;
    } else {
        color = color ?? 'primary';
        style = own(defaultStyle, color) ?? 'solid';
    }

    const sizes = own(SIZES, size || 'sm') ?? SIZES.sm;
    const colorName = color || globalStyle('color', config);
    const colors = own(own(COLORS, colorName) ?? {}, style) ?? own(COLORS.primary, style) ?? STYLES.fallbackColor;
    const shadowName = (STYLES.flatStyles as readonly string[]).includes(style) ? 'shadow-none' : shadowClass(shadow as never, config);

    return {
        root: cx('nk-split font-medium', stripShadow(colors.base), roundedClass(rounded as never, config), shadowName),
        main: cx('nk-split-main', sizes.base, sizes.padding),
        trigger: cx('nk-split-trigger', sizes.base, sizes.paddingSquared),
        icon: sizes.icon ?? 'size-4',
        menu: cx(SPLIT_MENU_CLASS, roundedClass(componentDefault('dropdown', 'rounded', config) as never, config), shadowClass(componentDefault('dropdown', 'shadow', config) as never, config)),
        spinner: size === 'xs' ? 'xs' : 'sm',
    };
}

/*
 * <neura::confirm-morph> (packages/laravel/resources/views/neura/confirm-morph) and its script
 * packages/laravel/resources/js/features/actions/confirm-morph.ts.
 */

export type ConfirmFace = 'idle' | 'confirming' | 'pending' | 'done' | 'error';

export const CONFIRM_GROW = 'linear(0, 0.14 10%, 0.36 22%, 0.6 38%, 0.8 54%, 0.94 70%, 1.04 84%, 1)';
export const CONFIRM_SHRINK = 'cubic-bezier(0.22, 1, 0.36, 1)';
export const CONFIRM_SLIDE = 'cubic-bezier(0.22, 1, 0.36, 1)';
export const CONFIRM_CHECK_PATH = 'M5.6 9.3 7.8 11.4 12.4 6.7';

/** <neura::confirm-morph>'s props, as the view defaults them. */
export const CONFIRM_MORPH_DEFAULTS = {
    label: 'Delete',
    confirmLabel: 'Delete',
    cancelLabel: 'Cancel',
    pendingLabel: 'Deleting',
    doneLabel: 'Deleted',
    errorLabel: 'Could not finish',
    retryLabel: 'Retry',
    undoLabel: 'Undo',
    undoingLabel: 'Restoring',
    confirmTimeout: 6000,
    resultTimeout: 5000,
} as const;

export interface ConfirmMorphOptions {
    /** What confirming runs (the view's `method`); a promise holds it pending, a rejection shows the error. None: done at once. */
    onConfirm?: (() => unknown) | null;
    /** What undo runs (`undo-method`); with it, the result offers undo. */
    onUndo?: (() => unknown) | null;
    pendingLabel: string;
    undoingLabel: string;
    doneLabel: string;
    errorLabel: string;
    undoLabel: string;
    confirmTimeout: number;
    resultTimeout: number;
    /** What it asks: `prompt`, or the label and a question mark. */
    prompt: string;
}

export interface ConfirmView {
    state: ConfirmFace;
    working: 'confirm' | 'undo';
    announcement: string;
}

export interface ConfirmElements {
    root: HTMLElement;
    surface: HTMLElement;
    drain: HTMLElement;
    /** The pending face's two labels: x-show with no transition on `working`. */
    confirming: HTMLElement | null;
    undoing: HTMLElement | null;
}

/** The view's prompt: `prompt`, or the label asked. */
export const confirmPrompt = (label: string, prompt?: string | null) => (filledText(prompt) ? String(prompt) : `${label}?`);

/**
 * neuraConfirmMorph, outside Alpine: one pill asks in place, waits, then shows the result with
 * undo. The surface's width springs between faces and each face slides the way of the step;
 * a drain counts down the question and the result, held while hovered or the tab is hidden.
 * The faces are the component's markup; their `hidden`, the surface's width, the drain and the
 * root's data-state are this controller's, as the view's script writes them.
 */
export function confirmMorphMachine(given: () => ConfirmMorphOptions, host: { draw(view: ConfirmView): void }) {
    // As the view hands them to its script: the delays cast to whole numbers, an empty label
    // given way to the script's own.
    const options = (): ConfirmMorphOptions => {
        const now = given();
        const whole = (value: unknown) => Math.trunc(Number(value)) || 0;
        const D = CONFIRM_MORPH_DEFAULTS;

        return {
            ...now,
            pendingLabel: now.pendingLabel || D.pendingLabel,
            undoingLabel: now.undoingLabel || D.undoingLabel,
            doneLabel: now.doneLabel || D.doneLabel,
            errorLabel: now.errorLabel || D.errorLabel,
            undoLabel: now.undoLabel || D.undoLabel,
            confirmTimeout: whole(now.confirmTimeout),
            resultTimeout: whole(now.resultTimeout),
        };
    };
    let state: ConfirmFace = 'idle';
    let working: 'confirm' | 'undo' = 'confirm';
    let announcement = '';
    let runToken = 0;
    let clock: Animation | null = null;
    let widthAnim: Animation | null = null;
    let holdHover = false;
    let holdHidden = false;
    let onOutside: ((event: PointerEvent) => void) | null = null;
    let els: ConfirmElements | null = null;
    let live = false;

    const view = (): ConfirmView => ({ state, working, announcement });
    const draw = () => host.draw(view());
    // Alpine's $nextTick: a microtask, then a timer.
    const nextTick = (fn: () => void) => queueMicrotask(() => setTimeout(() => live && fn()));
    const face = (name: ConfirmFace) => els?.root.querySelector<HTMLElement>(`[data-face="${name}"]`) ?? null;
    const onHide = () => {
        holdHidden = document.hidden;
        syncClock();
    };
    const setWorking = (kind: 'confirm' | 'undo') => {
        if (kind === working) return;
        working = kind;
        xShow(els?.confirming ?? null, kind === 'confirm');
        xShow(els?.undoing ?? null, kind === 'undo');
    };

    const springWidth = (surface: HTMLElement, from: number, target: number, jump: boolean) => {
        widthAnim?.cancel();
        if (jump || Math.abs(from - target) < 0.5) {
            surface.style.width = `${target}px`;
            return;
        }
        const growing = target > from;
        const anim = surface.animate([{ width: `${from}px` }, { width: `${target}px` }], { duration: growing ? 440 : 340, easing: growing ? CONFIRM_GROW : CONFIRM_SHRINK, fill: 'forwards' });
        widthAnim = anim;
        anim.onfinish = () => {
            const shown = face(state);
            const needed = shown ? Math.ceil(shown.scrollWidth) : target;
            surface.style.width = `${Math.max(target, needed)}px`;
            anim.cancel();
        };
    };
    const present = (previous: HTMLElement | null, direction: number) => {
        const surface = els?.surface;
        const current = face(state);
        if (!surface || !current) return;
        const reduced = prefersReducedMotion();
        const from = surface.getBoundingClientRect().width;
        if (previous && previous !== current) previous.setAttribute('data-leaving', '');
        current.hidden = false;
        const held = current.style.cssText;
        current.style.position = 'absolute';
        current.style.width = 'max-content';
        current.style.flex = 'none';
        const target = Math.ceil(Math.max(current.offsetWidth, current.scrollWidth));
        current.style.cssText = held;

        if (previous && previous !== current) {
            previous.hidden = false;
            if (!reduced) {
                previous.animate(
                    [
                        { opacity: 1, transform: 'translateX(0px)', filter: 'blur(0px)' },
                        { opacity: 0, transform: `translateX(${direction * -8}px)`, filter: 'blur(6px)' },
                    ],
                    { duration: 160, easing: CONFIRM_SLIDE, fill: 'forwards' },
                ).onfinish = () => {
                    previous.hidden = true;
                    previous.removeAttribute('data-leaving');
                };
            } else {
                previous.hidden = true;
                previous.removeAttribute('data-leaving');
            }
            if (!reduced) {
                current.animate(
                    [
                        { opacity: 0, transform: `translateX(${direction * 12}px)`, filter: 'blur(8px)' },
                        { opacity: 1, transform: 'translateX(0px)', filter: 'blur(0px)' },
                    ],
                    { duration: 360, easing: CONFIRM_SLIDE, fill: 'forwards' },
                );
            }
        }

        springWidth(surface, from, target, reduced || !previous || from < 1);
        els?.root.querySelectorAll<HTMLElement>('[data-face]').forEach((other) => {
            if (other !== current && other !== previous) other.hidden = true;
        });
    };
    const focusFace = () => {
        const shown = face(state);
        const target = shown?.querySelector<HTMLElement>('[data-autofocus]') ?? els?.root;
        target?.focus({ preventScroll: true });
    };
    const timeoutFor = () => {
        if (state === 'confirming') return options().confirmTimeout;
        if (state === 'done' || state === 'error') return options().resultTimeout;
        return 0;
    };
    const syncClock = () => {
        if (!clock) return;
        if (holdHover || holdHidden) clock.pause();
        else clock.play();
    };
    const armClock = () => {
        clock?.cancel();
        clock = null;
        const drain = els?.drain;
        const timeout = timeoutFor();
        if (!drain) return;
        if (!timeout || prefersReducedMotion()) {
            drain.style.transform = 'scaleX(0)';
            if (timeout && prefersReducedMotion()) {
                clock = drain.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: timeout, easing: 'linear', fill: 'forwards' });
                clock.onfinish = () => expire();
                syncClock();
            }
            return;
        }
        drain.style.transform = 'scaleX(1)';
        clock = drain.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: timeout, easing: 'linear', fill: 'forwards' });
        clock.onfinish = () => expire();
        syncClock();
    };
    const unbindOutside = () => {
        if (!onOutside) return;
        document.removeEventListener('pointerdown', onOutside);
        onOutside = null;
    };
    const bindOutside = () => {
        unbindOutside();
        if (state !== 'confirming') return;
        onOutside = (event: PointerEvent) => {
            if (els?.root.contains(event.target as Node)) return;
            cancel();
        };
        document.addEventListener('pointerdown', onOutside);
    };
    const go = (next: ConfirmFace) => {
        if (next === state || !els) return;
        const root = els.root;
        const inside = root.contains(document.activeElement) || document.activeElement === document.body;
        const direction = next === 'idle' ? -1 : 1;
        const previous = face(state);
        state = next;
        root.dataset.state = next;
        draw();
        nextTick(() => {
            present(previous, direction);
            if (inside) focusFace();
            armClock();
            bindOutside();
        });
    };
    const cancel = () => {
        runToken += 1;
        announcement = 'Cancelled';
        go('idle');
    };
    const expire = () => {
        if (state === 'confirming') cancel();
        else if (state === 'done' || state === 'error') go('idle');
    };
    const call = async (fn: (() => unknown) | null | undefined) => {
        if (!fn) return;
        await fn();
    };
    const perform = async (kind: 'confirm' | 'undo') => {
        const token = ++runToken;
        setWorking(kind);
        const now = options();
        const action = kind === 'confirm' ? now.onConfirm : now.onUndo;
        const pending = call(action);
        if (action) {
            announcement = kind === 'confirm' ? now.pendingLabel : now.undoingLabel;
            go('pending');
            try {
                await pending;
            } catch {
                if (token !== runToken) return;
                announcement = now.errorLabel;
                go('error');
                return;
            }
            if (token !== runToken) return;
        }
        if (kind === 'undo') {
            announcement = 'Undone';
            go('idle');
            return;
        }
        announcement = now.onUndo ? `${now.doneLabel}. ${now.undoLabel} is available.` : now.doneLabel;
        go('done');
    };

    const hold = (on: boolean) => {
        holdHover = on;
        syncClock();
    };
    // The root's x-on:keydown: Escape steps back, and the page does not hear it.
    const key = (event: { key: string; preventDefault(): void; stopPropagation(): void }) => {
        if (event.key !== 'Escape') return;
        if (state === 'confirming') {
            event.preventDefault();
            event.stopPropagation();
            cancel();
        } else if (state === 'done' || state === 'error') {
            event.preventDefault();
            event.stopPropagation();
            go('idle');
        }
    };

    return {
        view,
        attach(given: ConfirmElements) {
            els = given;
            live = true;
            document.addEventListener('visibilitychange', onHide);
        },
        detach() {
            live = false;
            clock?.cancel();
            widthAnim?.cancel();
            document.removeEventListener('visibilitychange', onHide);
            unbindOutside();
            els = null;
        },
        ask() {
            announcement = options().prompt;
            go('confirming');
        },
        cancel,
        /** The root's x-on:pointerenter and x-on:pointerleave: the clock held while hovered. */
        hold,
        key,
        confirm: () => void perform('confirm'),
        undo: () => void perform('undo'),
        retry: () => void perform(working),
    };
}

export type ConfirmMorphMachine = ReturnType<typeof confirmMorphMachine>;

const CONFIRM_SIZES = ['xs', 'sm', 'md', 'lg', 'xl'];
const CONFIRM_STYLES = ['solid', 'dark', 'outline', 'soft', 'ghost'];

/**
 * The confirm morph's look, as the view resolves it: its data-size, data-variant and data-color,
 * the tone it sets, and its radius and shadow. As in the view, a colour named in `variant`
 * ("warning-soft") gives way to the default colour, which is applied first.
 */
export function confirmMorphLook(look: { size?: string | null; variant?: string | null; color?: string | null; rounded?: string | null; shadow?: string | null }, config: NeuraKitStyleConfig = {}) {
    let size = String(given(look.size, given(componentDefault('confirm-morph', 'size', config), 'md')));
    let variant = String(given(look.variant, given(componentDefault('confirm-morph', 'variant', config), 'outline')));
    let color = String(given(look.color, given(componentDefault('confirm-morph', 'color', config), 'danger')));
    const rounded = given(look.rounded, componentDefault('confirm-morph', 'rounded', config));
    const shadow = given(look.shadow, componentDefault('confirm-morph', 'shadow', config));

    if (variant.includes('-')) {
        const at = variant.indexOf('-');
        const [maybeColor, maybeVariant] = [variant.slice(0, at), variant.slice(at + 1)];
        if (CONFIRM_STYLES.includes(maybeVariant)) {
            color = color || maybeColor;
            variant = maybeVariant;
        }
    }

    size = CONFIRM_SIZES.includes(size) ? size : 'md';
    variant = CONFIRM_STYLES.includes(variant) ? variant : 'outline';
    color = color.toLowerCase();
    color = /^[a-z0-9-]+$/.test(color) ? color : 'danger';
    const radius = roundedClass(rounded as never, config);
    const shade = variant === 'ghost' || variant === 'soft' ? 'shadow-none' : shadowClass(shadow as never, config);
    const tone = color !== '' && color !== 'neutral' ? `--nk-tone: var(--color-${color}-600); --nk-tone-strong: var(--color-${color}-900); --nk-tone-soft: var(--color-${color}-100);` : '';

    return { size, variant, color: color !== '' ? color : 'neutral', tone, rounded: radius, root: cx('nk-confirm', radius), surface: cx('nk-confirm-surface', radius, shade) };
}
