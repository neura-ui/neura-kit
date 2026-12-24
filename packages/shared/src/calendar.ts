import { componentDefault, roundedClass, selectionClasses, shadowClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { describeNaturalDate, parseNaturalDate, selectionFor, type NaturalMode, type NaturalResult } from '../../laravel/resources/js/features/forms/natural-date/parse';
import { cx, phpInt, phpOn, phpTruthy } from './utils';

/**
 * <neura::calendar> (packages/laravel/resources/views/neura/calendar/index.blade.php): what the view works out
 * in PHP, and its inline Alpine, step for step, outside Alpine: up to four months of days to
 * pick one, several or a From – To range from, with the mouse or the keys, inside bounds; the
 * discs that glide to what is picked and the tint that follows the pointer; the presets, the
 * month and year menus, Today and Reset; and the field that takes a date in plain words, read
 * by the kit's own parser (natural-date/parse.ts), not a copy.
 *
 * Departures from Blade:
 * - the app does not hear its own value back, written as days (Blade sends 2026-03-04 back for
 *   2026-03-04T10:00, and '' for null);
 * - the arrows say they are disabled when they are (the button view's aria-disabled stays false);
 * - the discs follow a first day of the week, or a number of months, that changes.
 */

type Translate = (key: string, params?: Readonly<Record<string, string | number>>, otherwise?: string) => string;

export type CalendarRange = { start: string | null; end: string | null };
/** '2026-03-04'; { start, end } with `range`; ['2026-03-04', …] with `multiple`. */
export type CalendarValue = string | CalendarRange | string[];
/** What a preset picks: a value, or a range as [start, end]. */
export type CalendarPreset = string | string[] | { start?: string | null; end?: string | null };

/** The view's @props, but its value. */
export interface CalendarSettingsProps {
    /** The hidden inputs' name (false or none: no input). */
    name?: string | false | null;
    /** The first and last day that can be picked. */
    minDate?: string | null;
    maxDate?: string | null;
    disabled?: boolean;
    disabledDates?: string[];
    /** 0 (Sunday) to 6. */
    disabledDaysOfWeek?: Array<number | string>;
    locale?: string;
    /** 0 (Sunday) to 6. */
    firstDayOfWeek?: number | string;
    multiple?: boolean;
    range?: boolean;
    /** How many months are drawn, 1 to 4. */
    months?: number | string;
    /** 'dropdown': the month and the year picked from menus (with one month). */
    captionLayout?: 'label' | 'dropdown' | (string & {});
    showOutsideDays?: boolean;
    showToday?: boolean;
    showReset?: boolean;
    /** The year menu's first and last. */
    fromYear?: number | string | null;
    toYear?: number | string | null;
    /** What each label picks. */
    presets?: Record<string, CalendarPreset>;
    /** A line under a day (a price), by YYYY-MM-DD. */
    dayLabels?: Record<string, string | number>;
    /** The days with a dot, by YYYY-MM-DD: their events. */
    events?: Record<string, unknown>;
    /** A field that takes a date in plain words. */
    natural?: boolean | null;
    naturalPlaceholder?: string | null;
    /** That field takes a time too, sent as `time-selected`. */
    naturalTime?: boolean;
}

export interface CalendarDay {
    date: number;
    month: number;
    year: number;
    dateStr: string;
    inMonth: boolean;
    isToday: boolean;
    isSelected: boolean;
    isDisabled: boolean;
    isPreview: boolean;
    label: string;
}

export interface CalendarGrid {
    key: string;
    month: number;
    year: number;
    label: string;
    weeks: CalendarDay[][];
}

/* --------------------------------------------------------------- the classes */

export const CALENDAR_ROOT_CLASS = 'select-none w-fit';
export const CALENDAR_SKELETON_PRESETS_CLASS = 'mb-3 flex gap-1.5 overflow-hidden border-b border-separator pb-3 sm:mb-0 sm:me-3 sm:min-w-28 sm:flex-col sm:border-b-0 sm:border-e sm:pb-0 sm:pe-3';
export const CALENDAR_PRESETS_CLASS = 'mb-3 flex gap-1 overflow-x-auto border-b border-separator pb-3 sm:mb-0 sm:me-3 sm:min-w-28 sm:flex-col sm:overflow-visible sm:border-b-0 sm:border-e sm:pb-0 sm:pe-3';
export const CALENDAR_PRESET_CLASS = 'cursor-pointer rounded-md px-2.5 py-1.5 text-start text-sm whitespace-nowrap transition-colors duration-fast ease-standard disabled:pointer-events-none disabled:opacity-50';
export const CALENDAR_BODY_CLASS = 'flex flex-col sm:flex-row';
export const CALENDAR_MONTHS_CLASS = 'relative flex flex-col gap-4 md:flex-row';
export const CALENDAR_MONTH_CLASS = 'flex w-fit flex-col gap-3';
export const CALENDAR_CAPTION_CLASS = 'flex h-8 items-center justify-center px-9 text-sm font-medium text-fg';
export const CALENDAR_MENUS_CLASS = 'flex h-8 items-center justify-center gap-1.5 px-9';
export const CALENDAR_MENU_CLASS = 'relative rounded-md transition-colors hover:bg-hover';
export const CALENDAR_MENU_TEXT_CLASS = 'flex items-center gap-1 px-2 py-1 text-sm font-medium text-fg';
export const CALENDAR_MENU_ICON_CLASS = 'size-3.5 text-fg-muted';
export const CALENDAR_SELECT_CLASS = 'absolute inset-0 cursor-pointer opacity-0';
export const CALENDAR_WEEK_CLASS = 'mt-1 flex';
export const CALENDAR_CELL_CLASS = 'relative p-0 text-center';
export const CALENDAR_DAY_LABEL_CLASS = 'text-micro leading-none font-normal opacity-70';
export const CALENDAR_DOT_CLASS = 'absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full';
export const CALENDAR_FOOTER_CLASS = 'mt-3 border-t border-separator pt-3';
export const CALENDAR_ACTIONS_CLASS = 'mt-3 flex gap-2 border-t border-separator pt-3';
export const CALENDAR_ASIDE_CLASS = 'flex min-h-0 flex-col border-t border-separator pt-3 sm:border-t-0 sm:border-s sm:pt-0 sm:ps-3';

export const CALENDAR_NATURAL_FIELD_CLASS =
    'h-9 w-full min-w-0 select-text rounded-field border bg-surface-inset ps-8 pe-3 text-sm text-fg outline-none transition-[border-color,box-shadow] duration-fast ease-standard placeholder:text-fg-muted focus:border-edge-focus disabled:opacity-50';
export const CALENDAR_NATURAL_APPLY_CLASS = 'h-6 shrink-0 cursor-pointer rounded-md bg-fg px-2 text-xs font-medium text-surface transition-opacity duration-fast hover:opacity-85';
/** The field's spark, and the tick beside what it understood: the view's own inline svgs. */
export const CALENDAR_SPARK_PATH = 'M3 13 11 5M10 2.5v2M12.5 5h-2M13.5 2.5 12 4M6 2l.6 1.4L8 4l-1.4.6L6 6l-.6-1.4L4 4l1.4-.6zM12 9.5l.4 1 1 .4-1 .4-.4 1-.4-1-1-.4 1-.4z';
export const CALENDAR_TICK_PATH = 'm2.5 6.5 2.5 2.5 4.5-5';

/* -------------------------------------------------------------- the settings */

/** The view's $toDateStr, and its script's toDateStr(): the day of a date and time. */
export function calendarDay(value: unknown): unknown {
    if (typeof value !== 'string' || value === '') return value;

    return /^(\d{4}-\d{2}-\d{2})/.exec(value)?.[1] ?? value;
}

/** A PHP array the view hands over as an object: filled() on it. */
const filledMap = (value: unknown) => value !== null && typeof value === 'object' && Object.keys(value).length > 0;

/** What the view works out before it draws. `aside`: whether it is given one. */
export function calendarSettings(props: CalendarSettingsProps & { aside?: boolean }, config: NeuraKitStyleConfig = {}, t: Translate = (key, _params, otherwise) => otherwise ?? key) {
    const disabled = phpOn(props.disabled);
    const multiple = phpOn(props.multiple);
    const range = phpOn(props.range);
    const months = Math.max(1, Math.min(4, phpInt(props.months ?? 1)));
    const dropdown = (props.captionLayout === 'dropdown' || props.captionLayout === 'dropdowns') && months === 1;
    const naturalTime = phpOn(props.naturalTime);
    const locale = props.locale ?? 'en';
    const [selectedBg, selectedText] = selectionClasses();
    const labelled = filledMap(props.dayLabels);
    const aside = Boolean(props.aside);
    const days = props.disabledDaysOfWeek ?? [];

    return {
        name: phpTruthy(props.name) ? String(props.name) : null,
        disabled,
        multiple,
        range,
        months,
        dropdown,
        locale,
        firstDay: phpInt(props.firstDayOfWeek ?? 0),
        minDate: phpTruthy(props.minDate) ? String(calendarDay(props.minDate)) : null,
        maxDate: phpTruthy(props.maxDate) ? String(calendarDay(props.maxDate)) : null,
        disabledDates: props.disabledDates ?? [],
        disabledDays: (Array.isArray(days) ? days : [days]).map(phpInt),
        outsideDays: phpOn(props.showOutsideDays ?? true),
        showToday: phpOn(props.showToday),
        showReset: phpOn(props.showReset),
        fromYear: phpTruthy(props.fromYear) ? phpInt(props.fromYear) : null,
        toYear: phpTruthy(props.toYear) ? phpInt(props.toYear) : null,
        presets: filledMap(props.presets) ? (props.presets as Record<string, CalendarPreset>) : null,
        dayLabels: labelled ? (props.dayLabels as Record<string, string | number>) : null,
        events: filledMap(props.events) ? (props.events as Record<string, unknown>) : null,
        natural: phpOn(props.natural ?? componentDefault('calendar', 'natural', config) ?? false),
        naturalTime,
        placeholder:
            props.naturalPlaceholder ??
            (naturalTime
                ? t('calendarNaturalPlaceholderTime', undefined, 'e.g. tomorrow at 3pm')
                : range
                  ? t('calendarNaturalPlaceholderRange', undefined, 'e.g. from March 3 to 7, next week')
                  : multiple
                    ? t('calendarNaturalPlaceholderMultiple', undefined, 'e.g. Monday and Wednesday, every Friday')
                    : t('calendarNaturalPlaceholder', undefined, 'Type a date, e.g. next Friday')),
        words: {
            field: t('calendarNaturalLabel', undefined, 'Type a date'),
            apply: t('calendarNaturalApply', undefined, 'Apply'),
            unavailable: t('calendarNaturalUnavailable', undefined, 'Some of these dates can’t be picked.'),
            unknown: t('calendarNaturalUnknown', undefined, 'Not understood. Try “tomorrow” or “March 3 to 7”.'),
            today: t('today', undefined, 'Today'),
            reset: t('reset', undefined, 'Reset'),
            previousMonth: t('calendarPreviousMonth', undefined, 'Previous month'),
            nextMonth: t('calendarNextMonth', undefined, 'Next month'),
            month: t('calendarMonth', undefined, 'Month'),
            year: t('calendarYear', undefined, 'Year'),
        },
        root: cx(CALENDAR_ROOT_CLASS, disabled && 'opacity-50 cursor-not-allowed'),
        frame: cx(
            'bg-surface-raised border border-edge p-3 w-fit',
            aside && 'grid gap-3 sm:grid-cols-[auto_auto]',
            roundedClass(componentDefault('popup', 'rounded', config), config),
            shadowClass(componentDefault('popup', 'shadow', config), config),
        ),
        naturalBox: cx('col-span-full flex min-w-0 flex-col gap-1.5', !aside && 'mb-3'),
        weekDay: cx('flex h-8', labelled ? 'w-12' : 'w-9', 'items-center justify-center text-[length:calc(var(--text-base)*0.8)] font-normal text-fg-muted'),
        day: cx(
            'relative z-10 inline-flex',
            labelled ? 'h-12 w-12 flex-col gap-0.5' : 'size-9',
            'cursor-pointer items-center justify-center text-sm font-normal transition-colors duration-fast ease-standard select-none focus-visible:relative focus-visible:z-20 focus-visible:ring-2 focus-visible:ring-edge-focus focus-visible:outline-none disabled:pointer-events-none',
        ),
        disc: cx('nk-cal-selected', selectedBg),
        selectedText,
        skeleton: {
            presets: filledMap(props.presets) ? Math.min(4, Object.keys(props.presets as object).length) : 0,
            weekDay: cx('flex h-8', labelled ? 'w-12' : 'w-9', 'items-center justify-center'),
            cell: cx('flex', labelled ? 'w-12' : 'w-9', 'items-center justify-center p-0'),
            day: cx('animate-pulse rounded-md bg-surface-inset', labelled ? 'size-12' : 'size-9'),
        },
    };
}

export type CalendarSettings = ReturnType<typeof calendarSettings>;

/** The value as the calendar holds it (normalizeValue()): days only, in its mode's shape. */
export function calendarValue(value: unknown, mode: { range: boolean; multiple: boolean }): CalendarValue {
    if (mode.range) {
        const given = (value !== null && typeof value === 'object' ? value : {}) as Partial<CalendarRange>;

        return { start: given.start ? (calendarDay(given.start) as string) : null, end: given.end ? (calendarDay(given.end) as string) : null };
    }
    if (mode.multiple) return (Array.isArray(value) ? value : []).map(calendarDay).filter(Boolean) as string[];

    return value ? (calendarDay(value) as string) : '';
}

/* ------------------------------------------------------------------ the days */

export function calendarFormat(year: number, month: number, date: number): string {
    return year + '-' + String(month + 1).padStart(2, '0') + '-' + String(date).padStart(2, '0');
}
const formatDate = (date: Date) => calendarFormat(date.getFullYear(), date.getMonth(), date.getDate());

export function calendarParse(value: unknown): Date | null {
    const match = typeof value === 'string' ? /^(\d{4})-(\d{2})-(\d{2})/.exec(value) : null;
    if (!match) return null;
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));

    return Number.isNaN(date.getTime()) ? null : date;
}

/** Every day a value covers: a date, a range's days (62 at most), or a list. */
function daysOf(value: CalendarValue): string[] {
    if (typeof value === 'string') return [value];
    if (Array.isArray(value)) return value;
    if (!value.end) return value.start ? [value.start] : [];
    const days: string[] = [];
    const end = calendarParse(value.end)!;
    for (const day = calendarParse(value.start)!; day <= end && days.length < 62; day.setDate(day.getDate() + 1)) days.push(formatDate(day));

    return days;
}

const json = (value: unknown) => JSON.stringify(value);

const formats = new Map<string, Intl.DateTimeFormat>();
/** toLocaleDateString(), its formatter kept: a month writes some forty dates. */
function written(date: Date, locale: string, options: Intl.DateTimeFormatOptions): string {
    const key = locale + json(options);
    let format = formats.get(key);
    if (!format) formats.set(key, (format = new Intl.DateTimeFormat(locale, options)));

    return format.format(date);
}

const MOVES: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
/** The discs' glide: a spring, as the view writes it. */
const SPRING = 'linear(0, 0.18 12%, 0.42 24%, 0.64 38%, 0.82 52%, 0.94 66%, 1.02 78%, 1.035 88%, 1.01 94%, 1)';

export interface CalendarHost {
    root(): HTMLElement | null;
    /** Draws again, then calls rendered(). */
    render(): void;
    /** `date-selected`: every pick, the same day again included. */
    selected(value: CalendarValue, dates: string[]): void;
    /** What x-modelable sends: a pick that changes the value. */
    changed(value: CalendarValue): void;
    /** `time-selected`: the time written in the plain words field. */
    timed(time: string): void;
}

/** The view's x-data, and its field's, outside Alpine. `settings` is read each time: new ones count at once. */
export function createCalendar(host: CalendarHost, settings: () => CalendarSettings, value: unknown) {
    const state = {
        value: calendarValue(value, settings()),
        month: 0,
        year: 0,
        hovered: null as string | null,
        /** The day the keys went to: the one Tab reaches until the months or the value change. */
        focused: null as string | null,
        text: '',
        result: null as NaturalResult | null,
        blocked: false,
        preview: [] as string[],
    };
    let lastEmitted: string | null = null;
    let alive = false;
    let observer: ResizeObserver | null = null;
    let frame = 0;
    /** Sent the focus here without a key: the tint stays where the pointer left it. */
    let quiet = false;
    // A $nextTick: what waits for the months to be drawn.
    let tasks: Array<() => void> = [];
    /** What placed the days when the discs were: the first day of the week, how many months. */
    let layout: string | null = null;
    const later = (task: () => void) => void tasks.push(task);
    const animations = new WeakMap<HTMLElement, Animation>();

    const today = () => formatDate(new Date());

    const anchorDate = (held: CalendarValue = state.value): string | null => {
        if (Array.isArray(held)) return held[0] ?? null;
        if (typeof held === 'object') return held.start ?? null;

        return held || null;
    };

    const isDisabled = (dateStr: string, weekday: number) => {
        const { disabledDates, disabledDays, minDate, maxDate } = settings();

        return disabledDates.includes(dateStr) || disabledDays.includes(weekday) || (minDate !== null && dateStr < minDate) || (maxDate !== null && dateStr > maxDate);
    };
    const canPick = (date: Date) => !isDisabled(formatDate(date), date.getDay());

    /* ------------------------------------------------------------ the months */

    const isSelected = (dateStr: string) => {
        const held = state.value;
        if (Array.isArray(held)) return held.includes(dateStr);
        if (typeof held === 'object') return dateStr === held.start || dateStr === held.end;

        return held === dateStr;
    };

    const buildMonth = (year: number, month: number, now: string): CalendarGrid => {
        const { firstDay, locale } = settings();
        const first = new Date(year, month, 1);
        const cursor = new Date(year, month, 1 - ((first.getDay() - firstDay + 7) % 7));
        const weeks = Array.from({ length: 6 }, () =>
            Array.from({ length: 7 }, (): CalendarDay => {
                const dateStr = formatDate(cursor);
                const day = {
                    date: cursor.getDate(),
                    month: cursor.getMonth(),
                    year: cursor.getFullYear(),
                    dateStr,
                    inMonth: cursor.getMonth() === month,
                    isToday: dateStr === now,
                    isSelected: isSelected(dateStr),
                    isDisabled: isDisabled(dateStr, cursor.getDay()),
                    isPreview: state.preview.includes(dateStr),
                    label: written(cursor, locale, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
                };
                cursor.setDate(cursor.getDate() + 1);

                return day;
            }),
        );

        return { key: `${year}-${month}`, month, year, label: written(first, locale, { month: 'long', year: 'numeric' }), weeks };
    };

    let built: { key: string; grids: CalendarGrid[] } = { key: '', grids: [] };
    /** The months drawn, built again when something they show changed. */
    const grids = (): CalendarGrid[] => {
        const { months, locale, firstDay, minDate, maxDate, disabledDates, disabledDays } = settings();
        const now = today();
        const key = json([state.year, state.month, state.value, state.preview, now, months, locale, firstDay, minDate, maxDate, disabledDates, disabledDays]);
        if (key !== built.key) {
            built = {
                key,
                grids: Array.from({ length: months }, (_, index) => {
                    const base = new Date(state.year, state.month + index, 1);
                    return buildMonth(base.getFullYear(), base.getMonth(), now);
                }),
            };
        }

        return built.grids;
    };

    /** The one day Tab reaches: where the keys went, else the pick, today, the first that can be picked. */
    const focusable = (): string | null => {
        const visible = grids().flatMap((grid) => grid.weeks.flat().filter((day) => day.inMonth));
        const open = visible.filter((day) => !day.isDisabled);

        return (open.find((day) => day.dateStr === state.focused) ?? open.find((day) => day.isSelected) ?? open.find((day) => day.isToday) ?? open[0] ?? visible[0])?.dateStr ?? null;
    };

    const bandFor = (day: CalendarDay): 'start' | 'middle' | 'end' | null => {
        if (Array.isArray(state.value) || typeof state.value !== 'object' || !day.inMonth) return null;
        const { start, end } = state.value;
        const { hovered } = state;
        const between = (a: string, b: string) => (day.dateStr === a ? 'start' : day.dateStr === b ? 'end' : day.dateStr > a && day.dateStr < b ? 'middle' : null);

        if (start && end && start !== end) return between(start, end);
        if (start && !end && hovered && hovered !== start) return hovered < start ? between(hovered, start) : between(start, hovered);

        return null;
    };

    /** The band behind a range: half a cell at its ends, so it reaches the disc and keeps its corners. */
    const cellClass = (day: CalendarDay, index: number): string => {
        const band = bandFor(day);
        if (band === 'start') return cx(CALENDAR_CELL_CLASS, 'after:absolute after:inset-y-0 after:right-0 after:w-1/2 after:bg-hover');
        if (band === 'end') return cx(CALENDAR_CELL_CLASS, 'after:absolute after:inset-y-0 after:left-0 after:w-1/2 after:bg-hover');

        return cx(CALENDAR_CELL_CLASS, band && 'bg-hover', band && index % 7 === 0 && 'rounded-l-md', band && index % 7 === 6 && 'rounded-r-md');
    };

    const dayClass = (day: CalendarDay): string => {
        const { day: base, outsideDays, selectedText } = settings();
        if (!day.inMonth && !outsideDays) return cx(base, 'invisible pointer-events-none');
        const band = bandFor(day);
        let look = 'rounded-md text-fg';
        if (day.isDisabled) look = 'rounded-md text-fg-disabled opacity-50';
        else if (day.isSelected && day.inMonth) look = cx('rounded-md', selectedText);
        else if (band === 'middle') look = 'rounded-none text-fg';
        else if (band) look = 'rounded-md text-fg';
        else if (!day.inMonth) look = 'rounded-md text-fg-muted';
        else if (day.isToday) look = 'rounded-md bg-active text-fg font-medium';

        return cx(
            base,
            look,
            day.isToday && day.isSelected && 'font-medium',
            // What the plain words field understood, before it is applied.
            day.isPreview && day.inMonth && 'outline-1 outline-dashed -outline-offset-2 outline-primary-500',
            day.isPreview && day.inMonth && !day.isSelected && 'bg-primary-500/10 text-primary-700 dark:text-primary-300',
        );
    };

    /* ----------------------------------------------- the discs and the tint */

    const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const dayBox = (days: HTMLElement, button: HTMLElement) => {
        const outer = days.getBoundingClientRect();
        const inner = button.getBoundingClientRect();
        // Layout pixels, not screen pixels: a popup scales while it opens.
        const scaleX = days.offsetWidth ? outer.width / days.offsetWidth : 1;
        const scaleY = days.offsetHeight ? outer.height / days.offsetHeight : 1;

        return { x: (inner.left - outer.left) / scaleX + days.scrollLeft, y: (inner.top - outer.top) / scaleY + days.scrollTop, w: inner.width / scaleX, h: inner.height / scaleY };
    };
    type Box = ReturnType<typeof dayBox>;
    const signature = (box: Box) => `${box.x}|${box.y}|${box.w}|${box.h}`;

    /** An animation held at its end, then written down. */
    const animate = (mark: HTMLElement, keyframes: Keyframe[], options: KeyframeAnimationOptions, done: () => void) => {
        const animation = mark.animate(keyframes, { ...options, fill: 'forwards' });
        animations.set(mark, animation);
        animation.onfinish = () => {
            done();
            animations.get(mark)?.cancel();
        };
    };

    const jump = (mark: HTMLElement, box: Box, fadeIn: boolean) => {
        animations.get(mark)?.cancel();
        mark.style.transform = `translate(${box.x}px, ${box.y}px)`;
        mark.style.width = `${box.w}px`;
        mark.style.height = `${box.h}px`;
        if (!fadeIn || reduced()) {
            mark.style.opacity = '1';
            return;
        }
        animate(mark, [{ opacity: getComputedStyle(mark).opacity }, { opacity: 1 }], { duration: 160, easing: EASE }, () => (mark.style.opacity = '1'));
    };

    const glide = (mark: HTMLElement, box: Box) => {
        const computed = getComputedStyle(mark);
        const from = { transform: computed.transform === 'none' ? 'translate(0px, 0px)' : computed.transform, width: computed.width, height: computed.height, opacity: 1 };
        animations.get(mark)?.cancel();
        const next = { transform: `translate(${box.x}px, ${box.y}px)`, width: `${box.w}px`, height: `${box.h}px`, opacity: '1' };
        animate(mark, [from, next], { duration: 260, easing: SPRING }, () => Object.assign(mark.style, next));
    };

    const hide = (mark: HTMLElement | null) => {
        if (!mark || mark.dataset.shown !== '1') return;
        mark.dataset.shown = '';
        mark.removeAttribute('data-pressed');
        animations.get(mark)?.cancel();
        if (reduced()) {
            mark.style.opacity = '0';
            return;
        }
        animate(mark, [{ opacity: getComputedStyle(mark).opacity }, { opacity: 0 }], { duration: 160, easing: EASE }, () => (mark.style.opacity = '0'));
    };

    const moveTo = (days: HTMLElement, mark: HTMLElement, button: HTMLElement) => {
        const date = button.dataset.date ?? '';
        const shown = mark.dataset.shown === '1';
        if (shown && mark.dataset.key === date) return;
        if (mark.dataset.key !== date) mark.removeAttribute('data-pressed');
        const box = dayBox(days, button);
        mark.dataset.key = date;
        mark.dataset.box = signature(box);
        if (!shown || reduced()) jump(mark, box, !shown);
        else glide(mark, box);
        mark.dataset.shown = '1';
    };

    /** What the discs mark: a range's two ends, each day picked, or the one. */
    const entries = (): Array<{ key: string; date: string }> => {
        const held = state.value;
        if (Array.isArray(held)) return held.map((date) => ({ key: date, date }));
        if (typeof held === 'object') {
            return [...(held.start ? [{ key: 'start', date: held.start }] : []), ...(held.end && held.end !== held.start ? [{ key: 'end', date: held.end }] : [])];
        }

        return held ? [{ key: 'value', date: held }] : [];
    };

    /** A disc is the engine's own: a copy of the month's hidden one, last in its days, gone with the month. */
    const discFor = (days: HTMLElement, key: string): HTMLElement | null => {
        const existing = [...days.querySelectorAll<HTMLElement>('[data-cal-selected]')].find((node) => node.dataset.calSelected === key);
        if (existing) return existing;
        const proto = days.querySelector('[data-cal-proto]');
        if (!proto) return null;
        const disc = proto.cloneNode(false) as HTMLElement;
        disc.removeAttribute('data-cal-proto');
        disc.dataset.calSelected = key;
        days.appendChild(disc);

        return disc;
    };

    /** `moved`: the days are elsewhere, so a disc still on its way goes there at once. */
    const syncDiscs = (glides: boolean, moved = false) => {
        const wanted = entries();
        for (const days of host.root()?.querySelectorAll<HTMLElement>('.nk-cal-days') ?? []) {
            if (days.getBoundingClientRect().width === 0) continue;
            for (const disc of days.querySelectorAll<HTMLElement>('[data-cal-selected]')) if (!wanted.some((entry) => entry.key === disc.dataset.calSelected)) hide(disc);

            const buttons = [...days.querySelectorAll<HTMLElement>('button[data-date]')];
            for (const { key, date } of wanted) {
                const button = buttons.find((node) => node.dataset.date === date && !node.hasAttribute('data-outside'));
                const disc = discFor(days, key);
                if (!disc) continue;
                if (!button) hide(disc);
                else if (glides) moveTo(days, disc, button);
                else {
                    if (!moved && animations.get(disc)?.playState === 'running') continue;
                    const box = dayBox(days, button);
                    if (disc.dataset.shown === '1' && disc.dataset.key === date && disc.dataset.box === signature(box)) continue;
                    jump(disc, box, disc.dataset.shown !== '1');
                    disc.dataset.shown = '1';
                    disc.dataset.key = date;
                    disc.dataset.box = signature(box);
                }
            }
        }
    };

    const tintOf = (days: HTMLElement) => days.querySelector<HTMLElement>('[data-cal-highlight]');
    /** The day of these the event is on, that can be picked. */
    const dayOf = (days: HTMLElement, event: Event) => {
        const button = (event.target as Element).closest<HTMLButtonElement>('[data-date]');

        return button && !button.disabled && days.contains(button) ? button : null;
    };

    const release = () => host.root()?.querySelectorAll('[data-cal-highlight]').forEach((tint) => tint.removeAttribute('data-pressed'));

    /* ------------------------------------------------------- what changes */

    const find = (dateStr: string) => host.root()?.querySelector<HTMLButtonElement>(`[data-date='${dateStr}']:not([data-outside])`) ?? null;

    /**
     * The months drawn anew take what had the focus with them: the same menu takes it back, or
     * the day of the same date (else the one Tab reaches).
     */
    const keepFocus = () => {
        const root = host.root();
        const active = root?.ownerDocument.activeElement as HTMLElement | null | undefined;
        if (!root || !active || !root.contains(active)) return;
        const menu = active.tagName === 'SELECT' ? active.getAttribute('aria-label') : null;
        const date = active.dataset.date;
        if (menu === null && date === undefined) return;
        later(() => {
            if (active.isConnected) return;
            const next = menu !== null ? [...root.querySelectorAll('select')].find((select) => select.getAttribute('aria-label') === menu) : (find(date!) ?? find(focusable() ?? ''));
            quiet = true;
            next?.focus({ preventScroll: true });
            quiet = false;
        });
    };

    /** `keep`: what had the focus keeps it (the keys move it themselves). */
    const setMonth = (year: number, month: number, keep = true) => {
        if (year === state.year && month === state.month) return;
        if (keep) keepFocus();
        state.year = year;
        state.month = month;
        state.focused = null;
        later(() => syncDiscs(false));
        host.render();
    };

    const showMonth = (year: number, month: number, keep = true) => {
        const target = year * 12 + month;
        const first = state.year * 12 + state.month;
        const last = first + settings().months - 1;
        if (target >= first && target <= last) return;
        const base = target < first ? target : target - (settings().months - 1);
        setMonth(Math.floor(base / 12), base % 12, keep);
    };
    const showDay = (dateStr: string | null) => {
        const date = calendarParse(dateStr);
        if (date) showMonth(date.getFullYear(), date.getMonth());
    };

    const hold = (next: CalendarValue): boolean => {
        if (json(next) === json(state.value)) return false;
        state.value = next;
        state.focused = null;
        later(() => syncDiscs(true));
        host.render();

        return true;
    };

    /** The user's pick: held, then told, `date-selected` first, as the view's $dispatch goes before its model. */
    const pick = (next: CalendarValue, changed = hold(next)) => {
        lastEmitted = json(next);
        const dates = Array.isArray(next) ? next : typeof next === 'object' ? ([next.start, next.end].filter(Boolean) as string[]) : next ? [next] : [];
        host.selected(next, dates);
        if (changed) host.changed(next);
    };

    const applyPreset = (preset: unknown) => {
        if (settings().disabled) return;
        const next = calendarValue(normalizePreset(preset), settings());
        state.hovered = null;
        const changed = hold(next);
        showDay(anchorDate(next));
        pick(next, changed);
        host.render();
    };

    const normalizePreset = (preset: unknown): unknown => {
        const { range, multiple } = settings();
        if (range) {
            const [start, end] = Array.isArray(preset) ? preset : [(preset as CalendarRange | null)?.start, (preset as CalendarRange | null)?.end];
            return { start: start ?? null, end: end ?? null };
        }

        return multiple && !Array.isArray(preset) ? [preset] : preset;
    };

    const focusDay = (date: Date) => {
        const dateStr = formatDate(date);
        showMonth(date.getFullYear(), date.getMonth(), false);
        state.focused = dateStr;
        later(() => find(dateStr)?.focus());
        host.render();
    };

    /** Where a key goes from a day: on past the days that can't be picked, or nowhere. */
    const keyTarget = (key: string, from: Date): Date | null => {
        const { firstDay, minDate, maxDate } = settings();
        const at = (days: number, base = from) => new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);

        if (key in MOVES) {
            for (let step = 1; step <= 400; step++) {
                const date = at(MOVES[key] * step);
                const dateStr = formatDate(date);
                if (MOVES[key] < 0 ? minDate !== null && dateStr < minDate : maxDate !== null && dateStr > maxDate) return null;
                if (canPick(date)) return date;
            }

            return null;
        }

        const weekday = (from.getDay() - firstDay + 7) % 7;
        let target: Date;
        if (key === 'Home') target = at(-weekday);
        else if (key === 'End') target = at(6 - weekday);
        else {
            const month = from.getMonth() + (key === 'PageUp' ? -1 : 1);
            const last = new Date(from.getFullYear(), month + 1, 0).getDate();
            target = new Date(from.getFullYear(), month, Math.min(from.getDate(), last));
        }
        // Back towards where it was, to the first day that can be picked.
        const back = target < from ? 1 : -1;
        while (target.getTime() !== from.getTime() && !canPick(target)) target = at(back, target);

        return target.getTime() === from.getTime() ? null : target;
    };

    /* ------------------------------------------------- the plain words field */

    const naturalMode = (): NaturalMode => {
        const { range, multiple, naturalTime } = settings();
        if (naturalTime) return 'single';

        return range ? 'range' : multiple ? 'multiple' : 'single';
    };

    const readWords = (text: string) => {
        const { locale, firstDay } = settings();
        const said = text.trim();
        state.text = text;
        state.result = said ? parseNaturalDate(said, { locale, weekStart: firstDay }) : null;
        const days = state.result ? daysOf(selectionFor(state.result, naturalMode())) : [];
        state.blocked = days.some((day) => isDisabled(day, calendarParse(day)!.getDay()));
        state.preview = days;
        state.focused = null;
        // The months follow what was understood.
        if (days.length) showDay(days[0]);
        host.render();
    };

    /* ------------------------------------------------------------------- api */

    const api = {
        state,
        /** Once in the page: the months are drawn from here on, in the browser's own day and words. */
        attach() {
            const { minDate, maxDate } = settings();
            const held = calendarParse(anchorDate());
            let anchor = held ?? new Date();
            // Without a pick, the first month shown is one inside the bounds.
            if (!held) {
                const min = calendarParse(minDate);
                const max = calendarParse(maxDate);
                if (min && anchor < min) anchor = min;
                if (max && anchor > max) anchor = max;
            }
            state.month = anchor.getMonth();
            state.year = anchor.getFullYear();
            alive = true;
            window.addEventListener('pointerup', release);
            window.addEventListener('pointercancel', release);
            const root = host.root();
            if (root && typeof ResizeObserver !== 'undefined') {
                observer = new ResizeObserver(() => {
                    cancelAnimationFrame(frame);
                    frame = requestAnimationFrame(() => syncDiscs(false));
                });
                observer.observe(root);
            }
            later(() => syncDiscs(false));
            host.render();
        },
        destroy() {
            alive = false;
            tasks = [];
            window.removeEventListener('pointerup', release);
            window.removeEventListener('pointercancel', release);
            observer?.disconnect();
            observer = null;
            cancelAnimationFrame(frame);
        },
        /** Once drawn: what waited for it. */
        rendered() {
            if (!alive) return;
            const due = tasks;
            tasks = [];
            due.forEach((task) => task());
            // The week's first day or the months' count changed by the app: the days moved under the discs.
            const { firstDay, months } = settings();
            const next = `${firstDay}|${months}`;
            if (layout !== null && layout !== next) syncDiscs(false, true);
            layout = next;
        },
        /** The app's value: its month shown, unless it is the last pick given back. */
        setValue(given: unknown) {
            const next = calendarValue(given, settings());
            if (!hold(next) || !alive) return;
            if (json(next) !== lastEmitted) showDay(anchorDate(next));
        },
        grids,
        focusable,
        cellClass,
        dayClass,
        weekDays(): string[] {
            const { firstDay, locale } = settings();
            // 1 January 2023 was a Sunday.
            return Array.from({ length: 7 }, (_, index) => written(new Date(2023, 0, 1 + ((firstDay + index) % 7)), locale, { weekday: 'short' }));
        },
        monthNames(): string[] {
            return Array.from({ length: 12 }, (_, month) => written(new Date(2023, month, 1), settings().locale, { month: 'short' }));
        },
        years(): number[] {
            const { fromYear, toYear, minDate, maxDate } = settings();
            const now = new Date().getFullYear();
            const from = fromYear ?? calendarParse(minDate)?.getFullYear() ?? now - 100;
            const to = toYear ?? calendarParse(maxDate)?.getFullYear() ?? now + 10;

            return Array.from({ length: Math.max(0, to - from + 1) }, (_, index) => from + index);
        },
        /** Whether a month is outside the bounds, all of it. */
        monthDisabled(month: number, year = state.year): boolean {
            const { minDate, maxDate } = settings();

            return (minDate !== null && formatDate(new Date(year, month + 1, 0)) < minDate) || (maxDate !== null && formatDate(new Date(year, month, 1)) > maxDate);
        },
        canGoPrevious(): boolean {
            const { minDate } = settings();

            return minDate === null || formatDate(new Date(state.year, state.month, 0)) >= minDate;
        },
        canGoNext(): boolean {
            const { maxDate, months } = settings();

            return maxDate === null || formatDate(new Date(state.year, state.month + months, 1)) <= maxDate;
        },
        previousMonth() {
            if (settings().disabled || !api.canGoPrevious()) return;
            const base = new Date(state.year, state.month - 1, 1);
            setMonth(base.getFullYear(), base.getMonth());
        },
        nextMonth() {
            if (settings().disabled || !api.canGoNext()) return;
            const base = new Date(state.year, state.month + 1, 1);
            setMonth(base.getFullYear(), base.getMonth());
        },
        /** The month menu. */
        chooseMonth(month: number) {
            setMonth(state.year, month);
        },
        /** The year menu: the month kept, or the year's first one inside the bounds. */
        chooseYear(year: number) {
            const open = api.monthDisabled(state.month, year) ? Array.from({ length: 12 }, (_, month) => month).find((month) => !api.monthDisabled(month, year)) : undefined;
            setMonth(year, open ?? state.month);
        },
        select(day: CalendarDay) {
            const { disabled, outsideDays } = settings();
            if (disabled || day.isDisabled || (!day.inMonth && !outsideDays)) return;
            const { dateStr } = day;
            const held = state.value;
            if (!day.inMonth) showMonth(day.year, day.month);

            if (Array.isArray(held)) pick(held.includes(dateStr) ? held.filter((date) => date !== dateStr) : [...held, dateStr]);
            else if (typeof held === 'object') {
                const { start, end } = held;
                if (!start || end) pick({ start: dateStr, end: null });
                else {
                    state.hovered = null;
                    pick(dateStr >= start ? { start, end: dateStr } : { start: dateStr, end: start });
                }
            } else pick(dateStr);
        },
        hover(day: CalendarDay) {
            const held = state.value;
            if (Array.isArray(held) || typeof held !== 'object' || !held.start || held.end || state.hovered === day.dateStr) return;
            state.hovered = day.dateStr;
            host.render();
        },
        unhover() {
            if (state.hovered === null) return;
            state.hovered = null;
            host.render();
        },
        pointerMove(event: PointerEvent, days: HTMLElement) {
            if (event.pointerType === 'touch') return;
            const tint = tintOf(days);
            if (!tint) return;
            let best: HTMLElement | null = null;
            let least = Infinity;
            for (const button of days.querySelectorAll<HTMLButtonElement>('button[data-date]')) {
                if (button.disabled || button.classList.contains('invisible')) continue;
                const rect = button.getBoundingClientRect();
                const x = Math.min(Math.max(event.clientX, rect.left), rect.right);
                const y = Math.min(Math.max(event.clientY, rect.top), rect.bottom);
                const distance = (event.clientX - x) ** 2 + (event.clientY - y) ** 2;
                if (distance < least) {
                    least = distance;
                    best = button;
                }
            }
            if (best) moveTo(days, tint, best);
        },
        pointerLeave(days: HTMLElement) {
            if (!days.contains(days.ownerDocument.activeElement)) hide(tintOf(days));
        },
        pointerDown(event: PointerEvent, days: HTMLElement) {
            const tint = tintOf(days);
            const button = event.button === 0 ? dayOf(days, event) : null;
            if (!tint || !button) return;
            moveTo(days, tint, button);
            tint.dataset.pressed = '';
        },
        focusIn(event: FocusEvent, days: HTMLElement) {
            const tint = tintOf(days);
            const button = quiet ? null : dayOf(days, event);
            if (tint && button) moveTo(days, tint, button);
        },
        keydown(event: KeyboardEvent) {
            const day = (event.target as Element).closest('[data-date]');
            const from = calendarParse(day?.getAttribute('data-date'));
            if (!from || !(event.key in MOVES || ['Home', 'End', 'PageUp', 'PageDown'].includes(event.key))) return;
            event.preventDefault();
            const target = keyTarget(event.key, from);
            if (target) focusDay(target);
        },
        applyPreset,
        presetActive: (preset: unknown) => json(calendarValue(normalizePreset(preset), settings())) === json(state.value),
        goToToday() {
            const { disabled } = settings();
            if (disabled) return;
            const now = new Date();
            const dateStr = formatDate(now);
            const held = state.value;
            setMonth(now.getFullYear(), now.getMonth());
            if ((!Array.isArray(held) && typeof held === 'object') || !canPick(now)) return;
            pick(Array.isArray(held) ? (held.includes(dateStr) ? held : [...held, dateStr]) : dateStr);
        },
        reset() {
            if (settings().disabled) return;
            state.hovered = null;
            pick(calendarValue(null, settings()));
        },
        hasEvents(dateStr: string): boolean {
            const list = settings().events?.[dateStr];

            return Array.isArray(list) ? list.length > 0 : Boolean(list);
        },
        eventsFor(dateStr: string | null): unknown[] {
            const list = dateStr ? settings().events?.[dateStr] : null;

            return Array.isArray(list) ? list : [];
        },
        selectedEvents: (): unknown[] => api.eventsFor(anchorDate()),
        words: {
            write: readWords,
            label: (): string => (state.result ? describeNaturalDate(state.result, naturalMode(), settings().locale) : ''),
            clear: () => readWords(''),
            apply() {
                if (!state.result || state.blocked || settings().disabled) return;
                const { result } = state;
                applyPreset(selectionFor(result, naturalMode()));
                if (settings().naturalTime && result.time) host.timed(result.time);
                readWords('');
            },
        },
    };

    return api;
}

export type CalendarEngine = ReturnType<typeof createCalendar>;
