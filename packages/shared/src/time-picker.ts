import { componentDefault, roundedClass, selectionClasses, shadowClass, timePickerSize, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { listenOutside } from './phone-input';
import { cx, phpInt, phpTruthy } from './utils';

/**
 * <neura::time-picker> and <neura::time-picker.columns>
 * (packages/laravel/resources/views/neura/time-picker/index.blade.php and columns.blade.php): what the views
 * work out in PHP, and their inline Alpine, step for step, outside Alpine. The columns are an
 * hour list, a minute list and, on a 12-hour clock, AM / PM, that pick a 24-hour HH:mm; the
 * picker holds a time, a From – To range, or several of either, each a read-only field that
 * opens the columns under it.
 *
 * Departures from Blade, each a fault of the views:
 * - a slot added and not given a time yet is not sent (Blade sends it, '' or a slot of nulls,
 *   when another row is removed meanwhile, then drops the row when it closes and never sends
 *   again: the app keeps a time the picker no longer shows), nor posted with the form;
 * - a range's start can't be picked past its end while it has no start (Blade's From column
 *   offers every hour: 19:00 – 18:00);
 * - the app's class reaches the picker (the view drops it);
 * - Escape in the panel puts the focus back on the row's field, or on Add when a slot just
 *   added goes (Blade hides or removes what has it, and the focus falls to the page).
 */

type Translate = (key: string, params?: Readonly<Record<string, string | number>>, otherwise?: string) => string;

/** A range's slot: its start and end, and whatever else the app keeps on it (a weekday, an id). */
export type TimeSlot = { start?: string | null; end?: string | null; [key: string]: unknown };
/** '09:00'; { start, end }; ['08:00', '20:00']; or [{ start, end }, …]. */
export type TimePickerValue = string | null | TimeSlot | Array<string | TimeSlot>;
export type TimeKind = 'hour' | 'minute' | 'period';
export interface TimeBounds {
    min: string | null;
    max: string | null;
}
export interface TimeOption {
    value: number;
    label: string;
    selected: boolean;
    disabled: boolean;
    tabindex: number;
}

const STEPS = [1, 5, 10, 15, 30];

/** in_array((int) $hourCycle, [12, 24], true) ? (int) $hourCycle : null */
export function hourCycleProp(value: unknown): 12 | 24 | null {
    const cycle = phpInt(value);

    return cycle === 12 || cycle === 24 ? cycle : null;
}

/** in_array((int) $minuteStep, [1, 5, 10, 15, 30], true) ? (int) $minuteStep : 5 */
export function minuteStepProp(value: unknown): number {
    const step = phpInt(value);

    return STEPS.includes(step) ? step : 5;
}

/** No cycle given: the locale's (12 hours with AM / PM in en-US, 24 in fr), as both inits work it out. */
export function resolveHourCycle(locale: string, cycle: 12 | 24 | null): 12 | 24 {
    if (cycle) return cycle;
    const resolved = new Intl.DateTimeFormat(locale, { hour: 'numeric' }).resolvedOptions().hourCycle;

    return resolved === 'h11' || resolved === 'h12' ? 12 : 24;
}

/** The columns' AM and PM, in the locale's words. */
export function dayPeriods(locale: string): [string, string] {
    const period = new Intl.DateTimeFormat(locale, { hour: 'numeric', hourCycle: 'h12' });

    return [1, 13].map((hour) => period.formatToParts(new Date(2000, 0, 1, hour)).find((part) => part.type === 'dayPeriod')?.value ?? (hour < 12 ? 'AM' : 'PM')) as [string, string];
}

const pad = (value: number) => String(value).padStart(2, '0');

/** The picker's clock(): HH:mm out of 9:00, 09:00 or 09:00:00. */
export function clockOf(value: unknown): string {
    const match = /^(\d{1,2}):(\d{2})/.exec(String(value ?? ''));

    return match ? match[1].padStart(2, '0') + ':' + match[2] : '';
}

/** The picker's toMinutes(): HH:mm only. */
export function pickerMinutes(value: string | null | undefined): number | null {
    const match = /^(\d{2}):(\d{2})$/.exec(value || '');

    return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/** The columns' toMinutes(): H:mm or HH:mm, anything after. */
export function columnMinutes(value: string | null | undefined): number | null {
    const match = /^(\d{1,2}):(\d{2})/.exec(value || '');

    return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

export function fromMinutes(total: number): string {
    return String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
}

/** A time as the field and the columns' head write it, in the locale and the cycle. */
export function formatMinutes(total: number | null, locale: string, cycle: 12 | 24): string {
    if (total === null) return '';

    return new Date(2000, 0, 1, Math.floor(total / 60), total % 60).toLocaleTimeString(locale, {
        hour: cycle === 12 ? 'numeric' : '2-digit',
        minute: '2-digit',
        hourCycle: cycle === 12 ? 'h12' : 'h23',
    });
}

/* ------------------------------------------------------------------ columns */

/** The columns' view: its @props and @php. */
export interface TimeColumnsProps {
    hourCycle?: number | string | null;
    minuteStep?: number | string | null;
    locale?: string;
    label?: string | null;
    size?: string | null;
}

export const TIME_COLUMNS_ROOT_CLASS = 'flex min-h-0 grow basis-0 flex-col max-sm:h-64 max-sm:basis-auto';
export const TIME_COLUMNS_HEAD_CLASS = 'flex h-8 shrink-0 items-center justify-center gap-1.5 text-sm font-medium text-fg';
export const TIME_COLUMNS_LABEL_CLASS = 'font-normal text-fg-muted';
export const TIME_COLUMNS_ICON_CLASS = 'size-4 text-fg-muted';
export const TIME_COLUMNS_SHOWN_CLASS = 'tabular-nums';
export const TIME_COLUMNS_LISTS_CLASS = 'mt-3 flex min-h-0 grow basis-0 justify-center gap-1';
export const TIME_OPTION_DISABLED = 'text-fg-disabled opacity-50';
export const TIME_OPTION_IDLE = 'text-fg hover:bg-hover';

export function timeColumnsSettings(props: TimeColumnsProps, config: NeuraKitStyleConfig = {}, t: Translate = (key, _params, otherwise) => otherwise ?? key) {
    const [selectedBg, selectedText] = selectionClasses();
    const sizes = timePickerSize(props.size ?? null, config);
    const label = phpTruthy(props.label) ? String(props.label) : null;

    return {
        cycle: hourCycleProp(props.hourCycle),
        step: minuteStepProp(props.minuteStep ?? 5),
        locale: props.locale ?? 'en',
        label,
        labels: {
            time: label ?? t('timePickerTime', undefined, 'Time'),
            hour: t('timePickerHour', undefined, 'Hour'),
            minute: t('timePickerMinute', undefined, 'Minute'),
            period: t('timePickerPeriod', undefined, 'AM or PM'),
        },
        column: 'relative flex flex-col gap-1 overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ' + sizes.column,
        option: 'inline-flex w-full shrink-0 cursor-pointer items-center justify-center rounded-md tabular-nums transition-colors duration-fast ease-standard focus-visible:ring-2 focus-visible:ring-edge-focus focus-visible:outline-none disabled:pointer-events-none ' + sizes.option,
        selected: selectedBg + ' ' + selectedText,
    };
}

/** An option's class: the view's, then what x-bind:class adds for its state. */
export function timeOptionClass(base: string, selected: string, option: TimeOption): string {
    return cx(base, option.selected ? selected : option.disabled ? TIME_OPTION_DISABLED : TIME_OPTION_IDLE);
}

/** The columns' getters for a time: the hour, the minute, the head's text and the three lists. */
export function timeColumnsModel(time: string, bounds: TimeBounds | null | undefined, cycle: 12 | 24, step: number, locale: string, periods: [string, string]) {
    const total = columnMinutes(time);
    const hour = total === null ? null : Math.floor(total / 60);
    const minute = total === null ? null : total % 60;
    const min = columnMinutes(bounds?.min);
    const max = columnMinutes(bounds?.max);
    // Whether any minute from `from` to `to` (minutes since midnight) is inside the bounds.
    const reachable = (from: number, to: number) => (min === null || to >= min) && (max === null || from <= max);
    // The one option of a column that takes Tab: the selected one, else the first enabled.
    const anchor = (options: Omit<TimeOption, 'tabindex'>[]): TimeOption[] => {
        const target = options.find((option) => option.selected) ?? options.find((option) => !option.disabled);
        return options.map((option) => ({ ...option, tabindex: option === target ? 0 : -1 }));
    };

    const offset = cycle === 12 && (hour ?? 0) >= 12 ? 12 : 0;
    const hours = Array.from({ length: cycle === 12 ? 12 : 24 }, (_, index) => index + offset);
    const minutes: number[] = [];
    for (let value = 0; value < 60; value += step) minutes.push(value);
    // A value off the step (14:37 with a 5 minute step) stays listed and selected.
    if (minute !== null && !minutes.includes(minute)) {
        minutes.push(minute);
        minutes.sort((a, b) => a - b);
    }

    return {
        hour,
        minute,
        shown: formatMinutes(total, locale, cycle),
        hours: anchor(hours.map((value) => ({ value, label: cycle === 12 ? String(value % 12 || 12) : pad(value), selected: hour === value, disabled: !reachable(value * 60, value * 60 + 59) }))),
        minutes: anchor(minutes.map((value) => ({ value, label: pad(value), selected: minute === value, disabled: hour !== null && !reachable(hour * 60 + value, hour * 60 + value) }))),
        periods: anchor([0, 12].map((value, index) => ({ value, label: periods[index], selected: hour !== null && hour >= 12 === (value === 12), disabled: !reachable(value * 60, value * 60 + 719) }))),
    };
}

/** pick(): the time a click on an option makes, kept inside the bounds. No hour yet: the current one. */
export function pickTime(kind: TimeKind, value: number, time: string, bounds: TimeBounds | null | undefined, now: () => number = () => new Date().getHours()): string {
    const total = columnMinutes(time);
    let hour = total === null ? null : Math.floor(total / 60);
    let minute = total === null ? null : total % 60;

    if (kind === 'hour') hour = value;
    if (kind === 'minute') minute = value;
    if (kind === 'period') hour = hour === null ? value : (hour % 12) + value;

    if (hour === null) hour = now();
    if (minute === null) minute = 0;

    let next = hour * 60 + minute;
    const min = columnMinutes(bounds?.min);
    const max = columnMinutes(bounds?.max);
    if (min !== null && next < min) next = min;
    if (max !== null && next > max) next = max;

    return pad(Math.floor(next / 60)) + ':' + pad(next % 60);
}

export const TIME_KEYS = ['ArrowDown', 'ArrowUp', 'Home', 'End'];

/** onKey(): the option an arrow, Home or End moves to among the enabled ones (null: none). */
export function timeKeyTarget(key: string, options: TimeOption[]): number | null {
    const enabled = options.filter((option) => !option.disabled);
    if (enabled.length === 0) return null;

    const current = enabled.findIndex((option) => option.selected);
    let next = 0;
    if (key === 'End') next = enabled.length - 1;
    else if (key !== 'Home' && current !== -1) next = Math.min(enabled.length - 1, Math.max(0, current + (key === 'ArrowDown' ? 1 : -1)));

    return enabled[next].value;
}

export interface TimeColumnsHost {
    root(): HTMLElement | null;
    render(): void;
    /** `time-selected`: every pick, the same time again included. */
    selected(time: string): void;
    /** What x-modelable sends: a pick that changes the time. */
    changed?(time: string): void;
}

export interface TimeColumnsOptions {
    cycle: () => 12 | 24 | null;
    step: () => number;
    locale: () => string;
    bounds: () => TimeBounds | null | undefined;
    disabled: () => boolean;
    /** The hour a minute picked first takes (the view's `new Date().getHours()`). */
    now?: () => number;
}

/**
 * The columns' script: the time and what it lists, the picks, the keys, and the selection
 * brought into view when the time comes from outside or the lists get a size.
 */
export function createTimeColumns(host: TimeColumnsHost, options: TimeColumnsOptions, time = '') {
    const state = { time, cycle: options.cycle() ?? 24, periods: ['AM', 'PM'] as [string, string] };
    let observer: ResizeObserver | null = null;
    let timers: Array<ReturnType<typeof setTimeout>> = [];
    let pending: (() => void) | null = null;
    let alive = false;

    /** Each column's selection, centred in it. */
    const reveal = () => {
        const root = host.root();
        if (!root) return;
        for (const column of root.querySelectorAll<HTMLElement>('[role=listbox]')) {
            const selected = column.querySelector<HTMLElement>('[aria-selected=true]');
            if (!column.clientHeight || !selected) continue;

            column.scrollTop = selected.offsetTop - (column.clientHeight - selected.offsetHeight) / 2;
        }
    };

    // A $nextTick: once the components have drawn what changed, or a microtask on when nothing did.
    const flush = () => {
        const run = pending;
        pending = null;
        run?.();
    };

    const clock = () => {
        state.cycle = resolveHourCycle(options.locale(), options.cycle());
        state.periods = dayPeriods(options.locale());
    };

    const model = () => timeColumnsModel(state.time, options.bounds(), state.cycle, options.step(), options.locale(), state.periods);

    const api = {
        state,
        model,
        attach() {
            alive = true;
            clock();
            const root = host.root();
            // The column opens hidden, so it is centred once it has a size.
            if (root && typeof ResizeObserver !== 'undefined') {
                observer = new ResizeObserver(() => reveal());
                observer.observe(root);
            }
            host.render();
        },
        destroy() {
            alive = false;
            observer?.disconnect();
            observer = null;
            timers.forEach(clearTimeout);
            timers = [];
            pending = null;
        },
        /** Another cycle or language: the lists are made again, the time brought into view in them. */
        refresh() {
            if (!alive) return;
            clock();
            timers.push(setTimeout(() => reveal()));
            host.render();
        },
        /**
         * The time from outside (the picker's row, or the app's x-model): its selection is
         * brought into view; a pick made here leaves the lists where they are.
         */
        setTime(next: string) {
            if (next === state.time) return;
            state.time = next;
            // setTimeout rather than $nextTick: Alpine holds next ticks while the popup's transition runs.
            if (alive) timers.push(setTimeout(() => reveal()));
            host.render();
        },
        pick(kind: TimeKind, value: number) {
            if (options.disabled()) return;
            const next = pickTime(kind, value, state.time, options.bounds(), options.now);
            if (next !== state.time) {
                state.time = next;
                host.render();
                host.changed?.(next);
            }
            host.selected(next);
        },
        /** onKey(): on a column (the list the keys walk: React's event names its root as currentTarget). */
        keydown(event: KeyboardEvent, kind: TimeKind, column: HTMLElement = event.currentTarget as HTMLElement) {
            if (!TIME_KEYS.includes(event.key)) return;
            event.preventDefault();

            const lists = model();
            const value = timeKeyTarget(event.key, kind === 'hour' ? lists.hours : kind === 'minute' ? lists.minutes : lists.periods);
            if (value === null) return;

            api.pick(kind, value);
            // The option picked, by its place in the list: drawn or not yet (React 18 under act()
            // draws after this microtask), it is the same element.
            const after = model();
            const index = (kind === 'hour' ? after.hours : kind === 'minute' ? after.minutes : after.periods).findIndex((option) => option.selected);
            pending = () => {
                const selected = column.children[index] as HTMLElement | undefined;
                selected?.focus({ preventScroll: true });
                selected?.scrollIntoView({ block: 'nearest' });
            };
            queueMicrotask(flush);
        },
        /** After each draw: the $nextTick asked for, if any. */
        rendered: flush,
        reveal,
    };

    return api;
}

export type TimeColumnsEngine = ReturnType<typeof createTimeColumns>;

/* ------------------------------------------------------------------- picker */

/** The picker's view: its @props. */
export interface TimePickerSettingsProps {
    name?: string | null;
    placeholder?: string | null;
    disabled?: boolean;
    locale?: string;
    hourCycle?: number | string | null;
    minuteStep?: number | string | null;
    min?: string | null;
    max?: string | null;
    range?: boolean;
    multiple?: boolean;
    addLabel?: string | null;
    size?: string | null;
    rounded?: string | null;
    shadow?: string | null;
    /** What `$errors->has($name)` gives in Blade. */
    invalid?: boolean;
}

export const TIME_PICKER_ROOT_CLASS = 'w-full';
export const TIME_PICKER_ROWS_CLASS = 'flex flex-col gap-2';
export const TIME_PICKER_ROW_CLASS = 'relative flex items-center gap-2';
export const TIME_PICKER_FIELD_BOX_CLASS = 'min-w-0 flex-1';
export const TIME_PICKER_PANEL_CLASS = 'nk-menu-motion z-50 w-max shadow-xl rounded-box';

/** The view's @php: its flags, words, sizes and classes. */
export function timePickerSettings(props: TimePickerSettingsProps, config: NeuraKitStyleConfig = {}, t: Translate = (key, _params, otherwise) => otherwise ?? key) {
    const range = phpTruthy(props.range);
    const multiple = phpTruthy(props.multiple);
    // $size ?? neura_config('time-picker', 'size') ?? 'md'
    const size = props.size ?? (componentDefault('time-picker', 'size', config) as string | null) ?? 'md';
    const rounded = props.rounded ?? (componentDefault('time-picker', 'rounded', config) as string | null);
    const shadow = props.shadow ?? (componentDefault('time-picker', 'shadow', config) as string | null);
    const sizes = timePickerSize(size, config);

    return {
        range,
        multiple,
        disabled: phpTruthy(props.disabled),
        cycle: hourCycleProp(props.hourCycle),
        locale: props.locale ?? 'en',
        minuteStep: props.minuteStep ?? 5,
        size,
        rounded,
        shadow,
        sizes,
        invalid: Boolean(props.invalid),
        name: props.name ?? null,
        placeholder: props.placeholder ?? (range ? t('timePickerSelectRange', undefined, 'Select a time range') : t('timePickerSelectTime', undefined, 'Select time')),
        addLabel: props.addLabel ?? (range ? t('timePickerAddSlot', undefined, 'Add a time slot') : t('timePickerAddTime', undefined, 'Add a time')),
        fromLabel: t('timePickerFrom', undefined, 'From'),
        toLabel: t('timePickerTo', undefined, 'To'),
        removeLabel: t('timePickerRemove', undefined, 'Remove'),
        box: cx('flex bg-surface-raised border border-edge p-3', roundedClass(rounded, config), shadowClass(shadow, config)),
        startList: cx('flex flex-col', sizes.list),
        endList: cx('ms-3 flex flex-col border-s border-separator ps-3', sizes.list),
    };
}

/** The value the view starts from when none is given. */
export function timePickerEmpty(range: boolean, multiple: boolean): TimePickerValue {
    return multiple ? [] : range ? { start: null, end: null } : '';
}

export interface TimeRow {
    id: number;
    start: string;
    end: string;
    data: Record<string, unknown>;
}

export interface TimePickerHost {
    render(): void;
    /** What x-modelable sends: the value, each time the user's pick changes it. */
    changed(value: TimePickerValue): void;
    /** The picker's root, for the click outside. */
    root(): HTMLElement | null;
}

export interface TimePickerOptions {
    range: () => boolean;
    multiple: () => boolean;
    locked: () => boolean;
    locale: () => string;
    cycle: () => 12 | 24 | null;
    min: () => string | null | undefined;
    max: () => string | null | undefined;
}

const json = (value: unknown) => JSON.stringify(value);
const copy = <T>(value: T): T => (value !== null && typeof value === 'object' ? JSON.parse(JSON.stringify(value)) : value);

/**
 * The picker's x-data: its rows (one per time or slot), the row being edited, a slot just
 * added, and the value put back together from the rows when the user picks something.
 */
export function createTimePicker(host: TimePickerHost, options: TimePickerOptions, value: TimePickerValue) {
    const state = {
        value: copy(value) as TimePickerValue,
        rows: [] as TimeRow[],
        editing: null as number | null,
        fresh: null as number | null,
        nextId: 0,
    };
    let stopOutside: (() => void) | null = null;
    let live = false;

    /** The one asked for, else the language's, known once in the page. */
    const cycle = () => (live ? resolveHourCycle(options.locale(), options.cycle()) : (options.cycle() ?? 24));

    const earliest = () => clockOf(options.min()) || null;
    const latest = () => clockOf(options.max()) || null;

    const makeRow = (item: unknown): TimeRow => {
        if (options.range()) {
            const data = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
            return { id: state.nextId++, start: clockOf(data.start), end: clockOf(data.end), data };
        }
        return { id: state.nextId++, start: clockOf(item), end: '', data: {} };
    };

    const toRows = (next: TimePickerValue): TimeRow[] => {
        if (options.multiple()) return (Array.isArray(next) ? next : []).map((item) => makeRow(item));
        return [makeRow(next)];
    };

    /** A slot just added that has no time yet: not part of the value. */
    const pending = (row: TimeRow) => row.id === state.fresh && !row.start && !row.end;

    const fromRows = (): TimePickerValue => {
        const slot = (row: TimeRow): TimeSlot => ({ ...row.data, start: row.start || null, end: row.end || null });
        if (options.multiple()) return state.rows.filter((row) => !pending(row)).map((row) => (options.range() ? slot(row) : row.start));
        return options.range() ? slot(state.rows[0]) : (state.rows[0]?.start ?? '');
    };

    const commit = () => {
        const next = fromRows();
        if (json(next) === json(state.value)) return;
        state.value = next;
        host.changed(copy(next));
    };

    state.rows = toRows(state.value);

    const api = {
        state,
        attach() {
            live = true;
            stopOutside = listenOutside(host.root, () => api.close());
            host.render();
        },
        destroy() {
            stopOutside?.();
            stopOutside = null;
        },
        fromRows,
        /** The rows the form posts: all but a slot added that has no time yet. */
        posted: () => state.rows.filter((row) => !pending(row)),
        /** The app's value, changed: the rows are built again unless it is what they hold. */
        setValue(next: TimePickerValue) {
            state.value = copy(next);
            if (json(next) === json(fromRows())) return;
            const before = state.rows;
            state.rows = toRows(next);
            // The same time stays the same row, in an order of the app's or a little changed: its panel stays open.
            const left = [...before];
            const keep = (row: TimeRow, same: (old: TimeRow) => boolean) => {
                const at = left.findIndex(same);
                if (at >= 0) row.id = left.splice(at, 1)[0].id;
                return at >= 0;
            };
            const others = state.rows.filter((row) => !keep(row, (old) => old.start === row.start && old.end === row.end));
            if (before.length === state.rows.length) others.forEach((row) => keep(row, () => true));
            host.render();
        },
        describe(row: TimeRow): string {
            const format = (time: string) => formatMinutes(pickerMinutes(time), options.locale(), cycle());
            if (!options.range()) return format(row.start);
            if (!row.start && !row.end) return '';
            return (format(row.start) || '--:--') + ' – ' + (format(row.end) || '--:--');
        },
        /** An end never comes before its own start, nor a start after its end while it has none. */
        boundsFor(row: TimeRow, part: 'start' | 'end'): TimeBounds {
            if (part === 'end') return { min: row.start ? row.start : earliest(), max: latest() };
            const last = latest();
            const max = !row.start && row.end && (last === null || (pickerMinutes(row.end) ?? Infinity) < (pickerMinutes(last) ?? Infinity)) ? row.end : last;
            return { min: earliest(), max };
        },
        /** Moving the start of a full range keeps its length, like a calendar event. */
        pickStart(row: TimeRow, time: string) {
            if (options.range() && row.start && row.end) {
                const length = (pickerMinutes(row.end) ?? 0) - (pickerMinutes(row.start) ?? 0);
                if (length >= 0) {
                    const ceiling = pickerMinutes(latest()) ?? 23 * 60 + 59;
                    row.end = fromMinutes(Math.min((pickerMinutes(time) ?? 0) + length, ceiling));
                }
            }
            row.start = time;
            commit();
            host.render();
        },
        pickEnd(row: TimeRow, time: string) {
            row.end = time;
            commit();
            host.render();
        },
        open(row: TimeRow) {
            if (options.locked()) return;
            if (state.editing === row.id) {
                api.close();
                return;
            }
            api.close();
            state.editing = row.id;
            host.render();
        },
        close() {
            if (state.editing === null) return;

            // A slot added and closed without a time goes away again.
            const row = state.rows.find((item) => item.id === state.editing);
            if (row && row.id === state.fresh && !row.start && !row.end) {
                state.rows = state.rows.filter((item) => item.id !== row.id);
            }

            state.fresh = null;
            state.editing = null;
            host.render();
        },

        /**
         * Escape: close(), and the focus, if it was in the panel, back on the row's field; if it
         * was in a slot just added that goes with it (its panel, its field, its Remove), on Add.
         * The view leaves it on what it hides or removes, which drops it on the page.
         */
        escape() {
            const root = host.root();
            const active = root?.ownerDocument.activeElement as HTMLElement | null | undefined;
            const row = active && root?.contains(active) ? active.closest<HTMLElement>('[data-slot=time-picker-row]') : null;
            const inPanel = !!active?.closest('[data-side]');
            const index = row && root ? [...root.querySelectorAll('[data-slot=time-picker-row]')].indexOf(row) : -1;
            const editing = state.rows.find((item) => item.id === state.editing);
            const dropped = !!editing && editing.id === state.fresh && !editing.start && !editing.end && state.rows[index]?.id === editing.id;
            this.close();
            if (!row || !root) return;
            const target = dropped
                ? root.querySelector<HTMLElement>(':scope > .flex-col > div:last-child > button')
                : inPanel
                  ? row.querySelector<HTMLElement>('input[data-control-id=input]')
                  : null;
            target?.focus();
        },
        add() {
            if (options.locked()) return;
            api.close();

            const row = makeRow(options.range() ? {} : '');
            state.rows = [...state.rows, row];
            state.fresh = row.id;
            state.editing = row.id;
            host.render();
        },
        remove(row: TimeRow) {
            if (options.locked()) return;
            if (state.editing === row.id) {
                state.editing = null;
                state.fresh = null;
            }
            state.rows = state.rows.filter((item) => item.id !== row.id);
            commit();
            host.render();
        },
    };

    return api;
}

export type TimePickerEngine = ReturnType<typeof createTimePicker>;
