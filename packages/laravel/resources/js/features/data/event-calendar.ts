import { fromRoot } from '../../shared/from-root';

/**
 * <neura::event-calendar>: a month, a week, a day or a list of events. The app owns them: what is
 * dragged, stretched, drawn or dropped here is shown at once and told by a DOM event; the events the
 * app renders next win. Every date is worked out from its parts (day, hour, minute), in no zone: a
 * move over the night the clocks change keeps its hours and its length.
 */

export type EventCalendarView = 'month' | 'week' | 'day' | 'agenda';

export interface EventCalendarEvent {
    id?: string | number;
    title?: string;
    start?: string | Date;
    end?: string | Date | null;
    allDay?: boolean;
    color?: string;
    location?: string | null;
    description?: string | null;
    /** false: this one stays where it is. */
    editable?: boolean;
    [key: string]: unknown;
}

export interface EventCalendarOptions {
    events?: EventCalendarEvent[];
    view: EventCalendarView;
    views: EventCalendarView[];
    date: string;
    locale: string;
    firstDayOfWeek: number;
    hourStart: number;
    hourEnd: number;
    scrollTo: number;
    hourHeight: number;
    /** An event of the month, in px, and the head of its days: how many fit is worked out from them. */
    barHeight: number;
    dayHead: number;
    editable: boolean;
    /** Minutes a drag moves by. */
    snap: number;
    /** A click on an event opens a card about it. */
    details: boolean;
    words: Record<string, string>;
}

/** An event as it is drawn. `index`: its place in `events`; `long`: all day, or over several days. */
export interface CalendarEntry {
    id: string;
    index: number;
    title: string;
    location: string | null;
    description: string | null;
    color: string;
    allDay: boolean;
    long: boolean;
    start: Date;
    end: Date;
    startKey: string;
    endKey: string;
    editable: boolean;
    /** The one being dragged, where it would go. */
    held: boolean;
    raw: EventCalendarEvent;
}

/** An event in a row of days: from which one, over how many, on which line. */
export interface CalendarBar {
    ev: CalendarEntry;
    from: number;
    span: number;
    lane: number;
    /** It began before the row, or goes on after it. */
    before: boolean;
    after: boolean;
}

/** An event in a day's hours, beside those at the same time. */
export interface CalendarBlock extends CalendarEntry {
    startMin: number;
    endMin: number;
    column: number;
    columns: number;
}

interface Span {
    start: Date;
    end: Date;
    allDay: boolean;
}

type DragKind = 'move' | 'start' | 'end' | 'hours' | 'days' | 'outside';

interface Drag extends Span {
    kind: DragKind;
    /** The event dragged; none while drawing a new one. */
    ev: CalendarEntry | null;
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
    ev: CalendarEntry | null;
    x: number;
    y: number;
    pointer: number;
    touch: boolean;
    from: Spot | null;
    data: EventCalendarEvent & { duration?: number };
    timer?: ReturnType<typeof setTimeout>;
    letGo(): void;
}

const COLORS = ['blue', 'emerald', 'violet', 'amber', 'rose', 'sky', 'orange', 'teal', 'pink', 'indigo', 'slate'];
const DAY = 24 * 60;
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

/*
 * A day and its hour as written, held in a Date as if they were UTC's: every day has all its hours
 * there. In the browser's zone one is missing the night the clocks go forward, and a start put in it
 * slid past its end. Such a date is read by its UTC parts and said in UTC; the browser's own, now or
 * a Date of the app's, comes in through wall().
 */
const made = (year: number, month: number, day: number, minutes = 0) => new Date(Date.UTC(year, month, day, 0, minutes));
const wall = (date: Date) => made(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours() * 60 + date.getMinutes());
const pad = (n: number) => String(n).padStart(2, '0');
const keyOf = (date: Date) => `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
const minutesOf = (date: Date) => date.getUTCHours() * 60 + date.getUTCMinutes();
const at = (day: Date, minutes: number) => made(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), minutes);
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

function parseKey(value: unknown): Date | null {
    if (!value || typeof value !== 'string') return null;
    const [y, m, d] = value.split('-').map(Number);
    if (!y || !m || !d) return null;
    const date = made(y, m - 1, d);

    return Number.isNaN(date.getTime()) ? null : date;
}

function parseDateTime(value: unknown): Date | null {
    if (!value) return null;
    if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : wall(value);
    const [day, time] = String(value).trim().replace('T', ' ').split(' ');
    const date = parseKey(day);
    if (!date) return null;
    // 30Z is thirty: the zone after the time counts for nothing.
    const [hours, minutes] = (time ?? '').split(':').map((part) => parseInt(part, 10) || 0);

    return at(date, (hours || 0) * 60 + (minutes || 0));
}

const addDays = (date: Date, days: number) => at(date, days * DAY + minutesOf(date));
/** From one day to another. */
const daysBetween = (from: string, to: string) => (parseKey(to)!.getTime() - parseKey(from)!.getTime()) / 864e5;
/** Minutes on the clock from one date to another. */
const length = (from: Date, to: Date) => (to.getTime() - from.getTime()) / 6e4;
/** Up to midnight is not the next day. */
const lastKey = ({ start, end, allDay }: Span) => keyOf(!allDay && end > start && minutesOf(end) === 0 ? addDays(end, -1) : end);
/** As the app writes them: a day, or a day and an hour. */
const written = (date: Date, allDay: boolean) => (allDay ? keyOf(date) : `${keyOf(date)} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`);

/** When an event is, to tell two of its versions apart: without an end is with none. */
const placeOf = ({ start, end, allDay }: EventCalendarEvent) => {
    const from = parseDateTime(start) ?? new Date(0);

    return [written(from, !!allDay), written(parseDateTime(end) ?? from, !!allDay)].join(' ');
};

/** Events side by side where they overlap. */
function sideBySide(blocks: CalendarBlock[]): CalendarBlock[] {
    const sorted = blocks.slice().sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);
    let cluster: CalendarBlock[] = [];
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

/** The events of a row of days, each on the first line free over all its days. */
function layRow(entries: CalendarEntry[], keys: string[]): CalendarBar[] {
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

export function neuraEventCalendar(options: EventCalendarOptions) {
    const { words } = options;
    const self = {};
    let press: Press | null = null;
    let frame = 0;
    let turn: { side: number; timer: ReturnType<typeof setTimeout> } | null = null;
    let pointer = { x: 0, y: 0, copy: false };
    const undone: Array<() => void> = [];
    const observers: Array<{ disconnect(): void }> = [];
    /** A formatter takes longer to make than to use, and a month writes over a hundred dates. */
    const formats = new Map<string, Intl.DateTimeFormat>();
    /** Where each event was, then where it was said to go, for the answers that cross on the way. */
    const told = new Map<unknown, { places: string[]; at: number; last: { start: string; end: string; allDay: boolean } }>();
    const undoing: Array<() => void> = [];

    const component = {
        events: options.events ?? [],
        view: options.view,
        availableViews: options.views,
        focusedKey: options.date,
        locale: options.locale,
        firstDayOfWeek: options.firstDayOfWeek,
        hourStart: options.hourStart,
        hourEnd: options.hourEnd,
        scrollToHour: options.scrollTo,
        hourHeight: options.hourHeight,
        editable: options.editable,
        snap: Math.max(1, options.snap),
        details: options.details,
        /** On the browser's clock. */
        now: wall(new Date()),
        /** The day whose events are all listed, and the event whose card is open. */
        moreDay: null as null | { key: string; label: string; x: number; y: number },
        shown: null as null | { id: string; x: number; y: number; above: boolean },
        drag: null as null | Drag,
        announcement: '',
        ready: false,
        minuteTimer: undefined as ReturnType<typeof setInterval> | undefined,
        /** The room the hours' scroll bar takes: the headings and the all-day row leave as much. */
        scrollbar: 0,
        /** The height the weeks of the month share. */
        monthRoom: 0,
        weekDays: [] as Array<{ short: string; narrow: string; long: string }>,

        // Taken from Alpine: the element's own.
        $refs: undefined as unknown as Record<string, HTMLElement>,
        $root: undefined as unknown as HTMLElement,
        $nextTick: undefined as unknown as (run: () => void) => void,
        $watch: undefined as unknown as (name: string, run: () => void) => void,
        $dispatch: undefined as unknown as (name: string, detail: unknown) => void,

        init() {
            this.weekDays = Array.from({ length: 7 }, (_, i) => {
                const day = made(2023, 0, 1 + ((this.firstDayOfWeek + i) % 7));
                const name = (weekday: 'short' | 'narrow' | 'long') => this.say(day, { weekday });

                return { short: name('short'), narrow: name('narrow'), long: name('long') };
            });
            this.$watch('view', () => {
                this.close();
                this.emitRange();
                // Once x-show has drawn the hours: hidden, they do not scroll.
                this.$nextTick(() => requestAnimationFrame(() => this.scrollGrid()));
            });
            this.$watch('focusedKey', () => {
                this.close();
                this.emitRange();
                // The small month beside goes to the same day, though it was the last one picked in it.
                const beside = this.$root.querySelector<HTMLElement>('[x-on\\:date-selected^="goToDate("] > [x-data]');
                const small = beside && (window as any).Alpine.$data(beside);
                if (small && small.selectedDate !== this.focusedKey) Object.assign(small, { lastEmitted: null, selectedDate: this.focusedKey });
            });
            this.minuteTimer = setInterval(() => (this.now = wall(new Date())), 60000);
            this.watchSizes();
            this.watchEvents();
            // There before the finger is: a browser asks nobody once it scrolls.
            this.$refs.stage.addEventListener('touchmove', still, { passive: false });
            document.addEventListener('pointerdown', onPage);
            this.ready = true;
            this.emitRange();
            this.$nextTick(() => this.scrollGrid());
        },

        destroy() {
            clearInterval(this.minuteTimer);
            for (const observer of observers.splice(0)) observer.disconnect();
            document.removeEventListener('pointerdown', onPage);
            this.giveUp();
        },

        watchSizes() {
            if (typeof ResizeObserver === 'undefined') return;
            const { gridScroll, weeks } = this.$refs;
            const observer = new ResizeObserver(() => {
                if (gridScroll) this.scrollbar = gridScroll.offsetWidth - gridScroll.clientWidth;
                if (weeks?.clientHeight) this.monthRoom = weeks.clientHeight;
            });
            for (const el of [gridScroll, weeks]) if (el) observer.observe(el);
            observers.push(observer);
        },

        /** The events of a later Livewire render: the root keeps its own attributes. */
        watchEvents() {
            const given = this.$refs.events;
            if (!given) return;
            const observer = new MutationObserver(() => {
                const focused = (document.activeElement as HTMLElement | null)?.dataset.eventId;
                this.events = (JSON.parse(given.dataset.events ?? '[]') as EventCalendarEvent[]).map((event) => this.heard(event));
                if (focused && this.$root.contains(document.activeElement)) this.$nextTick(() => document.activeElement === document.body && this.focusEvent(focused));
            });
            observer.observe(given, { attributes: true, attributeFilter: ['data-events'] });
            observers.push(observer);
        },

        /**
         * An event as the app gives it, unless it is an answer to an earlier change than the last one
         * told: that one is on its way, and the event would jump back meanwhile.
         */
        heard(event: EventCalendarEvent): EventCalendarEvent {
            const said = told.get(event.id);
            if (!said) return event;
            const place = said.places.lastIndexOf(placeOf(event));
            if (place < 0 || place === said.places.length - 1 || Date.now() - said.at > ANSWER_MS) {
                told.delete(event.id);

                return event;
            }

            return { ...event, ...said.last };
        },

        /* ---------- dates ---------- */
        keyOf,
        parseKey,
        get focusedDate(): Date {
            return parseKey(this.focusedKey) ?? wall(new Date());
        },
        isToday(date: Date) {
            return keyOf(date) === keyOf(this.now);
        },
        startOfWeek(date: Date) {
            return addDays(at(date, 0), -((date.getUTCDay() - this.firstDayOfWeek + 7) % 7));
        },
        say(date: Date, format: Intl.DateTimeFormatOptions) {
            const key = JSON.stringify(format);
            if (!formats.has(key)) formats.set(key, new Intl.DateTimeFormat(this.locale, { ...format, timeZone: 'UTC' }));

            return formats.get(key)!.format(date);
        },

        /* ---------- events ---------- */
        get entries(): CalendarEntry[] {
            const seen = new Set<string>();

            return (this.events || []).map((raw, index) => {
                const start = parseDateTime(raw.start) ?? wall(new Date());
                const allDay = !!raw.allDay;
                // Without an end: an hour by the clock, or what is left of the day.
                let end = parseDateTime(raw.end) ?? (allDay ? start : at(start, Math.min(DAY, minutesOf(start) + 60)));
                if (end < start) end = start;
                // What x-for tells them by: two events may share an id.
                let id = String(raw.id ?? `ev-${index}`);
                if (seen.has(id)) id += `#${index}`;
                seen.add(id);

                return this.entry(id, index, raw, { start, end, allDay });
            });
        },
        entry(id: string, index: number, raw: EventCalendarEvent, { start, end, allDay }: Span, held = false): CalendarEntry {
            const startKey = keyOf(start);
            const endKey = lastKey({ start, end, allDay });

            return {
                id,
                index,
                title: raw.title ?? words.untitled,
                location: raw.location ?? null,
                description: raw.description ?? null,
                color: COLORS.includes(raw.color ?? '') ? raw.color! : 'blue',
                allDay,
                long: allDay || startKey !== endKey,
                start,
                end,
                startKey,
                endKey,
                editable: this.editable && raw.editable !== false,
                held,
                raw,
            };
        },
        /** The events, the one being dragged where it would go. */
        get drawn(): CalendarEntry[] {
            const { drag } = this;
            const entries = this.entries;
            if (!drag || drag.away || drag.kind === 'hours' || drag.kind === 'days') return entries;
            const ev = drag.ev;
            const held = ev ? this.entry(drag.copy ? `${ev.id}+` : ev.id, ev.index, ev.raw, drag, true) : this.entry('outside', -1, press?.data ?? {}, drag, true);

            // The page may have turned to dates the app has not given its event for.
            return drag.copy || !ev ? [...entries, held] : [...entries.filter((entry) => entry.id !== ev.id), held];
        },
        dayEntries(key: string, entries?: CalendarEntry[]) {
            return (entries ?? this.drawn)
                .filter((ev) => ev.startKey <= key && ev.endKey >= key)
                .sort((a, b) => Number(b.long) - Number(a.long) || a.start.getTime() - b.start.getTime());
        },
        formatTime(date: Date) {
            return this.say(date, { hour: 'numeric', minute: '2-digit' }).replace(':00', '');
        },
        formatRange(ev: Span) {
            return ev.allDay ? words.allDay : `${this.formatTime(ev.start)} – ${this.formatTime(ev.end)}`;
        },
        /** Its day or days, and its hours. */
        formatWhen(ev: Span) {
            const day: Intl.DateTimeFormatOptions = { weekday: 'short', month: 'short', day: 'numeric' };
            const [from, to] = [this.say(ev.start, day), this.say(parseKey(lastKey(ev))!, day)];
            if (from !== to) return ev.allDay ? `${from} – ${to}` : `${from}, ${this.formatTime(ev.start)} – ${to}, ${this.formatTime(ev.end)}`;

            return `${from} · ${this.formatRange(ev)}`;
        },

        /* ---------- month ---------- */
        /** The first day drawn, and how many weeks the month touches. */
        get monthPage() {
            const [year, month] = [this.focusedDate.getUTCFullYear(), this.focusedDate.getUTCMonth()];
            const first = this.startOfWeek(made(year, month, 1));

            return { month, first, weeks: Math.ceil((daysBetween(keyOf(first), keyOf(made(year, month + 1, 0))) + 1) / 7) };
        },
        /** How many events a day of the month has room for. */
        get monthCap() {
            return this.monthRoom ? Math.max(1, Math.floor((this.monthRoom / this.monthPage.weeks - options.dayHead - 1) / options.barHeight)) : 3;
        },
        get monthWeeks() {
            const { drawn, drag, monthCap } = this;
            const { month, first, weeks } = this.monthPage;

            return Array.from({ length: weeks }, (_, w) => {
                const dates = Array.from({ length: 7 }, (_, i) => addDays(first, w * 7 + i));
                const keys = dates.map(keyOf);
                const bars = layRow(drawn, keys);
                const covers = (bar: CalendarBar, day: number) => bar.from <= day && day < bar.from + bar.span;
                // A day with more than it has room for keeps its last line for "+ 2 more".
                const room = keys.map((_, day) => (bars.some((bar) => bar.lane >= monthCap && covers(bar, day)) ? monthCap - 1 : monthCap));
                const fits = (bar: CalendarBar) => room.every((lines, day) => !covers(bar, day) || bar.lane < lines);

                return {
                    key: keys[0],
                    bars: bars.filter(fits),
                    more: keys.map((key, column) => ({ key, column, count: bars.filter((bar) => !fits(bar) && covers(bar, column)).length })).filter((day) => day.count > 0),
                    days: dates.map((date, day) => ({
                        key: keys[day],
                        date: date.getUTCDate(),
                        label: this.say(date, { weekday: 'long', month: 'long', day: 'numeric' }),
                        inMonth: date.getUTCMonth() === month,
                        isToday: this.isToday(date),
                        chosen: !!drag && !drag.away && keyOf(drag.start) <= keys[day] && lastKey(drag) >= keys[day],
                    })),
                };
            });
        },
        moreText(count: number) {
            return words.more.replace(':count', String(count));
        },
        barStyle(bar: CalendarBar) {
            return { '--at': bar.from, '--span': bar.span, '--lane': bar.lane };
        },

        /* ---------- week and day ---------- */
        get gridDays(): Date[] {
            if (this.view === 'day') return [this.focusedDate];
            const start = this.startOfWeek(this.focusedDate);

            return Array.from({ length: 7 }, (_, i) => addDays(start, i));
        },
        get hours() {
            return Array.from({ length: this.hourEnd - this.hourStart }, (_, i) => this.hourStart + i);
        },
        get gridHeight() {
            return (this.hourEnd - this.hourStart) * this.hourHeight;
        },
        formatHour(hour: number) {
            return this.say(made(2023, 0, 1, hour * 60), { hour: 'numeric' });
        },
        /** The events above the hours: their lines, and how many of them there are. */
        get allDayRow() {
            const bars = layRow(this.drawn.filter((ev) => ev.long), this.gridDays.map(keyOf));

            return { bars, lines: Math.max(this.editable ? 1 : 0, this.drag?.lines ?? 0, ...bars.map((bar) => bar.lane + 1)) };
        },
        get columns() {
            const { drawn, drag } = this;

            return this.gridDays.map((date) => {
                const key = keyOf(date);

                return {
                    key,
                    date,
                    weekday: this.say(date, { weekday: 'short' }),
                    day: date.getUTCDate(),
                    isToday: this.isToday(date),
                    blocks: this.blocksOf(drawn.filter((ev) => !ev.long && ev.startKey === key)),
                    /** The hours being drawn for a new event. */
                    slot: drag?.kind === 'hours' && keyOf(drag.start) === key ? this.blocksOf([this.entry('slot', -1, {}, drag, true)])[0] : null,
                };
            });
        },
        blocksOf(entries: CalendarEntry[]): CalendarBlock[] {
            const [low, high] = [this.hourStart * 60, this.hourEnd * 60];

            return sideBySide(
                entries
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
            );
        },
        blockStyle(block: CalendarBlock) {
            const perMinute = this.hourHeight / 60;

            return {
                top: `${(block.startMin - this.hourStart * 60) * perMinute}px`,
                height: `${Math.max((block.endMin - block.startMin) * perMinute, 20)}px`,
                '--column': block.column,
                '--columns': block.columns,
            };
        },
        get nowVisible() {
            const minutes = minutesOf(this.now);

            return this.gridDays.some((day) => this.isToday(day)) && minutes >= this.hourStart * 60 && minutes <= this.hourEnd * 60;
        },
        /** The hour written beside a line, unless the time it is would cover it. */
        hourShown(index: number) {
            return index > 0 && (!this.nowVisible || Math.abs(index * this.hourHeight - this.nowTop) > 14);
        },
        get nowTop() {
            return (minutesOf(this.now) - this.hourStart * 60) * (this.hourHeight / 60);
        },

        /* ---------- agenda ---------- */
        get agendaGroups() {
            const { focusedDate, entries } = this;
            const [year, month] = [focusedDate.getUTCFullYear(), focusedDate.getUTCMonth()];
            const days = made(year, month + 1, 0).getUTCDate();

            return Array.from({ length: days }, (_, i) => {
                const date = made(year, month, i + 1);
                const key = keyOf(date);

                return { key, day: i + 1, isToday: this.isToday(date), weekday: this.say(date, { weekday: 'short' }), label: this.say(date, { weekday: 'long', month: 'long', day: 'numeric' }), entries: this.dayEntries(key, entries) };
            }).filter((group) => group.entries.length > 0);
        },

        /* ---------- moving through the dates ---------- */
        get title() {
            const date = this.focusedDate;
            if (this.view === 'day') return this.say(date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
            if (this.view !== 'week') return this.say(date, { month: 'long', year: 'numeric' });
            const start = this.startOfWeek(date);
            const end = addDays(start, 6);

            return `${this.say(start, { month: 'short', day: 'numeric' })} – ${
                start.getUTCMonth() === end.getUTCMonth() ? `${end.getUTCDate()}, ${end.getUTCFullYear()}` : this.say(end, { month: 'short', day: 'numeric', year: 'numeric' })
            }`;
        },
        turnPage(side: number) {
            const date = this.focusedDate;
            if (this.view === 'day') this.focusedKey = keyOf(addDays(date, side));
            else if (this.view === 'week') this.focusedKey = keyOf(addDays(date, side * 7));
            else this.focusedKey = keyOf(made(date.getUTCFullYear(), date.getUTCMonth() + side, 1));
        },
        goPrev() {
            this.turnPage(-1);
        },
        goNext() {
            this.turnPage(1);
        },
        goToday() {
            this.focusedKey = keyOf(wall(new Date()));
        },
        goToDate(key: string, view?: EventCalendarView) {
            if (!key) return;
            this.focusedKey = key;
            if (view) this.setView(view);
        },
        setView(view: EventCalendarView) {
            if (this.availableViews.includes(view)) this.view = view;
        },
        scrollGrid() {
            const el = this.$refs.gridScroll;
            if (el) el.scrollTop = (this.scrollToHour - this.hourStart) * this.hourHeight - 8;
        },
        emitRange() {
            const date = this.focusedDate;
            let [start, end] = [date, date];
            if (this.view === 'week') {
                start = this.startOfWeek(date);
                end = addDays(start, 6);
            } else if (this.view !== 'day') {
                start = made(date.getUTCFullYear(), date.getUTCMonth(), 1);
                end = made(date.getUTCFullYear(), date.getUTCMonth() + 1, 0);
            }
            this.$dispatch('range-changed', { view: this.view, start: keyOf(start), end: keyOf(end) });
        },

        /* ---------- a click ---------- */
        selectDay(key: string, event?: Event) {
            if ((event?.target as Element | null)?.closest('[data-event]')) return;
            this.$dispatch('day-selected', { date: key });
        },
        selectSlot(date: Date, hour: number, event?: Event) {
            if ((event?.target as Element | null)?.closest('[data-event]')) return;
            this.$dispatch('slot-selected', { start: written(at(date, hour * 60), false), end: written(at(date, (hour + 1) * 60), false), allDay: false });
        },
        openEvent(ev: CalendarEntry, event?: Event) {
            const from = event?.currentTarget as HTMLElement | null;
            this.moreDay = null;
            this.shown = null;
            if (this.details && from) {
                const [stage, rect] = [this.$refs.stage.getBoundingClientRect(), from.getBoundingClientRect()];
                const above = rect.bottom - stage.top > stage.height * 0.6;
                this.shown = { id: ev.id, x: rect.left - stage.left, y: above ? stage.bottom - rect.top : rect.bottom - stage.top, above };
            }
            this.$dispatch('event-clicked', { event: ev.raw });
        },
        get shownEntry() {
            return this.shown ? (this.entries.find((ev) => ev.id === this.shown!.id) ?? null) : null;
        },
        /** Asked of the app: it opens its form, or takes the event away. */
        ask(name: 'event-edit' | 'event-delete', ev: CalendarEntry) {
            this.shown = null;
            this.$dispatch(name, { event: ev.raw });
        },
        showMore(key: string, event: Event) {
            const [stage, rect] = [this.$refs.stage.getBoundingClientRect(), (event.currentTarget as HTMLElement).getBoundingClientRect()];
            this.shown = null;
            this.moreDay = { key, label: this.say(parseKey(key)!, { weekday: 'long', month: 'long', day: 'numeric' }), x: rect.left - stage.left, y: rect.top - stage.top - 90 };
        },
        close() {
            this.moreDay = null;
            this.shown = null;
        },

        /* ---------- a drag ---------- */
        /** An event taken, by itself or by one of its ends. */
        takeEvent(event: PointerEvent, ev: CalendarEntry, kind: 'move' | 'start' | 'end' = 'move', key?: string) {
            if (ev.editable) this.hold(event, kind, ev, {}, key);
        },
        /** Empty hours, or empty days: a new event drawn over them. */
        takeEmpty(event: PointerEvent, kind: 'hours' | 'days') {
            if (!(event.target as Element).closest('[data-event]') && event.pointerType !== 'touch') this.hold(event, kind);
        },
        hold(event: PointerEvent, kind: DragKind, ev: CalendarEntry | null = null, data: Press['data'] = {}, key?: string) {
            if (!this.editable || event.button !== 0 || press?.by === event) return;
            if (press) this.giveUp();
            const touch = event.pointerType === 'touch';
            const target = event.target as HTMLElement;
            const move = (e: PointerEvent) => e.pointerId === event.pointerId && this.follow(e);
            const up = (e: PointerEvent) => e.pointerId === event.pointerId && this.drop();
            const cancel = (e: PointerEvent) => e.pointerId === event.pointerId && this.giveUp();
            const typed = (e: KeyboardEvent) => {
                if (e.key === 'Escape' && this.drag) {
                    e.preventDefault();
                    e.stopPropagation();
                    this.giveUp();
                } else if (this.drag && (e.key === 'Alt' || e.key === 'Control')) {
                    pointer.copy = e.type === 'keydown';
                    this.aim();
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
                pointer: event.pointerId,
                touch,
                from: key ? { key, minutes: null } : this.spotAt(event.clientX, event.clientY, true),
                data,
                timer: touch ? setTimeout(() => this.lift(), HOLD_MS) : undefined,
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
        },
        follow(event: PointerEvent) {
            if (!press) return;
            pointer = { x: event.clientX, y: event.clientY, copy: event.altKey || event.ctrlKey || event.metaKey };
            if (!this.drag) {
                const gone = Math.hypot(event.clientX - press.x, event.clientY - press.y);
                if (press.touch) return void (gone > HOLD_SLACK && this.giveUp());
                if (gone < SLACK) return;
                this.lift();
            }
            this.aim();
        },
        lift() {
            if (!press) return;
            const { kind, ev } = press;
            const from = press.from ? at(parseKey(press.from.key)!, press.from.minutes ?? 0) : wall(new Date());
            this.close();
            if (kind === 'outside') carrier ??= self;
            window.getSelection()?.removeAllRanges();
            if (press.touch) navigator.vibrate?.(8);
            this.drag = {
                kind,
                ev,
                start: ev?.start ?? from,
                end: ev?.end ?? from,
                allDay: ev?.allDay ?? kind === 'days',
                copy: false,
                moved: false,
                overDays: false,
                away: kind === 'outside',
                lines: this.view === 'month' ? 0 : this.allDayRow.lines,
            };
            document.documentElement.dataset.nkCalDrag = kind === 'start' || kind === 'end' ? (ev!.long ? 'days' : 'hours') : kind === 'hours' || kind === 'days' ? 'draw' : 'move';
            (this.$refs.carried as HTMLElement & { showPopover?(): void })?.showPopover?.();
            this.aim();
            this.tick();
        },
        /** Where what is dragged would go, from where the pointer is. */
        aim() {
            const { drag } = this;
            if (!drag || !press) return;
            this.carry();
            const spot = this.spotAt(pointer.x, pointer.y, drag.kind !== 'outside');
            if (drag.kind === 'outside') this.enter(!!spot);
            if (!spot) return void Object.assign(drag, { away: true, moved: false });
            const span = this.spanAt(drag.kind, press, spot);
            const was = press.ev;
            const copy = drag.kind === 'move' && pointer.copy;
            const overDays = spot.minutes === null;
            // The same place: nothing to draw again.
            if (!drag.away && drag.copy === copy && drag.overDays === overDays && drag.allDay === span.allDay && +drag.start === +span.start && +drag.end === +span.end) return;
            Object.assign(drag, span, {
                copy,
                away: false,
                overDays,
                moved: copy || !was || was.allDay !== span.allDay || +was.start !== +span.start || +was.end !== +span.end,
            });
        },
        /** Something of the page came over this calendar, or left it. */
        enter(here: boolean) {
            if (here) under = self;
            else if (under === self) under = null;
            document.documentElement.toggleAttribute('data-nk-cal-over', under !== null);
        },
        spanAt(kind: DragKind, { ev, from, data }: Press, spot: Spot): Span {
            const day = parseKey(spot.key)!;
            const step = (minutes: number) => Math.round(minutes / this.snap) * this.snap;
            const [open, shut] = [this.hourStart * 60, this.hourEnd * 60];

            if (kind === 'days') {
                const [a, b] = [from!.key, spot.key].sort();

                return { start: parseKey(a)!, end: parseKey(b)!, allDay: true };
            }
            if (kind === 'hours') {
                const first = Math.floor((from!.minutes ?? open) / this.snap) * this.snap;
                const now = clamp(step(spot.minutes ?? open), open, shut);
                const on = parseKey(from!.key)!;

                return now > first ? { start: at(on, first), end: at(on, now), allDay: false } : { start: at(on, now), end: at(on, first + this.snap), allDay: false };
            }
            if (kind === 'outside') {
                const minutes = Math.max(this.snap, Number(data.duration) || 60);
                if (spot.minutes === null) return { start: day, end: day, allDay: true };
                const start = clamp(step(spot.minutes - this.snap), open, Math.max(open, shut - minutes));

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
            if (kind === 'start') return { start: at(start, clamp(step(spot.minutes ?? open), open, minutesOf(start) + length(start, end) - this.snap)), end, allDay };
            if (kind === 'end') return { start, end: at(start, clamp(step(spot.minutes ?? open), Math.min(minutesOf(start) + this.snap, shut), shut)), allDay };

            // Moved. Over days, it keeps its hours; over hours, its length, or an hour if it had none.
            if (spot.minutes === null) {
                const days = daysBetween(from!.key, spot.key);
                if (this.view === 'month' || long) return { start: addDays(start, days), end: addDays(end, days), allDay };

                return { start: day, end: day, allDay: true };
            }
            if (long && !allDay) {
                const days = daysBetween(from!.key, spot.key);

                return { start: addDays(start, days), end: addDays(end, days), allDay };
            }
            const minutes = allDay ? 60 : Math.max(this.snap, length(start, end));
            const held = allDay || from!.minutes === null ? null : from!.minutes;
            const was = held === null ? open : minutesOf(start);
            const grabbed = held === null ? this.snap : held - was;
            // Its hours are its own, even out of those shown, until it is moved over them: then it goes no further out.
            const first = held !== null && step(spot.minutes - held) === 0 ? was : clamp(step(spot.minutes - grabbed), Math.min(open, was), Math.max(was, shut - minutes));

            return { start: at(day, first), end: at(day, first + minutes), allDay: false };
        },
        /** The day, and over the hours the minute, under a point; `near`: the closest when it is outside. */
        spotAt(x: number, y: number, near: boolean): Spot | null {
            const { weeks, columns, gridScroll, stage } = this.$refs;
            const month = this.view === 'month';
            const area = (month ? weeks : columns)?.getBoundingClientRect();
            if (!area?.width || this.view === 'agenda') return null;
            const room = stage.getBoundingClientRect();
            if (!near && (x < room.left || x > room.right || y < room.top || y > room.bottom)) return null;
            const days = month ? 7 : this.gridDays.length;
            const along = clamp((x - area.left) / area.width, 0, 0.9999);
            const day = Math.floor((getComputedStyle(stage).direction === 'rtl' ? 0.9999 - along : along) * days);
            if (month) {
                const week = Math.floor(clamp((y - area.top) / area.height, 0, 0.9999) * this.monthPage.weeks);

                return { key: keyOf(addDays(this.monthPage.first, week * 7 + day)), minutes: null };
            }
            const above = y < gridScroll.getBoundingClientRect().top;

            return { key: keyOf(this.gridDays[day]), minutes: above ? null : this.hourStart * 60 + ((y - area.top) / this.hourHeight) * 60 };
        },
        /** The card under the pointer. */
        carry() {
            const card = this.$refs.carried;
            if (card) card.style.transform = `translate(${pointer.x + 12}px, ${pointer.y + 12}px)`;
        },
        get carriedText() {
            const { drag } = this;
            if (!drag || (drag.away ? carrier !== self : !drag.overDays)) return null;
            if (drag.kind !== 'move' && drag.kind !== 'outside') return null;

            return { title: (drag.ev?.raw ?? press?.data)?.title ?? words.untitled, color: drag.ev?.color ?? press?.data.color ?? 'blue', place: drag.away ? '' : this.say(drag.start, { weekday: 'short', month: 'short', day: 'numeric' }), copy: drag.copy };
        },
        /** While something is dragged: the hours scroll near their ends, the page turns at the sides. */
        tick() {
            cancelAnimationFrame(frame);
            if (!this.drag) return;
            const { gridScroll, stage } = this.$refs;
            const { x, y } = pointer;
            if (this.view !== 'month' && gridScroll) {
                const box = gridScroll.getBoundingClientRect();
                const speed = y > box.bottom - 40 ? (y - box.bottom + 40) / 4 : y > box.top && y < box.top + 40 ? (y - box.top - 40) / 4 : 0;
                const was = gridScroll.scrollTop;
                if (speed) gridScroll.scrollTop += clamp(speed, -14, 14);
                if (gridScroll.scrollTop !== was) this.aim();
            }
            const box = stage.getBoundingClientRect();
            const within = y > box.top && y < box.bottom && Math.abs(x - clamp(x, box.left, box.right)) < 60;
            const side = !within || !['move', 'outside'].includes(this.drag.kind) ? 0 : x < box.left + EDGE ? -1 : x > box.right - EDGE ? 1 : 0;
            this.turnAt(getComputedStyle(stage).direction === 'rtl' ? -side : side);
            frame = requestAnimationFrame(() => this.tick());
        },
        turnAt(side: number) {
            if ((turn?.side ?? 0) === side) return;
            if (turn) clearTimeout(turn.timer);
            turn = side
                ? {
                      side,
                      timer: setTimeout(() => {
                          turn = null;
                          if (!this.drag) return;
                          this.turnPage(side);
                          this.$nextTick(() => this.aim());
                      }, TURN_MS),
                  }
                : null;
        },
        /** Ends the drag; what it was. */
        release() {
            const was = { drag: this.drag && { ...this.drag }, press };
            press?.letGo();
            press = null;
            cancelAnimationFrame(frame);
            this.turnAt(0);
            this.enter(false);
            if (carrier === self) carrier = null;
            this.drag = null;
            delete document.documentElement.dataset.nkCalDrag;
            (this.$refs.carried as HTMLElement & { hidePopover?(): void })?.hidePopover?.();
            if (was.drag) {
                // The click a browser sends once the button is let go.
                const quiet = (event: Event) => event.stopImmediatePropagation();
                window.addEventListener('click', quiet, true);
                setTimeout(() => window.removeEventListener('click', quiet, true));
            }

            return was;
        },
        giveUp() {
            this.release();
        },
        drop() {
            const { drag, press: held } = this.release();
            if (!drag || drag.away) return;
            const { kind, ev, start, end, allDay } = drag;
            const when = { start: written(start, allDay), end: written(end, allDay), allDay };
            if (kind === 'hours' || kind === 'days') return this.$dispatch('slot-selected', when);
            if (kind === 'outside') return this.$dispatch('event-dropped', { event: held!.data, ...when });
            if (!drag.moved) return;
            if (drag.copy) {
                const { id: _, ...copy } = ev!.raw;

                return this.$dispatch('event-copied', { event: { ...copy, ...when }, source: ev!.raw, ...when });
            }
            this.put(ev!, drag, kind === 'move' ? 'event-moved' : 'event-resized');
            this.focusEvent(ev!.id);
        },
        /** Where the keyboard goes on: an event drawn again is another button. */
        focusEvent(id: string) {
            this.$nextTick(() => this.$root.querySelector<HTMLElement>(`[data-view="${this.view}"] [data-event-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true }));
        },

        /* ---------- what changed ---------- */
        /** An event somewhere else: shown, told, and taken back by revert() or Ctrl + Z. */
        put(ev: CalendarEntry, span: Span, name: 'event-moved' | 'event-resized') {
            const was = ev.raw;
            const when = { start: written(span.start, span.allDay), end: written(span.end, span.allDay), allDay: span.allDay };
            const next = { ...was, ...when };
            // By its id: the app may have given its events again since.
            const swap = (from: EventCalendarEvent, to: EventCalendarEvent) => {
                const index = this.events.findIndex((event) => same(event, from) || (from.id !== undefined && event.id === from.id));
                if (index >= 0) this.events.splice(index, 1, to);

                return index >= 0;
            };
            const tell = (event: EventCalendarEvent, previous: EventCalendarEvent) => {
                const { places } = told.get(event.id) ?? { places: [placeOf(previous)] };
                if (event.id !== undefined) told.set(event.id, { places: [...places, placeOf(event)], at: Date.now(), last: { start: String(event.start), end: String(event.end), allDay: !!event.allDay } });
                this.$dispatch(name, {
                    event,
                    start: event.start,
                    end: event.end,
                    allDay: !!event.allDay,
                    previous: { start: previous.start, end: previous.end ?? null, allDay: !!previous.allDay },
                    revert: () => {
                        told.delete(event.id);
                        if (swap(event, previous)) undoing.length = undone.length = 0;
                    },
                });
            };
            const first = { ...was, start: written(ev.start, ev.allDay), end: written(ev.end, ev.allDay), allDay: ev.allDay };
            const forth = () => {
                if (!swap(first, next)) return;
                tell(next, first);
                undoing.push(back);
                this.focusEvent(ev.id);
            };
            const back = () => {
                if (!swap(next, first)) return;
                tell(first, next);
                undone.push(forth);
                this.focusEvent(ev.id);
            };
            if (!swap(was, next)) this.events.push(next);
            undoing.push(back);
            undone.length = 0;
            this.announcement = `${ev.title}: ${this.formatWhen(span)}`;
            tell(next, was);
        },
        undo() {
            undoing.pop()?.();
        },
        redo() {
            undone.pop()?.();
        },

        /* ---------- the keyboard ---------- */
        /** On an event: Alt and an arrow move it, with Shift they stretch it. */
        onEventKey(event: KeyboardEvent, ev: CalendarEntry) {
            if (!ev.editable) return;
            if (event.key === 'Delete' || event.key === 'Backspace') {
                event.preventDefault();

                return this.ask('event-delete', ev);
            }
            if (!event.altKey || !event.key.startsWith('Arrow')) return;
            event.preventDefault();
            event.stopPropagation();
            const across = event.key === 'ArrowLeft' || event.key === 'ArrowRight';
            const rtl = getComputedStyle(this.$refs.stage).direction === 'rtl';
            const way = (event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 1) * (across && rtl ? -1 : 1);
            const days = across ? way : ev.long || this.view === 'month' ? way * 7 : 0;
            // As with the pointer, it stays within the hours shown (the day's, in a list); one out of them can come back.
            const [open, shut] = this.view === 'agenda' ? [0, 1440] : [this.hourStart * 60, this.hourEnd * 60];
            const from = minutesOf(ev.start);
            const minutes = days ? 0 : clamp(way * this.snap, event.shiftKey ? -this.snap : Math.min(0, open - from), Math.max(0, shut - from - length(ev.start, ev.end)));
            if (!days && !minutes) return;
            const shift = (date: Date) => (days ? addDays(date, days) : at(date, minutesOf(date) + minutes));
            const span = { start: event.shiftKey ? ev.start : shift(ev.start), end: shift(ev.end), allDay: ev.allDay };
            if (span.end < span.start || (!ev.allDay && span.end <= span.start)) return;
            this.put(ev, span, event.shiftKey ? 'event-resized' : 'event-moved');
            if (days) this.keepInSight(event.shiftKey ? span.end : span.start);
            this.focusEvent(ev.id);
        },
        /** The page of a date an event was moved to. */
        keepInSight(date: Date) {
            const key = keyOf(date);
            const drawn = this.view === 'month' ? this.monthWeeks.some((week) => week.days.some((day) => day.key === key)) : this.gridDays.some((day) => keyOf(day) === key);
            if (!drawn) this.focusedKey = key;
        },
        /** Anywhere in the calendar. */
        onKey(event: KeyboardEvent) {
            const target = event.target as HTMLElement;
            if (event.defaultPrevented || target.closest('input, textarea, select, [contenteditable]')) return;
            if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'z' && this.editable) {
                event.preventDefault();

                return event.shiftKey ? this.redo() : this.undo();
            }
            if (event.key === 'Escape' && (this.moreDay || this.shown)) {
                event.stopPropagation();
                if (this.shown) this.focusEvent(this.shown.id);

                return this.close();
            }
            if (event.ctrlKey || event.metaKey || event.altKey) return;
            if (event.key === 'PageUp' || event.key === 'PageDown') {
                event.preventDefault();

                return this.turnPage(event.key === 'PageUp' ? -1 : 1);
            }
            const views: Record<string, EventCalendarView> = { m: 'month', w: 'week', d: 'day', a: 'agenda' };
            const key = event.key.toLowerCase();
            if (key === 't') this.goToday();
            else if (views[key]) this.setView(views[key]);
        },
    };

    /** The same event after Alpine wrapped it. */
    const same = (a: EventCalendarEvent, b: EventCalendarEvent) => {
        const raw = (window as any).Alpine?.raw ?? ((value: unknown) => value);

        return raw(a) === raw(b);
    };
    const calendar = fromRoot(component);
    /** A finger that carries an event does not scroll the page. */
    const still = (event: TouchEvent) => {
        if (calendar.drag && event.cancelable) event.preventDefault();
    };
    /**
     * A press anywhere in the page: it closes what is open, and may take something to drop on a
     * day, an element with data-calendar-event.
     */
    const onPage = (event: PointerEvent) => {
        const target = event.target as Element | null;
        if ((calendar.moreDay || calendar.shown) && !calendar.$refs.stage.contains(target)) calendar.close();
        const el = target?.closest?.<HTMLElement>('[data-calendar-event]');
        if (!el) return;
        let data: Press['data'];
        try {
            data = JSON.parse(el.dataset.calendarEvent || '{}');
        } catch {
            return;
        }
        calendar.hold(event, 'outside', null, { title: el.textContent?.trim(), ...data });
    };

    return calendar;
}

if (typeof window !== 'undefined') {
    (window as any).neuraEventCalendar = neuraEventCalendar;
}
