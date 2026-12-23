import { componentDefault, input as inputPack, roundedClass, shadowClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { cx, own, phpTruthy } from './utils';

/**
 * <neura::tags-input> (packages/laravel/resources/views/neura/tags-input/index.blade.php and tag.blade.php):
 * what the view works out in PHP, and its inline Alpine, step for step, outside Alpine. A field
 * that makes a tag of what is typed (Enter, a split key, the blur, a paste), checks it against
 * its rules, suggests from a list, and draws the tags to remove, clear and drag about.
 *
 * Departures from Blade, each a fault of its script:
 * - sorted tags reach the app (with wire:model, Blade's sort skips its own change as if it were
 *   a sync, so a tag added out of order is never sent), and nothing is sent back at load;
 * - a suggestion taken with the mouse adds itself alone (in Blade the press blurs the field
 *   first, which adds what was typed, and hides the list: a click held past its 75 ms leave
 *   adds only that);
 * - the suggestions are looked up again once a tag is sent with Enter or a split key, and the
 *   keys walk them only while they show (Blade's stay open for the old text, and a hidden list
 *   can still be walked and taken);
 * - a paste makes a tag of each part between split keys, and none with `createOnPaste` off
 *   (Blade's paste ending in a split key makes one tag of it all, split keys and all);
 * - a tag dropped on itself or outside the list is let go (Blade's stays faded);
 * - each message is shown its 3 s (Blade's first timer clears a second message early);
 * - its timers go with it.
 *
 * Kept as Blade: a pasted part it refuses is lost (the field is emptied before the parts are
 * checked); only predefined tags are matched by case, twins are not; a form gets `name[]` for
 * each tag; `emptyMessage`, `persist`, `persistKey` and `ariaDescription` are not used.
 */

export interface TagsInputProps {
    name?: string | null;
    disabled?: unknown;
    invalid?: unknown;
    placeholder?: string | null;
    suffix?: string | null;
    maxTags?: number | string | null;
    minTagLength?: number | string | null;
    maxTagLength?: number | string | null;
    allowDuplicates?: unknown;
    allowedChars?: string | null;
    blockedWords?: string[] | null;
    splitKeys?: string[] | null;
    createOnBlur?: unknown;
    createOnPaste?: unknown;
    trimWhitespace?: unknown;
    tagColor?: string | null;
    tagVariant?: string | null;
    showCounter?: unknown;
    showClearAll?: unknown;
    emptyMessage?: string | null;
    maxTagsMessage?: string | null;
    duplicateMessage?: string | null;
    invalidMessage?: string | null;
    ariaLabel?: string | null;
    suggestions?: string[] | null;
    allowCustom?: unknown;
    sortTags?: unknown;
    sortDirection?: string | null;
    size?: string | null;
    rounded?: string | null;
    shadow?: string | null;
}

export const TAGS_BOX_CLASS = 'rounded-box w-full transition duration-fast ease-standard';
export const TAGS_HEAD_CLASS = 'flex items-center justify-between p-2 ';
export const TAGS_COUNTER_CLASS = 'text-sm text-fg-muted';
export const TAGS_CLEAR_CLASS = 'text-sm hover:opacity-70 transition-opacity text-neutral-400 dark:text-neutral-300 duration-fast ease-standard cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed';
export const TAGS_CLEAR_ICON_CLASS = 'size-5';
export const TAGS_SUGGESTION_CLASS = 'px-3 py-2 text-sm cursor-pointer hover:bg-hover';
export const TAGS_SUGGESTION_CHOSEN = 'bg-white/5';
export const TAGS_LIST_BOX_CLASS = 'inline-block w-full';
export const TAGS_LIST_CLASS = 'flex w-full flex-wrap gap-1.5 p-2 border-t border-t-separator';
export const TAGS_TEXT_CLASS = 'select-none text-start';
export const TAGS_REMOVE_CLASS = 'ml-1 cursor-pointer text-current hover:text-red-500 transition';
export const TAGS_DRAGGED = 'opacity-50';
export const TAGS_ERROR_CLASS = 'p-2 text-sm text-red-600 dark:text-red-400';
/** The hidden field a form reads of each tag: `tags[]`, as the calendar's days. */
export const tagsFieldName = (name: string) => (name.endsWith('[]') ? name : `${name}[]`);

const TAG_COLORS: Record<string, string> = {
    red: 'text-red-700 dark:text-red-200 bg-red-400/15 dark:bg-red-400/5 border-red-400 dark:border-red-400/90',
    orange: 'text-orange-700 dark:text-orange-200 bg-orange-400/15 dark:bg-orange-400/5 border-orange-400 dark:border-orange-400/90',
    amber: 'text-amber-700 dark:text-amber-200 bg-amber-400/15 dark:bg-amber-400/5 border-amber-400 dark:border-amber-400/90',
    yellow: 'text-yellow-800 dark:text-yellow-200 bg-yellow-400/15 dark:bg-yellow-400/5 border-yellow-400 dark:border-yellow-400/90',
    lime: 'text-lime-800 dark:text-lime-200 bg-lime-400/15 dark:bg-lime-400/5 border-lime-400 dark:border-lime-400/90',
    green: 'text-green-800 dark:text-green-200 bg-green-400/15 dark:bg-green-400/5 border-green-400 dark:border-green-400/90',
    emerald: 'text-emerald-800 dark:text-emerald-200 bg-emerald-400/15 dark:bg-emerald-400/5 border-emerald-400 dark:border-emerald-400/90',
    teal: 'text-teal-800 dark:text-teal-200 bg-teal-400/15 dark:bg-teal-400/5 border-teal-400 dark:border-teal-400/90',
    cyan: 'text-cyan-800 dark:text-cyan-200 bg-cyan-400/15 dark:bg-cyan-400/5 border-cyan-400 dark:border-cyan-400/90',
    sky: 'text-sky-800 dark:text-sky-200 bg-sky-400/15 dark:bg-sky-400/5 border-sky-400 dark:border-sky-400/90',
    blue: 'text-blue-800 dark:text-blue-200 bg-blue-400/15 dark:bg-blue-400/5 border-blue-400 dark:border-blue-400/90',
    indigo: 'text-indigo-700 dark:text-indigo-200 bg-indigo-400/15 dark:bg-indigo-400/5 border-indigo-400 dark:border-indigo-400/90',
    violet: 'text-violet-700 dark:text-violet-200 bg-violet-400/15 dark:bg-violet-400/5 border-violet-400 dark:border-violet-400/90',
    purple: 'text-purple-700 dark:text-purple-200 bg-purple-400/15 dark:bg-purple-400/5 border-purple-400 dark:border-purple-400/90',
    fuchsia: 'text-fuchsia-700 dark:text-fuchsia-200 bg-fuchsia-400/15 dark:bg-fuchsia-400/5 border-fuchsia-400 dark:border-fuchsia-400/90',
    pink: 'text-pink-700 dark:text-pink-200 bg-pink-400/15 dark:bg-pink-400/5 border-pink-400 dark:border-pink-400/90',
    rose: 'text-rose-700 dark:text-rose-200 bg-rose-400/15 dark:bg-rose-400/5 border-rose-400 dark:border-rose-400/90',
};
const TAG_DEFAULT_COLOR = 'text-fg bg-surface-inset border-edge';
const TAG_VARIANTS: Record<string, string> = { rounded: ' rounded-field  border', pill: 'rounded-full border ' };

/** A tag's classes (tag.blade.php): its variant, then its color; an unknown color is the default one. */
export function tagClass(color: string | null | undefined, variant: string | null | undefined): string {
    // The view's match() has no default for a variant (PHP throws): none is drawn here.
    return ['px-2.5 py-0.5 text-xs font-medium', own(TAG_VARIANTS, variant ?? 'rounded', ''), own(TAG_COLORS, color ?? 'default', TAG_DEFAULT_COLOR)].join(' ');
}

/** The view's @props and @php: its classes, words and rules. */
export function tagsInputSettings(props: TagsInputProps, config: NeuraKitStyleConfig = {}, t: (key: string) => string = (key) => key) {
    const read = (name: string) => componentDefault('input', name, config) as string | null;
    const sizes = inputPack.size as Record<string, string>;
    const colors = inputPack.color.base as Record<string, string>;
    const invalid = phpTruthy(props.invalid);
    const number = (value: unknown, otherwise: number | null) => (value === undefined || value === null || value === '' ? otherwise : Number(value));
    const flag = (value: unknown, otherwise: boolean) => (value === undefined ? otherwise : Boolean(value));
    const maxTags = number(props.maxTags, null);
    const showCounter = props.showCounter === undefined ? true : phpTruthy(props.showCounter);
    const showClearAll = props.showClearAll === undefined ? true : phpTruthy(props.showClearAll);

    return {
        disabled: Boolean(props.disabled),
        placeholder: props.placeholder === undefined ? t('addTags') : props.placeholder,
        // @if($maxTags) / {{ $maxTags }} … {{ empty($suffix) ? neura_trans('tags') : $suffix }}
        counterMax: phpTruthy(props.maxTags) ? String(props.maxTags) : null,
        counterWord: phpTruthy(props.suffix) ? String(props.suffix) : t('tags'),
        showHead: showCounter || showClearAll,
        showCounter,
        showClearAll,
        ariaLabel: props.ariaLabel === undefined ? t('tagsInput') : props.ariaLabel,
        field: cx(
            'z-10',
            'inline-block border w-full text-fg disabled:text-fg-muted placeholder-neutral-400 disabled:placeholder-neutral-400/70 dark:placeholder-neutral-500 dark:disabled:placeholder-neutral-600',
            'bg-surface disabled:bg-neutral-50 dark:disabled:bg-neutral-900/60',
            'disabled:cursor-not-allowed transition-colors duration-fast ease-standard',
            shadowClass(props.shadow ?? read('shadow'), config),
            'disabled:shadow-none',
            'focus:ring-offset-0 focus:outline-none',
            roundedClass(props.rounded ?? read('rounded'), config),
            !invalid && colors.border,
            !invalid && colors.focus,
            invalid && colors.invalid,
            own(sizes, (props.size ?? read('size')) || 'md', sizes.md),
        ),
        suggestionsBox: cx(
            'absolute z-10 max-w-40 mt-1 bg-surface border border-edge overflow-hidden',
            roundedClass(componentDefault('popup', 'rounded', config) as string | null, config),
            shadowClass(componentDefault('popup', 'shadow', config) as string | null, config),
        ),
        tag: tagClass(props.tagColor, props.tagVariant),
        rules: {
            maxTags,
            minTagLength: number(props.minTagLength, 1)!,
            maxTagLength: number(props.maxTagLength, 50)!,
            allowDuplicates: flag(props.allowDuplicates, false),
            allowedChars: props.allowedChars ? String(props.allowedChars) : null,
            blockedWords: Array.isArray(props.blockedWords) ? props.blockedWords.map(String) : [],
            splitKeys: Array.isArray(props.splitKeys) ? props.splitKeys.map(String) : [' ', ',', ';'],
            createOnBlur: flag(props.createOnBlur, true),
            createOnPaste: flag(props.createOnPaste, true),
            trimWhitespace: flag(props.trimWhitespace, true),
            suggestions: Array.isArray(props.suggestions) ? props.suggestions.map(String) : [],
            allowCustom: flag(props.allowCustom, true),
            sortTags: flag(props.sortTags, false),
            sortDirection: props.sortDirection ?? 'asc',
            messages: {
                maxTags: props.maxTagsMessage ?? t('maximumTagsReached'),
                duplicate: props.duplicateMessage ?? t('tagAlreadyExists'),
                invalid: props.invalidMessage ?? t('invalidTagFormat'),
                onlyPredefined: t('onlyPredefinedTagsAllowed'),
            },
        },
    };
}

export type TagsInputSettings = ReturnType<typeof tagsInputSettings>;
export type TagsInputRules = TagsInputSettings['rules'];

/** The app's tags as the script takes them: a list, one value, or none. */
export const asTags = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : value ? [String(value)] : []);

export interface TagsInputState {
    tags: string[];
    newTag: string;
    focused: boolean;
    error: string;
    dragIndex: number;
    filtered: string[];
    showSuggestions: boolean;
    selected: number;
}

/** Where the tags input meets the page: a redraw and what the app hears. */
export interface TagsInputHost {
    render(): void;
    /** A change made in the field: the tags, sorted if they are. */
    changed(tags: string[]): void;
}

export function createTagsInput(host: TagsInputHost, rules: () => TagsInputRules, value?: unknown) {
    const state: TagsInputState = { tags: [], newTag: '', focused: false, error: '', dragIndex: -1, filtered: [], showSuggestions: false, selected: -1 };
    let alive = true;
    let errorTimer: ReturnType<typeof setTimeout> | undefined;
    // The input event that follows a paste carries the pasted text: split whole, or kept.
    let pasting: false | 'split' | 'keep' = false;

    const sorted = (tags: string[]) => {
        const { sortTags, sortDirection } = rules();
        if (!sortTags) return tags;
        return [...tags].sort((a, b) => {
            const result = a.localeCompare(b);
            return sortDirection === 'desc' ? -result : result;
        });
    };

    state.tags = sorted(asTags(value));

    /** A change of the tags: sorted as the view sorts them, then sent. */
    const commit = (tags: string[]) => {
        state.tags = sorted(tags);
        host.changed([...state.tags]);
    };

    const clearError = () => {
        clearTimeout(errorTimer);
        state.error = '';
    };

    const showError = (message: string) => {
        clearTimeout(errorTimer);
        state.error = message;
        errorTimer = setTimeout(() => {
            if (!alive) return;
            state.error = '';
            host.render();
        }, 3000);
    };

    const validate = (tag: string) => {
        const { minTagLength, maxTagLength, allowedChars, blockedWords } = rules();
        if (tag.length < minTagLength || tag.length > maxTagLength) return false;
        if (allowedChars && !new RegExp(allowedChars).test(tag)) return false;
        if (blockedWords.some((word) => tag.toLowerCase() === word.toLowerCase())) return false;
        return true;
    };

    /** addTag(): the rules in the script's order; the message of the first it breaks. */
    const addTag = (raw: string) => {
        if (!raw) return false;
        const settings = rules();
        let tag = raw;
        if (settings.trimWhitespace) {
            tag = tag.trim();
            if (!tag) return false;
        }
        if (settings.maxTags && state.tags.length >= settings.maxTags) {
            showError(settings.messages.maxTags);
            return false;
        }
        if (!validate(tag)) {
            showError(settings.messages.invalid);
            return false;
        }
        if (!settings.allowDuplicates && state.tags.some((t) => t.toLowerCase() === tag.toLowerCase())) {
            showError(settings.messages.duplicate);
            return false;
        }
        if (!settings.allowCustom && !settings.suggestions.includes(tag)) {
            showError(settings.messages.onlyPredefined);
            return false;
        }
        commit([...state.tags, tag]);
        state.newTag = '';
        clearError();
        return true;
    };

    const hide = () => {
        state.showSuggestions = false;
        state.selected = -1;
    };

    const update = () => {
        const { suggestions } = rules();
        const query = state.newTag.toLowerCase().trim();
        if (!query || suggestions.length === 0) {
            state.filtered = [];
            state.showSuggestions = false;
            return;
        }
        state.filtered = suggestions.filter((s) => s.toLowerCase().includes(query) && !state.tags.includes(s)).slice(0, 5);
        state.showSuggestions = state.filtered.length > 0;
        state.selected = -1;
    };

    /** processSplitKeys(): each part between split keys a tag, the field emptied first. */
    const split = (text: string) => {
        const pattern = rules()
            .splitKeys.map((key) => key.replace(/[/\\^$*+?.()|[\]{}]/g, '\\$&'))
            .join('|');
        const parts = text.split(new RegExp(pattern, 'g'));
        if (parts.length <= 1) return false;
        state.newTag = '';
        for (const part of parts) if (part.trim()) addTag(part);
        update();
        return true;
    };

    return {
        state,
        attach() {
            alive = true;
        },
        destroy() {
            alive = false;
            clearTimeout(errorTimer);
        },
        /** The app's tags, when they change (Blade's $wire.$watch): drawn, not sent back. */
        setValue(next: unknown) {
            if (!alive) return;
            const tags = sorted(asTags(next));
            if (JSON.stringify(tags) === JSON.stringify(state.tags)) return;
            state.tags = tags;
            host.render();
        },
        hasMaxTags: () => Boolean(rules().maxTags && state.tags.length >= rules().maxTags!),
        /** handleInput(): a split key at the end sends what is before it; a paste is split whole. */
        input(text: string) {
            if (!alive) return;
            if (pasting) {
                const whole = pasting === 'split';
                pasting = false;
                state.newTag = text;
                if (!whole || !split(text)) update();
                host.render();
                return;
            }
            const last = text.slice(-1);
            if (rules().splitKeys.includes(last)) {
                const tag = text.slice(0, -1);
                if (tag.trim()) addTag(tag);
                state.newTag = '';
                update();
            } else {
                state.newTag = text;
                update();
            }
            host.render();
        },
        /** handlePaste(): what follows is the pasted text (kept as text with createOnPaste off). */
        paste() {
            pasting = rules().createOnPaste ? 'split' : 'keep';
        },
        /** handleKeydown(). */
        keydown(event: { key: string; preventDefault(): void }) {
            if (!alive) return;
            const shown = state.showSuggestions;
            if (event.key === 'Enter') {
                event.preventDefault();
                if (shown && state.selected >= 0 && state.filtered[state.selected]) {
                    addTag(state.filtered[state.selected]);
                    hide();
                } else if (state.newTag.trim()) {
                    if (addTag(state.newTag)) update();
                }
            } else if (event.key === 'ArrowDown') {
                event.preventDefault();
                if (shown && state.filtered.length > 0) state.selected = (state.selected + 1) % state.filtered.length;
            } else if (event.key === 'ArrowUp') {
                event.preventDefault();
                if (shown && state.filtered.length > 0) state.selected = (state.selected - 1 + state.filtered.length) % state.filtered.length;
            } else if (event.key === 'Backspace' && !state.newTag && state.tags.length > 0) {
                this.remove(state.tags.length - 1);
                return;
            } else return;
            host.render();
        },
        focus() {
            state.focused = true;
        },
        /** The blur: what was typed made a tag (createOnBlur), the suggestions hidden. */
        blur() {
            if (!alive) return;
            state.focused = false;
            if (rules().createOnBlur && state.newTag.trim()) addTag(state.newTag);
            hide();
            host.render();
        },
        /** A suggestion taken (its click, or Enter on it). */
        take(suggestion: string) {
            if (!alive) return;
            addTag(suggestion);
            hide();
            host.render();
        },
        /** deleteTag(). */
        remove(index: number) {
            if (!alive || index < 0 || index >= state.tags.length) return;
            commit(state.tags.filter((_, i) => i !== index));
            clearError();
            host.render();
        },
        clearAll() {
            if (!alive) return;
            commit([]);
            clearError();
            host.render();
        },
        dragStart(index: number) {
            state.dragIndex = index;
            host.render();
        },
        /** onDrop(): the dragged tag put where it was dropped; dropped on itself, let go. */
        drop(index: number) {
            if (!alive) return;
            if (state.dragIndex === -1 || state.dragIndex === index) {
                state.dragIndex = -1;
                host.render();
                return;
            }
            const next = [...state.tags];
            const [moved] = next.splice(state.dragIndex, 1);
            next.splice(index, 0, moved);
            state.dragIndex = -1;
            commit(next);
            host.render();
        },
        /** The drag over, wherever it was dropped. */
        dragEnd() {
            if (state.dragIndex === -1) return;
            state.dragIndex = -1;
            host.render();
        },
    };
}

export type TagsInputEngine = ReturnType<typeof createTagsInput>;
