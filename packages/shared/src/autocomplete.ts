import { cx, phpTruthy } from './utils';

/**
 * <neura::autocomplete> (packages/laravel/resources/views/neura/autocomplete/index.blade.php, with its
 * options.blade.php and option.blade.php): what the view works out in PHP, and its inline
 * Alpine, step for step, outside Alpine. A <neura::input> to type in, the options of its slot
 * filtered by label or value after a debounce, walked with the arrows, picked with Enter or the
 * mouse; what it holds is the value picked.
 *
 * Departures from Blade, each a fault of its script:
 * - the options are followed as they change (Blade reads them once, a tick after it loads);
 * - the app's value is followed as it changes (Blade reads its x-model once);
 * - only a pick or a clear reaches the app (Blade's x-model hears the field's input events, so
 *   the app's value holds what was typed until a pick), and nothing at load (Blade sends the
 *   value it read back to $wire);
 * - the focus back in the field within 250 ms of a blur keeps its text and its list (Blade's
 *   blur timer runs on: the text goes and the list shuts while the field has the focus);
 * - a blur drops the debounce (Blade's runs on and opens the list once the field has left);
 * - Escape shuts the list when it found nothing (Blade's returns before it reads the key);
 * - the highlight is scrolled into view as the arrows walk the list (Blade's search for it
 *   starts from the field, `this.$el` in a handler the field runs, and never finds it);
 * - its timers go with it.
 *
 * Kept as Blade: `label` is not drawn; its own clear button is drawn without `clearable` too
 * (the view tests it with filled(), which false passes), and with `clearable` beside the
 * field's own, which empties the text but keeps the value; the field is named "search" (its
 * x-model) and carries `inputId` and `displayName` as attributes.
 */

export interface AutocompleteProps {
    name?: string | null;
    label?: unknown;
    placeholder?: string | null;
    clearable?: unknown;
    disabled?: unknown;
    invalid?: unknown;
    size?: string | null;
    minChars?: number | string | null;
    debounce?: number | string | null;
    id?: string | null;
}

export interface AutocompleteOption {
    value: string;
    label: string;
}

export const AUTOCOMPLETE_INVALID_CLASS = 'dark:border-red-400! dark:shadow-red-400 text-red-400! placeholder:text-red-400!';
export const AUTOCOMPLETE_CLEAR_CLASS = 'absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-300 transition-colors z-20';
export const AUTOCOMPLETE_LIST_CLASS = 'grid gap-y-0.5 overflow-y-auto max-h-64 scrollbar-thin scrollbar-thumb-neutral-300 dark:scrollbar-thumb-neutral-700 scrollbar-track-transparent';
export const AUTOCOMPLETE_OPTION_ACTIVE = 'bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-300';
export const AUTOCOMPLETE_OPTION_IDLE = 'bg-transparent hover:bg-neutral-50 dark:hover:bg-neutral-800/50';
export const AUTOCOMPLETE_OPTION_ROW = 'flex items-center justify-between gap-2';
export const AUTOCOMPLETE_CHECK_CLASS = 'size-4 text-primary-600 dark:text-primary-400 shrink-0';
export const AUTOCOMPLETE_EMPTY_CLASS = 'px-4 py-8 text-center';
export const AUTOCOMPLETE_EMPTY_ICON_CLASS = 'mx-auto size-12 text-neutral-300 dark:text-neutral-600 mb-3';
export const AUTOCOMPLETE_EMPTY_ICON_PATH = 'M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z';
export const AUTOCOMPLETE_EMPTY_TITLE_CLASS = 'text-sm font-medium text-neutral-600 dark:text-neutral-400 mb-1';
export const AUTOCOMPLETE_EMPTY_TEXT_CLASS = 'text-xs text-neutral-500 dark:text-neutral-500';
/** A hidden item of the slot (option.blade.php): where the script reads an option. */
export const AUTOCOMPLETE_ITEM_CLASS = 'hidden';

/** An option's row: the popup's rounding (config popup.rounded), as options.blade.php draws it. */
export const autocompleteOptionClass = (rounded: string, active: boolean) =>
    cx(`px-3 py-2 ${rounded} cursor-pointer transition-all duration-fast ease-standard text-sm font-medium text-neutral-700 dark:text-neutral-200 group`, active ? AUTOCOMPLETE_OPTION_ACTIVE : AUTOCOMPLETE_OPTION_IDLE);

/** The view's @props and @php: the words, the field's attributes, the script's numbers. */
export function autocompleteSettings(props: AutocompleteProps, t: (key: string) => string) {
    const name = props.name === undefined || props.name === null || props.name === '' ? null : String(props.name);
    const invalid = phpTruthy(props.invalid);
    return {
        name,
        placeholder: props.placeholder === undefined ? t('typeToSearch') : props.placeholder,
        // `clearable="{{ $clearable }}"`: the field's own button, when it is on.
        fieldClearable: phpTruthy(props.clearable),
        // `@if (filled($clearable))`: false is filled, null is not.
        ownClear: props.clearable !== null,
        disabled: phpTruthy(props.disabled),
        invalid,
        size: props.size === undefined || props.size === null || props.size === '' ? undefined : String(props.size),
        minChars: Number(props.minChars ?? 1),
        debounce: Number(props.debounce ?? 300),
        // What the view writes on the field as plain attributes (the input takes no such props).
        inputId: props.id === undefined || props.id === null ? '' : String(props.id),
        displayName: name ? `${name}_display` : 'autocomplete_search',
        rootClass: cx('relative', invalid && AUTOCOMPLETE_INVALID_CLASS),
    };
}

export type AutocompleteSettings = ReturnType<typeof autocompleteSettings>;

/** The options the slot's hidden items hold (loadOptions()): a value and a label each. */
export function readAutocompleteOptions(root: Element | null): AutocompleteOption[] {
    if (!root) return [];
    return Array.from(root.querySelectorAll<HTMLElement>('[data-slot=option]'))
        .filter((option) => option.dataset.value && option.dataset.label)
        .map((option) => ({ value: option.dataset.value!, label: option.dataset.label! }));
}

/** filterOptions(): by label or value, the search lowercased and trimmed. */
export function filterAutocomplete(options: AutocompleteOption[], search: string): AutocompleteOption[] {
    const term = search.toLowerCase().trim();
    return options.filter((option) => option.label.toLowerCase().includes(term) || option.value.toLowerCase().includes(term));
}

export interface AutocompleteState {
    search: string;
    open: boolean;
    selectedValue: string | null;
    selectedLabel: string | null;
    activeIndex: number | null;
    options: AutocompleteOption[];
    filtered: AutocompleteOption[];
    hasTyped: boolean;
}

/** Where the autocomplete meets the page: the components' elements, a redraw, what the app hears. */
export interface AutocompleteHost {
    root(): HTMLElement | null;
    field(): HTMLInputElement | null;
    /** The options as the slot holds them now. */
    options(): AutocompleteOption[];
    render(): void;
    /** A pick or a clear: the value, or null (the view's $watch on selectedValue). */
    changed(value: string | null): void;
}

export interface AutocompleteOptions {
    minChars(): number;
    debounce(): number;
    disabled(): boolean;
}

// `==`, as the script compares the app's value to an option's.
// eslint-disable-next-line eqeqeq
const same = (a: unknown, b: unknown) => a == b;

export function createAutocomplete(host: AutocompleteHost, options: AutocompleteOptions) {
    const state: AutocompleteState = { search: '', open: false, selectedValue: null, selectedLabel: null, activeIndex: null, options: [], filtered: [], hasTyped: false };
    let alive = true;
    let debounceTimer: ReturnType<typeof setTimeout> | undefined;
    let blurTimer: ReturnType<typeof setTimeout> | undefined;
    let given: unknown = null;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const later = (fn: () => void, ms = 0) => {
        const timer = setTimeout(() => {
            timers.delete(timer);
            if (alive) fn();
        }, ms);
        timers.add(timer);
        return timer;
    };

    /** The app's value as the field's label, when an option has it. */
    const take = (value: unknown) => {
        given = value;
        const option = value ? state.options.find((o) => same(o.value, value)) : undefined;
        if (option) {
            state.selectedValue = option.value;
            state.selectedLabel = option.label;
            state.search = option.label;
        } else {
            state.selectedValue = null;
            state.selectedLabel = null;
            if (!value) state.search = '';
        }
    };

    const filter = () => {
        if (state.search.length < options.minChars()) {
            state.filtered = state.options;
            state.open = false;
            return;
        }
        state.filtered = filterAutocomplete(state.options, state.search);
        // Open whatever it found: the list says when it found nothing.
        state.open = true;
    };

    const scrollToActive = () => {
        later(() => {
            const active = host.root()?.querySelector<HTMLElement>(`[data-option-index='${state.activeIndex}']`);
            active?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        });
    };

    const changed = (value: string | null) => {
        if (value === given) return;
        given = value;
        host.changed(value);
    };

    return {
        state,
        /** The options read (and the app's value with them, the first time). */
        attach(value?: unknown) {
            alive = true;
            state.options = host.options();
            state.filtered = state.options;
            take(value);
            host.render();
        },
        destroy() {
            alive = false;
            clearTimeout(debounceTimer);
            clearTimeout(blurTimer);
            for (const timer of timers) clearTimeout(timer);
            timers.clear();
        },
        /** The slot's options again, after a render: the list follows them. */
        reload() {
            if (!alive) return;
            const next = host.options();
            if (JSON.stringify(next) === JSON.stringify(state.options)) return;
            state.options = next;
            if (state.open && state.search.length >= options.minChars()) state.filtered = filterAutocomplete(next, state.search);
            else state.filtered = next;
            if (state.selectedValue === null && given) take(given);
            host.render();
        },
        /** The app's value, when it changes. */
        setValue(value: unknown) {
            if (!alive || same(value ?? null, state.selectedValue) && value !== '') return;
            take(value);
            host.render();
        },
        /** handleInput(): typed in the field. */
        input(text: string) {
            if (!alive || options.disabled()) return;
            state.search = text;
            state.hasTyped = true;
            state.activeIndex = null;
            clearTimeout(debounceTimer);
            if (state.search.length < options.minChars()) {
                state.filtered = state.options;
                state.open = false;
                host.render();
                return;
            }
            host.render();
            debounceTimer = later(() => {
                filter();
                host.render();
            }, options.debounce());
        },
        /** select(): its label in the field, the list shut, the field left a tick later. */
        select(option: AutocompleteOption | undefined) {
            if (!alive || !option) return;
            state.selectedValue = option.value;
            state.selectedLabel = option.label;
            state.search = option.label;
            state.open = false;
            state.activeIndex = null;
            state.hasTyped = false;
            host.render();
            changed(option.value);
            later(() => host.field()?.blur());
        },
        /** clear(): its own clear button. */
        clear() {
            if (!alive) return;
            Object.assign(state, { search: '', selectedValue: null, selectedLabel: null, open: false, activeIndex: null, hasTyped: false, filtered: state.options });
            host.render();
            changed(null);
        },
        /** handleKeydown(). */
        keydown(event: { key: string; preventDefault(): void }) {
            if (!alive || options.disabled()) return;
            if (!state.open || state.filtered.length === 0) {
                if (event.key === 'ArrowDown' && state.search.length >= options.minChars()) {
                    event.preventDefault();
                    state.open = true;
                    filter();
                    host.render();
                } else if (event.key === 'Escape' && state.open) {
                    state.open = false;
                    host.render();
                }
                return;
            }
            const last = state.filtered.length - 1;
            if (event.key === 'ArrowDown') {
                event.preventDefault();
                state.activeIndex = state.activeIndex === null || state.activeIndex >= last ? 0 : state.activeIndex + 1;
                scrollToActive();
            }
            if (event.key === 'ArrowUp') {
                event.preventDefault();
                state.activeIndex = state.activeIndex === null || state.activeIndex <= 0 ? last : state.activeIndex - 1;
                scrollToActive();
            }
            if (event.key === 'Enter' && state.activeIndex !== null) {
                event.preventDefault();
                this.select(state.filtered[state.activeIndex]);
                return;
            }
            if (event.key === 'Escape') state.open = false;
            host.render();
        },
        /** The popup's own Escape. */
        escape() {
            if (!state.open) return;
            state.open = false;
            host.render();
        },
        hover(index: number) {
            if (state.activeIndex === index) return;
            state.activeIndex = index;
            host.render();
        },
        /** handleFocus(): back with what it typed, the list again; a blur's reset dropped. */
        focus() {
            if (!alive || options.disabled()) return;
            clearTimeout(blurTimer);
            if (state.hasTyped && state.search.length >= options.minChars()) {
                state.open = true;
                filter();
                host.render();
            }
        },
        /** handleBlur(): 250 ms on, the label back (or nothing), the list shut; the debounce dropped. */
        blur() {
            if (!alive || options.disabled()) return;
            clearTimeout(debounceTimer);
            clearTimeout(blurTimer);
            blurTimer = later(() => {
                if (!state.selectedLabel || state.search !== state.selectedLabel) state.search = state.selectedLabel ?? '';
                state.open = false;
                host.render();
            }, 250);
        },
    };
}

export type AutocompleteEngine = ReturnType<typeof createAutocomplete>;
