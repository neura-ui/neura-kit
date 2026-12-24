import { componentDefault, eventCalendarSize, roundedClass, shadowClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { cx, laravelTrans, own, phpInt, phpOn } from './utils';

/**
 * <neura::event-calendar> (packages/laravel/resources/views/neura/event-calendar/index.blade.php): what the view
 * works out in PHP, and its inline Alpine, step for step, outside Alpine. A month, a week, a day
 * or a list of events, the app's own: the calendar moves through the dates and says what was
 * clicked; it never changes an event. Hours are the ones written in the event, whatever zone
 * follows them; a Date is read in the browser's zone.
 *
 * Departures from Blade, each a fault of the view (tests/js/parity/event-calendar-states.test.ts
 * holds what Blade does):
 * - an event that ends at midnight ends that day (Blade carries it over to the next one);
 * - an event without an end lasts an hour, or until midnight;
 * - the hour given for a slot is the next one on the clock, the night the clocks go back too;
 * - an event outside the hours shown is not drawn (Blade draws those before the first hour on it);
 * - the list keeps the last day of a month whose clocks change at midnight;
 * - a day's heading opens the day only where `views` offers it;
 * - the minutes of an hour written 10:30Z are read;
 * - the headings line up with their columns when the grid's scroll bar takes room;
 * - a long title is cut in the all-day row (Blade's widens its day: the next ones slide off theirs);
 * - the minute's timer stops with the calendar.
 */

export type EventCalendarViewName = 'month' | 'week' | 'day' | 'agenda';

export interface EventCalendarEvent {
    id?: string | number;
    title?: string;
    /** '2026-05-13', '2026-05-13 10:00' or '2026-05-13T10:00', or a Date. */
    start: string | Date;
    /** Its last day with `allDay`; without it, an hour after the start. */
    end?: string | Date | null;
    allDay?: boolean;
    /** blue (the default), emerald, violet, amber, rose, sky, orange, teal, pink, indigo or slate. */
    color?: string;
    location?: string | null;
    /** Whatever else the app keeps on it: given back when it is clicked. */
    [key: string]: unknown;
}

/** What each event of the calendar carries: the detail of the view's own DOM events. */
export interface EventCalendarEvents {
    'event-clicked': { event: EventCalendarEvent };
    'day-selected': { date: string };
    'slot-selected': { start: string; end: string };
    'range-changed': { view: EventCalendarViewName; start: string; end: string };
}

/** The view's @props, but its events, its date and its view. */
export interface EventCalendarSettingsProps {
    /** The views offered, month, week, day and agenda; with one, no switcher. */
    views?: EventCalendarViewName | EventCalendarViewName[];
    /** For the names of the days and months, and the hours. */
    locale?: string;
    /** 0 (Sunday) to 6. */
    firstDayOfWeek?: number | string;
    /** The first and last hour of the week and the day, 0 to 24. */
    hourStart?: number | string;
    hourEnd?: number | string;
    /** The hour the week and the day open on. */
    scrollTo?: number | string;
    /** A month to pick a date from, beside the calendar on a wide screen. */
    showMiniCalendar?: boolean;
    /** Any CSS length. */
    height?: string;
    rounded?: string;
    shadow?: string;
    size?: string;
}

const VIEWS: EventCalendarViewName[] = ['month', 'week', 'day', 'agenda'];

/** What the view's icons draw: Heroicons mini, 20×20, filled; `calendar` outline, 24×24. */
export const EVENT_CALENDAR_ICONS: Record<EventCalendarViewName | 'chevronDown', ReadonlyArray<{ d: string; evenOdd?: boolean }>> = {
    month: [
        {
            evenOdd: true,
            d: 'M4.25 2C3.00736 2 2 3.00736 2 4.25V6.75C2 7.99264 3.00736 9 4.25 9H6.75C7.99264 9 9 7.99264 9 6.75V4.25C9 3.00736 7.99264 2 6.75 2H4.25ZM4.25 11C3.00736 11 2 12.0074 2 13.25V15.75C2 16.9926 3.00736 18 4.25 18H6.75C7.99264 18 9 16.9926 9 15.75V13.25C9 12.0074 7.99264 11 6.75 11H4.25ZM13.25 2C12.0074 2 11 3.00736 11 4.25V6.75C11 7.99264 12.0074 9 13.25 9H15.75C16.9926 9 18 7.99264 18 6.75V4.25C18 3.00736 16.9926 2 15.75 2H13.25ZM13.25 11C12.0074 11 11 12.0074 11 13.25V15.75C11 16.9926 12.0074 18 13.25 18H15.75C16.9926 18 18 16.9926 18 15.75V13.25C18 12.0074 16.9926 11 15.75 11H13.25Z',
        },
    ],
    week: [
        { d: 'M14 17H16.75C17.9926 17 19 15.9926 19 14.75V5.25C19 4.00736 17.9926 3 16.75 3H14V17Z' },
        { d: 'M12.5 3H7.5V17H12.5V3Z' },
        { d: 'M3.25 3H6V17H3.25C2.00736 17 1 15.9926 1 14.75V5.25C1 4.00736 2.00736 3 3.25 3Z' },
    ],
    day: [
        {
            evenOdd: true,
            d: 'M2 4.75C2 4.33579 2.33579 4 2.75 4H17.25C17.6642 4 18 4.33579 18 4.75C18 5.16421 17.6642 5.5 17.25 5.5H2.75C2.33579 5.5 2 5.16421 2 4.75ZM2 10C2 9.58579 2.33579 9.25 2.75 9.25H17.25C17.6642 9.25 18 9.58579 18 10C18 10.4142 17.6642 10.75 17.25 10.75H2.75C2.33579 10.75 2 10.4142 2 10ZM2 15.25C2 14.8358 2.33579 14.5 2.75 14.5H17.25C17.6642 14.5 18 14.8358 18 15.25C18 15.6642 17.6642 16 17.25 16H2.75C2.33579 16 2 15.6642 2 15.25Z',
        },
    ],
    agenda: [
        {
            evenOdd: true,
            d: 'M6 4.75C6 4.33579 6.33579 4 6.75 4H17.25C17.6642 4 18 4.33579 18 4.75C18 5.16421 17.6642 5.5 17.25 5.5H6.75C6.33579 5.5 6 5.16421 6 4.75ZM6 10C6 9.58579 6.33579 9.25 6.75 9.25H17.25C17.6642 9.25 18 9.58579 18 10C18 10.4142 17.6642 10.75 17.25 10.75H6.75C6.33579 10.75 6 10.4142 6 10ZM6 15.25C6 14.8358 6.33579 14.5 6.75 14.5H17.25C17.6642 14.5 18 14.8358 18 15.25C18 15.6642 17.6642 16 17.25 16H6.75C6.33579 16 6 15.6642 6 15.25Z',
        },
        {
            evenOdd: true,
            d: 'M1.98999 4.75C1.98999 4.19772 2.43771 3.75 2.98999 3.75H2.99999C3.55228 3.75 3.99999 4.19772 3.99999 4.75V4.76C3.99999 5.31228 3.55228 5.76 2.99999 5.76H2.98999C2.43771 5.76 1.98999 5.31228 1.98999 4.76V4.75Z',
        },
        {
            evenOdd: true,
            d: 'M1.98999 15.25C1.98999 14.6977 2.43771 14.25 2.98999 14.25H2.99999C3.55228 14.25 3.99999 14.6977 3.99999 15.25V15.26C3.99999 15.8123 3.55228 16.26 2.99999 16.26H2.98999C2.43771 16.26 1.98999 15.8123 1.98999 15.26V15.25Z',
        },
        {
            evenOdd: true,
            d: 'M1.98999 10C1.98999 9.44772 2.43771 9 2.98999 9H2.99999C3.55228 9 3.99999 9.44772 3.99999 10V10.01C3.99999 10.5623 3.55228 11.01 2.99999 11.01H2.98999C2.43771 11.01 1.98999 10.5623 1.98999 10.01V10Z',
        },
    ],
    chevronDown: [
        {
            evenOdd: true,
            d: 'M5.21967 8.21967C5.51256 7.92678 5.98744 7.92678 6.28033 8.21967L10 11.9393L13.7197 8.21967C14.0126 7.92678 14.4874 7.92678 14.7803 8.21967C15.0732 8.51256 15.0732 8.98744 14.7803 9.28033L10.5303 13.5303C10.3897 13.671 10.1989 13.75 10 13.75C9.80109 13.75 9.61032 13.671 9.46967 13.5303L5.21967 9.28033C4.92678 8.98744 4.92678 8.51256 5.21967 8.21967Z',
        },
    ],
};

export const EVENT_CALENDAR_ICON_PATH =
    'M6.75 3V5.25M17.25 3V5.25M3 18.75V7.5C3 6.25736 4.00736 5.25 5.25 5.25H18.75C19.9926 5.25 21 6.25736 21 7.5V18.75M3 18.75C3 19.9926 4.00736 21 5.25 21H18.75C19.9926 21 21 19.9926 21 18.75M3 18.75V11.25C3 10.0074 4.00736 9 5.25 9H18.75C19.9926 9 21 10.0074 21 11.25V18.75';

/** The view's class strings that take no size. */
export const EVENT_CALENDAR_CLASSES = {
    nav: 'flex items-center gap-1',
    arrows: 'ms-1 flex items-center',
    tools: 'flex items-center gap-2',
    tabs: 'hidden items-center gap-0.5 rounded-lg border border-edge bg-surface-inset p-0.5 sm:flex',
    compact: 'sm:hidden',
    body: 'flex min-h-0 flex-1',
    side: 'hidden w-72 shrink-0 flex-col gap-4 overflow-y-auto border-e border-edge p-3 lg:flex',
    mini: 'flex justify-center',
    miniCalendar: '[&>div]:border-0 [&>div]:bg-transparent [&>div]:p-0 [&>div]:shadow-none',
    sidebar: 'border-t border-separator pt-4',
    stage: 'relative flex min-w-0 flex-1 flex-col',
    frame: 'flex min-h-0 flex-1 flex-col',
    weekdays: 'grid grid-cols-7 border-b border-edge',
    weekdayShort: 'hidden sm:inline',
    weekdayNarrow: 'sm:hidden',
    weeks: 'grid min-h-0 flex-1 grid-rows-6',
    week: 'grid grid-cols-7',
    cellHead: 'flex items-center justify-between',
    cellEvents: 'flex min-h-0 flex-col gap-0.5 overflow-hidden',
    headings: 'flex border-b border-edge pe-[var(--nk-cal-scrollbar,0px)]',
    headingWeekday: 'text-xs font-medium uppercase tracking-wide text-fg-muted',
    allDay: 'flex border-b border-edge bg-surface-inset/30',
    allDayColumn: 'flex min-w-0 flex-1 flex-col gap-1 p-1',
    scroll: 'relative min-h-0 flex-1 overflow-y-auto',
    grid: 'flex',
    hour: 'relative',
    lines: 'pointer-events-none absolute inset-0',
    line: 'border-b border-separator',
    slot: 'cursor-pointer transition-colors hover:bg-hover',
    blockTitle: 'truncate font-semibold',
    blockTime: 'truncate opacity-80',
    blockPlace: 'truncate opacity-70',
    now: 'pointer-events-none absolute inset-x-0 z-20',
    nowLine: 'relative h-px bg-rose-500',
    nowDot: 'absolute -left-1 -top-1 size-2 rounded-full bg-rose-500',
    agenda: 'min-h-0 flex-1 overflow-y-auto p-3 sm:p-4',
    empty: 'flex h-full flex-col items-center justify-center gap-2 py-16 text-center',
    emptyIcon: 'size-10 text-fg-disabled',
    emptyText: 'text-sm text-fg-muted',
    groups: 'space-y-1',
    groupWeekday: 'text-xs font-medium uppercase text-fg-muted',
    groupEvents: 'min-w-0 flex-1 space-y-1.5',
    row: 'flex w-full items-start gap-3 rounded-lg border border-transparent px-2.5 py-2 text-left transition-colors hover:border-edge hover:bg-hover',
    rowDot: 'mt-1 size-2.5 shrink-0 rounded-full',
    rowBody: 'min-w-0 flex-1',
    rowTitle: 'truncate text-sm font-medium text-fg',
    rowText: 'truncate text-xs text-fg-muted',
    moreVeil: 'fixed inset-0 z-30',
    more: 'nk-menu-motion absolute z-40 w-64 rounded-lg border border-edge bg-surface-raised p-2 shadow-lg ring-1 ring-black/5 dark:ring-white/10',
    moreHead: 'flex items-center justify-between px-1.5 pb-2',
    moreTitle: 'text-sm font-semibold text-fg',
    moreClose: 'rounded p-0.5 text-fg-muted hover:bg-hover hover:text-fg',
    moreEvents: 'max-h-64 space-y-0.5 overflow-y-auto',
    moreRow: 'flex w-full items-center gap-2 rounded px-1.5 py-1.5 text-left text-sm transition-colors hover:bg-hover',
    moreDot: 'size-2 shrink-0 rounded-full',
    moreTime: 'shrink-0 text-xs text-fg-muted tabular-nums',
    moreText: 'truncate text-fg',
} as const;

const COLORS: Record<string, { dot: string; allDay: string; block: string }> = {
    blue: { dot: 'bg-blue-500', allDay: 'bg-blue-500 text-white hover:bg-blue-600 dark:bg-blue-500/90 dark:hover:bg-blue-500', block: 'bg-blue-500/12 text-blue-800 border-blue-500 hover:bg-blue-500/20 dark:bg-blue-500/22 dark:text-blue-100' },
    emerald: { dot: 'bg-emerald-500', allDay: 'bg-emerald-500 text-white hover:bg-emerald-600 dark:bg-emerald-500/90 dark:hover:bg-emerald-500', block: 'bg-emerald-500/12 text-emerald-800 border-emerald-500 hover:bg-emerald-500/20 dark:bg-emerald-500/22 dark:text-emerald-100' },
    violet: { dot: 'bg-violet-500', allDay: 'bg-violet-500 text-white hover:bg-violet-600 dark:bg-violet-500/90 dark:hover:bg-violet-500', block: 'bg-violet-500/12 text-violet-800 border-violet-500 hover:bg-violet-500/20 dark:bg-violet-500/22 dark:text-violet-100' },
    amber: { dot: 'bg-amber-500', allDay: 'bg-amber-500 text-white hover:bg-amber-600 dark:bg-amber-500/90 dark:hover:bg-amber-500', block: 'bg-amber-500/15 text-amber-800 border-amber-500 hover:bg-amber-500/25 dark:bg-amber-500/22 dark:text-amber-100' },
    rose: { dot: 'bg-rose-500', allDay: 'bg-rose-500 text-white hover:bg-rose-600 dark:bg-rose-500/90 dark:hover:bg-rose-500', block: 'bg-rose-500/12 text-rose-800 border-rose-500 hover:bg-rose-500/20 dark:bg-rose-500/22 dark:text-rose-100' },
    sky: { dot: 'bg-sky-500', allDay: 'bg-sky-500 text-white hover:bg-sky-600 dark:bg-sky-500/90 dark:hover:bg-sky-500', block: 'bg-sky-500/12 text-sky-800 border-sky-500 hover:bg-sky-500/20 dark:bg-sky-500/22 dark:text-sky-100' },
    orange: { dot: 'bg-orange-500', allDay: 'bg-orange-500 text-white hover:bg-orange-600 dark:bg-orange-500/90 dark:hover:bg-orange-500', block: 'bg-orange-500/15 text-orange-800 border-orange-500 hover:bg-orange-500/25 dark:bg-orange-500/22 dark:text-orange-100' },
    teal: { dot: 'bg-teal-500', allDay: 'bg-teal-500 text-white hover:bg-teal-600 dark:bg-teal-500/90 dark:hover:bg-teal-500', block: 'bg-teal-500/12 text-teal-800 border-teal-500 hover:bg-teal-500/20 dark:bg-teal-500/22 dark:text-teal-100' },
    pink: { dot: 'bg-pink-500', allDay: 'bg-pink-500 text-white hover:bg-pink-600 dark:bg-pink-500/90 dark:hover:bg-pink-500', block: 'bg-pink-500/12 text-pink-800 border-pink-500 hover:bg-pink-500/20 dark:bg-pink-500/22 dark:text-pink-100' },
    indigo: { dot: 'bg-indigo-500', allDay: 'bg-indigo-500 text-white hover:bg-indigo-600 dark:bg-indigo-500/90 dark:hover:bg-indigo-500', block: 'bg-indigo-500/12 text-indigo-800 border-indigo-500 hover:bg-indigo-500/20 dark:bg-indigo-500/22 dark:text-indigo-100' },
    slate: { dot: 'bg-slate-500', allDay: 'bg-slate-500 text-white hover:bg-slate-600 dark:bg-slate-500/90 dark:hover:bg-slate-500', block: 'bg-slate-500/12 text-slate-800 border-slate-500 hover:bg-slate-500/20 dark:bg-slate-500/22 dark:text-slate-100' },
};

const TODAY_CLASS = 'bg-primary-600 text-white dark:bg-primary-500';

/** What the view works out before it draws. */
export function eventCalendarSettings(props: EventCalendarSettingsProps, config: NeuraKitStyleConfig = {}, t: (key: string) => string = (key) => key) {
    const asked = ([] as string[]).concat(props.views ?? VIEWS);
    const offered = VIEWS.filter((view) => asked.includes(view));
    const hourStart = Math.max(0, Math.min(23, phpInt(props.hourStart ?? 0)));
    const hourEnd = Math.max(hourStart + 1, Math.min(24, phpInt(props.hourEnd ?? 24)));
    const size = eventCalendarSize(props.size, config);
    const word = (key: string) => laravelTrans(t, key);

    return {
        views: offered.length ? offered : (['month'] as EventCalendarViewName[]),
        locale: props.locale ?? 'en',
        firstDay: phpInt(props.firstDayOfWeek ?? 0),
        hourStart,
        hourEnd,
        scrollTo: Math.max(hourStart, Math.min(hourEnd - 1, phpInt(props.scrollTo ?? 7))),
        hourHeight: size.hourHeight as number,
        miniCalendar: phpOn(props.showMiniCalendar),
        height: props.height ?? '40rem',
        labels: { month: word('Month'), week: word('Week'), day: word('Day'), agenda: word('Agenda') } as Record<EventCalendarViewName, string>,
        words: {
            today: word('Today'),
            previous: word('Previous'),
            next: word('Next'),
            views: word('Calendar view'),
            allDay: word('All day'),
            empty: word('No events this month'),
            close: word('Close'),
        },
        look: {
            root: cx(
                'flex flex-col overflow-hidden border border-edge bg-surface-raised text-fg',
                roundedClass(props.rounded ?? componentDefault('event-calendar', 'rounded', config), config),
                shadowClass(props.shadow ?? componentDefault('event-calendar', 'shadow', config), config),
            ),
            toolbar: cx('flex flex-wrap items-center gap-3 border-b border-edge', size.toolbar),
            title: cx('min-w-0 flex-1 truncate font-heading font-semibold text-fg', size.title),
            weekday: cx('text-center font-medium text-fg-muted', size.weekday),
            cell: cx(
                'group relative flex min-h-0 min-w-0 cursor-pointer flex-col border-b border-e border-separator transition-colors last:border-e-0 hover:bg-hover [&:nth-child(7n)]:border-e-0',
                size.monthCell,
            ),
            number: cx('flex items-center justify-center rounded-full font-medium tabular-nums', size.dayNumber),
            event: cx('flex w-full items-center gap-1 truncate rounded text-left transition-colors', size.event),
            eventDot: cx('shrink-0 rounded-full', size.eventDot),
            eventTime: cx('shrink-0 font-medium text-fg-muted tabular-nums', size.eventTime),
            overflow: cx('rounded px-1 py-0.5 text-left font-medium text-fg-muted hover:bg-active hover:text-fg', size.eventTime),
            gutter: cx('shrink-0 border-e border-separator', size.gutter),
            heading: cx('flex flex-1 flex-col items-center gap-0.5 transition-colors hover:bg-hover', size.colHeader),
            headingDay: cx('flex items-center justify-center rounded-full font-semibold tabular-nums', size.colHeaderDay),
            allDayLabel: cx('flex shrink-0 items-center justify-end border-e border-separator pe-2 text-mini font-medium text-fg-muted', size.gutter),
            allDayEvent: cx('truncate rounded text-left font-medium transition-colors', size.event),
            hourLabel: cx('absolute -top-2 right-2 text-fg-muted', size.hourLabel),
            block: cx('absolute z-10 flex flex-col overflow-hidden rounded-md border-l-2 text-left leading-tight transition-colors', size.timedEvent),
            group: cx('flex rounded-lg', size.agendaRow),
            groupDate: cx('flex shrink-0 flex-col items-center', size.agendaDate),
            groupDay: cx('mt-0.5 flex items-center justify-center rounded-full font-semibold tabular-nums', size.agendaDayNum),
        },
    };
}

export type EventCalendarSettings = ReturnType<typeof eventCalendarSettings>;

/** The view shown: the one asked for if it is offered, else the first. */
export const eventCalendarView = (view: unknown, { views }: EventCalendarSettings) => views.find((offered) => offered === view) ?? views[0];

/* ------------------------------------------------------------------ the days */

const pad = (n: number) => String(n).padStart(2, '0');
const keyOf = (date: Date) => date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
const dayOf = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const minutesOf = (date: Date) => date.getHours() * 60 + date.getMinutes();
const addDays = (date: Date, n: number) => {
    const next = new Date(date);
    next.setDate(next.getDate() + n);

    return next;
};

/** A day or a day and its hour, as written: the zone after them counts for nothing. */
function parse(value: unknown): Date | null {
    if (!value) return null;
    if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
    const [day, time] = String(value).trim().replace('T', ' ').split(' ');
    const [year, month, date] = day.split('-').map(Number);
    if (!year || !month || !date) return null;
    const [hours, minutes] = (time ?? '').split(':').map((part) => Number.parseInt(part, 10) || 0);

    return new Date(year, month - 1, date, hours ?? 0, minutes ?? 0);
}

/** The day the app gives (a day, a day and its hour, a Date), as the calendar holds it; none: today. */
export function eventCalendarDate(value: unknown): string {
    return keyOf(parse(value) ?? new Date());
}

type Write = (date: Date, options: Intl.DateTimeFormatOptions) => string;

/**
 * toLocaleDateString() and toLocaleTimeString(), each formatter made once a drawing: a month writes
 * over a hundred. No longer: a formatter keeps the time zone it was made in, the page may not.
 */
function writer(locale: string): Write {
    const formats = new Map<string, Intl.DateTimeFormat>();

    return (date, options) => {
        const key = JSON.stringify(options);
        let format = formats.get(key);
        if (!format) formats.set(key, (format = new Intl.DateTimeFormat(locale, options)));

        return format.format(date);
    };
}

/** An event as the calendar reads it. */
interface Entry {
    key: string;
    title: string;
    location: string | null;
    color: string;
    allDay: boolean;
    start: Date;
    end: Date;
    startKey: string;
    /** Its last day. */
    endKey: string;
    raw: EventCalendarEvent;
}

interface Block extends Entry {
    startMin: number;
    endMin: number;
    column: number;
    columns: number;
}

function entriesOf(events: readonly EventCalendarEvent[]): Entry[] {
    const seen = new Set<string>();

    return events.map((event, index) => {
        const start = parse(event.start) ?? new Date();
        const allDay = Boolean(event.allDay);
        let end = parse(event.end);
        // Without an end: an hour by the clock, or what is left of the day.
        if (!end) end = allDay ? start : new Date(start.getFullYear(), start.getMonth(), start.getDate(), Math.min(24, start.getHours() + 1), start.getHours() < 23 ? start.getMinutes() : 0);
        if (end < start) end = start;
        // Up to midnight is not the next day.
        const last = !allDay && end > start && minutesOf(end) === 0 ? addDays(end, -1) : end;
        let key = String(event.id ?? 'ev-' + index);
        if (seen.has(key)) key += '#' + index;
        seen.add(key);

        return {
            key,
            title: String(event.title ?? 'Untitled'),
            location: event.location ?? null,
            color: own(COLORS, event.color) ? (event.color as string) : 'blue',
            allDay,
            start,
            end,
            startKey: keyOf(start),
            endKey: keyOf(last),
            raw: event,
        };
    });
}

const covers = (entry: Entry, key: string) => entry.startKey <= key && entry.endKey >= key;
/** Drawn as a bar: all day, or more than a day. */
const isBar = (entry: Entry) => entry.allDay || entry.startKey !== entry.endKey;

/** Events that overlap share the day's width: each takes the first column free at its start. */
function assignColumns(list: Block[]): Block[] {
    const blocks = list.sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);
    let cluster: Block[] = [];
    let clusterEnd = -Infinity;
    const settle = () => {
        const ends: number[] = [];
        for (const block of cluster) {
            const free = ends.findIndex((end) => end <= block.startMin);
            block.column = free === -1 ? ends.length : free;
            ends[block.column] = block.endMin;
        }
        for (const block of cluster) block.columns = ends.length;
    };
    for (const block of blocks) {
        if (cluster.length && block.startMin >= clusterEnd) {
            settle();
            cluster = [];
            clusterEnd = -Infinity;
        }
        cluster.push(block);
        clusterEnd = Math.max(clusterEnd, block.endMin);
    }
    settle();

    return blocks;
}

export interface EventCalendarHost {
    root(): HTMLElement | null;
    /** What the views are drawn in. */
    stage(): HTMLElement | null;
    /** What scrolls through the hours. */
    scroller(): HTMLElement | null;
    /** The app's events. */
    events(): readonly EventCalendarEvent[] | null | undefined;
    /** Draws again, then calls rendered(). */
    render(): void;
    /** Another date or another view, the calendar's doing. */
    dated(date: string): void;
    viewed(view: EventCalendarViewName): void;
    /** What was sent from the root, for the app's callbacks. */
    sent<Name extends keyof EventCalendarEvents>(name: Name, detail: EventCalendarEvents[Name]): void;
}

/** The view's x-data, outside Alpine. `settings` is read each time: new ones count at once. */
export function createEventCalendar(host: EventCalendarHost, settings: () => EventCalendarSettings, initial: { date?: unknown; view?: unknown }) {
    const state = {
        view: eventCalendarView(initial.view, settings()),
        /** The day the calendar is on: its month, its week. */
        date: eventCalendarDate(initial.date),
        now: new Date(),
        /** The day whose events are all listed, over it. */
        more: null as { key: string; left: number; top: number } | null,
        /** The room the grid's scroll bar takes. */
        scrollbar: 0,
    };
    let alive = false;
    let announced = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    let observer: ResizeObserver | null = null;
    let tasks: Array<() => void> = [];

    const focused = () => parse(state.date) ?? new Date();
    const isToday = (date: Date) => keyOf(date) === keyOf(state.now);
    const startOfWeek = (date: Date) => {
        const day = dayOf(date);

        return addDays(day, -((day.getDay() - settings().firstDay + 7) % 7));
    };

    function send<Name extends keyof EventCalendarEvents>(name: Name, detail: EventCalendarEvents[Name]) {
        host.root()?.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true, cancelable: true }));
        host.sent(name, detail);
    }

    function sendRange() {
        const day = focused();
        let start = day;
        let end = day;
        if (state.view === 'week') {
            start = startOfWeek(day);
            end = addDays(start, 6);
        } else if (state.view !== 'day') {
            start = new Date(day.getFullYear(), day.getMonth(), 1);
            end = new Date(day.getFullYear(), day.getMonth() + 1, 0);
        }
        send('range-changed', { view: state.view, start: keyOf(start), end: keyOf(end) });
    }

    function scrollGrid() {
        const grid = host.scroller();
        const { scrollTo, hourStart, hourHeight } = settings();
        if (grid) grid.scrollTop = (scrollTo - hourStart) * hourHeight - 8;
    }

    /** The view's two watchers: each change closes the list of a day and says the range. */
    function change(next: { date?: string; view?: EventCalendarViewName }, own = true) {
        const dated = next.date !== undefined && next.date !== state.date;
        const viewed = next.view !== undefined && next.view !== state.view;
        if (!dated && !viewed) return;
        if (dated) state.date = next.date!;
        if (viewed) {
            state.view = next.view!;
            tasks.push(scrollGrid);
        }
        state.more = null;
        host.render();
        if (own && dated) host.dated(state.date);
        if (own && viewed) host.viewed(state.view);
        if (!alive) return;
        if (viewed) sendRange();
        if (dated) sendRange();
    }

    function goToDate(date: string, view?: EventCalendarViewName) {
        if (!date) return;
        change({ date, view: view && settings().views.includes(view) ? view : undefined });
    }

    /** A click on an event is not one on the day or the hour under it. */
    const onEvent = (event: Event) => (event.target as Element | null)?.closest?.('[data-event]') != null;

    /* ----------------------------------------------------------------- drawn */

    function draw() {
        const { locale, firstDay, hourStart, hourEnd, hourHeight, look } = settings();
        const write = writer(locale);
        const entries = entriesOf(host.events() ?? []);
        const day = focused();
        const year = day.getFullYear();
        const month = day.getMonth();
        const minuteHeight = hourHeight / 60;
        const time = (date: Date) => write(date, { hour: 'numeric', minute: '2-digit' }).replace(':00', '');
        const range = (entry: Entry) => (entry.allDay ? 'All day' : time(entry.start) + ' – ' + time(entry.end));
        const byStart = (a: Entry, b: Entry) => a.start.getTime() - b.start.getTime();
        const ofDay = (key: string) =>
            entries.filter((entry) => covers(entry, key)).sort((a, b) => Number(isBar(b)) - Number(isBar(a)) || byStart(a, b));

        const line = (entry: Entry) => {
            const bar = isBar(entry);
            const color = COLORS[entry.color];

            return {
                key: entry.key,
                event: entry.raw,
                title: entry.title,
                /** The hour it starts at, and as it is shown: none on a bar. */
                start: time(entry.start),
                time: bar ? null : time(entry.start),
                range: range(entry),
                location: entry.location,
                dot: color.dot,
                className: cx(look.event, bar ? color.allDay + ' font-medium' : 'hover:bg-active'),
                barClass: cx(look.allDayEvent, color.allDay),
                titleClass: cx('truncate', !bar && 'text-fg'),
            };
        };

        const weeks = Array.from({ length: 6 }, (_, week) =>
            Array.from({ length: 7 }, (_, index) => {
                const first = new Date(year, month, 1);
                const offset = (first.getDay() - firstDay + 7) % 7;
                const date = new Date(year, month, 1 - offset + week * 7 + index);
                const key = keyOf(date);
                const inMonth = date.getMonth() === month;
                const events = ofDay(key);
                const rest = Math.max(0, events.length - 3);

                return {
                    key,
                    date: date.getDate(),
                    className: cx(look.cell, !inMonth && 'bg-surface-inset/40'),
                    numberClass: cx(look.number, isToday(date) ? TODAY_CLASS : inMonth ? 'text-fg' : 'text-fg-disabled'),
                    events: events.slice(0, 3).map(line),
                    more: rest ? '+ ' + rest + ' more' : null,
                };
            }),
        );

        const lo = hourStart * 60;
        const hi = hourEnd * 60;
        const now = minutesOf(state.now);
        const start = startOfWeek(day);
        const dates = state.view === 'day' ? [day] : Array.from({ length: 7 }, (_, index) => addDays(start, index));
        const columns = dates.map((date) => {
            const key = keyOf(date);
            const today = isToday(date);
            const covering = entries.filter((entry) => covers(entry, key));
            const blocks = assignColumns(
                covering
                    .filter((entry) => !isBar(entry))
                    .map((entry) => {
                        const startMin = minutesOf(entry.start);
                        // Midnight is this day's last minute.
                        let endMin = keyOf(entry.end) === key ? minutesOf(entry.end) : 24 * 60;
                        if (endMin <= startMin) endMin = startMin + 30;

                        return { ...entry, startMin, endMin, column: 0, columns: 1 };
                    })
                    .filter((block) => block.endMin > lo && block.startMin < hi)
                    .map((block) => {
                        const startMin = Math.max(lo, block.startMin);

                        return { ...block, startMin, endMin: Math.min(hi, Math.max(block.endMin, startMin + 20)) };
                    }),
            );

            return {
                key,
                date,
                weekday: write(date, { weekday: 'short' }),
                day: date.getDate(),
                dayClass: cx(look.headingDay, today ? TODAY_CLASS : 'text-fg'),
                className: cx('relative flex-1', today && 'bg-primary-500/[0.04]'),
                allDay: covering.filter(isBar).sort(byStart).map(line),
                blocks: blocks.map((block) => {
                    const minutes = block.endMin - block.startMin;
                    const width = 100 / block.columns;

                    return {
                        key: block.key,
                        event: block.raw,
                        title: block.title,
                        range: range(block),
                        location: block.location,
                        className: cx(look.block, COLORS[block.color].block),
                        style: {
                            top: `${(block.startMin - lo) * minuteHeight}px`,
                            height: `${Math.max(minutes * minuteHeight, 20)}px`,
                            left: `calc(${block.column * width}% + 2px)`,
                            width: `calc(${width}% - 4px)`,
                        },
                        showRange: minutes >= 40,
                        showLocation: Boolean(block.location) && minutes >= 60,
                    };
                }),
                /** Where the line of the present minute is. */
                now: today && now >= lo && now <= hi ? `${(now - lo) * minuteHeight}px` : null,
            };
        });

        const agenda = Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, index) => new Date(year, month, index + 1))
            .map((date) => ({ date, key: keyOf(date), events: ofDay(keyOf(date)) }))
            .filter(({ events }) => events.length > 0)
            .map(({ date, key, events }) => ({
                key,
                weekday: write(date, { weekday: 'short' }),
                day: date.getDate(),
                dayClass: cx(look.groupDay, isToday(date) ? TODAY_CLASS : 'text-fg'),
                events: events.map(line),
            }));

        return {
            title: titleOf(day, write),
            // 1 January 2023 was a Sunday.
            weekDays: Array.from({ length: 7 }, (_, index) => new Date(2023, 0, 1 + ((firstDay + index) % 7))).map((date) => ({
                short: write(date, { weekday: 'short' }),
                narrow: write(date, { weekday: 'narrow' }),
            })),
            weeks,
            columns,
            columnsClass: state.view === 'day' ? '' : 'divide-x divide-separator',
            hasAllDay: columns.some((column) => column.allDay.length > 0),
            hours: Array.from({ length: hourEnd - hourStart }, (_, index) => hourStart + index).map((hour) => ({
                hour,
                label: write(new Date(2023, 0, 1, hour, 0), { hour: 'numeric' }),
            })),
            hourHeight: `${hourHeight}px`,
            gridHeight: `${(hourEnd - hourStart) * hourHeight}px`,
            agenda,
            more: state.more && {
                label: write(parse(state.more.key)!, { weekday: 'long', month: 'long', day: 'numeric' }),
                events: ofDay(state.more.key).map(line),
                style: { left: `${state.more.left}px`, top: `${state.more.top}px` },
            },
        };
    }

    function titleOf(day: Date, write: Write): string {
        if (state.view === 'day') return write(day, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
        if (state.view !== 'week') return write(day, { month: 'long', year: 'numeric' });
        const start = startOfWeek(day);
        const end = addDays(start, 6);

        return (
            write(start, { month: 'short', day: 'numeric' }) +
            ' – ' +
            (start.getMonth() === end.getMonth() ? end.getDate() + ', ' + end.getFullYear() : write(end, { month: 'short', day: 'numeric', year: 'numeric' }))
        );
    }

    /* ------------------------------------------------------------------- api */

    /** A month, a week or a day back or on. */
    function go(step: 1 | -1) {
        const day = focused();
        if (state.view === 'day') change({ date: keyOf(addDays(day, step)) });
        else if (state.view === 'week') change({ date: keyOf(addDays(day, step * 7)) });
        else change({ date: keyOf(new Date(day.getFullYear(), day.getMonth() + step, 1)) });
    }

    return {
        state,
        draw,
        /** Once in the page: the days are drawn from here on, in the browser's own day and words. */
        attach() {
            alive = true;
            state.now = new Date();
            timer = setInterval(() => {
                state.now = new Date();
                host.render();
            }, 60000);
            const grid = host.scroller();
            if (grid && typeof ResizeObserver !== 'undefined') {
                observer = new ResizeObserver(() => {
                    const room = grid.offsetWidth - grid.clientWidth;
                    if (room === state.scrollbar) return;
                    state.scrollbar = room;
                    host.render();
                });
                observer.observe(grid);
            }
            tasks.push(scrollGrid);
            host.render();
            if (announced) return;
            announced = true;
            sendRange();
        },
        destroy() {
            alive = false;
            tasks = [];
            clearInterval(timer);
            observer?.disconnect();
            observer = null;
        },
        /** Once drawn: what waited for it. */
        rendered() {
            if (!alive) return;
            const due = tasks;
            tasks = [];
            due.forEach((task) => task());
        },
        /** The app's date and view, when they change. */
        given(next: { date?: unknown; view?: unknown }) {
            change(
                {
                    date: next.date === undefined ? undefined : eventCalendarDate(next.date),
                    view: next.view === undefined ? undefined : eventCalendarView(next.view, settings()),
                },
                false,
            );
        },
        previous: () => go(-1),
        next: () => go(1),
        today: () => change({ date: keyOf(new Date()) }),
        goToDate,
        setView(view: EventCalendarViewName) {
            if (settings().views.includes(view)) change({ view });
        },
        selectDay(date: string, event: Event) {
            if (!onEvent(event)) send('day-selected', { date });
        },
        selectSlot(date: Date, hour: number, event: Event) {
            if (onEvent(event)) return;
            const start = new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour, 0);
            // The next hour on the clock, not sixty minutes on: they differ when the clocks go back.
            const end = new Date(date.getFullYear(), date.getMonth(), date.getDate(), start.getHours() + 1, 0);
            const hourOf = (at: Date) => keyOf(at) + ' ' + pad(at.getHours()) + ':00';
            send('slot-selected', { start: hourOf(start), end: hourOf(end) });
        },
        openEvent(event: EventCalendarEvent) {
            if (state.more) {
                state.more = null;
                host.render();
            }
            send('event-clicked', { event });
        },
        /** All the events of a day, listed over its cell, inside the calendar. */
        showMore(key: string, button: Element) {
            const stage = host.stage();
            const cell = button.closest('[data-cell]');
            if (!stage || !cell) return;
            const frame = stage.getBoundingClientRect();
            const rect = cell.getBoundingClientRect();
            const within = (at: number, room: number) => Math.max(8, Math.min(at, room));
            state.more = { key, left: within(rect.left - frame.left, stage.clientWidth - 264), top: within(rect.top - frame.top, stage.clientHeight - 268) };
            host.render();
        },
        closeMore() {
            state.more = null;
            host.render();
        },
    };
}

export type EventCalendarEngine = ReturnType<typeof createEventCalendar>;
export type EventCalendarDrawing = ReturnType<EventCalendarEngine['draw']>;
export type EventCalendarLine = EventCalendarDrawing['agenda'][number]['events'][number];
