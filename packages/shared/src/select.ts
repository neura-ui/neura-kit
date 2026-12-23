import { componentDefault, input as inputPack, roundedClass, shadowClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { popupModel } from './floating';
import { cx, own, phpInt, phpTruthy } from './utils';

/**
 * <neura::select> (packages/laravel/resources/views/neura/select/index.blade.php, with its trigger, options,
 * option, option-action, action and panel): what the views work out in PHP, and their inline
 * Alpine, step for step, outside Alpine. A button that shows what is chosen (one label, that
 * rolls to the next, or chips and a +N count) opens a list under it, as wide as the control:
 * its options picked with the mouse, the arrows or Enter, searched in a field, one or several,
 * and panels that take the list's place in the same popup.
 *
 * Departures from Blade, each a fault of the views (pinned in tests/js/parity/select-states.test.ts
 * and tests/Feature/SelectViewTest.php):
 * - after a pick with several choices the search still filters what the keys walk (Blade's
 *   rebuildOptions() puts every option back under them: Enter picks one the list hides);
 * - the chosen option is scrolled into view as the list opens, and the highlight as the arrows
 *   walk it (Blade's search for the one starts from the button, `this.$el` in a handler the
 *   button runs, and nothing scrolls the other);
 * - a panel's first field takes the focus as the panel opens (the same `this.$el`);
 * - the focus never falls to the page: back on the button when the popup shuts with it, on the
 *   search field when the pointer leaves the option it clicked, on a panel's back button when
 *   the panel has no field (Blade leaves it on what it hides, or blurs it);
 * - a press on the button's icons opens the list (Blade's sit over the button and take the click);
 * - Escape on the button shuts the list only, not the modal around it;
 * - an option's value reaches the app as it was given, whatever picked it (Blade's keys send the
 *   text of its data-value, a click the value itself);
 * - a select inside a panel keeps its options to itself;
 * - the size is the select's, or the config's (Blade's trigger takes the size of any component
 *   around it, a modal's, and never reads `select.size`);
 * - the app's class and attributes reach an option, an action keeps its own `disabled` (Blade's
 *   binding, the select's, takes it off), and a slot's text is escaped once.
 *
 * Kept as Blade: a server draws the placeholder even with a value (the label is the option's,
 * read once the page runs); `label` and `triggerLabel` are not drawn; the search field is named
 * "search"; the list comes back in the popup as it closes from a panel; Home and End do nothing.
 */

type Translate = (key: string) => string;

export type SelectOptionValue = string | number;

export interface SelectSettingsProps {
    name?: string | null;
    placeholder?: string | null;
    searchable?: unknown;
    searchPlaceholder?: string | null;
    multiple?: unknown;
    clearable?: unknown;
    disabled?: unknown;
    invalid?: unknown;
    triggerClass?: string | null;
    size?: string | null;
    maxVisible?: number | string | null;
}

export const SELECT_ROOT_CLASS = 'relative [--popup-round:var(--radius-box)] [--popup-padding:--spacing(1)]';
export const SELECT_INVALID_CLASS = 'dark:border-red-400! dark:shadow-red-400 text-red-400! placeholder:text-red-400!';
export const SELECT_OPEN_CLASS = 'z-50';
export const SELECT_ROW_CLASS = 'flex items-stretch gap-1.5';
export const SELECT_FIELD_CLASS = 'relative flex-1 min-w-0';
export const SELECT_ACTIONS_CLASS = 'flex items-stretch gap-1.5 shrink-0';
export const SELECT_TRIGGER_CLASS =
    'relative grid place-items-center grid-cols-[40px_1fr_26px_35px] [&>[data-slot=icon]+[data-slot=select-control]]:pl-10 [&:has([data-slot=select-control]+[data-slot=icon])>[data-slot=select-control]]:pr-7 [&:has([data-slot=select-control]+[data-slot=icon]+[data-slot=select-clear])>[data-slot=select-control]]:pr-14';
export const SELECT_TRIGGER_DISABLED = '[&_[data-slot=icon]]:opacity-40 [&_[data-slot=icon]]:cursor-auto';
export const SELECT_CONTROL_CLASS =
    'border bg-surface truncate text-fg disabled:text-fg-muted disabled:bg-neutral-50 dark:disabled:bg-neutral-900/60 disabled:shadow-none text-start transition-colors duration-fast ease-standard col-span-4 col-start-1 row-start-1 justify-self-stretch disabled:opacity-50 disabled:cursor-not-allowed flex cursor-pointer overflow-hidden whitespace-nowrap focus:ring-offset-0 focus:outline-none';
export const SELECT_ICON_CLASS = 'col-span-1 col-start-1 row-start-1 h-full w-full text-fg-muted flex items-center justify-center z-10 size-[1.10rem]!';
export const SELECT_ICON_AFTER_CLASS =
    'col-span-1 row-start-1 text-fg-muted [&:has(+[data-slot=select-clear])]:col-start-3 [&:not(:has(+[data-slot=select-clear]))]:col-start-4 size-[1.15rem]!';
export const SELECT_CLEAR_CLASS = 'col-span-1 row-start-1 text-fg-muted hover:text-neutral-700 dark:hover:text-neutral-300 size-[1.15rem]! col-start-4 cursor-pointer transition-colors';
export const SELECT_CLEAR_IDLE = 'opacity-50';
export const SELECT_CHOSEN = 'text-fg';
export const SELECT_UNCHOSEN = 'text-fg-muted';
export const SELECT_VALUE_CLASS = 'nk-select-value truncate block w-full';
export const SELECT_FACES_CLASS = 'nk-select-faces';
export const SELECT_FACE_CLASS = 'nk-select-value';
export const SELECT_REEL_CLASS = 'nk-select-reel';
export const SELECT_CHIP_CLASS = 'nk-select-chip is-current';
export const SELECT_CHIPS_CLASS = 'nk-multi';
export const SELECT_POPUP_CLASS = 'min-w-0! w-[var(--select-popup-w)]!';
export const SELECT_LIST_BOX_CLASS = 'min-w-0';
export const SELECT_SEARCH_ROW_CLASS = 'px-2 mb-1 pb-2 border-b border-separator';
export const SELECT_SEARCH_BOX_CLASS = 'relative [&_input[data-slot=control]]:pr-8';
export const SELECT_SEARCH_CLASS = 'border-0 shadow-none bg-transparent focus:ring-0 focus:border-0';
export const SELECT_SEARCH_CLEAR_CLASS =
    'absolute right-3 top-1/2 -translate-y-1/2 flex items-center justify-center text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300 transition-colors size-5 z-20 pointer-events-auto';
export const SELECT_LIST_CLASS = 'grid grid-cols-[1fr_auto] gap-y-0.5 gap-x-1.5 overflow-y-auto max-h-60 overscroll-contain scroll-py-1';
export const SELECT_EMPTY_CLASS = 'h-16 flex flex-col items-center justify-center gap-1 text-fg-muted';
export const SELECT_EMPTY_ICON_CLASS = 'size-4 opacity-60';
export const SELECT_OPTION_ACTIVE = 'bg-active';
export const SELECT_OPTION_ROW_CLASS = 'flex items-center gap-1.5 min-w-0';
export const SELECT_TICK_CLASS = 'flex items-center justify-center text-white';
export const SELECT_CHECK_PATH = 'M3.5 8.2 6.4 11.1 12.5 4.8';
export const SELECT_PREFIX_CLASS = 'flex items-center shrink-0 text-fg-muted [&_[data-slot=icon]]:size-4';
export const SELECT_OPTION_ICON_CLASS = 'size-4 text-fg-muted shrink-0';
export const SELECT_LABEL_CLASS = 'text-start text-fg truncate min-w-0';
export const SELECT_SUFFIX_CLASS = 'flex items-center gap-1 justify-self-end min-w-0';
export const SELECT_OPTION_ACTION_CLASS =
    'flex items-center justify-center size-6 -my-0.5 rounded-md text-fg-muted hover:text-fg hover:bg-active cursor-pointer transition-colors focus:outline-none focus:bg-active shrink-0';
export const SELECT_ACTION_CLASS =
    'border bg-surface text-fg-muted hover:text-fg hover:bg-hover px-3 flex items-center justify-center gap-1.5 text-sm shrink-0 cursor-pointer transition-colors duration-fast ease-standard disabled:opacity-50 disabled:cursor-not-allowed focus:ring-offset-0 focus:outline-none';
export const SELECT_ACTION_ON = 'bg-hover text-fg';
export const SELECT_ACTION_ICON_CLASS = 'size-[1.10rem]!';
export const SELECT_PANEL_CLASS = 'min-w-0';
export const SELECT_PANEL_HEAD_CLASS = 'flex items-center gap-1.5 px-1 pb-2 mb-1 border-b border-separator';
export const SELECT_BACK_CLASS =
    'flex items-center justify-center size-6 rounded-md text-fg-muted hover:text-fg hover:bg-hover cursor-pointer transition-colors focus:outline-none focus:bg-hover';
export const SELECT_PANEL_BODY_CLASS = 'px-1 pb-1 pt-0.5';
export const selectHeadingClass = (heading: boolean) => cx('text-sm truncate', heading ? 'font-medium text-fg' : 'text-fg-muted');

const enters = (enter: string, enterFrom: string, enterTo: string) => ({ enter, enterFrom, enterTo, leave: '', leaveFrom: '', leaveTo: '' });
/** x-transition:enter on the list, on a panel and on the search's clear button: none has a leave. */
export const SELECT_LIST_MOTION = /*#__PURE__*/ enters('transition ease-enter duration-standard', 'opacity-0 -translate-x-2', 'opacity-100 translate-x-0');
export const SELECT_PANEL_MOTION = /*#__PURE__*/ enters('transition ease-enter duration-standard', 'opacity-0 translate-x-2', 'opacity-100 translate-x-0');
export const SELECT_SEARCH_CLEAR_MOTION = /*#__PURE__*/ enters('transition ease-enter duration-fast', 'opacity-0 scale-75', 'opacity-100 scale-100');

const OPTION_SIZES: Record<string, string> = {
    xs: 'px-2 py-1 text-xs',
    sm: 'px-2 py-1 text-sm',
    lg: 'px-3 py-2 text-base',
    xl: 'px-3.5 py-2.5 text-lg',
};

/** An option's row (option.blade.php), its size the select's. */
export const selectOptionClass = (size: string) =>
    cx(
        'rounded-[calc(var(--popup-round)-var(--popup-padding))] col-span-full grid grid-cols-subgrid items-center focus:bg-active w-full',
        own(OPTION_SIZES, size, 'px-2.5 py-1.5 text-sm'),
        'self-center cursor-pointer hover:bg-hover transition-colors duration-fast ease-standard',
    );

/** An option's box, with several choices: the checkbox's look. */
export function selectBoxClass(config: NeuraKitStyleConfig = {}): string {
    const colors = inputPack.color.checkbox;
    return cx(
        'flex items-center justify-center size-4 shrink-0 border overflow-hidden pointer-events-none transition-all duration-fast ease-standard',
        roundedClass(componentDefault('checkbox', 'rounded', config) as string | null, config),
        colors.border,
        colors.checked,
    );
}

/** A button beside the select (action.blade.php). */
export function selectActionClass(config: NeuraKitStyleConfig = {}): string {
    const colors = inputPack.color.select;
    return cx(
        SELECT_ACTION_CLASS,
        shadowClass(componentDefault('select', 'shadow', config) as string | null, config),
        roundedClass(componentDefault('select', 'rounded', config) as string | null, config),
        colors.border,
        colors.focus,
    );
}

/** PHP's ucfirst(): an ASCII first letter in upper case. */
export const ucfirst = (text: string) => text.replace(/^[a-z]/, (letter) => letter.toUpperCase());

/** The views' @props and @php: the flags, the words and the classes. */
export function selectSettings(props: SelectSettingsProps, config: NeuraKitStyleConfig = {}, t: Translate = (key) => key) {
    const size = String(props.size || componentDefault('select', 'size', config) || 'md');
    const sizes = inputPack.size as Record<string, string>;
    const colors = inputPack.color.select;
    const invalid = phpTruthy(props.invalid);
    const disabled = phpTruthy(props.disabled);

    return {
        name: phpTruthy(props.name) ? String(props.name) : null,
        placeholder: props.placeholder ?? ucfirst(t('select')),
        // The view's own word, in English; its translation when it is given null.
        searchPlaceholder: props.searchPlaceholder === undefined ? 'Search...' : (props.searchPlaceholder ?? ucfirst(t('search'))),
        searchable: phpTruthy(props.searchable),
        multiple: phpTruthy(props.multiple),
        clearable: phpTruthy(props.clearable),
        disabled,
        invalid,
        size,
        maxVisible: Math.max(1, phpInt(props.maxVisible ?? 2)),
        root: cx(SELECT_ROOT_CLASS, invalid && SELECT_INVALID_CLASS),
        trigger: cx(SELECT_TRIGGER_CLASS, disabled && SELECT_TRIGGER_DISABLED),
        control: cx(
            SELECT_CONTROL_CLASS,
            own(sizes, size, sizes.md),
            shadowClass(componentDefault('select', 'shadow', config) as string | null, config),
            roundedClass(componentDefault('select', 'rounded', config) as string | null, config),
            invalid ? colors.invalid : cx(colors.border, colors.focus),
            props.triggerClass,
        ),
        popup: cx(popupModel({}, config).className, SELECT_POPUP_CLASS),
    };
}

export type SelectSettings = ReturnType<typeof selectSettings>;

/** The value the view starts from: a list with several choices, whatever was given. */
export const selectInitial = (value: unknown, multiple: boolean): unknown =>
    multiple ? (Array.isArray(value) ? [...value] : value !== null && value !== undefined ? [value] : []) : (value ?? null);

/** What x-bind writes in a data attribute: nothing for null and false. */
export const dataText = (value: unknown): string | undefined => (value === null || value === undefined || value === false ? undefined : String(value));

/** An x-show's first look, at once (Alpine's); xShow() plays the next ones. */
export function showNow(el: HTMLElement | null, shown: boolean): void {
    if (!el) return;
    if (!shown) el.style.setProperty('display', 'none');
    else if (el.style.length === 1 && el.style.display === 'none') el.removeAttribute('style');
    else el.style.removeProperty('display');
}

/** The value a hidden input holds. */
export const selectPosted = (value: unknown, multiple: boolean): string => (multiple ? (Array.isArray(value) ? value.join(',') : '') : String(value ?? ''));

/* ------------------------------------------------------------------- engine */

/** The value an option was given, kept beside its element (its data-value is text). */
const given = new WeakMap<Element, unknown>();
export function keepOptionValue(el: Element | null, value: unknown): void {
    if (el) given.set(el, value);
}

/** An option as the list holds it: what the script reads off its element. */
export interface SelectRow {
    value: string | undefined;
    label: string | undefined;
    element: HTMLElement;
}

export interface SelectState {
    /** The page runs: until then what is drawn is the view's HTML, the placeholder. */
    ready: boolean;
    value: unknown;
    search: string;
    isTyping: boolean;
    open: boolean;
    activeIndex: number | null;
    activePanel: string | null;
    anchorWidth: number | null;
    options: SelectRow[];
    filtered: SelectRow[];
    chipCount: number;
}

/** Where the select meets the page: the components' elements, a redraw, what the app hears. */
export interface SelectHost {
    root(): HTMLElement | null;
    /** The whole control, its buttons included: what the popup is as wide as. */
    anchor(): HTMLElement | null;
    control(): HTMLElement | null;
    popup(): HTMLElement | null;
    list(): HTMLElement | null;
    searchField(): HTMLInputElement | null;
    /** The label's reel (one choice), the chips' box (several): their insides are drawn here. */
    reel(): HTMLElement | null;
    chips(): HTMLElement | null;
    render(): void;
    /** Alpine's $nextTick: once drawn, and once what appears has started to. */
    afterDraw(fn: () => void): void;
    changed(value: unknown): void;
}

export interface SelectOptions {
    multiple(): boolean;
    searchable(): boolean;
    disabled(): boolean;
    placeholder(): string;
    maxVisible(): number;
}

const text = (value: unknown) => String(value);
/**
 * Two of the app's values, the same: a list by its items, `1` and `'1'` alike (as isSelected()
 * reads them); nothing chosen (null) is not an option whose value is empty.
 */
export const sameSelectValue = (a: unknown, b: unknown): boolean => {
    if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((item, index) => text(item) === text(b[index]));
    if (Array.isArray(a) || Array.isArray(b)) return false;
    return text(a ?? null) === text(b ?? null);
};

const EASE_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';
const EASE_SLIDE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const FOCUSABLE = 'input:not([type=hidden]):not([disabled]), textarea:not([disabled]), select:not([disabled]), button:not([disabled]):not([data-slot=select-panel-back])';

export function createSelect(host: SelectHost, options: SelectOptions, value: unknown) {
    const state: SelectState = {
        ready: false,
        value,
        search: '',
        isTyping: false,
        open: false,
        activeIndex: null,
        activePanel: null,
        anchorWidth: null,
        options: [],
        filtered: [],
        chipCount: 0,
    };
    let alive = false;
    let rollDir = 1;
    // Where the pointer is, and where it rested as the list was scrolled for the keys.
    let at: [number, number] | null = null;
    let rested: [number, number] | null = null;
    let stop: (() => void) | null = null;

    const next = (fn: () => void) => host.afterDraw(() => alive && fn());
    const render = () => alive && host.render();
    const activeElement = () => host.root()?.ownerDocument.activeElement ?? null;
    const inPopup = () => host.popup()?.contains(activeElement()) === true;

    const hasSelection = () => (options.multiple() ? Array.isArray(state.value) && state.value.length > 0 : state.value !== null && state.value !== '' && state.value !== undefined);
    const isSelected = (candidate: unknown) =>
        options.multiple() ? Array.isArray(state.value) && state.value.some((item) => text(item) === text(candidate)) : text(state.value) === text(candidate);
    const indexOf = (candidate: unknown) => places.get(text(candidate)) ?? -1;

    /** The options chosen, in the list's order, then the values no option has, as they are. */
    const selectedItems = (): Array<{ value: string; label: string }> => {
        const values = Array.isArray(state.value) ? state.value.map(text) : [];
        const known = new Set<string>();
        const items: Array<{ value: string; label: string }> = [];
        for (const option of state.options) {
            const key = text(option.value);
            if (!values.includes(key) || known.has(key)) continue;
            known.add(key);
            items.push({ value: key, label: option.label || key });
        }
        for (const key of values) if (!known.has(key)) items.push({ value: key, label: key });

        return items;
    };

    const label = (): string => {
        const placeholder = options.placeholder();
        if (!hasSelection()) return placeholder;
        if (!options.multiple()) return byValue.get(text(state.value))?.label ?? placeholder;
        const names = selectedItems().map((item) => item.label);
        return names.length ? names.join(', ') : placeholder;
    };

    const searching = () => options.searchable() && state.isTyping && state.search.trim() !== '';
    const matches = (option: SelectRow) => {
        const term = state.search.toLowerCase().trim();
        return (option.value ?? '').toLowerCase().includes(term) || (option.label ?? '').toLowerCase().includes(term);
    };
    /** The options by value, and where each stands in the list the search leaves (the first of a value). */
    const byValue = new Map<string, SelectRow>();
    const places = new Map<string, number>();
    const filter = () => {
        state.filtered = state.search.trim() === '' ? state.options : state.options.filter(matches);
        places.clear();
        state.filtered.forEach((option, index) => places.has(text(option.value)) || places.set(text(option.value), index));
    };

    /* What is drawn in the reel and the chips' box, by hand, as the view's script draws it. */

    const span = (className: string, content = '') => {
        const el = document.createElement('span');
        el.className = className;
        if (content) el.textContent = content;
        return el;
    };

    const syncLabel = (animate: boolean) => {
        const reel = host.reel();
        if (!reel) return;
        const wanted = label();
        const chips = Array.from(reel.querySelectorAll('.nk-select-chip'));
        const current = chips.find((chip) => chip.classList.contains('is-current')) ?? chips[0] ?? null;
        for (const chip of chips) if (chip !== current) chip.remove();
        if (current && current.textContent === wanted) return;
        if (!animate || !current) {
            reel.replaceChildren(span('nk-select-chip is-current', wanted));
            return;
        }

        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const dir = rollDir || 1;
        const incoming = span('nk-select-chip is-current', wanted);
        current.classList.remove('is-current');
        reel.append(incoming);
        const timing = { duration: reduced ? 120 : 220, easing: EASE_OUT };
        const distance = reduced ? 0 : 12;
        const blur = reduced ? 'blur(0px)' : 'blur(4px)';
        const leave = () => current.remove();
        current
            .animate(
                [
                    { transform: 'translateY(0px)', opacity: 1, filter: 'blur(0px)' },
                    { transform: 'translateY(' + -dir * distance + 'px)', opacity: 0, filter: blur },
                ],
                { ...timing, fill: 'forwards' },
            )
            .finished.then(leave)
            .catch(leave);
        incoming.animate(
            [
                { transform: 'translateY(' + dir * distance + 'px)', opacity: 0, filter: blur },
                { transform: 'translateY(0px)', opacity: 1, filter: 'blur(0px)' },
            ],
            { ...timing, fill: 'both' },
        );
    };

    const makeChip = (item: { value: string; label: string }) => {
        const slot = span('nk-multi-slot');
        slot.dataset.value = item.value;
        const chip = span('nk-multi-chip');
        chip.append(span('nk-multi-label', item.label));
        slot.append(chip);
        return slot;
    };

    const makeOverflow = (content: string) => {
        const slot = span('nk-multi-slot nk-multi-more');
        const chip = span('nk-multi-chip');
        const count = span('nk-multi-count');
        count.append(span('is-current', content));
        chip.append(count);
        slot.append(chip);
        return slot;
    };

    /** A chip's width, on a copy laid out off the page. */
    const chipWidth = (chip: Element) => {
        const probe = chip.cloneNode(true) as HTMLElement;
        Object.assign(probe.style, { position: 'absolute', left: '-9999px', top: '0', visibility: 'hidden', width: 'max-content', maxWidth: '9rem' });
        (host.control() ?? document.body).append(probe);
        const width = Math.ceil(probe.getBoundingClientRect().width);
        probe.remove();
        return Math.max(width, 1);
    };

    const chipOf = (slot: Element) => slot.querySelector<HTMLElement>('.nk-multi-chip')!;

    const presentChip = (slot: HTMLElement, live: boolean) => {
        const chip = chipOf(slot);
        const target = chipWidth(chip) + 'px';
        slot.style.width = target;
        if (!live) return;
        slot.animate([{ width: '0px' }, { width: target }], { duration: 420, easing: EASE_SLIDE, fill: 'both' });
        chip.animate(
            [
                { opacity: 0, transform: 'scale(0.9)', filter: 'blur(4px)' },
                { opacity: 1, transform: 'none', filter: 'blur(0px)' },
            ],
            { duration: 220, easing: EASE_OUT, fill: 'both' },
        );
    };

    const dismissChip = (slot: HTMLElement, live: boolean) => {
        if (slot.dataset.leaving) return;
        slot.dataset.leaving = '1';
        if (!live) {
            slot.remove();
            return;
        }
        const chip = chipOf(slot);
        const from = slot.getBoundingClientRect().width || chipWidth(chip);
        chip.animate(
            [
                { opacity: 1, transform: 'none', filter: 'blur(0px)' },
                { opacity: 0, transform: 'scale(0.9)', filter: 'blur(4px)' },
            ],
            { duration: 180, easing: EASE_SLIDE, fill: 'forwards' },
        );
        const leave = () => slot.remove();
        slot.animate(
            [
                { width: from + 'px', marginLeft: getComputedStyle(slot).marginLeft },
                { width: '0px', marginLeft: '0px' },
            ],
            { duration: 320, easing: EASE_SLIDE, fill: 'forwards' },
        )
            .finished.then(leave)
            .catch(leave);
    };

    const rollCount = (reel: Element, content: string, dir: number, live: boolean) => {
        const current = reel.querySelector('.is-current');
        if (current && current.textContent === content) return;
        const incoming = span('is-current', content);
        if (!live || !current) {
            reel.replaceChildren(incoming);
            return;
        }
        current.classList.remove('is-current');
        reel.append(incoming);
        const distance = 10;
        const timing = { duration: 220, easing: EASE_OUT };
        const leave = () => current.remove();
        current
            .animate(
                [
                    { transform: 'translateY(0px)', opacity: 1, filter: 'blur(0px)' },
                    { transform: 'translateY(' + -dir * distance + 'px)', opacity: 0, filter: 'blur(3px)' },
                ],
                { ...timing, fill: 'forwards' },
            )
            .finished.then(leave)
            .catch(leave);
        incoming.animate(
            [
                { transform: 'translateY(' + dir * distance + 'px)', opacity: 0, filter: 'blur(3px)' },
                { transform: 'translateY(0px)', opacity: 1, filter: 'blur(0px)' },
            ],
            { ...timing, fill: 'both' },
        );
    };

    const syncOverflow = (box: HTMLElement, count: number, live: boolean) => {
        let slot = box.querySelector<HTMLElement>('.nk-multi-more');
        if (count <= 0) {
            if (slot) dismissChip(slot, live);
            return;
        }
        const content = '+' + count;
        if (!slot || slot.dataset.leaving) {
            slot?.remove();
            slot = makeOverflow(content);
            box.append(slot);
            presentChip(slot, live);
            return;
        }
        const current = slot.querySelector('.is-current');
        const before = Number(String(current?.textContent || '0').replace('+', '')) || 0;
        if (current && current.textContent === content) return;
        rollCount(slot.querySelector('.nk-multi-count')!, content, count >= before ? 1 : -1, live);
        const width = chipWidth(chipOf(slot)) + 'px';
        if (live) slot.animate([{ width: (slot.getBoundingClientRect().width || 0) + 'px' }, { width }], { duration: 280, easing: EASE_SLIDE, fill: 'both' });
        slot.style.width = width;
    };

    const slotsOf = (box: Element) => Array.from(box.querySelectorAll<HTMLElement>('.nk-multi-slot:not(.nk-multi-more)'));

    const paintChips = (live: boolean) => {
        const box = host.chips();
        if (!box) return;
        const items = selectedItems();
        const visible = items.slice(0, options.maxVisible());
        const keep = new Set(visible.map((item) => item.value));
        for (const slot of slotsOf(box)) if (!keep.has(slot.dataset.value!)) dismissChip(slot, live);
        for (const item of visible) {
            let slot = slotsOf(box).find((node) => node.dataset.value === item.value) ?? null;
            if (slot?.dataset.leaving) {
                slot.remove();
                slot = null;
            }
            if (!slot) {
                slot = makeChip(item);
                box.insertBefore(slot, box.querySelector('.nk-multi-more'));
                presentChip(slot, live);
                continue;
            }
            const name = slot.querySelector('.nk-multi-label');
            if (name && name.textContent !== item.label) name.textContent = item.label;
            box.insertBefore(slot, box.querySelector('.nk-multi-more'));
        }
        syncOverflow(box, Math.max(0, items.length - visible.length), live);
    };

    const countChips = (count: number) => {
        if (state.chipCount === count) return;
        state.chipCount = count;
        render();
    };

    const syncChips = (animate: boolean) => {
        if (!host.chips()) return;
        if (selectedItems().length) countChips(selectedItems().length);
        next(() => {
            const box = host.chips();
            if (!box) return;
            paintChips(animate);
            if (selectedItems().length) return;
            const slots = Array.from(box.querySelectorAll('.nk-multi-slot'));
            if (!animate || !slots.length) {
                box.replaceChildren();
                countChips(0);
                return;
            }
            const gone = slots.map((slot) => slot.getAnimations()[0]?.finished.catch(() => {}) ?? Promise.resolve());
            void Promise.all(gone).then(() => {
                if (alive && !selectedItems().length) countChips(0);
            });
        });
    };

    const syncValue = (animate: boolean) => (options.multiple() ? syncChips(animate) : syncLabel(animate));

    /** The options as the list holds them now; `true` when they are not what they were. */
    const read = (): boolean => {
        const list = host.list();
        const before = state.options;
        state.options = Array.from(list?.querySelectorAll<HTMLElement>('[data-slot=option]:not([hidden])') ?? [])
            // Those of a select inside one of them are its own.
            .filter((element) => element.closest('[role=listbox]') === list)
            .map((element) => ({ value: element.dataset.value, label: element.dataset.label, element }));
        byValue.clear();
        for (const option of state.options) if (!byValue.has(text(option.value))) byValue.set(text(option.value), option);
        filter();
        return before.length !== state.options.length || state.options.some((option, index) => option.element !== before[index].element || option.value !== before[index].value || option.label !== before[index].label);
    };

    /** rebuildOptions(): the options again (the search kept), then the label or the chips. */
    const rebuild = () => {
        if (read()) render();
        syncValue(true);
    };

    /** Which way the label rolls: down the list, or up. */
    const direction = (before: unknown, after: unknown) => {
        if (options.multiple()) return (Array.isArray(after) ? after.length : 0) >= (Array.isArray(before) ? before.length : 0) ? 1 : -1;
        if (before === null || before === undefined || before === '') return 1;
        if (after === null || after === undefined || after === '') return -1;
        const at = (candidate: unknown) => state.options.findIndex((option) => text(option.value) === text(candidate));
        const [from, to] = [at(before), at(after)];
        return from < 0 || to < 0 || from === to || to > from ? 1 : -1;
    };

    const setValue = (after: unknown) => {
        rollDir = direction(state.value, after);
        state.value = after;
        render();
        next(rebuild);
    };

    const commit = (after: unknown) => {
        if (sameSelectValue(state.value, after)) return;
        setValue(after);
        host.changed(Array.isArray(after) ? [...after] : after);
    };

    const measure = () => {
        state.anchorWidth = host.anchor()?.offsetWidth ?? null;
    };

    const focus = (el: HTMLElement | null | undefined) => el?.focus({ preventScroll: true });

    /** The popup about to go: the focus it holds goes back to the button. */
    const shut = () => {
        if (state.open && inPopup()) focus(host.control());
        state.open = false;
        state.activePanel = null;
        state.search = '';
        state.isTyping = false;
        filter();
    };

    const close = () => {
        shut();
        state.activeIndex = null;
        render();
    };

    /** The value an option was given: the text of its data-value where nothing kept it. */
    const valueOf = (option: SelectRow) => (given.has(option.element) ? given.get(option.element) : option.value);

    const select = (picked: unknown) => {
        if (!options.multiple()) {
            shut();
            render();
            commit(picked ?? null);
            return;
        }
        const current = Array.isArray(state.value) ? state.value : [];
        const index = current.findIndex((item) => text(item) === text(picked));
        commit(index === -1 ? [...current, picked] : current.filter((_, at) => at !== index));
    };

    /**
     * An option brought into view. What comes under a pointer that did not move is not hovered:
     * the browser says it is, and the highlight would jump there.
     */
    const show = (option: SelectRow | undefined) => {
        if (!option) return;
        rested = at;
        option.element.scrollIntoView({ block: 'nearest' });
    };
    const showChosen = () => show(state.options.find((option) => isSelected(option.value)));
    const showActive = () => next(() => show(state.filtered[state.activeIndex ?? -1]));

    const api = {
        state,
        get label() {
            return label();
        },
        /** Something is chosen, as the page shows it. */
        get chosen() {
            return state.ready && hasSelection();
        },
        get hasSearch() {
            return state.search.trim().length > 0;
        },
        /** The search found nothing. */
        get empty() {
            return options.searchable() && state.isTyping && state.filtered.length === 0;
        },
        posted: () => selectPosted(state.value, options.multiple()),
        attach() {
            alive = true;
            // A click anywhere else shuts it; one in the control but out of the popup too
            // (x-on:click.away on the popup), unless its own handler kept it from the page.
            const outside = (event: MouseEvent) => {
                const target = event.target as Node | null;
                if (state.open && target && !host.root()?.contains(target)) close();
            };
            const beside = (event: MouseEvent) => {
                const target = event.target as Node | null;
                const popup = host.popup();
                if (!state.open || !target || !popup || popup.contains(target) || !target.isConnected) return;
                if (popup.style.display === 'none' || (popup.offsetWidth < 1 && popup.offsetHeight < 1)) return;
                close();
            };
            const resize = () => {
                if (!state.open) return;
                measure();
                render();
            };
            document.addEventListener('click', outside, true);
            document.addEventListener('click', beside);
            window.addEventListener('resize', resize);
            const isOption = (node: Node) => node.nodeType === 1 && (node as Element).getAttribute('data-slot') === 'option';
            const observer = new MutationObserver((mutations) => {
                if (!alive) return;
                if (mutations.some((mutation) => (mutation.type === 'attributes' ? isOption(mutation.target) : [...mutation.addedNodes, ...mutation.removedNodes].some(isOption)))) rebuild();
            });
            // Only the browser's own events say where the pointer is.
            const follow = (event: MouseEvent) => {
                if (event.isTrusted) at = [event.clientX, event.clientY];
            };
            const turned = () => (rested = null);
            const root = host.root();
            for (const name of ['mousemove', 'mouseover', 'click'] as const) root?.addEventListener(name, follow, true);
            root?.addEventListener('wheel', turned, { passive: true });
            const list = host.list();
            if (list) observer.observe(list, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-value', 'data-label', 'hidden'] });
            stop = () => {
                document.removeEventListener('click', outside, true);
                document.removeEventListener('click', beside);
                window.removeEventListener('resize', resize);
                for (const name of ['mousemove', 'mouseover', 'click'] as const) root?.removeEventListener(name, follow, true);
                root?.removeEventListener('wheel', turned);
                observer.disconnect();
            };
            read();
            state.ready = true;
            render();
            syncValue(false);
        },
        destroy() {
            alive = false;
            stop?.();
            stop = null;
        },
        /** The app's value, when it is not what the select holds. */
        setValue(after: unknown) {
            const wanted = selectInitial(after, options.multiple());
            if (sameSelectValue(state.value, wanted)) {
                state.value = wanted;
                return;
            }
            setValue(wanted);
        },
        /** Another placeholder, count of chips or kind of choice: what is drawn follows, at once. */
        refresh() {
            if (!alive) return;
            state.value = selectInitial(state.value, options.multiple());
            read();
            render();
            next(() => syncValue(false));
        },
        /** `disabled` from now on: the list shuts. */
        lock() {
            if (state.open) close();
        },
        /** An option, as its row shows it. */
        row(candidate: unknown) {
            const index = indexOf(candidate ?? undefined);
            return {
                index,
                shown: !searching() || index >= 0,
                selected: isSelected(candidate ?? null),
                active: state.activeIndex !== null && index === state.activeIndex,
            };
        },
        select(picked: unknown) {
            if (alive) select(picked);
        },
        toggle() {
            if (!alive || options.disabled()) return;
            if (state.open) {
                close();
                return;
            }
            state.open = true;
            measure();
            if (!hasSelection() && options.searchable()) state.activeIndex = 0;
            render();
            next(() => {
                if (options.searchable()) focus(host.searchField());
                // The keys start from what is chosen.
                if (!options.multiple() && hasSelection()) {
                    const index = indexOf(state.value);
                    if (index >= 0 && index !== state.activeIndex) {
                        state.activeIndex = index;
                        render();
                    }
                }
                showChosen();
            });
        },
        close,
        /** A press on what sits over the button, its icons: as on the button. */
        press(target: Element) {
            if (!alive || options.disabled() || host.control()?.contains(target) || !target.closest('[data-slot=icon]')) return;
            focus(host.control());
            api.toggle();
        },
        /** The trash: nothing chosen, the list shut. */
        clear() {
            if (!alive || options.disabled()) return;
            if (state.open) {
                close();
                focus(host.control());
            }
            commit(options.multiple() ? [] : null);
        },
        openPanel(name: string) {
            if (!alive || options.disabled()) return;
            const held = inPopup();
            Object.assign(state, { open: true, activePanel: name, search: '', isTyping: false, activeIndex: null });
            measure();
            filter();
            render();
            next(() => {
                const panel = Array.from(host.popup()?.querySelectorAll<HTMLElement>('[data-slot=select-panel]') ?? []).find((el) => el.dataset.panel === name);
                const field = panel?.querySelector<HTMLElement>(FOCUSABLE);
                if (field) focus(field);
                // What had the focus is in the list, which just went.
                else if (held) focus(panel?.querySelector<HTMLElement>('[data-slot=select-panel-back]') ?? host.control());
            });
        },
        /** A button's panel: its press opens it, or shuts the popup that shows it. */
        togglePanel(name: string) {
            if (state.open && state.activePanel === name) close();
            else api.openPanel(name);
        },
        backPanel() {
            const held = inPopup();
            state.activePanel = null;
            render();
            next(() => {
                if (options.searchable()) focus(host.searchField());
                else if (held) focus(host.control());
                showChosen();
            });
        },
        /** Escape, wherever it was pressed in the select; false when there was nothing to shut. */
        escape(): boolean {
            if (!state.open) return false;
            if (state.activePanel !== null) api.backPanel();
            else close();
            return true;
        },
        /** Escape in the search field: its text first. */
        escapeSearch() {
            if (api.hasSearch) api.clearSearch();
            else close();
        },
        search(typed: string) {
            state.search = typed;
            state.isTyping = true;
            filter();
            render();
        },
        clearSearch() {
            state.search = '';
            state.isTyping = false;
            filter();
            render();
            host.searchField()?.focus();
        },
        /** The arrows and Enter, from the button or the search field, the list open. */
        keydown(key: string) {
            const last = state.filtered.length - 1;
            if (key === 'ArrowDown') state.activeIndex = state.activeIndex === null || state.activeIndex >= last ? 0 : state.activeIndex + 1;
            else if (key === 'ArrowUp') state.activeIndex = state.activeIndex === null || state.activeIndex <= 0 ? last : state.activeIndex - 1;
            else if (key === 'Enter' && state.activeIndex !== null) {
                const option = state.filtered[state.activeIndex];
                if (option) select(valueOf(option));
                return;
            } else return;
            render();
            showActive();
        },
        /** The same on the button, which opens the list first; true when the key was for it. */
        controlKey(key: string): boolean {
            if (key !== 'ArrowDown' && key !== 'ArrowUp' && key !== 'Enter') return false;
            if (!state.open) api.toggle();
            else if (key === 'Enter' && state.activeIndex === null) close();
            else api.keydown(key);
            return true;
        },
        /** The arrows and Enter in the list, the focus on an option (or on a button of its row). */
        listKey(key: string, target: HTMLElement): boolean {
            if (key === 'Enter') {
                const option = state.options.find((one) => one.element === target);
                if (!option) return false;
                select(valueOf(option));
                return true;
            }
            if (key !== 'ArrowDown' && key !== 'ArrowUp') return false;
            const step = key === 'ArrowDown' ? 1 : -1;
            const rows = state.options.filter((option) => option.element.offsetParent !== null);
            if (!rows.length) return true;
            const index = rows.findIndex((option) => option.element === target.closest('[data-slot=option]'));
            const to = index === -1 ? (step > 0 ? rows[0] : rows[rows.length - 1]) : rows[(index + step + rows.length) % rows.length];
            focus(to.element);
            show(to);
            state.activeIndex = indexOf(to.value);
            render();
            return true;
        },
        /** The pointer over an option: highlighted, and without a search field focused. */
        hover(candidate: unknown, el: HTMLElement, event: MouseEvent) {
            if (rested && event.isTrusted && event.clientX === rested[0] && event.clientY === rested[1]) return;
            rested = null;
            if (!options.searchable()) setTimeout(() => alive && state.open && el.focus());
            const index = indexOf(candidate ?? undefined);
            if (index === state.activeIndex) return;
            state.activeIndex = index;
            render();
        },
        /** The pointer gone from an option it had clicked: the search field takes the focus back. */
        leave(el: HTMLElement) {
            if (options.searchable() && activeElement() === el) focus(host.searchField());
        },
    };

    return api;
}

export type SelectEngine = ReturnType<typeof createSelect>;
