import { componentDefault, eventCalendarSize, roundedClass, shadowClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { cx, laravelTrans, own, phpInt, phpOn } from './utils';

/**
 * <neura::event-calendar> (packages/laravel/resources/views/neura/event-calendar) and its script
 * (packages/laravel/resources/js/features/data/event-calendar.ts), outside Alpine: a month, a week,
 * a day or a list of events. The app owns them. What is dragged, stretched, drawn or dropped here is
 * shown at once and told by an event; the events the app gives next win. Hours are the ones written
 * in the event, whatever zone follows them (a Date is read in the browser's), and every date is
 * worked out from its parts (day, hour, minute), in no zone: a move over the night the clocks change
 * keeps its hours and its length.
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
    /** On its card (`details`). */
    description?: string | null;
    /** false: this one stays where it is, whatever the calendar's `editable`. */
    editable?: boolean;
    /** Whatever else the app keeps on it: given back when it is clicked. */
    [key: string]: unknown;
}

/** Where something goes: days ('2026-05-13') with `allDay`, days and hours ('2026-05-13 10:15') without. */
export interface EventCalendarPlace {
    start: string;
    end: string;
    allDay: boolean;
}

/** An event moved or stretched. `event` is it as it is now; `revert()` puts it back, when the app cannot take it. */
export interface EventCalendarChange extends EventCalendarPlace {
    event: EventCalendarEvent;
    previous: { start: string | Date; end: string | Date | null; allDay: boolean };
    revert: () => void;
}

/** What each event of the calendar carries: the detail of the view's own DOM events. */
export interface EventCalendarEvents {
    'event-clicked': { event: EventCalendarEvent };
    'day-selected': { date: string };
    /** An hour clicked, or the hours or days a new event was drawn over. */
    'slot-selected': EventCalendarPlace;
    'range-changed': { view: EventCalendarViewName; start: string; end: string };
    'event-moved': EventCalendarChange;
    'event-resized': EventCalendarChange;
    /** Dragged with Alt or Ctrl: a new event, without an id, to keep. `source` did not move. */
    'event-copied': EventCalendarPlace & { event: EventCalendarEvent; source: EventCalendarEvent };
    /** Something of the page (`data-calendar-event`) let go over a day or an hour. */
    'event-dropped': EventCalendarPlace & { event: Partial<EventCalendarEvent> & { duration?: number } };
    /** Edit and Delete of its card, and the Delete key: asked of the app. */
    'event-edit': { event: EventCalendarEvent };
    'event-delete': { event: EventCalendarEvent };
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
    /** Events are moved, stretched, copied and drawn, by hand or from the keyboard. */
    editable?: boolean;
    /** Minutes a drag moves by: 15. */
    snap?: number | string;
    /** A click on an event opens a card about it. */
    details?: boolean;
    /** Any CSS length. */
    height?: string;
    rounded?: string;
    shadow?: string;
    size?: string;
}

const VIEWS: EventCalendarViewName[] = ['month', 'week', 'day', 'agenda'];

/** What the view's icons draw: Heroicons mini, 20×20, filled; its outline ones, 24×24, below. */
export const EVENT_CALENDAR_ICONS: Record<EventCalendarViewName | 'chevronDown' | 'pencil' | 'trash', ReadonlyArray<{ d: string; evenOdd?: boolean }>> = {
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
    pencil: [
        { d: 'M5.43306 13.9168L6.69485 10.7623C6.89603 10.2593 7.19728 9.80249 7.58033 9.41945L14.4995 2.50071C15.3279 1.67229 16.6711 1.67229 17.4995 2.50072C18.3279 3.32914 18.3279 4.67229 17.4995 5.50072L10.5803 12.4194C10.1973 12.8025 9.74042 13.1037 9.23746 13.3049L6.08299 14.5667C5.67484 14.73 5.2698 14.3249 5.43306 13.9168Z' },
        { d: 'M3.5 5.75C3.5 5.05964 4.05964 4.5 4.75 4.5H10C10.4142 4.5 10.75 4.16421 10.75 3.75C10.75 3.33579 10.4142 3 10 3H4.75C3.23122 3 2 4.23122 2 5.75V15.25C2 16.7688 3.23122 18 4.75 18H14.25C15.7688 18 17 16.7688 17 15.25V10C17 9.58579 16.6642 9.25 16.25 9.25C15.8358 9.25 15.5 9.58579 15.5 10V15.25C15.5 15.9404 14.9404 16.5 14.25 16.5H4.75C4.05964 16.5 3.5 15.9404 3.5 15.25V5.75Z' },
    ],
    trash: [
        { evenOdd: true, d: 'M8.75 1C7.23122 1 6 2.23122 6 3.75V4.1927C5.20472 4.26972 4.41602 4.36947 3.63458 4.49129C3.22531 4.5551 2.94525 4.9386 3.00906 5.34787C3.07286 5.75714 3.45637 6.0372 3.86564 5.97339L4.01355 5.95062L4.85504 16.4693C4.96938 17.8985 6.16254 19 7.59629 19H12.4035C13.8372 19 15.0304 17.8985 15.1447 16.4693L15.9862 5.95055L16.1346 5.97339C16.5438 6.0372 16.9274 5.75714 16.9912 5.34787C17.055 4.9386 16.7749 4.5551 16.3656 4.49129C15.5841 4.36946 14.7954 4.2697 14 4.19268V3.75C14 2.23122 12.7688 1 11.25 1H8.75ZM10.0001 4C10.8395 4 11.673 4.02523 12.5 4.07499V3.75C12.5 3.05964 11.9404 2.5 11.25 2.5H8.75C8.05964 2.5 7.5 3.05964 7.5 3.75V4.075C8.32707 4.02524 9.16068 4 10.0001 4ZM8.57948 7.72002C8.56292 7.30614 8.21398 6.98404 7.8001 7.0006C7.38622 7.01716 7.06412 7.36609 7.08068 7.77998L7.38069 15.28C7.39725 15.6939 7.74619 16.016 8.16007 15.9994C8.57395 15.9828 8.89605 15.6339 8.87949 15.22L8.57948 7.72002ZM12.9195 7.77998C12.936 7.36609 12.614 7.01715 12.2001 7.0006C11.7862 6.98404 11.4372 7.30614 11.4207 7.72002L11.1207 15.22C11.1041 15.6339 11.4262 15.9828 11.8401 15.9994C12.254 16.016 12.6029 15.6939 12.6195 15.28L12.9195 7.77998Z' },
    ],
};

/** Outline, 24×24, stroke 1.5: the empty list's, and the card's two. */
export const EVENT_CALENDAR_OUTLINE = {
    calendar: ['M6.75 3V5.25M17.25 3V5.25M3 18.75V7.5C3 6.25736 4.00736 5.25 5.25 5.25H18.75C19.9926 5.25 21 6.25736 21 7.5V18.75M3 18.75C3 19.9926 4.00736 21 5.25 21H18.75C19.9926 21 21 19.9926 21 18.75M3 18.75V11.25C3 10.0074 4.00736 9 5.25 9H18.75C19.9926 9 21 10.0074 21 11.25V18.75'],
    place: ['M15 10.5C15 12.1569 13.6569 13.5 12 13.5C10.3431 13.5 9 12.1569 9 10.5C9 8.84315 10.3431 7.5 12 7.5C13.6569 7.5 15 8.84315 15 10.5Z', 'M19.5 10.5C19.5 17.6421 12 21.75 12 21.75C12 21.75 4.5 17.6421 4.5 10.5C4.5 6.35786 7.85786 3 12 3C16.1421 3 19.5 6.35786 19.5 10.5Z'],
    text: ['M3.75 6.75H20.25M3.75 12H20.25M3.75 17.25H12'],
} as const;


/** The view's class strings that take no size; the rest of its look is in the theme (event-calendar.css). */
export const EVENT_CALENDAR_CLASSES = {
    nav: 'flex items-center gap-0.5',
    tools: 'flex items-center gap-2',
    tabs: 'hidden items-center gap-0.5 rounded-lg bg-surface-inset p-0.5 sm:flex',
    tab: 'rounded-md px-2.5 py-1 text-ui font-medium text-fg-secondary transition-colors hover:text-fg aria-selected:bg-surface-raised aria-selected:text-fg aria-selected:shadow-sm',
    compact: 'sm:hidden',
    body: 'flex min-h-0 flex-1',
    side: 'hidden w-72 shrink-0 flex-col gap-4 overflow-y-auto border-e border-edge p-3 lg:flex',
    mini: 'flex justify-center',
    miniCalendar: '[&>div]:border-0 [&>div]:bg-transparent [&>div]:p-0 [&>div]:shadow-none',
    sidebar: 'border-t border-separator pt-4',
    stage: 'nk-ec-stage relative flex min-w-0 flex-1 flex-col',
    frame: 'flex min-h-0 flex-1 flex-col',
    weekdays: 'grid grid-cols-7 border-b border-separator',
    weekdayShort: 'hidden sm:inline',
    weekdayNarrow: 'sm:hidden',
    weeks: 'grid min-h-0 flex-1 auto-rows-fr',
    headings: 'flex border-b border-separator',
    allDay: 'flex border-b border-edge',
    scroll: 'relative min-h-0 flex-1 overflow-y-auto',
    grid: 'flex',
    agenda: 'min-h-0 flex-1 overflow-y-auto',
    empty: 'flex h-full flex-col items-center justify-center gap-2 py-16 text-center',
    emptyIcon: 'size-8 text-fg-disabled',
    emptyText: 'text-ui text-fg-muted',
    groupWeekday: 'text-xs text-fg-secondary',
    groupEvents: 'flex min-w-0 flex-1 flex-col gap-0.5',
    rowTitle: 'min-w-0 truncate text-ui font-medium text-fg',
    veil: 'absolute inset-0 z-30',
    more: 'nk-ec-card nk-menu-motion w-64 p-1.5',
    moreHead: 'flex items-center justify-between ps-2 pb-1',
    moreTitle: 'text-ui font-semibold text-fg',
    moreEvents: 'flex max-h-56 flex-col gap-px overflow-y-auto',
    moreText: 'min-w-0 flex-1 truncate text-ui text-fg',
    moreTime: 'shrink-0 text-xs tabular-nums text-fg-secondary',
    card: 'nk-ec-card nk-menu-motion w-72',
    cardHead: 'flex items-start gap-2.5 p-3 pb-2.5',
    cardBody: 'min-w-0 flex-1',
    cardTitle: 'break-words text-sm font-semibold leading-snug text-fg',
    cardWhen: 'mt-0.5 text-xs tabular-nums text-fg-secondary',
    cardClose: '-me-1 -mt-1',
    cardMore: 'flex flex-col gap-1.5 px-3 pb-3 text-xs text-fg-secondary',
    cardPlace: 'flex items-center gap-2.5',
    cardPlaceIcon: 'size-3.5 shrink-0 text-fg-muted',
    cardPlaceText: 'min-w-0 truncate',
    cardText: 'flex gap-2.5',
    cardTextIcon: 'mt-px size-3.5 shrink-0 text-fg-muted',
    cardTextBody: 'line-clamp-4 min-w-0 whitespace-pre-line',
    cardActions: 'flex gap-1.5 border-t border-separator p-1.5',
    carriedText: 'min-w-0 truncate',
} as const;

const COLORS = ['blue', 'emerald', 'violet', 'amber', 'rose', 'sky', 'orange', 'teal', 'pink', 'indigo', 'slate'];

/** What the view works out before it draws. */
export function eventCalendarSettings(props: EventCalendarSettingsProps, config: NeuraKitStyleConfig = {}, t: (key: string) => string = (key) => key) {
    const asked = ([] as string[]).concat(props.views ?? VIEWS);
    const offered = VIEWS.filter((view) => asked.includes(view));
    const hourStart = Math.max(0, Math.min(23, phpInt(props.hourStart ?? 0)));
    const hourEnd = Math.max(hourStart + 1, Math.min(24, phpInt(props.hourEnd ?? 24)));
    const size = eventCalendarSize(props.size, config) as ReturnType<typeof eventCalendarSize> & { barHeight?: number; dayHead?: number };
    const hourHeight = size.hourHeight as number;
    // A size of the app's own may not say them.
    const barHeight = size.barHeight ?? 24;
    const dayHead = size.dayHead ?? 32;
    const word = (key: string) => laravelTrans(t, key);

    return {
        views: offered.length ? offered : (['month'] as EventCalendarViewName[]),
        locale: props.locale ?? 'en',
        firstDay: phpInt(props.firstDayOfWeek ?? 0),
        hourStart,
        hourEnd,
        scrollTo: Math.max(hourStart, Math.min(hourEnd - 1, phpInt(props.scrollTo ?? 7))),
        hourHeight,
        barHeight,
        dayHead,
        miniCalendar: phpOn(props.showMiniCalendar),
        editable: phpOn(props.editable),
        snap: Math.max(1, phpInt(props.snap ?? 15)),
        details: phpOn(props.details),
        labels: { month: word('Month'), week: word('Week'), day: word('Day'), agenda: word('Agenda') } as Record<EventCalendarViewName, string>,
        words: {
            today: word('Today'),
            previous: word('Previous'),
            next: word('Next'),
            views: word('Calendar view'),
            allDay: word('All day'),
            empty: word('No events this month'),
            close: word('Close'),
            untitled: word('Untitled'),
            more: word('+ :count more'),
            newEvent: word('New event'),
            edit: word('Edit'),
            delete: word('Delete'),
        },
        /** On the root: its height, and the pixels the style sheet lays the days out with. */
        style: { height: props.height ?? '40rem', '--nk-ec-bar': `${barHeight}px`, '--nk-ec-head': `${dayHead}px`, '--nk-ec-hour': `${hourHeight}px` } as Record<string, string>,
        look: {
            root: cx(
                'nk-event-calendar flex flex-col overflow-hidden border border-edge text-fg',
                roundedClass(props.rounded ?? componentDefault('event-calendar', 'rounded', config), config),
                shadowClass(props.shadow ?? componentDefault('event-calendar', 'shadow', config), config),
            ),
            toolbar: cx('nk-ec-toolbar flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-edge', size.toolbar),
            title: cx('min-w-0 flex-1 truncate font-heading font-semibold tracking-tight text-fg', size.title),
            weekday: cx('nk-ec-weekday', size.weekday),
            number: cx('nk-ec-date', size.dayNumber),
            bar: cx('nk-ec-bar', size.event),
            barTime: cx('nk-ec-time', size.eventTime),
            more: cx('nk-ec-more', size.eventTime),
            gutterHead: cx('shrink-0', size.gutter),
            heading: cx('nk-ec-heading', size.colHeader),
            headingDay: cx('nk-ec-date', size.colHeaderDay),
            allDayLabel: cx('flex shrink-0 items-start justify-end pe-2 pt-1.5 text-fg-secondary', size.hourLabel, size.gutter),
            gutter: cx('relative shrink-0', size.gutter),
            hour: cx('nk-ec-hour', size.hourLabel),
            nowTime: cx('nk-ec-now-time', size.hourLabel),
            block: cx('nk-ec-block', size.timedEvent),
            slot: cx('nk-ec-new', size.timedEvent),
            group: cx('nk-ec-agenda-day', size.agendaRow),
            groupDate: cx('flex shrink-0 items-baseline gap-2', size.agendaDate),
            groupDay: cx('nk-ec-date', size.agendaDayNum),
        },
    };
}

export type EventCalendarSettings = ReturnType<typeof eventCalendarSettings>;

/** The view shown: the one asked for if it is offered, else the first. */
export const eventCalendarView = (view: unknown, { views }: EventCalendarSettings) => views.find((offered) => offered === view) ?? views[0];

/* ------------------------------------------------------------------ the days */

/*
 * A day and its hour as written, held in a Date as if they were UTC's: every day has all its hours
 * there. In the browser's zone one is missing the night the clocks go forward, and a start put in it
 * slid past its end. Such a date is read by its UTC parts and said in UTC; the browser's own, now or
 * a Date of the app's, comes in through wall().
 */
const DAY = 24 * 60;
const made = (year: number, month: number, day: number, minutes = 0) => new Date(Date.UTC(year, month, day, 0, minutes));
const wall = (date: Date) => made(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours() * 60 + date.getMinutes());
const pad = (n: number) => String(n).padStart(2, '0');
const keyOf = (date: Date) => `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
const minutesOf = (date: Date) => date.getUTCHours() * 60 + date.getUTCMinutes();
const at = (day: Date, minutes: number) => made(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), minutes);
const addDays = (date: Date, days: number) => at(date, days * DAY + minutesOf(date));
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

/** A day or a day and its hour, as written: the zone after them counts for nothing. */
function parse(value: unknown): Date | null {
    if (!value) return null;
    if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : wall(value);
    const [day, time] = String(value).trim().replace('T', ' ').split(' ');
    const [year, month, date] = day.split('-').map(Number);
    if (!year || !month || !date) return null;
    // 30Z is thirty.
    const [hours, minutes] = (time ?? '').split(':').map((part) => Number.parseInt(part, 10) || 0);
    const read = made(year, month - 1, date, (hours || 0) * 60 + (minutes || 0));

    return Number.isNaN(read.getTime()) ? null : read;
}
const dayOf = (key: string) => parse(key)!;

/** From one day to another. */
const daysBetween = (from: string, to: string) => (dayOf(to).getTime() - dayOf(from).getTime()) / 864e5;
/** Minutes on the clock from one date to another. */
const lengthOf = (from: Date, to: Date) => (to.getTime() - from.getTime()) / 6e4;

interface Span {
    start: Date;
    end: Date;
    allDay: boolean;
}

/** Up to midnight is not the next day. */
const lastKey = ({ start, end, allDay }: Span) => keyOf(!allDay && end > start && minutesOf(end) === 0 ? addDays(end, -1) : end);
/** As the app writes them: a day, or a day and an hour. */
const written = (date: Date, allDay: boolean) => (allDay ? keyOf(date) : `${keyOf(date)} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`);
const place = ({ start, end, allDay }: Span): EventCalendarPlace => ({ start: written(start, allDay), end: written(end, allDay), allDay });
const sameSpan = (a: Span, b: Span) => a.allDay === b.allDay && +a.start === +b.start && +a.end === +b.end;

/** The day the app gives (a day, a day and its hour, a Date), as the calendar holds it; none: today. */
export function eventCalendarDate(value: unknown): string {
    return keyOf(parse(value) ?? wall(new Date()));
}

/**
 * toLocaleDateString() and toLocaleTimeString(), each formatter made once a drawing: a month writes
 * over a hundred.
 */
function speaker(locale: string, allDay: string) {
    const formats = new Map<string, Intl.DateTimeFormat>();
    const say = (date: Date, options: Intl.DateTimeFormatOptions) => {
        const key = JSON.stringify(options);
        let format = formats.get(key);
        if (!format) formats.set(key, (format = new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' })));

        return format.format(date);
    };
    const time = (date: Date) => say(date, { hour: 'numeric', minute: '2-digit' }).replace(':00', '');
    const range = (span: Span) => (span.allDay ? allDay : `${time(span.start)} – ${time(span.end)}`);

    return {
        say,
        time,
        range,
        /** Its day or days, and its hours. */
        when(span: Span) {
            const day: Intl.DateTimeFormatOptions = { weekday: 'short', month: 'short', day: 'numeric' };
            const [from, to] = [say(span.start, day), say(dayOf(lastKey(span)), day)];
            if (from !== to) return span.allDay ? `${from} – ${to}` : `${from}, ${time(span.start)} – ${to}, ${time(span.end)}`;

            return `${from} · ${range(span)}`;
        },
    };
}

/* ---------------------------------------------------------------- the events */

/** An event as it is drawn; `long`: all day, or over several days. */
export interface EventCalendarEntry extends Span {
    id: string;
    title: string;
    location: string | null;
    description: string | null;
    color: string;
    long: boolean;
    startKey: string;
    /** Its last day. */
    endKey: string;
    editable: boolean;
    /** The one being dragged, where it would go. */
    held: boolean;
    raw: EventCalendarEvent;
}

/** An event in a row of days: from which one, over how many, on which line. */
interface Bar {
    ev: EventCalendarEntry;
    from: number;
    span: number;
    lane: number;
    /** It began before the row, or goes on after it. */
    before: boolean;
    after: boolean;
}

/** An event in a day's hours, beside those at the same time. */
interface Block extends EventCalendarEntry {
    startMin: number;
    endMin: number;
    column: number;
    columns: number;
}

/** Events side by side where they overlap. */
function sideBySide(blocks: Block[]): Block[] {
    const sorted = blocks.slice().sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);
    let cluster: Block[] = [];
    let clusterEnd = -Infinity;
    const settle = () => {
        const ends: number[] = [];
        for (const block of cluster) {
            const free = ends.findIndex((end) => end <= block.startMin);
            block.column = free < 0 ? ends.length : free;
            ends[block.column] = block.endMin;
        }
        for (const block of cluster) block.columns = ends.length;
        cluster = [];
        clusterEnd = -Infinity;
    };
    for (const block of sorted) {
        if (cluster.length && block.startMin >= clusterEnd) settle();
        cluster.push(block);
        clusterEnd = Math.max(clusterEnd, block.endMin);
    }
    settle();

    return sorted;
}

const byDay = (a: EventCalendarEntry, b: EventCalendarEntry) => Number(b.long) - Number(a.long) || a.start.getTime() - b.start.getTime();

/** The events of a row of days, each on the first line free over all its days. */
function layRow(entries: EventCalendarEntry[], keys: string[]): Bar[] {
    const [first, last] = [keys[0], keys[keys.length - 1]];
    const lines: boolean[][] = [];

    return entries
        .filter((ev) => ev.startKey <= last && ev.endKey >= first)
        .sort((a, b) => Number(b.long) - Number(a.long) || (a.long ? a.startKey.localeCompare(b.startKey) || b.endKey.localeCompare(a.endKey) : 0) || a.start.getTime() - b.start.getTime())
        .map((ev) => {
            const from = Math.max(0, keys.indexOf(ev.startKey));
            const to = ev.endKey > last ? keys.length - 1 : keys.indexOf(ev.endKey);
            const days = Array.from({ length: to - from + 1 }, (_, i) => from + i);
            let lane = 0;
            while (days.some((day) => lines[lane]?.[day])) lane++;
            lines[lane] ??= [];
            for (const day of days) lines[lane][day] = true;

            return { ev, from, span: days.length, lane, before: ev.startKey < first, after: ev.endKey > last };
        });
}

/** When an event is, to tell two of its versions apart: without an end is with none. */
function placeOf({ start, end, allDay }: { start: unknown; end?: unknown; allDay?: unknown }): string {
    const from = parse(start) ?? new Date(0);

    return [written(from, Boolean(allDay)), written(parse(end) ?? from, Boolean(allDay))].join(' ');
}

/*
 * What the events say, kept apart from the app's own objects: a list written again at each drawing
 * of the app's says the same, one changed in place does not. Functions and elements are not looked at.
 */
const isPlain = (value: unknown): value is Record<string, unknown> => {
    if (value === null || typeof value !== 'object') return false;
    const proto = Object.getPrototypeOf(value);

    return proto === Object.prototype || proto === null;
};
const isOpaque = (value: unknown) => typeof value === 'function' || (isPlain(value) && '$$typeof' in value);
const DEEP = 6;
function copyOf(value: unknown, depth = 0): unknown {
    if (value instanceof Date) return new Date(value);
    if (depth > DEEP || isOpaque(value)) return value;
    if (Array.isArray(value)) return value.map((one) => copyOf(one, depth + 1));

    return isPlain(value) ? Object.fromEntries(Object.entries(value).map(([key, one]) => [key, copyOf(one, depth + 1)])) : value;
}
function alike(a: unknown, b: unknown, depth = 0): boolean {
    if (Object.is(a, b) || (isOpaque(a) && isOpaque(b))) return true;
    if (a instanceof Date && b instanceof Date) return Object.is(a.getTime(), b.getTime());
    if (depth > DEEP) return false;
    if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((one, i) => alike(one, b[i], depth + 1));
    if (!isPlain(a) || !isPlain(b)) return false;
    const keys = Object.keys(a);

    return keys.length === Object.keys(b).length && keys.every((key) => Object.prototype.hasOwnProperty.call(b, key) && alike(a[key], b[key], depth + 1));
}

/* ------------------------------------------------------------------- a drag */

type DragKind = 'move' | 'start' | 'end' | 'hours' | 'days' | 'outside';

interface Drag extends Span {
    kind: DragKind;
    /** The event dragged; none while drawing a new one. */
    ev: EventCalendarEntry | null;
    copy: boolean;
    /** It is somewhere else than where it was. */
    moved: boolean;
    /** Over the days (the month, the all-day row): a card follows the pointer. */
    overDays: boolean;
    /** Something from the page, not over the calendar. */
    away: boolean;
    /** The lines above the hours when it began: fewer would slide the hours under the pointer. */
    lines: number;
}

/** Where the pointer is: a day, and a minute of it over the hours. */
interface Spot {
    key: string;
    minutes: number | null;
}

interface Press {
    /** The pointerdown: the button around a handle gets the same one. */
    by: PointerEvent;
    kind: DragKind;
    ev: EventCalendarEntry | null;
    x: number;
    y: number;
    touch: boolean;
    from: Spot | null;
    data: Partial<EventCalendarEvent> & { duration?: number };
    timer?: ReturnType<typeof setTimeout>;
    letGo(): void;
}

/** How far a mouse goes before it drags; how long a finger rests, and how far it may stray meanwhile. */
const SLACK = 4;
const HOLD_MS = 320;
const HOLD_SLACK = 10;
/** How long the app may take to answer a change. */
const ANSWER_MS = 5000;
/** Held at a side of the calendar, a drag turns the page, then again. */
const TURN_MS = 650;
const EDGE = 12;

/** What is dragged from the page, all its calendars follow: one draws the card, one has it over it. */
let carrier: object | null = null;
let under: object | null = null;

/* -------------------------------------------------------------- the calendar */

export interface EventCalendarHost {
    root(): HTMLElement | null;
    /** What the views are drawn in. */
    stage(): HTMLElement | null;
    /** What scrolls through the hours. */
    scroller(): HTMLElement | null;
    /** The weeks of the month, the days over the hours, and the card under the pointer. */
    weeks(): HTMLElement | null;
    columns(): HTMLElement | null;
    carried(): HTMLElement | null;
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

const yes = (on: boolean) => (on ? 'true' : undefined);

/** The view's x-data, outside Alpine. `settings` is read each time: new ones count at once. */
export function createEventCalendar(host: EventCalendarHost, settings: () => EventCalendarSettings, initial: { date?: unknown; view?: unknown }) {
    const self = {};
    const state = {
        view: eventCalendarView(initial.view, settings()),
        /** The day the calendar is on: its month, its week. */
        date: eventCalendarDate(initial.date),
        /** On the browser's clock. */
        now: wall(new Date()),
        /** The day whose events are all listed, and the event whose card is open. */
        more: null as { key: string; left: string; top: string } | null,
        shown: null as { id: string; above: boolean; style: Record<string, string> } | null,
        drag: null as Drag | null,
        announcement: '',
        /** The room the hours' scroll bar takes: the headings and the all-day row leave as much. */
        scrollbar: 0,
        /** The height the weeks of the month share. */
        monthRoom: 0,
    };
    let alive = false;
    let announced = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    let observer: ResizeObserver | null = null;
    let observed: Element[] = [];
    let tasks: Array<() => void> = [];
    let press: Press | null = null;
    let frame = 0;
    let turn: { side: number; timer: ReturnType<typeof setTimeout> } | null = null;
    let pointer = { x: 0, y: 0, copy: false };

    const focused = () => parse(state.date) ?? wall(new Date());
    const isToday = (date: Date) => keyOf(date) === keyOf(state.now);
    const startOfWeek = (date: Date) => addDays(at(date, 0), -((date.getUTCDay() - settings().firstDay + 7) % 7));
    const speak = () => speaker(settings().locale, settings().words.allDay);
    /** Once the calendar is drawn again. */
    const after = (task: () => void) => {
        tasks.push(task);
        host.render();
    };

    function send<Name extends keyof EventCalendarEvents>(name: Name, detail: EventCalendarEvents[Name]) {
        host.root()?.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true, cancelable: true }));
        host.sent(name, detail);
    }

    /* ---------------------------------------------------------- the app's events */

    /** The app's events, and what they said when they last changed. */
    let given: readonly EventCalendarEvent[] = [];
    let said: unknown = null;
    let generation = 0;
    /** Where events were put here since, by their key; those the app no longer gives, dropped on a page it has not given them for. */
    let changes = new Map<string, { start: string | Date; end?: string | Date | null; allDay?: boolean }>();
    let extras: EventCalendarEvent[] = [];
    /** Where each event was, then where it was said to go, for the answers that cross on the way. */
    const told = new Map<string, { places: string[]; at: number; last: EventCalendarPlace }>();
    let undoing: Array<() => void> = [];
    let undone: Array<() => void> = [];

    /** Each event and what tells it from the others: its id, else its place in the list. Two may share an id. */
    function keyed(events: readonly EventCalendarEvent[]): Array<{ key: string; event: EventCalendarEvent }> {
        const seen = new Set<string>();

        return events.map((event, index) => {
            let key = String(event.id ?? `ev-${index}`);
            if (seen.has(key)) key += `#${index}`;
            seen.add(key);

            return { key, event };
        });
    }

    /** Follows what the app gives. A list that says the same changes nothing: what was put here stays put. */
    function keep() {
        given = host.events() ?? [];
        if (said !== null && alike(given, said)) return;
        said = copyOf(given);
        generation++;
        changes = new Map(keyed(given).flatMap(({ key, event }) => (heard(key, event) ? [[key, told.get(key)!.last]] : [])));
        extras = [];
        // An event drawn elsewhere is another button: the keyboard goes on from it.
        const active = typeof document === 'undefined' ? null : (document.activeElement as HTMLElement | null);
        const id = active?.dataset?.eventId;
        if (id && host.root()?.contains(active)) tasks.push(() => document.activeElement === document.body && focus(id));
    }

    /**
     * Whether what the app gives is an answer to an earlier change than the last one told: that one
     * is on its way, and the event would jump back meanwhile.
     */
    function heard(key: string, event: EventCalendarEvent): boolean {
        const last = told.get(key);
        if (!last) return false;
        const where = last.places.lastIndexOf(placeOf(event));
        if (where >= 0 && where < last.places.length - 1 && Date.now() - last.at <= ANSWER_MS) return true;
        told.delete(key);

        return false;
    }

    function entry(id: string, raw: EventCalendarEvent, { start, end, allDay }: Span, held = false): EventCalendarEntry {
        const startKey = keyOf(start);
        const endKey = lastKey({ start, end, allDay });

        return {
            id,
            title: String(raw.title ?? settings().words.untitled),
            location: raw.location ?? null,
            description: raw.description ?? null,
            color: COLORS.includes(raw.color ?? '') ? raw.color! : 'blue',
            allDay,
            long: allDay || startKey !== endKey,
            start,
            end,
            startKey,
            endKey,
            editable: settings().editable && raw.editable !== false,
            held,
            raw,
        };
    }

    function entries(): EventCalendarEntry[] {
        return keyed([...given, ...extras]).map(({ key, event }) => {
            const change = changes.get(key);
            const raw = change ? { ...event, ...change } : event;
            const start = parse(raw.start) ?? wall(new Date());
            const allDay = Boolean(raw.allDay);
            // Without an end: an hour by the clock, or what is left of the day.
            let end = parse(raw.end) ?? (allDay ? start : at(start, Math.min(DAY, minutesOf(start) + 60)));
            if (end < start) end = start;

            return entry(key, raw, { start, end, allDay });
        });
    }

    /** The events, the one being dragged where it would go. */
    function drawn(all: EventCalendarEntry[]): EventCalendarEntry[] {
        const { drag } = state;
        if (!drag || drag.away || drag.kind === 'hours' || drag.kind === 'days') return all;
        const { ev } = drag;
        if (!ev) return [...all, entry('outside', (press?.data ?? {}) as EventCalendarEvent, drag, true)];
        const held = entry(drag.copy ? `${ev.id}+` : ev.id, ev.raw, drag, true);

        // The page may have turned to dates the app has not given its event for.
        return drag.copy ? [...all, held] : [...all.filter(({ id }) => id !== ev.id), held];
    }

    /* ------------------------------------------------------------ the days shown */

    /** The month's first day drawn, and how many weeks it touches. */
    function monthPage() {
        const day = focused();
        const [year, month] = [day.getUTCFullYear(), day.getUTCMonth()];
        const first = startOfWeek(made(year, month, 1));

        return { month, first, weeks: Math.ceil((daysBetween(keyOf(first), keyOf(made(year, month + 1, 0))) + 1) / 7) };
    }

    function gridDays(): Date[] {
        if (state.view === 'day') return [focused()];
        const start = startOfWeek(focused());

        return Array.from({ length: 7 }, (_, i) => addDays(start, i));
    }

    /** The events above the hours: their lines, and how many of them there are. */
    function allDayRow(events: EventCalendarEntry[]) {
        const bars = layRow(
            events.filter((ev) => ev.long),
            gridDays().map(keyOf),
        );

        return { bars, lines: Math.max(settings().editable ? 1 : 0, state.drag?.lines ?? 0, ...bars.map((bar) => bar.lane + 1)) };
    }

    function sendRange() {
        const day = focused();
        let [start, end] = [day, day];
        if (state.view === 'week') {
            start = startOfWeek(day);
            end = addDays(start, 6);
        } else if (state.view !== 'day') {
            start = made(day.getUTCFullYear(), day.getUTCMonth(), 1);
            end = made(day.getUTCFullYear(), day.getUTCMonth() + 1, 0);
        }
        send('range-changed', { view: state.view, start: keyOf(start), end: keyOf(end) });
    }

    function scrollGrid() {
        const grid = host.scroller();
        const { scrollTo, hourStart, hourHeight } = settings();
        if (grid) grid.scrollTop = (scrollTo - hourStart) * hourHeight - 8;
    }

    /** The view's two watchers: each change closes what is open and says the range. */
    function change(next: { date?: string; view?: EventCalendarViewName }, own = true) {
        const dated = next.date !== undefined && next.date !== state.date;
        const viewed = next.view !== undefined && next.view !== state.view;
        if (!dated && !viewed) return;
        if (dated) state.date = next.date!;
        if (viewed) {
            state.view = next.view!;
            tasks.push(measure, scrollGrid);
        }
        state.more = state.shown = null;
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

    /** A month, a week or a day back or on. */
    function turnPage(side: number) {
        const day = focused();
        if (state.view === 'day') change({ date: keyOf(addDays(day, side)) });
        else if (state.view === 'week') change({ date: keyOf(addDays(day, side * 7)) });
        else change({ date: keyOf(made(day.getUTCFullYear(), day.getUTCMonth() + side, 1)) });
    }

    const setView = (view: EventCalendarViewName) => settings().views.includes(view) && change({ view });
    const today = () => change({ date: keyOf(wall(new Date())) });

    /* ----------------------------------------------------------------- drawn */

    function draw() {
        keep();
        const { locale, firstDay, hourStart, hourEnd, hourHeight, barHeight, dayHead, editable, words } = settings();
        const { say, time, range, when } = speaker(locale, words.allDay);
        const { drag, view } = state;
        const all = entries();
        const events = drawn(all);
        const ofDay = (key: string, list: EventCalendarEntry[]) => list.filter((ev) => ev.startKey <= key && ev.endKey >= key).sort(byDay);
        const longDay: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'long', day: 'numeric' };

        const drawBar = (bar: Bar) => {
            const { ev, before, after } = bar;

            return {
                key: ev.id,
                ev,
                attrs: {
                    'data-event-id': ev.id,
                    'data-color': ev.color,
                    'data-long': yes(ev.long),
                    'data-held': yes(ev.held),
                    'data-before': yes(before),
                    'data-after': yes(after),
                    'data-editable': yes(ev.editable),
                    'aria-label': `${ev.title}, ${when(ev)}`,
                },
                style: { '--at': String(bar.from), '--span': String(bar.span), '--lane': String(bar.lane) } as Record<string, string>,
                time: time(ev.start),
                /** The ends it can be stretched by. */
                grips: { start: ev.editable && ev.long && !before, end: ev.editable && ev.long && !after },
            };
        };

        /* the month */
        const { month, first, weeks } = monthPage();
        // How many events a day has room for.
        const cap = state.monthRoom ? Math.max(1, Math.floor((state.monthRoom / weeks - dayHead - 1) / barHeight)) : 3;
        const monthWeeks = Array.from({ length: weeks }, (_, w) => {
            const dates = Array.from({ length: 7 }, (_, i) => addDays(first, w * 7 + i));
            const keys = dates.map(keyOf);
            const bars = layRow(events, keys);
            const covers = (bar: Bar, day: number) => bar.from <= day && day < bar.from + bar.span;
            // A day with more than it has room for keeps its last line for "+ 2 more".
            const room = keys.map((_, day) => (bars.some((bar) => bar.lane >= cap && covers(bar, day)) ? cap - 1 : cap));
            const fits = (bar: Bar) => room.every((lines, day) => !covers(bar, day) || bar.lane < lines);

            return {
                key: keys[0],
                bars: bars.filter(fits).map(drawBar),
                more: keys
                    .map((key, column) => ({ key, column, count: bars.filter((bar) => !fits(bar) && covers(bar, column)).length }))
                    .filter(({ count }) => count > 0)
                    .map(({ key, column, count }) => ({
                        key,
                        text: words.more.replace(':count', String(count)),
                        short: `+${count}`,
                        style: { '--at': String(column), '--lane': String(cap - 1) } as Record<string, string>,
                    })),
                days: dates.map((date, day) => ({
                    key: keys[day],
                    date: date.getUTCDate(),
                    label: say(date, longDay),
                    attrs: {
                        'data-outside': yes(date.getUTCMonth() !== month),
                        'data-today': yes(isToday(date)),
                        'data-chosen': yes(!!drag && !drag.away && keyOf(drag.start) <= keys[day] && lastKey(drag) >= keys[day]),
                    },
                })),
            };
        });

        /* the week and the day */
        const [low, high] = [hourStart * 60, hourEnd * 60];
        const perMinute = hourHeight / 60;
        const dates = gridDays();
        const nowMinutes = minutesOf(state.now);
        const now = dates.some(isToday) && nowMinutes >= low && nowMinutes <= high ? { top: (nowMinutes - low) * perMinute, label: time(state.now) } : null;
        const blocksOf = (list: EventCalendarEntry[]) =>
            sideBySide(
                list
                    .map((ev) => {
                        const startMin = minutesOf(ev.start);
                        // Midnight is this day's last minute.
                        let endMin = keyOf(ev.end) === ev.startKey ? minutesOf(ev.end) : DAY;
                        if (endMin <= startMin) endMin = startMin + 30;

                        return { ...ev, startMin, endMin, column: 0, columns: 1 };
                    })
                    .filter((ev) => ev.endMin > low && ev.startMin < high)
                    .map((ev) => {
                        const startMin = Math.max(low, ev.startMin);

                        return { ...ev, startMin, endMin: Math.min(high, Math.max(ev.endMin, startMin + 20)) };
                    }),
            ).map((block) => {
                const minutes = block.endMin - block.startMin;

                return {
                    key: block.id,
                    ev: block as EventCalendarEntry,
                    attrs: {
                        'data-event-id': block.id,
                        'data-color': block.color,
                        'data-held': yes(block.held),
                        'data-short': yes(minutes < 40),
                        'data-tall': yes(minutes >= 60),
                        'data-editable': yes(block.editable),
                        'aria-label': `${block.title}, ${when(block)}`,
                    },
                    style: {
                        top: `${(block.startMin - low) * perMinute}px`,
                        height: `${Math.max(minutes * perMinute, 20)}px`,
                        '--column': String(block.column),
                        '--columns': String(block.columns),
                    } as Record<string, string>,
                    range: range(block),
                    showRange: view === 'day' || minutes >= 40,
                    showLocation: Boolean(block.location) && minutes >= 75,
                };
            });
        const row = allDayRow(events);

        /* the list */
        const day = focused();
        const [year, monthOf] = [day.getUTCFullYear(), day.getUTCMonth()];
        const agenda = Array.from({ length: made(year, monthOf + 1, 0).getUTCDate() }, (_, i) => made(year, monthOf, i + 1))
            .map((date) => ({ date, key: keyOf(date), list: ofDay(keyOf(date), all) }))
            .filter(({ list }) => list.length > 0)
            .map(({ date, key, list }) => ({
                key,
                day: date.getUTCDate(),
                today: yes(isToday(date)),
                weekday: say(date, { weekday: 'short' }),
                label: say(date, longDay),
                events: list.map((ev) => ({ key: ev.id + key, ev, time: range(ev) })),
            }));

        const shown = state.shown && all.find(({ id }) => id === state.shown!.id);

        return {
            title: titleOf(day, say),
            // 1 January 2023 was a Sunday.
            weekDays: Array.from({ length: 7 }, (_, i) => made(2023, 0, 1 + ((firstDay + i) % 7))).map((date) => ({ short: say(date, { weekday: 'short' }), narrow: say(date, { weekday: 'narrow' }) })),
            weeks: monthWeeks,
            columns: dates.map((date) => {
                const key = keyOf(date);

                return {
                    key,
                    date,
                    weekday: say(date, { weekday: 'short' }),
                    day: date.getUTCDate(),
                    today: yes(isToday(date)),
                    blocks: blocksOf(events.filter((ev) => !ev.long && ev.startKey === key)),
                    /** The hours being drawn for a new event. */
                    slot: drag?.kind === 'hours' && keyOf(drag.start) === key ? (blocksOf([entry('slot', {} as EventCalendarEvent, drag, true)])[0] ?? null) : null,
                };
            }),
            allDay: { shown: row.lines > 0, bars: row.bars.map(drawBar), style: { '--days': String(dates.length), '--lines': String(row.lines) } as Record<string, string> },
            hours: Array.from({ length: hourEnd - hourStart }, (_, i) => ({
                hour: hourStart + i,
                label: say(made(2023, 0, 1, (hourStart + i) * 60), { hour: 'numeric' }),
                top: `${i * hourHeight}px`,
                // The hour written beside a line, unless the time it is would cover it.
                shown: i > 0 && (!now || Math.abs(i * hourHeight - now.top) > 14),
            })),
            gridHeight: `${(hourEnd - hourStart) * hourHeight}px`,
            /** The present minute: where its line is, and what is written beside it. */
            now: now && { top: `${now.top}px`, label: now.label },
            agenda,
            more: state.more && {
                key: state.more.key,
                label: say(dayOf(state.more.key), longDay),
                style: { left: state.more.left, top: state.more.top } as Record<string, string>,
                events: ofDay(state.more.key, events).map((ev) => ({ key: ev.id, ev, time: time(ev.start) })),
            },
            card: shown ? { ev: shown, when: when(shown), side: state.shown!.above ? 'top' : 'bottom', style: state.shown!.style } : null,
            carried: carriedNow(say),
            announcement: state.announcement,
            dragging: drag?.kind,
            editable,
        };
    }

    function titleOf(day: Date, say: ReturnType<typeof speaker>['say']): string {
        if (state.view === 'day') return say(day, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
        if (state.view !== 'week') return say(day, { month: 'long', year: 'numeric' });
        const start = startOfWeek(day);
        const end = addDays(start, 6);

        return `${say(start, { month: 'short', day: 'numeric' })} – ${start.getUTCMonth() === end.getUTCMonth() ? `${end.getUTCDate()}, ${end.getUTCFullYear()}` : say(end, { month: 'short', day: 'numeric', year: 'numeric' })}`;
    }

    /** What the card under the pointer says: what is dragged over days, or from the page. */
    function carriedNow(say: ReturnType<typeof speaker>['say']) {
        const { drag } = state;
        if (!drag || (drag.away ? carrier !== self : !drag.overDays) || (drag.kind !== 'move' && drag.kind !== 'outside')) return { away: yes(!!drag?.away), text: null };

        return {
            away: yes(drag.away),
            text: {
                title: String((drag.ev?.raw ?? press?.data)?.title ?? settings().words.untitled),
                color: drag.ev?.color ?? press?.data.color ?? 'blue',
                place: drag.away ? '' : say(drag.start, { weekday: 'short', month: 'short', day: 'numeric' }),
                copy: drag.copy,
            },
        };
    }

    /* --------------------------------------------------------------- a click */

    /** A click on an event is not one on the day or the hour under it. */
    const onEvent = (event: Event) => (event.target as Element | null)?.closest?.('[data-event]') != null;

    function close() {
        if (!state.more && !state.shown) return;
        state.more = state.shown = null;
        host.render();
    }

    /** Where the keyboard goes on: an event drawn again is another button. */
    const focus = (id: string) => host.root()?.querySelector<HTMLElement>(`[data-view="${state.view}"] [data-event-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
    const focusSoon = (id: string) => after(() => focus(id));

    function openEvent(ev: EventCalendarEntry, from: Element) {
        const stage = host.stage();
        state.more = state.shown = null;
        if (settings().details && stage) {
            const [box, rect] = [stage.getBoundingClientRect(), from.getBoundingClientRect()];
            const above = rect.bottom - box.top > box.height * 0.6;
            state.shown = {
                id: ev.id,
                above,
                style: { left: `${clamp(rect.left - box.left, 8, Math.max(8, stage.clientWidth - 296))}px`, [above ? 'bottom' : 'top']: `${(above ? box.bottom - rect.top : rect.bottom - box.top) + 6}px` },
            };
            tasks.push(() => stage.querySelector<HTMLElement>('.nk-ec-card[tabindex]')?.focus({ preventScroll: true }));
        }
        host.render();
        send('event-clicked', { event: ev.raw });
    }

    /** All the events of a day, listed over it, inside the calendar. */
    function showMore(key: string, from: Element) {
        const stage = host.stage();
        if (!stage) return;
        const [box, rect] = [stage.getBoundingClientRect(), from.getBoundingClientRect()];
        const within = (at: number, room: number) => `${Math.max(8, Math.min(at, room))}px`;
        state.shown = null;
        state.more = { key, left: within(rect.left - box.left, stage.clientWidth - 264), top: within(rect.top - box.top - 90, stage.clientHeight - 268) };
        host.render();
    }

    /** Asked of the app: it opens its form, or takes the event away. */
    function ask(name: 'event-edit' | 'event-delete', ev: EventCalendarEntry) {
        if (state.shown) {
            state.shown = null;
            host.render();
        }
        send(name, { event: ev.raw });
    }

    /* ---------------------------------------------------------------- a drag */

    function hold(event: PointerEvent, kind: DragKind, ev: EventCalendarEntry | null = null, data: Press['data'] = {}, key?: string) {
        if (!settings().editable || event.button !== 0 || press?.by === event) return;
        if (press) release();
        const touch = event.pointerType === 'touch';
        const target = event.target as HTMLElement;
        const move = (e: PointerEvent) => e.pointerId === event.pointerId && follow(e);
        const up = (e: PointerEvent) => e.pointerId === event.pointerId && drop();
        const cancel = (e: PointerEvent) => e.pointerId === event.pointerId && release();
        const typed = (e: KeyboardEvent) => {
            if (!state.drag) return;
            if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                release();
            } else if (e.key === 'Alt' || e.key === 'Control') {
                pointer.copy = e.type === 'keydown';
                aim();
            }
        };
        const noMenu = (e: Event) => touch && e.preventDefault();
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', cancel);
        window.addEventListener('keydown', typed, true);
        window.addEventListener('keyup', typed, true);
        window.addEventListener('contextmenu', noMenu, true);
        // What the finger took may leave the page, its moves then reach nothing else.
        target.addEventListener('touchmove', still, { passive: false });
        pointer = { x: event.clientX, y: event.clientY, copy: false };
        press = {
            by: event,
            kind,
            ev,
            x: event.clientX,
            y: event.clientY,
            touch,
            from: key ? { key, minutes: null } : spotAt(event.clientX, event.clientY, true),
            data,
            timer: touch ? setTimeout(lift, HOLD_MS) : undefined,
            letGo() {
                clearTimeout(this.timer);
                window.removeEventListener('pointermove', move);
                window.removeEventListener('pointerup', up);
                window.removeEventListener('pointercancel', cancel);
                window.removeEventListener('keydown', typed, true);
                window.removeEventListener('keyup', typed, true);
                window.removeEventListener('contextmenu', noMenu, true);
                target.removeEventListener('touchmove', still);
            },
        };
    }

    function follow(event: PointerEvent) {
        if (!press) return;
        pointer = { x: event.clientX, y: event.clientY, copy: event.altKey || event.ctrlKey || event.metaKey };
        if (!state.drag) {
            const gone = Math.hypot(event.clientX - press.x, event.clientY - press.y);
            if (press.touch) return void (gone > HOLD_SLACK && release());
            if (gone < SLACK) return;
            lift();
        }
        aim();
    }

    function lift() {
        if (!press) return;
        const { kind, ev } = press;
        const from = press.from ? at(dayOf(press.from.key), press.from.minutes ?? 0) : wall(new Date());
        state.more = state.shown = null;
        if (kind === 'outside') carrier ??= self;
        window.getSelection?.()?.removeAllRanges();
        if (press.touch) navigator.vibrate?.(8);
        state.drag = {
            kind,
            ev,
            start: ev?.start ?? from,
            end: ev?.end ?? from,
            allDay: ev?.allDay ?? kind === 'days',
            copy: false,
            moved: false,
            overDays: false,
            away: kind === 'outside',
            lines: state.view === 'month' ? 0 : allDayRow(entries()).lines,
        };
        document.documentElement.dataset.nkCalDrag = kind === 'start' || kind === 'end' ? (ev!.long ? 'days' : 'hours') : kind === 'hours' || kind === 'days' ? 'draw' : 'move';
        host.carried()?.showPopover?.();
        host.render();
        aim();
        tick();
    }

    /** Where what is dragged would go, from where the pointer is. */
    function aim() {
        const { drag } = state;
        if (!drag || !press) return;
        carry();
        const spot = spotAt(pointer.x, pointer.y, drag.kind !== 'outside');
        if (drag.kind === 'outside') enter(!!spot);
        if (!spot) {
            if (drag.away && !drag.moved) return;
            Object.assign(drag, { away: true, moved: false });

            return host.render();
        }
        const span = spanAt(drag.kind, press, spot);
        const was = press.ev;
        const copy = drag.kind === 'move' && pointer.copy;
        const overDays = spot.minutes === null;
        // The same place: nothing to draw again.
        if (!drag.away && drag.copy === copy && drag.overDays === overDays && sameSpan(drag, span)) return;
        Object.assign(drag, span, { copy, away: false, overDays, moved: copy || !was || !sameSpan(was, span) });
        host.render();
    }

    /** Something of the page came over this calendar, or left it. */
    function enter(here: boolean) {
        if (here) under = self;
        else if (under === self) under = null;
        document.documentElement.toggleAttribute('data-nk-cal-over', under !== null);
    }

    function spanAt(kind: DragKind, { ev, from, data }: Press, spot: Spot): Span {
        const { snap, hourStart, hourEnd } = settings();
        const day = dayOf(spot.key);
        const step = (minutes: number) => Math.round(minutes / snap) * snap;
        const [open, shut] = [hourStart * 60, hourEnd * 60];

        if (kind === 'days') {
            const [a, b] = [from!.key, spot.key].sort();

            return { start: dayOf(a), end: dayOf(b), allDay: true };
        }
        if (kind === 'hours') {
            const first = Math.floor((from!.minutes ?? open) / snap) * snap;
            const now = clamp(step(spot.minutes ?? open), open, shut);
            const on = dayOf(from!.key);

            return now > first ? { start: at(on, first), end: at(on, now), allDay: false } : { start: at(on, now), end: at(on, first + snap), allDay: false };
        }
        if (kind === 'outside') {
            const minutes = Math.max(snap, Number(data.duration) || 60);
            if (spot.minutes === null) return { start: day, end: day, allDay: true };
            const start = clamp(step(spot.minutes - snap), open, Math.max(open, shut - minutes));

            return { start: at(day, start), end: at(day, start + minutes), allDay: false };
        }

        const { start, end, allDay, long } = ev!;
        if (kind !== 'move' && long) {
            const other = kind === 'start' ? lastKey(ev!) : keyOf(start);
            const key = kind === 'start' ? (spot.key < other ? spot.key : other) : spot.key > other ? spot.key : other;
            const days = daysBetween(kind === 'start' ? keyOf(start) : lastKey(ev!), key);
            const next = kind === 'start' ? { start: addDays(start, days), end } : { start, end: addDays(end, days) };

            // A night's end before its start would be none: it stays.
            return next.end < next.start ? { start, end, allDay } : { ...next, allDay };
        }
        if (kind === 'start') return { start: at(start, clamp(step(spot.minutes ?? open), open, minutesOf(start) + lengthOf(start, end) - snap)), end, allDay };
        if (kind === 'end') return { start, end: at(start, clamp(step(spot.minutes ?? open), Math.min(minutesOf(start) + snap, shut), shut)), allDay };

        // Moved. Over days, it keeps its hours; over hours, its length, or an hour if it had none.
        if (spot.minutes === null) {
            const days = daysBetween(from!.key, spot.key);
            if (state.view === 'month' || long) return { start: addDays(start, days), end: addDays(end, days), allDay };

            return { start: day, end: day, allDay: true };
        }
        if (long && !allDay) {
            const days = daysBetween(from!.key, spot.key);

            return { start: addDays(start, days), end: addDays(end, days), allDay };
        }
        const minutes = allDay ? 60 : Math.max(snap, lengthOf(start, end));
        const held = allDay || from!.minutes === null ? null : from!.minutes;
        const was = held === null ? open : minutesOf(start);
        const grabbed = held === null ? snap : held - was;
        // Its hours are its own, even out of those shown, until it is moved over them: then it goes no further out.
        const first = held !== null && step(spot.minutes - held) === 0 ? was : clamp(step(spot.minutes - grabbed), Math.min(open, was), Math.max(was, shut - minutes));

        return { start: at(day, first), end: at(day, first + minutes), allDay: false };
    }

    /** The day, and over the hours the minute, under a point; `near`: the closest when it is outside. */
    function spotAt(x: number, y: number, near: boolean): Spot | null {
        const stage = host.stage();
        const month = state.view === 'month';
        const area = (month ? host.weeks() : host.columns())?.getBoundingClientRect();
        if (!stage || !area?.width || state.view === 'agenda') return null;
        const room = stage.getBoundingClientRect();
        if (!near && (x < room.left || x > room.right || y < room.top || y > room.bottom)) return null;
        const days = month ? 7 : gridDays().length;
        const along = clamp((x - area.left) / area.width, 0, 0.9999);
        const day = Math.floor((getComputedStyle(stage).direction === 'rtl' ? 0.9999 - along : along) * days);
        if (month) {
            const { first, weeks } = monthPage();
            const week = Math.floor(clamp((y - area.top) / area.height, 0, 0.9999) * weeks);

            return { key: keyOf(addDays(first, week * 7 + day)), minutes: null };
        }
        const above = y < (host.scroller()?.getBoundingClientRect().top ?? 0);
        const { hourStart, hourHeight } = settings();

        return { key: keyOf(gridDays()[day]), minutes: above ? null : hourStart * 60 + ((y - area.top) / hourHeight) * 60 };
    }

    /** The card under the pointer. */
    function carry() {
        const card = host.carried();
        if (card) card.style.transform = `translate(${pointer.x + 12}px, ${pointer.y + 12}px)`;
    }

    /** While something is dragged: the hours scroll near their ends, the page turns at the sides. */
    function tick() {
        cancelAnimationFrame(frame);
        const [scroller, stage] = [host.scroller(), host.stage()];
        if (!state.drag || !stage) return;
        const { x, y } = pointer;
        if (state.view !== 'month' && scroller) {
            const box = scroller.getBoundingClientRect();
            const speed = y > box.bottom - 40 ? (y - box.bottom + 40) / 4 : y > box.top && y < box.top + 40 ? (y - box.top - 40) / 4 : 0;
            const was = scroller.scrollTop;
            if (speed) scroller.scrollTop += clamp(speed, -14, 14);
            if (scroller.scrollTop !== was) aim();
        }
        const box = stage.getBoundingClientRect();
        const within = y > box.top && y < box.bottom && Math.abs(x - clamp(x, box.left, box.right)) < 60;
        const side = !within || !['move', 'outside'].includes(state.drag.kind) ? 0 : x < box.left + EDGE ? -1 : x > box.right - EDGE ? 1 : 0;
        turnAt(getComputedStyle(stage).direction === 'rtl' ? -side : side);
        frame = requestAnimationFrame(tick);
    }

    function turnAt(side: number) {
        if ((turn?.side ?? 0) === side) return;
        if (turn) clearTimeout(turn.timer);
        turn = side
            ? {
                  side,
                  timer: setTimeout(() => {
                      turn = null;
                      if (!state.drag) return;
                      turnPage(side);
                      after(aim);
                  }, TURN_MS),
              }
            : null;
    }

    /** Ends the drag; what it was. */
    function release() {
        const was = { drag: state.drag, press };
        press?.letGo();
        press = null;
        cancelAnimationFrame(frame);
        turnAt(0);
        if (!was.drag) return was;
        enter(false);
        if (carrier === self) carrier = null;
        state.drag = null;
        delete document.documentElement.dataset.nkCalDrag;
        host.carried()?.hidePopover?.();
        // The click a browser sends once the button is let go.
        const quiet = (event: Event) => event.stopImmediatePropagation();
        window.addEventListener('click', quiet, true);
        setTimeout(() => window.removeEventListener('click', quiet, true));
        host.render();

        return was;
    }

    function drop() {
        const { drag, press: held } = release();
        if (!drag || drag.away) return;
        const { kind, ev } = drag;
        const when = place(drag);
        if (kind === 'hours' || kind === 'days') return send('slot-selected', when);
        if (kind === 'outside') return send('event-dropped', { event: held!.data, ...when });
        if (!drag.moved) return;
        if (drag.copy) {
            const { id: _, ...copy } = ev!.raw;

            return send('event-copied', { event: { ...copy, ...when }, source: ev!.raw, ...when });
        }
        put(ev!, drag, kind === 'move' ? 'event-moved' : 'event-resized');
        focusSoon(ev!.id);
    }

    /* ---------------------------------------------------------- what changed */

    /** An event somewhere else: shown, told, and taken back by revert() or Ctrl + Z. */
    function put(ev: EventCalendarEntry, span: Span, name: 'event-moved' | 'event-resized') {
        const { id: key, raw: was } = ev;
        const own = was.id !== undefined;
        let list = generation;
        // By its id: the app may have given its events again since. Without one, it is known by its place in them.
        const present = () => (own ? keyed([...given, ...extras]).some((one) => one.key === key) : list === generation);
        const swap = (to: EventCalendarEvent) => {
            if (!present()) return false;
            changes.set(key, { start: to.start, end: to.end, allDay: to.allDay });
            host.render();

            return true;
        };
        const tell = (event: EventCalendarEvent, previous: EventCalendarEvent) => {
            const { places } = told.get(key) ?? { places: [placeOf(previous)] };
            const now = { start: String(event.start), end: String(event.end), allDay: Boolean(event.allDay) };
            if (own) told.set(key, { places: [...places, placeOf(event)], at: Date.now(), last: now });
            send(name, {
                event,
                ...now,
                previous: { start: previous.start, end: previous.end ?? null, allDay: Boolean(previous.allDay) },
                revert: () => {
                    told.delete(key);
                    if (swap(previous)) [undoing, undone] = [[], []];
                },
            });
        };
        const next = { ...was, ...place(span) };
        const first = { ...was, ...place(ev) };
        const forth = () => {
            if (!swap(next)) return;
            tell(next, first);
            undoing.push(back);
            focusSoon(key);
        };
        const back = () => {
            if (!swap(first)) return;
            tell(first, next);
            undone.push(forth);
            focusSoon(key);
        };
        if (!swap(next)) {
            // The page turned on the way to dates the app has not given it for.
            extras = [...extras, next];
            list = -1;
            host.render();
        }
        undoing.push(back);
        undone = [];
        state.announcement = `${ev.title}: ${speak().when(span)}`;
        tell(next, was);
    }

    /* ---------------------------------------------------------- the keyboard */

    /** On an event: Alt and an arrow move it, with Shift they stretch it. */
    function onEventKey(event: KeyboardEvent, ev: EventCalendarEntry) {
        const stage = host.stage();
        if (!ev.editable || !stage) return;
        if (event.key === 'Delete' || event.key === 'Backspace') {
            event.preventDefault();

            return ask('event-delete', ev);
        }
        if (!event.altKey || !event.key.startsWith('Arrow')) return;
        event.preventDefault();
        event.stopPropagation();
        const across = event.key === 'ArrowLeft' || event.key === 'ArrowRight';
        const rtl = getComputedStyle(stage).direction === 'rtl';
        const way = (event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 1) * (across && rtl ? -1 : 1);
        const days = across ? way : ev.long || state.view === 'month' ? way * 7 : 0;
        // As with the pointer, it stays within the hours shown (the day's, in a list); one out of them can come back.
        const [open, shut] = state.view === 'agenda' ? [0, 1440] : [settings().hourStart * 60, settings().hourEnd * 60];
        const from = minutesOf(ev.start);
        const minutes = days ? 0 : clamp(way * settings().snap, event.shiftKey ? -settings().snap : Math.min(0, open - from), Math.max(0, shut - from - lengthOf(ev.start, ev.end)));
        if (!days && !minutes) return;
        const shift = (date: Date) => (days ? addDays(date, days) : at(date, minutesOf(date) + minutes));
        const span = { start: event.shiftKey ? ev.start : shift(ev.start), end: shift(ev.end), allDay: ev.allDay };
        if (span.end < span.start || (!ev.allDay && span.end <= span.start)) return;
        put(ev, span, event.shiftKey ? 'event-resized' : 'event-moved');
        if (days) keepInSight(event.shiftKey ? span.end : span.start);
        focusSoon(ev.id);
    }

    /** The page of a date an event was moved to. */
    function keepInSight(date: Date) {
        const key = keyOf(date);
        const { first, weeks } = monthPage();
        const inPage = state.view === 'month' ? key >= keyOf(first) && key <= keyOf(addDays(first, weeks * 7 - 1)) : gridDays().some((day) => keyOf(day) === key);
        if (!inPage) change({ date: key });
    }

    /** Anywhere in the calendar. */
    function onKey(event: KeyboardEvent) {
        const target = event.target as HTMLElement;
        if (event.defaultPrevented || target.closest('input, textarea, select, [contenteditable]')) return;
        if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'z' && settings().editable) {
            event.preventDefault();

            return void (event.shiftKey ? undone : undoing).pop()?.();
        }
        if (event.key === 'Escape' && (state.more || state.shown)) {
            event.stopPropagation();
            const id = state.shown?.id;
            close();
            if (id) focusSoon(id);

            return;
        }
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        if (event.key === 'PageUp' || event.key === 'PageDown') {
            event.preventDefault();

            return turnPage(event.key === 'PageUp' ? -1 : 1);
        }
        const views: Record<string, EventCalendarViewName> = { m: 'month', w: 'week', d: 'day', a: 'agenda' };
        const key = event.key.toLowerCase();
        if (key === 't') today();
        else if (own(views, key)) setView(views[key]);
    }

    /* ------------------------------------------------------------- the page */

    /** A finger that carries an event does not scroll the page. */
    const still = (event: TouchEvent) => {
        if (state.drag && event.cancelable) event.preventDefault();
    };

    /**
     * A press anywhere in the page: it closes what is open, and may take something to drop on a
     * day, an element with data-calendar-event.
     */
    function onPage(event: PointerEvent) {
        const target = event.target as Element | null;
        if (!host.stage()?.contains(target)) close();
        const el = target?.closest?.<HTMLElement>('[data-calendar-event]');
        if (!el) return;
        let data: Press['data'];
        try {
            data = JSON.parse(el.dataset.calendarEvent || '{}');
        } catch {
            return;
        }
        hold(event, 'outside', null, { title: el.textContent?.trim(), ...data });
    }

    /** The room the scroll bar takes, and the height the weeks share: none while they are hidden. */
    function measure() {
        const [scroller, weeks] = [host.scroller(), host.weeks()];
        const scrollbar = scroller ? scroller.offsetWidth - scroller.clientWidth : state.scrollbar;
        const monthRoom = weeks?.clientHeight || state.monthRoom;
        if (scrollbar === state.scrollbar && monthRoom === state.monthRoom) return;
        Object.assign(state, { scrollbar, monthRoom });
        host.render();
    }

    /** The views the app offers may change: what is measured with them. */
    function watchSizes() {
        const parts = [host.scroller(), host.weeks()].filter((el) => el !== null);
        if (!observer || (parts.length === observed.length && parts.every((el, i) => el === observed[i]))) return;
        observer.disconnect();
        observed = parts;
        for (const el of parts) observer.observe(el);
    }

    return {
        state,
        draw,
        /** Once in the page: the days are drawn from here on, in the browser's own day and words. */
        attach() {
            alive = true;
            state.now = wall(new Date());
            timer = setInterval(() => {
                state.now = wall(new Date());
                host.render();
            }, 60000);
            if (typeof ResizeObserver !== 'undefined') observer = new ResizeObserver(measure);
            watchSizes();
            // There before the finger is: a browser asks nobody once it scrolls.
            host.stage()?.addEventListener('touchmove', still, { passive: false });
            document.addEventListener('pointerdown', onPage);
            tasks.push(measure, scrollGrid);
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
            observed = [];
            host.stage()?.removeEventListener('touchmove', still);
            document.removeEventListener('pointerdown', onPage);
            release();
        },
        /** Once drawn: what waited for it. */
        rendered() {
            if (!alive) return;
            watchSizes();
            const due = tasks;
            tasks = [];
            due.forEach((task) => task());
        },
        /** The app's date and view, when they change; a view it no longer offers gives way to the first. */
        given(next: { date?: unknown; view?: unknown }) {
            change(
                {
                    date: next.date === undefined ? undefined : eventCalendarDate(next.date),
                    view: eventCalendarView(next.view === undefined ? state.view : next.view, settings()),
                },
                false,
            );
        },
        previous: () => turnPage(-1),
        next: () => turnPage(1),
        today,
        goToDate,
        setView,
        selectDay(date: string, event: Event) {
            if (!onEvent(event)) send('day-selected', { date });
        },
        selectSlot(date: Date, hour: number, event: Event) {
            if (onEvent(event)) return;
            send('slot-selected', { start: written(at(date, hour * 60), false), end: written(at(date, (hour + 1) * 60), false), allDay: false });
        },
        openEvent,
        showMore,
        close,
        ask,
        /** An event taken, by itself or by one of its ends; `key`: the day it was taken from, off the days. */
        takeEvent(event: PointerEvent, ev: EventCalendarEntry, kind: 'move' | 'start' | 'end' = 'move', key?: string) {
            if (ev.editable) hold(event, kind, ev, {}, key);
        },
        /** Empty hours, or empty days: a new event drawn over them. */
        takeEmpty(event: PointerEvent, kind: 'hours' | 'days') {
            if (!onEvent(event) && event.pointerType !== 'touch') hold(event, kind);
        },
        onEventKey,
        onKey,
    };
}

export type EventCalendarEngine = ReturnType<typeof createEventCalendar>;
export type EventCalendarDrawing = ReturnType<EventCalendarEngine['draw']>;
export type EventCalendarBar = EventCalendarDrawing['allDay']['bars'][number];
export type EventCalendarBlock = EventCalendarDrawing['columns'][number]['blocks'][number];
