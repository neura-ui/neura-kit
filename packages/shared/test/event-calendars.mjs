import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bladeRoot, byName, compare } from './markup.mjs';
import { freeze } from './live.mjs';
import { saysDisabled } from './described.mjs';

/**
 * The event calendar's states: tests/fixtures/event-calendar-states.json, from
 * tests/js/parity/event-calendar-states.test.ts (its cases in tests/fixtures/markup.json, run by
 * Alpine), played and checked in both frameworks. Now is 13 May 2026, 10:00, until a state says
 * otherwise. A state's case gives the view's props; its events, and another date, are its own.
 */

/* --------------------------------------------------------------- the clock */

const START = [2026, 4, 13, 10, 0];
let now = START;
const minutes = new Map();
let nextId = 1;

/**
 * new Date() without arguments is the time set, and the minute's timers (setInterval at 60000)
 * wait for passMinutes(): no test waits a minute. Any other timer runs as it does.
 */
export function holdClock(window, scope = globalThis) {
    const Real = scope.Date;
    class Held extends Real {
        constructor(...args) {
            if (args.length) super(...args);
            else super(...now);
        }
    }
    scope.Date = Held;
    const { setInterval: every, clearInterval: stop } = scope;
    scope.setInterval = window.setInterval = (callback, delay, ...rest) => {
        if (delay !== 60000) return every(callback, delay, ...rest);
        const id = `minute-${nextId++}`;
        minutes.set(id, callback);
        return id;
    };
    scope.clearInterval = window.clearInterval = (id) => (minutes.delete(id) ? undefined : stop(id));
}
/** The clock at another time, its minute timers run. */
export function passMinutes(...at) {
    now = at;
    [...minutes.values()].forEach((callback) => callback());
}
/** Ten o'clock again, for the next state. */
export function resetClock() {
    now = START;
}
/** How many calendars still wait for the next minute. */
export const minuteTimers = () => minutes.size;
export const forgetTimers = () => minutes.clear();

/* -------------------------------------------------------------- the layout */

/**
 * The month laid out as a browser does (stubMotion's page puts every cell at 0, 0): 100 by 90 a
 * day, in a stage of 700 by 560, where the list of a day's events is placed.
 */
export function layMonth(window) {
    const rectOf = window.Element.prototype.getBoundingClientRect;
    const box = (x, y, width, height) => ({ x, y, left: x, top: y, width, height, right: x + width, bottom: y + height, toJSON() {} });
    const isStage = (el) => el.matches?.('.relative.min-w-0.flex-1.flex-col') && !el.hasAttribute('data-cell');
    window.Element.prototype.getBoundingClientRect = function () {
        if (this.hasAttribute('data-cell')) {
            const row = this.parentElement;
            const index = [...row.children].filter((el) => el.hasAttribute('data-cell')).indexOf(this);
            const rows = [...row.parentElement.children].filter((el) => el.tagName === 'DIV');

            return box(50 + index * 100, 80 + rows.indexOf(row) * 90, 100, 90);
        }

        return isStage(this) ? box(50, 50, 700, 560) : rectOf.call(this);
    };
    const proto = window.HTMLElement.prototype;
    const width = Object.getOwnPropertyDescriptor(proto, 'clientWidth');
    Object.defineProperty(proto, 'clientWidth', { configurable: true, get() { return isStage(this) ? 700 : (width?.get.call(this) ?? 0); } });
    Object.defineProperty(proto, 'clientHeight', { configurable: true, get() { return isStage(this) ? 560 : 0; } });
}

/* -------------------------------------------------------------- the states */

export const EVENTS = [
    { id: 1, title: 'Standup', start: '2026-05-13 09:00', end: '2026-05-13 09:30', color: 'emerald', location: 'Room 2' },
    { id: 2, title: 'Design review', start: '2026-05-13T09:15', end: '2026-05-13T10:30', color: 'violet', location: 'Room 4', owner: { name: 'Ada' } },
    { id: 3, title: 'Lunch', start: '2026-05-13 12:00:00', end: '2026-05-13 13:00:00', color: 'amber' },
    { id: 4, title: 'Deploy', start: '2026-05-13 12:30', end: '2026-05-13 12:40', color: 'rose' },
    { id: 5, title: 'Three at once', start: '2026-05-13 12:20', end: '2026-05-13 12:50', color: 'teal' },
    { id: 6, title: 'Book fair', start: '2026-05-14', end: '2026-05-16', allDay: true, color: 'sky' },
    { id: 7, title: 'Retreat', start: '2026-05-19 10:00', end: '2026-05-21 16:00', color: 'orange', location: 'Lyon' },
    { id: 8, title: '<b>Sale</b> & "more"', start: '2026-05-22 08:05', end: '2026-05-22 18:45', color: 'pink' },
    { start: '2026-05-25', allDay: true, color: 'indigo' },
    { title: 'No end', start: '2026-05-27 15:00' },
    { id: 'back', title: 'Ends before it starts', start: '2026-05-28 14:00', end: '2026-05-28 13:00', color: 'slate' },
    { id: 11, title: 'A colour of its own', start: '2026-05-29 07:30', end: '2026-05-29 08:15', color: 'chartreuse' },
    { id: 12, title: 'April', start: '2026-04-28 11:00', end: '2026-04-28 12:00' },
    { id: 13, title: 'June', start: '2026-06-03 11:00', end: '2026-06-03 12:00' },
    { id: 14, title: 'Night shift', start: '2026-05-06 22:00', end: '2026-05-07 06:00', color: 'slate' },
    { id: 15, title: 'Launch day', start: '2026-05-13', allDay: true, color: 'rose' },
];

/** A day of the month view, by its week and its place in it, from 1: 13 May 2026 is (3, 4), Sunday first. */
export const monthCell = (week, day) => `.grid-rows-6 > div:nth-of-type(${week}) > div:nth-of-type(${day})`;
export const THE_13TH = monthCell(3, 4);
/** An hour of a column, from 1; an event of it, in the order drawn. */
const gridColumn = (column) => `.relative.flex > .relative.flex-1:nth-of-type(${column + 1})`;
export const gridSlot = (column, hour) => `${gridColumn(column)} > .cursor-pointer:nth-of-type(${hour + 1})`;
export const gridEvent = (column, n) => `${gridColumn(column)} > button:nth-of-type(${n})`;
export const heading = (column) => `button.flex-col:nth-of-type(${column})`;
export const tab = (n) => `[role=tab]:nth-of-type(${n})`;
export const PREVIOUS = '[aria-label="Previous"]';
export const NEXT = '[aria-label="Next"]';
export const TODAY = 'button[data-slot=button]';
export const MORE = `${THE_13TH} button:nth-of-type(4)`;
/** What lies under a day's list, and its cross. */
export const MORE_VEIL = '.fixed.inset-0';
export const MORE_CLOSE = '[aria-label="Close"]';
export const MORE_EVENT = (n) => `.max-h-64 > button:nth-of-type(${n})`;
const MINI = '.nk-cal-days [data-date="2026-05-21"]';

const click = (selector) => ({ click: selector });
const clicks = (...selectors) => selectors.map(click);
const MONTH = 'event calendar: default';
const WEEK = 'event calendar: week';
const DAY = 'event calendar: day';
const AGENDA = 'event calendar: agenda';
const state = (name, kase, steps = [], more = {}) => ({ name, case: kase, events: EVENTS, steps, ...more });

/** `whole`: what the hidden views hold is compared too; otherwise only what shows. */
export const STATES = [
    state('month', MONTH),
    state('month, no event, the hidden views too', MONTH, [], { events: [], whole: true }),
    state('month, small', 'event calendar: small'),
    state('month, Monday first, French, a small month', 'event calendar: a small month, Monday first, French'),
    state('week', WEEK),
    state('week, the hidden views too', WEEK, [], { whole: true }),
    state('week, no event', WEEK, [], { events: [] }),
    state('week, large', 'event calendar: large'),
    state('week, office hours', 'event calendar: office hours', [], {
        events: [
            { id: 'a', title: 'Over the opening', start: '2026-05-12 07:30', end: '2026-05-12 09:00' },
            { id: 'b', title: 'Over the close', start: '2026-05-13 17:40', end: '2026-05-13 20:00' },
            { id: 'c', title: 'After hours', start: '2026-05-14 19:00', end: '2026-05-14 20:00' },
            { id: 'd', title: 'Noon', start: '2026-05-15 12:00', end: '2026-05-15 12:45', location: 'Out' },
        ],
    }),
    state('week over two months', WEEK, [], { date: '2026-04-29' }),
    state('week over two years', WEEK, [], { date: '2026-12-30' }),
    state('day', DAY),
    state('day, its only hour', 'event calendar: hours out of bounds', [], { events: [] }),
    state('agenda', AGENDA),
    state('agenda, no event', AGENDA, [], { events: [] }),
    state('agenda, the only view', 'event calendar: one view, as text'),
    state('a view it does not offer', 'event calendar: a view it does not offer'),

    state('month: on twice, back, today', MONTH, clicks(NEXT, NEXT, PREVIOUS, TODAY)),
    state('month: on', MONTH, clicks(NEXT)),
    state('month: back over a new year', MONTH, clicks(PREVIOUS), { date: '2026-01-31' }),
    state('week: on, then back twice', WEEK, clicks(NEXT, PREVIOUS, PREVIOUS)),
    state('day: on, then today', DAY, clicks(NEXT, TODAY, NEXT)),
    state('agenda: on', AGENDA, clicks(NEXT)),
    state('today, already there', MONTH, clicks(TODAY)),
    state('from view to view', MONTH, clicks(tab(2), tab(3), tab(4), tab(1), tab(1), tab(2))),
    state('from the menu, on a phone', MONTH, clicks('.rounded-field', '[data-slot=dropdown-item]:nth-of-type(3)')),

    state('month: a day clicked, then its number', MONTH, clicks(monthCell(1, 1), `${THE_13TH} span`)),
    state('month: events clicked, a bar and a line', MONTH, clicks(`${THE_13TH} button:nth-of-type(1)`, `${THE_13TH} button:nth-of-type(2) > span`)),
    state('month: a day with more, listed', MONTH, clicks(MORE)),
    state('month: a day with more, one of them clicked', MONTH, clicks(MORE, MORE_EVENT(3))),
    state('month: a day with more, closed by its cross', MONTH, clicks(MORE, MORE_CLOSE)),
    state('month: a day with more, closed around it', MONTH, clicks(MORE, MORE_VEIL)),
    state('month: a day with more, left for another month', MONTH, clicks(MORE, NEXT)),
    state('month: a day with more, near the edge', MONTH, clicks(`${monthCell(6, 7)} button:nth-of-type(4)`), {
        events: Array.from({ length: 5 }, (_, index) => ({ id: index, title: `Late ${index}`, start: `2026-06-06 0${index + 1}:00`, end: `2026-06-06 0${index + 2}:00` })),
    }),
    state('week: hours clicked', WEEK, clicks(gridSlot(1, 0), gridSlot(4, 9), gridSlot(7, 23))),
    state('week: events clicked', WEEK, clicks(gridEvent(4, 1), `${gridEvent(4, 2)} > span`, '.p-1 > button')),
    state('week: a heading opens its day', WEEK, clicks(heading(6))),
    state('week: the heading of the day it is on', WEEK, clicks(heading(4))),
    state('agenda: events clicked', AGENDA, clicks('.space-y-1 > div:nth-of-type(1) button', '.space-y-1 > div:nth-of-type(2) button p')),
    state('a date picked in the small month', 'event calendar: a small month beside', clicks(MINI)),

    state('week: a minute passes', WEEK, [{ clock: [2026, 4, 13, 10, 41] }]),
    state('week: midnight passes', WEEK, [{ clock: [2026, 4, 14, 0, 0] }]),
    state('month: midnight passes', MONTH, [{ clock: [2026, 4, 14, 0, 3] }]),
    state('office hours: the line gone after them', 'event calendar: office hours', [{ clock: [2026, 4, 13, 18, 1] }], { events: [] }),
    state('office hours: the line on their last minute', 'event calendar: office hours', [{ clock: [2026, 4, 13, 18, 0] }], { events: [] }),

    state('the app gives other events', MONTH, [{ sync: { events: [{ id: 'new', title: 'New', start: '2026-05-13 08:00', end: '2026-05-13 09:00', color: 'teal' }] } }]),
    state('the app gives another date', MONTH, [{ sync: { date: '2026-08-02' } }]),
    state('the app gives another view', MONTH, [{ sync: { view: 'week' } }]),
];

/* --------------------------------------------------------------- the check */

/** What the calendar sends the page, as it reaches `host`: the name of each event and what it carries. */
export function calendarNews(host) {
    const heard = [];
    for (const type of ['event-clicked', 'day-selected', 'slot-selected', 'range-changed', 'date-selected']) {
        host.addEventListener(type, (event) => heard.push({ type, detail: JSON.parse(JSON.stringify(event.detail)) }));
    }

    return heard;
}

/** Where the grid was scrolled to: its hours, or nowhere. */
export const scrolledTo = (root) => root.querySelector('.overflow-y-auto.relative').scrollTop;

/** The calendar as it shows: what the views x-show hides hold is left out, unless `whole`. */
export function shownCalendar(root, whole = false) {
    const copy = freeze(root);
    if (!whole) for (const frame of copy.querySelectorAll('.min-w-0.flex-1.flex-col > .min-h-0')) if (frame.style.display === 'none') frame.innerHTML = '';

    return copy;
}

/** The view's props for a state, as the packages take them: its date is where it starts. */
export function stateProps({ case: name, events, date }) {
    const { date: given, view, class: _class, events: _events, ...props } = byName[name].props;

    return { ...props, defaultDate: date ?? given, defaultView: view, events };
}

/** The states as recorded, each with its events and its drawing (`as`: the one it ends as). */
export function eventCalendarStates() {
    const recorded = JSON.parse(readFileSync(new URL('../../../tests/fixtures/event-calendar-states.json', import.meta.url), 'utf8'));
    const drawings = new Map(recorded.map(({ name, html }) => [name, html]));
    assert.deepEqual(recorded.map(({ name }) => name), STATES.map(({ name }) => name), 'the fixture holds other states');

    return recorded.map((state, index) => ({ ...state, html: state.html ?? drawings.get(state.as), events: STATES[index].events }));
}

/**
 * The small month's arrows say when they are disabled (its own departure), and a day of the all-day
 * row keeps its width whatever its titles (tests/Feature/EventCalendarComponentTest.php holds what
 * Blade does): no other element differs.
 */
const fixed = (name, value, el) => {
    if (el.tagName === 'BUTTON') return saysDisabled(name, value, el);

    return name === 'class' && value === 'flex flex-1 flex-col gap-1 p-1' ? 'flex min-w-0 flex-1 flex-col gap-1 p-1' : value;
};

/**
 * Lengths as a page keeps them: Alpine writes a style as text, all its decimals
 * (690.6666666666666px), the packages through the style object, which rounds them.
 */
function rounded(root) {
    for (const el of root.querySelectorAll('[style*="px"]')) el.setAttribute('style', el.getAttribute('style').replace(/\d+\.\d+(?=px)/g, (length) => String(Number(Number(length).toFixed(4)))));

    return root;
}

/** One state of the event calendar, against Blade's. */
export function checkEventCalendarState(state, root, caught) {
    compare(rounded(bladeRoot(state.html)), rounded(shownCalendar(root, state.whole)), { live: true, bladeFix: fixed });
    assert.deepEqual(caught.heard, state.heard, 'the events sent');
    assert.equal(caught.scroll, state.scroll, 'the hour the grid opens on');
}
