import { componentDefault, input as inputPack, roundedClass, shadowClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import type { EmojiCategory, EmojiItem } from '../../laravel/resources/js/features/forms/emoji-data';
import { cx, own, phpTruthy } from './utils';

/**
 * <neura::emoji-picker>, for the component packages: what the view
 * (packages/laravel/resources/views/neura/emoji-picker) works out in PHP, and its Alpine script
 * (packages/laravel/resources/js/features/forms/emoji-picker.ts), step for step, outside Alpine. A field to type
 * in with a button that opens the emojis (or the button alone), a search, the categories, the
 * recent ones, and the emoji put at the caret, in the field or in the one `for` names.
 *
 * The emojis are the script's own data, loaded as the kit's runtime loads it: a file apart,
 * asked for once a page by the first picker drawn there. An app without a picker does not carry
 * it, and a server draws none of them (the view's are its templates').
 *
 * Where the components part from the view, on purpose:
 * - a change is sent once, and `emoji-select` too (the view's hidden input and its event go out
 *   twice a pick);
 * - the app's value is read from the start and followed (the view's x-model never is), null
 *   empties the field, and the hidden input holds it at once (the view's waits for a change);
 * - the focus never falls to the page: Escape, or a pick with no field to go to, gives it back
 *   to the button;
 * - Escape shuts the panel from anywhere in it (from the search only in the view), and is
 *   stopped there, so a modal around stays open;
 * - a field named by `for` that has no caret (an email's) still hears of the emoji put in it.
 */

export type { EmojiCategory, EmojiItem };

export interface EmojiPickerProps {
    name?: string | null;
    disabled?: unknown;
    label?: unknown;
    hint?: unknown;
    placeholder?: string | null;
    size?: string | null;
    rounded?: string | null;
    shadow?: string | null;
    variant?: string | null;
    closeOnSelect?: unknown;
    popupAlign?: string | null;
    popupPlacement?: string | null;
}

/** The view's own classes, the same whatever its props. */
export const EMOJI_CLASSES = {
    label: 'mb-1 block text-sm font-medium text-fg',
    hint: 'mt-1 text-xs text-fg-muted',
    button: 'inline-flex size-8 items-center justify-center rounded-md text-fg-muted transition-colors hover:bg-hover hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25 disabled:cursor-not-allowed disabled:opacity-50',
    fieldButton: 'inline-flex size-7 items-center justify-center rounded-md text-fg-muted transition-colors hover:bg-hover hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25 disabled:cursor-not-allowed disabled:opacity-50',
    icon: 'size-4',
    grid: cx(
        'w-full grid isolate',
        '[&>[data-slot=input-actions]]:col-start-2',
        '[&>[data-slot=input-actions]]:row-start-1',
        '[&>[data-slot=input-actions]]:place-self-center',
        '[&>[data-slot=input-actions]]:z-10',
        '[&>[data-slot=control]]:col-start-1',
        '[&>[data-slot=control]]:row-start-1',
        '[&>[data-slot=control]]:col-span-2',
        '[&:has([data-slot=input-actions])>[data-slot=control]]:pr-10',
    ),
    actions: 'flex items-center justify-end h-full pr-1.5',
    categories: 'mb-2 flex items-center gap-0.5 overflow-x-auto pb-1 border-b border-separator',
    category: 'shrink-0 size-8 rounded-md text-base transition-colors',
    current: 'bg-active text-fg',
    other: 'text-fg-muted hover:text-fg hover:bg-hover',
    list: 'max-h-56 overflow-y-auto overscroll-contain',
    none: 'py-8 text-center text-sm text-fg-muted',
    emojis: 'grid grid-cols-8 gap-0.5',
    emoji: 'flex size-9 items-center justify-center rounded-md text-xl leading-none transition-colors hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25',
    footer: 'mt-2 flex items-center justify-between gap-2 border-t border-separator pt-2 px-0.5',
    chosen: 'text-xs text-fg-muted truncate',
    clear: 'text-xs text-fg-muted hover:text-fg transition-colors',
} as const;

/** The columns of the field and its button, as the view writes them. */
export const EMOJI_COLUMNS = '1fr 2.5rem';
export const EMOJI_RECENT_ICON = '🕒';

/** The view's settings: its classes and words. */
export function emojiPickerSettings(props: EmojiPickerProps, t: (key: string) => string, config: NeuraKitStyleConfig = {}) {
    const read = (part: string, name: string) => componentDefault(part, name, config) as string | null;
    const sizes = inputPack.size as Record<string, string>;
    const colors = inputPack.color.base;
    const rounded = roundedClass(props.rounded ?? read('input', 'rounded'), config);
    const shadow = shadowClass(props.shadow ?? read('input', 'shadow'), config);
    const button = props.variant === 'button';

    return {
        name: phpTruthy(props.name) ? String(props.name) : null,
        disabled: phpTruthy(props.disabled ?? false),
        closeOnSelect: props.closeOnSelect === undefined ? true : phpBoolean(props.closeOnSelect),
        button,
        label: phpTruthy(props.label) && !button,
        hint: phpTruthy(props.hint) && !button,
        placeholder: props.placeholder ?? 'Type or pick an emoji…',
        words: {
            pick: t('Pick an emoji'),
            emoji: t('Emoji'),
            dialog: t('Emoji picker'),
            search: t('Search emoji…'),
            recent: t('Recent'),
            none: t('No emoji found'),
            empty: t('No selection'),
            clear: t('Clear'),
        },
        classes: {
            root: cx('relative', button ? 'inline-flex w-auto shrink-0' : 'block w-full'),
            frame: cx('isolate relative flex items-stretch w-full transition-colors duration-fast ease-standard', rounded),
            control: cx(
                'z-10 inline-block border w-full text-fg disabled:text-fg-muted',
                'placeholder-neutral-400 dark:placeholder-neutral-500',
                'bg-surface disabled:bg-neutral-50 dark:disabled:bg-neutral-900/60',
                'disabled:cursor-not-allowed transition-colors duration-fast ease-standard',
                shadow,
                'disabled:shadow-none',
                rounded,
                'focus:ring-offset-0 focus:outline-none',
                colors.border,
                colors.focus,
                own(sizes, (props.size ?? read('input', 'size')) || 'md', sizes.md),
            ),
            panel: cx(
                'nk-menu-motion',
                'absolute z-[200] w-80 max-w-[min(20rem,calc(100vw-2rem))]',
                props.popupAlign === 'right' ? 'right-0' : 'left-0',
                props.popupPlacement === 'top' ? 'bottom-full mb-2' : 'top-full mt-2',
                'p-2.5',
                'bg-surface-raised backdrop-blur-xl border border-edge',
                roundedClass(read('popup', 'rounded'), config),
                shadowClass(read('popup', 'shadow'), config),
                'text-fg',
            ),
            search: cx(
                'w-full border bg-surface text-fg placeholder-neutral-400 dark:placeholder-neutral-500',
                'transition-colors duration-fast ease-standard focus:ring-offset-0 focus:outline-none',
                rounded,
                colors.border,
                colors.focus,
                'text-sm px-2.5 py-2',
            ),
        },
    };
}

export type EmojiPickerSettings = ReturnType<typeof emojiPickerSettings>;

/** filter_var($value, FILTER_VALIDATE_BOOLEAN): only 1, true, on and yes, in any case, are true. */
const phpBoolean = (value: unknown) => value === true || value === 1 || (typeof value === 'string' && ['1', 'true', 'on', 'yes'].includes(value.trim().toLowerCase()));

interface EmojiData {
    categories: EmojiCategory[];
    all: EmojiItem[];
}

let loaded: EmojiData | null = null;
let loading: Promise<EmojiData> | null = null;

/** The script's emojis, asked for once a page; again after a failure, at the next opening. */
function loadEmojis(): Promise<EmojiData> {
    loading ??= import('../../laravel/resources/js/features/forms/emoji-data').then(
        (data) => (loaded = { categories: data.EMOJI_CATEGORIES, all: data.ALL_EMOJIS }),
        (error) => {
            loading = null;
            throw error;
        },
    );
    return loading;
}

// The script's recent emojis, under its own key; nothing kept where the browser refuses it.
export const EMOJI_RECENT_KEY = 'neura.emoji-picker.recent';
const RECENT_LIMIT = 24;

function loadRecent(): string[] {
    try {
        const parsed: unknown = JSON.parse(localStorage.getItem(EMOJI_RECENT_KEY) || '[]');
        return Array.isArray(parsed) ? parsed.filter((emoji): emoji is string => typeof emoji === 'string').slice(0, RECENT_LIMIT) : [];
    } catch {
        return [];
    }
}

function saveRecent(emoji: string): string[] {
    const next = [emoji, ...loadRecent().filter((one) => one !== emoji)].slice(0, RECENT_LIMIT);
    try {
        localStorage.setItem(EMOJI_RECENT_KEY, JSON.stringify(next));
    } catch {
        // Quota, private mode: this page still shows it.
    }
    return next;
}

type TextField = HTMLInputElement | HTMLTextAreaElement;

const isTextField = (el: Element | null): el is TextField => el?.tagName === 'INPUT' || el?.tagName === 'TEXTAREA';

/** The emoji over the selection, the caret after it, and the field's `input` event. */
function insertAtCursor(el: TextField, emoji: string): void {
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    const next = el.value.slice(0, start) + emoji + el.value.slice(end);
    // The browser's own setter: React answers an `input` only where the value moved behind its back.
    const write = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')?.set;
    if (write) write.call(el, next);
    else el.value = next;
    try {
        el.setSelectionRange(start + emoji.length, start + emoji.length);
    } catch {
        // An email or a number field has no caret to move: the page's Blade script stops here.
    }
    el.dispatchEvent(new Event('input', { bubbles: true }));
}

export interface EmojiPickerState {
    open: boolean;
    query: string;
    /** What the field holds, or the last emoji where the button stands alone. */
    value: string;
    category: string;
    recent: string[];
    /** The emojis are there. Never at the first drawing: a server has none. */
    ready: boolean;
    categories: EmojiCategory[];
}

/** Where the picker meets the page: the components' elements, a redraw, what the app hears. */
export interface EmojiPickerHost {
    root(): HTMLElement | null;
    /** The picker's own field (none with the button alone). */
    field(): HTMLInputElement | null;
    hidden(): HTMLInputElement | null;
    button(): HTMLElement | null;
    panel(): HTMLElement | null;
    search(): HTMLElement | null;
    render(): void;
    /** Runs `fn` once drawn; `hold`: once the panel's entrance has started, as Alpine's $nextTick. */
    after(fn: () => void, hold?: boolean): void;
    /** A change made in the picker (the view's syncHidden and $wire.set). */
    changed(value: string): void;
    /** An emoji picked, wherever it went (the view's emoji-select). */
    selected(emoji: string): void;
}

export interface EmojiPickerOptions {
    disabled: boolean;
    closeOnSelect: boolean;
    /** The id of another field, which takes the emojis. */
    target?: string | null;
}

export function createEmojiPicker(host: EmojiPickerHost, given: EmojiPickerOptions, value: string | null | undefined) {
    let options = given;
    let alive = true;
    // The picker's own writing in its field: its `input` event is for the page.
    let writing = false;
    let drawn: { query: string; category: string; recent: string[]; ready: boolean; list: EmojiItem[] } | null = null;
    const state: EmojiPickerState = { open: false, query: '', value: value === null || value === undefined ? '' : String(value), category: 'smileys', recent: [], ready: false, categories: [] };

    /** The field shows `value`, written only where it differs: the caret stays. */
    const write = () => {
        const field = host.field();
        if (field && field.value !== state.value) field.value = state.value;
    };
    /** syncHidden(), once a change. */
    const sync = () => {
        const hidden = host.hidden();
        if (hidden) {
            hidden.value = state.value;
            hidden.dispatchEvent(new Event('input', { bubbles: true }));
        }
        host.changed(state.value);
    };
    const show = (data: EmojiData) => {
        if (!alive || state.ready) return;
        state.ready = true;
        state.categories = data.categories;
        host.render();
    };
    const load = () => {
        if (loaded) show(loaded);
        else loadEmojis().then(show, () => {});
    };
    const target = (): TextField | null => {
        const named = options.target ? document.getElementById(options.target) : null;
        return isTextField(named) ? named : host.field();
    };
    const within = () => Boolean(host.panel()?.contains(document.activeElement));

    /** The capture listener on the page: a click outside shuts the panel. */
    const outside = (event: MouseEvent) => {
        if (!state.open) return;
        const root = host.root();
        const el = event.target as Node | null;
        if (!root || !el || root.contains(el)) return;
        state.open = false;
        host.render();
    };

    return {
        state,
        /** The app's settings; a picker disabled shuts. */
        configure(next: EmojiPickerOptions) {
            options = next;
            if (options.disabled) state.open = false;
        },
        attach() {
            alive = true;
            state.recent = loadRecent();
            // A text drawn in the HTML has its caret before it: put after it, where the view's script,
            // which writes the text itself, has it (the first emoji goes there), with no focus taken.
            const field = host.field();
            if (field?.value && field !== document.activeElement && field.selectionEnd === 0) {
                field.value = '';
                field.value = state.value;
            }
            document.addEventListener('click', outside, true);
            load();
            host.render();
        },
        destroy() {
            alive = false;
            document.removeEventListener('click', outside, true);
        },
        /** The app's value, when it changes. */
        setValue(next: string | null | undefined) {
            if (next === undefined) return;
            const text = next === null ? '' : String(next);
            if (text === state.value) return;
            state.value = text;
            write();
            host.render();
        },
        toggle() {
            if (options.disabled) return;
            state.open = !state.open;
            if (state.open) {
                if (!state.ready) load();
                host.after(() => host.search()?.focus(), true);
            }
            host.render();
        },
        /** Escape: true when it shut the panel. The focus it held goes back to the button. */
        escape(): boolean {
            if (!state.open) return false;
            const inside = within();
            state.open = false;
            if (inside) host.after(() => host.button()?.focus());
            host.render();
            return true;
        },
        search(query: string) {
            state.query = query;
            host.render();
        },
        setCategory(id: string) {
            state.category = id;
            state.query = '';
            host.render();
        },
        /** filteredEmojis(): found by name or keyword (96 at most), the recent ones, or a category's. The same array until something moves. */
        emojis(): EmojiItem[] {
            const { query, category, recent, ready } = state;
            if (drawn && drawn.query === query && drawn.category === category && drawn.recent === recent && drawn.ready === ready) return drawn.list;
            const all = (ready && loaded?.all) || [];
            const q = query.trim().toLowerCase();
            let list: EmojiItem[];
            if (q) list = all.filter((item) => `${item.n} ${item.k ?? ''}`.toLowerCase().includes(q) || item.e === q).slice(0, 96);
            else if (category === 'recent') list = recent.map((emoji) => all.find((item) => item.e === emoji) ?? { e: emoji, n: emoji });
            else list = state.categories.find((one) => one.id === category)?.emojis ?? [];
            drawn = { query, category, recent, ready, list };
            return list;
        },
        /** Typed in the field (its input event). */
        input(text: string) {
            if (!alive || writing) return;
            state.value = text;
            sync();
            host.render();
        },
        choose(emoji: string) {
            if (!alive || options.disabled || !emoji) return;
            state.recent = saveRecent(emoji);
            const field = target();
            const mine = field !== null && field === host.field();
            if (field) {
                writing = mine;
                insertAtCursor(field, emoji);
                writing = false;
            }
            if (!field || mine) {
                state.value = field ? field.value : emoji;
                sync();
            }
            host.selected(emoji);
            const inside = within();
            if (options.closeOnSelect) state.open = false;
            host.after(() => {
                if (field) field.focus();
                // The button picked may be gone: the panel shut, the recent ones in a new order.
                else if (inside && options.closeOnSelect) host.button()?.focus();
                else if (inside && !within()) host.search()?.focus();
            });
            host.render();
        },
        clear() {
            state.value = '';
            sync();
            const field = host.field();
            if (field) {
                field.value = '';
                writing = true;
                field.dispatchEvent(new Event('input', { bubbles: true }));
                writing = false;
            }
            host.render();
        },
    };
}

export type EmojiPickerEngine = ReturnType<typeof createEmojiPicker>;
