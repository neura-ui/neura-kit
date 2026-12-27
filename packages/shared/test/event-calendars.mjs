import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bladeRoot, byName, compare } from './markup.mjs';
import { freeze } from './live.mjs';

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

const box = (x, y, width, height) => ({ x, y, left: x, top: y, width, height, right: x + width, bottom: y + height, toJSON() {} });
/** Its place among its likes, from 0: a template is another tag, not another day. */
const placeIn = (el) => [...el.parentElement.children].filter((other) => other.className === el.className && other.tagName === el.tagName).indexOf(el);
const px = (value) => Number.parseFloat(value) || 0;
const STAGE = box(50, 50, 700, 560);
/** Under the week's headings and its all-day row. */
const HOURS = box(50, 150, 700, 400);

/**
 * The calendar laid out as a browser does (stubMotion's page puts everything at 0, 0), in a stage
 * of 700 by 560: a day of the month is 100 by 90 from (50, 80); the days of a week share 630 from
 * 110, under 150, their hours as high as the view says and scrolled as it is.
 */
function placed(el) {
    if (el.classList.contains('nk-ec-stage')) return STAGE;
    if (el.classList.contains('auto-rows-fr')) return box(50, 80, 700, 90 * el.querySelectorAll('.nk-ec-week').length);
    const week = el.closest('.nk-ec-week');
    if (week && el !== week) {
        const top = 80 + placeIn(week) * 90;
        if (el.hasAttribute('data-cell')) return box(50 + placeIn(el) * 100, top, 100, 90);
        const button = el.closest('[data-event]');
        const [at, span, lane] = ['--at', '--span', '--lane'].map((name) => px(button.style.getPropertyValue(name)));

        return box(50 + at * 100, top + 30 + lane * 21, 100 * (span || 1), 20);
    }
    const grid = el.classList.contains('overflow-y-auto') && el.querySelector('.nk-ec-columns') ? el : el.closest('.nk-ec-columns')?.closest('.overflow-y-auto');
    if (!grid) return null;
    if (el === grid) return HOURS;
    const top = HOURS.top - grid.scrollTop;
    const columns = el.closest('.nk-ec-columns');
    if (el === columns) return box(110, top, 630, px(columns.parentElement.style.height));
    const block = el.closest('.nk-ec-block');
    if (!block) return null;
    const width = 630 / columns.querySelectorAll('.nk-ec-column').length;

    return box(110 + placeIn(block.parentElement) * width, top + px(block.style.top), width, px(block.style.height));
}

export function layMonth(window) {
    const rectOf = window.Element.prototype.getBoundingClientRect;
    window.Element.prototype.getBoundingClientRect = function () {
        return (this.closest('.nk-event-calendar') && placed(this)) || rectOf.call(this);
    };
    const proto = window.HTMLElement.prototype;
    const isStage = (el) => el.classList.contains('nk-ec-stage');
    const width = Object.getOwnPropertyDescriptor(proto, 'clientWidth');
    Object.defineProperty(proto, 'clientWidth', { configurable: true, get() { return isStage(this) ? STAGE.width : (width?.get.call(this) ?? 0); } });
    Object.defineProperty(proto, 'clientHeight', { configurable: true, get() { return isStage(this) ? STAGE.height : 0; } });
}

/** The middle of a day of the month, by its week and its place in it, from 1. */
export const day = (week, column) => ({ x: 50 + (column - 0.5) * 100, y: 80 + (week - 0.5) * 90 });
/** An hour of the week in its column, from 1, the hours on their first one: 7 o'clock in the cases worked with. */
export const hour = (column, at, { days = 7, open = 7 } = {}) => ({ x: 110 + ((column - 0.5) * 630) / days, y: 150 + (at - open) * 56 });
/** The all-day row, over a column. */
export const above = (column) => ({ x: 110 + (column - 0.5) * 90, y: 130 });

/** What a state has beside the calendar, in the page: gone with what this returns. */
export function besideCalendar({ page }) {
    if (!page) return () => {};
    const aside = document.createElement('aside');
    aside.innerHTML = page;
    document.body.append(aside);

    return () => aside.remove();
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
export const monthCell = (week, day) => `.nk-ec-week:nth-of-type(${week}) > .nk-ec-day:nth-of-type(${day})`;
export const THE_13TH = monthCell(3, 4);
/** An event of the month, by its id; the events of a week of it, in the order drawn. */
export const monthEvent = (id) => `[data-view=month] [data-event-id="${id}"]`;
export const WEEK_BARS = (week) => `.nk-ec-week:nth-of-type(${week}) > .nk-ec-bar`;
/** An hour of a column, from 1; an event of it, in the order drawn, or by its id. */
const gridColumn = (column) => `.nk-ec-column:nth-of-type(${column})`;
export const gridSlot = (column, hour) => `${gridColumn(column)} > .nk-ec-slot:nth-of-type(${hour + 1})`;
export const gridEvent = (column, n) => `${gridColumn(column)} > .nk-ec-block:nth-of-type(${n})`;
export const gridEvents = (column) => `${gridColumn(column)} > .nk-ec-block`;
export const weekEvent = (id) => `.nk-ec-columns [data-event-id="${id}"], .nk-ec-allday [data-event-id="${id}"]`;
export const ALL_DAY = '.nk-ec-allday > .nk-ec-bar';
export const heading = (column) => `.nk-ec-heading:nth-of-type(${column})`;
export const tab = (n) => `[role=tab]:nth-of-type(${n})`;
export const PREVIOUS = '.nk-ec-toolbar [aria-label="Previous"]';
export const NEXT = '.nk-ec-toolbar [aria-label="Next"]';
export const TODAY = '.nk-ec-toolbar [data-slot=button]:not([aria-label])';
export const MORE = '.nk-ec-week .nk-ec-more';
/** What lies under a day's list or an event's card, and its cross. */
export const VEIL = '.nk-ec-stage .absolute.inset-0';
export const CARD_CLOSE = '.nk-ec-card [aria-label="Close"]';
export const MORE_EVENT = (n) => `.nk-ec-card .nk-ec-row:nth-of-type(${n})`;
const MINI = '.nk-cal-days [data-date="2026-05-21"]';

/** The pages' own gestures: taken at a point, over others, let go; `held`: not let go. */
const STAGE_AT = '.nk-ec-stage';
const lift = (selector, from, more = {}) => ({ press: selector, ...from, ...more });
const over = (at, more = {}) => ({ move: STAGE_AT, ...at, ...more });
const letGo = (at, more = {}) => ({ pointerup: STAGE_AT, ...at, ...more });
const held = (selector, from, ...way) => [lift(selector, from), ...way.map((at) => over(at))];
export const dragged = (selector, from, ...way) => [...held(selector, from, ...way), letGo(way.at(-1))];

const click = (selector) => ({ click: selector });
const clicks = (...selectors) => selectors.map(click);
const MONTH = 'event calendar: default';
const WEEK = 'event calendar: week';
const DAY = 'event calendar: day';
const AGENDA = 'event calendar: agenda';
const EDIT_ALL = 'event calendar: worked with';
const EDIT_MONTH = 'event calendar: a month worked with';
const EDIT_WEEK = 'event calendar: a week worked with';
const HALF_HOURS = 'event calendar: a day by the half hour';
const CARDS = 'event calendar: a card, nothing to change';
const state = (name, kase, steps = [], more = {}) => ({ name, case: kase, events: EVENTS, steps, ...more });

const press = (key, on, more = {}) => ({ key, on, ...more });
const TASK = '<div id="task" data-calendar-event=\'{"color":"violet","duration":90,"task":7}\'>Write the notes</div>';
const DAY_AT = { days: 1, open: 8 };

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
    state('from the menu, on a phone', MONTH, clicks('.nk-ec-toolbar .sm\\:hidden [data-slot=button]', '[data-slot=dropdown-item]:nth-of-type(3)')),

    state('month: a day clicked, then its number', MONTH, clicks(monthCell(1, 1), `${THE_13TH} span`)),
    state('month: events clicked, a bar and a line', MONTH, clicks(monthEvent(15), `${monthEvent(1)} > .nk-ec-title`)),
    state('month: a day with more, listed', MONTH, clicks(MORE)),
    state('month: a day with more, one of them clicked', MONTH, clicks(MORE, MORE_EVENT(3))),
    state('month: a day with more, closed by its cross', MONTH, clicks(MORE, CARD_CLOSE)),
    state('month: a day with more, closed around it', MONTH, clicks(MORE, VEIL)),
    state('month: a day with more, left for another month', MONTH, clicks(MORE, NEXT)),
    state('month: a day with more, near the edge', MONTH, clicks('.nk-ec-week:nth-of-type(6) .nk-ec-more'), {
        events: Array.from({ length: 5 }, (_, index) => ({ id: index, title: `Late ${index}`, start: `2026-06-06 0${index + 1}:00`, end: `2026-06-06 0${index + 2}:00` })),
    }),
    state('week: hours clicked', WEEK, clicks(gridSlot(1, 0), gridSlot(4, 9), gridSlot(7, 23))),
    state('week: events clicked', WEEK, clicks(gridEvent(4, 1), `${gridEvent(4, 2)} > span`, ALL_DAY)),
    state('week: a heading opens its day', WEEK, clicks(heading(6))),
    state('week: the heading of the day it is on', WEEK, clicks(heading(4))),
    state('agenda: events clicked', AGENDA, clicks('.nk-ec-agenda-day:nth-of-type(1) .nk-ec-row', '.nk-ec-agenda-day:nth-of-type(2) .nk-ec-row > .nk-ec-title, .nk-ec-agenda-day:nth-of-type(2) .nk-ec-row > .truncate')),
    state('a date picked in the small month', 'event calendar: a small month beside', clicks(MINI)),

    state('week: a minute passes', WEEK, [{ clock: [2026, 4, 13, 10, 41] }]),
    state('week: midnight passes', WEEK, [{ clock: [2026, 4, 14, 0, 0] }]),
    state('month: midnight passes', MONTH, [{ clock: [2026, 4, 14, 0, 3] }]),
    state('office hours: the line gone after them', 'event calendar: office hours', [{ clock: [2026, 4, 13, 18, 1] }], { events: [] }),
    state('office hours: the line on their last minute', 'event calendar: office hours', [{ clock: [2026, 4, 13, 18, 0] }], { events: [] }),

    state('the app gives other events', MONTH, [{ sync: { events: [{ id: 'new', title: 'New', start: '2026-05-13 08:00', end: '2026-05-13 09:00', color: 'teal' }] } }]),
    state('the app gives another date', MONTH, [{ sync: { date: '2026-08-02' } }]),
    state('the app gives another view', MONTH, [{ sync: { view: 'week' } }]),

    /* worked with */
    state('month worked with', EDIT_ALL),
    state('week worked with', EDIT_WEEK),
    state('week worked with, nothing over the hours', EDIT_WEEK, [], { events: [] }),
    state('agenda worked with', EDIT_ALL, clicks(tab(4))),
    state('month: an event on its way to another day', EDIT_MONTH, held(monthEvent(1), day(3, 4), day(3, 5), day(4, 6))),
    state('month: an event moved to another day', EDIT_MONTH, dragged(monthEvent(1), day(3, 4), day(4, 6))),
    state('month: an event moved, and back where it was', EDIT_MONTH, dragged(monthEvent(1), day(3, 4), day(4, 6), day(3, 4))),
    state('month: a press that strays is a click', EDIT_MONTH, [lift(monthEvent(1), day(3, 4)), over({ x: 402, y: 306 }), { together: [letGo({ x: 402, y: 306 }), click(monthEvent(1))] }]),
    state('month: no click where a drag ends', EDIT_MONTH, [...held(monthEvent(1), day(3, 4), day(3, 5)), { together: [letGo(day(3, 5)), click(monthEvent(1))] }]),
    state('month: days of an event moved, over a week', EDIT_MONTH, dragged(monthEvent(6), day(3, 5), day(3, 7))),
    state('month: an event copied', EDIT_MONTH, [...held(monthEvent(1), day(3, 4), day(3, 5)), over(day(4, 6), { alt: true }), letGo(day(4, 6))]),
    state('month: a copy on its way', EDIT_MONTH, [lift(monthEvent(1), day(3, 4)), over(day(4, 6), { alt: true })]),
    state('month: an event longer by its end', EDIT_MONTH, dragged(`${monthEvent(6)} [data-end=end]`, day(3, 7), day(4, 2))),
    state('month: an event shorter by its start', EDIT_MONTH, dragged(`${monthEvent(6)} [data-end=start]`, day(3, 5), day(3, 6))),
    state('month: a night no shorter than it is', EDIT_MONTH, dragged(`${monthEvent(14)} [data-end=end]`, day(2, 5), day(2, 4))),
    state('month: days being drawn', EDIT_MONTH, held(monthCell(5, 3), day(5, 3), day(4, 6))),
    state('month: days drawn', EDIT_MONTH, dragged(monthCell(5, 3), day(5, 3), day(4, 6))),
    state('month: left with Escape', EDIT_MONTH, [...held(monthEvent(1), day(3, 4), day(4, 6)), { key: 'Escape', on: STAGE_AT }]),
    state('month: taken from the list of a day', EDIT_MONTH, [click(MORE), ...dragged(MORE_EVENT(5), { x: 380, y: 300 }, day(4, 2))]),
    state('month: one that stays', EDIT_MONTH, dragged(monthEvent('fixed'), day(1, 6), day(2, 2)), { events: [{ id: 'fixed', title: 'Holiday', start: '2026-05-01', allDay: true, editable: false }] }),
    state('month: held at its side, the next one', EDIT_MONTH, [lift(monthEvent(1), day(3, 4)), over({ x: 745, y: 300 }), { wait: 720 }, letGo({ x: 700, y: 300 })]),
    state('month: carried by a finger', EDIT_MONTH, [lift(monthEvent(1), day(3, 4), { pointer: 'touch' }), { wait: 340 }, over(day(3, 6), { pointer: 'touch' }), letGo(day(3, 6), { pointer: 'touch' })]),
    state('month: a finger that scrolls', EDIT_MONTH, [lift(monthEvent(1), day(3, 4), { pointer: 'touch' }), over(day(3, 6), { pointer: 'touch' }), { wait: 340 }, letGo(day(3, 6), { pointer: 'touch' })]),
    state('month: something of the page dropped on a day', EDIT_MONTH, dragged('#task', { x: 900, y: 100 }, day(4, 4)), { page: TASK }),
    state('month: something of the page, over a day', EDIT_MONTH, held('#task', { x: 900, y: 100 }, day(4, 4)), { page: TASK }),
    state('month: something of the page, still beside', EDIT_MONTH, held('#task', { x: 900, y: 100 }, { x: 920, y: 140 }), { page: TASK }),
    state('month: something of the page, let go beside', EDIT_MONTH, dragged('#task', { x: 900, y: 100 }, day(4, 4), { x: 920, y: 140 }), { page: TASK }),
    state('nothing moves in a calendar only looked at', MONTH, [...dragged(monthEvent(1), day(3, 4), day(4, 6)), ...dragged(monthCell(5, 3), day(5, 3), day(4, 6)), ...dragged('#task', { x: 900, y: 100 }, day(4, 4)), { key: 'Delete', on: monthEvent(1) }], { page: TASK }),

    state('week: an event on its way to another hour', EDIT_WEEK, held(weekEvent(2), hour(4, 9.5), hour(5, 11.1))),
    state('week: an event moved to another hour', EDIT_WEEK, dragged(weekEvent(2), hour(4, 9.5), hour(5, 11.1))),
    state('week: an event moved above the hours', EDIT_WEEK, dragged(weekEvent(1), hour(4, 9.2), above(6))),
    state('week: above the hours, on its way', EDIT_WEEK, held(weekEvent(1), hour(4, 9.2), above(6))),
    state('week: an all-day event given an hour', EDIT_WEEK, dragged(weekEvent(15), above(4), hour(3, 10))),
    state('week: an all-day event to other days', EDIT_WEEK, dragged(weekEvent(6), above(5), above(2))),
    state('week: a night moved over the hours keeps them', EDIT_WEEK, dragged(weekEvent(7), above(3), hour(5, 10)), { date: '2026-05-19' }),
    state('week: an event longer', EDIT_WEEK, dragged(`${weekEvent(1).split(',')[0]} [data-end=end]`, hour(4, 9.5), hour(4, 11))),
    state('week: an event shorter, no less than a step', EDIT_WEEK, dragged(`${weekEvent(2).split(',')[0]} [data-end=start]`, hour(4, 9.25), hour(4, 13))),
    state('week: hours being drawn', EDIT_WEEK, held(gridSlot(6, 9), hour(6, 9.1), hour(6, 11.4))),
    state('week: hours drawn', EDIT_WEEK, dragged(gridSlot(6, 9), hour(6, 9.1), hour(6, 11.4))),
    state('week: hours drawn upwards', EDIT_WEEK, dragged(gridSlot(6, 11), hour(6, 11.4), hour(6, 9.1))),
    state('week: an hour clicked', EDIT_WEEK, clicks(gridSlot(6, 9))),
    state('week: something of the page dropped on an hour', EDIT_WEEK, dragged('#task', { x: 900, y: 100 }, hour(3, 10)), { page: TASK }),
    state('day: by the half hour, within its hours', HALF_HOURS, dragged(gridEvent(1, 1), hour(1, 9.5, DAY_AT), hour(1, 14.2, DAY_AT)), { events: [{ id: 1, title: 'Long', start: '2026-05-13 09:00', end: '2026-05-13 14:00' }] }),

    /* from the keyboard */
    state('keys: an event moved a day, then a week', EDIT_MONTH, [press('ArrowRight', monthEvent(1), { alt: true }), press('ArrowDown', monthEvent(1), { alt: true })]),
    state('keys: an event moved out of the month', EDIT_MONTH, [press('ArrowDown', monthEvent(12), { alt: true }), ...Array.from({ length: 2 }, () => press('ArrowUp', monthEvent(1), { alt: true })), press('ArrowUp', monthEvent(1), { alt: true })]),
    state('keys: an event a step later, longer, then shorter', EDIT_WEEK, [press('ArrowDown', weekEvent(1), { alt: true }), press('ArrowDown', weekEvent(1), { alt: true, shift: true }), press('ArrowUp', weekEvent(1), { alt: true, shift: true })]),
    state('keys: an event longer by days', EDIT_WEEK, [press('ArrowLeft', weekEvent(6), { alt: true, shift: true })]),
    state('keys: undone, done again', EDIT_WEEK, [press('ArrowDown', weekEvent(1), { alt: true }), press('ArrowRight', weekEvent(1), { alt: true }), press('z', STAGE_AT, { ctrl: true }), press('z', STAGE_AT, { ctrl: true }), press('Z', STAGE_AT, { ctrl: true, shift: true })]),
    state('keys: an event asked away', EDIT_WEEK, [press('Delete', weekEvent(1)), press('Backspace', weekEvent(6))]),
    state('keys: from view to view, and through the days', MONTH, [press('w', STAGE_AT), press('PageDown', STAGE_AT), press('d', STAGE_AT), press('PageUp', STAGE_AT), press('t', STAGE_AT), press('a', STAGE_AT), press('m', STAGE_AT), press('x', STAGE_AT)]),
    state('keys: nothing with Control', MONTH, [press('w', STAGE_AT, { ctrl: true }), press('ArrowRight', STAGE_AT)]),

    /* about one event */
    state('a card: opened', EDIT_MONTH, clicks(monthEvent(1))),
    state('a card: opened above, all it can say', EDIT_MONTH, clicks(monthEvent('low')), { events: [{ id: 'low', title: 'Retro', start: '2026-06-01', end: '2026-06-03', allDay: true, location: 'Room 9', description: 'What went well.\nWhat did not.', color: 'teal' }] }),
    state('a card: closed by its cross', EDIT_MONTH, clicks(monthEvent(1), CARD_CLOSE)),
    state('a card: closed around it', EDIT_MONTH, clicks(monthEvent(1), VEIL)),
    state('a card: closed with Escape', EDIT_MONTH, [click(monthEvent(1)), press('Escape', '.nk-ec-card')]),
    state('a card: closed by a press in the page', EDIT_MONTH, [click(monthEvent(1)), lift('#task', { x: 900, y: 100 }), { pointerup: '#task', x: 900, y: 100 }], { page: TASK }),
    state('a card: from the list of a day', EDIT_MONTH, clicks(MORE, MORE_EVENT(3))),
    state('a card: edit asked', EDIT_MONTH, clicks(monthEvent(1), '.nk-ec-card .border-t [data-slot=button]:nth-of-type(1)')),
    state('a card: delete asked', EDIT_MONTH, clicks(monthEvent(1), '.nk-ec-card .border-t [data-slot=button]:nth-of-type(2)')),
    state('a card: nothing to change', CARDS, clicks(monthEvent(1))),
    state('a card: one that stays', EDIT_MONTH, clicks(monthEvent('fixed')), { events: [{ id: 'fixed', title: 'Holiday', start: '2026-05-01', allDay: true, editable: false }] }),
];

/* --------------------------------------------------------- the clocks change */

/**
 * An event worked with on the days the clocks change, in the calendar's own zone: the hours told are
 * the ones written, as on any other day, though that night has no two o'clock, or has it twice.
 * Monday first: these days end their week. `told`: 'start > end' of each change, in order.
 */
const EARLY = { open: 0 };
const PARIS = 'Europe/Paris';
/** Its clocks change at midnight. */
const CAIRO = 'Africa/Cairo';
const alt = (key, more = {}) => press(key, weekEvent(1), { alt: true, ...more });
const inHours = '.nk-ec-columns [data-event-id="1"]';
const sunday = (at) => hour(7, at, EARLY);
const change = (name, zone, view, [start, end, allDay], steps, told, more = {}) => ({ name, zone, view, date: start.slice(0, 10), event: { id: 1, title: 'Standup', start, end, allDay: allDay ?? false }, steps, told, ...more });
export const CLOCK_CHANGES = [
    change('forward: carried to that day in the month, and back', PARIS, 'month', ['2026-03-28 02:45', '2026-03-28 03:15'], [...dragged(monthEvent(1), day(5, 6), day(5, 7)), ...dragged(monthEvent(1), day(5, 7), day(5, 6))], ['2026-03-29 02:45 > 2026-03-29 03:15', '2026-03-28 02:45 > 2026-03-28 03:15']),
    change('forward: carried to the hour that is missing', PARIS, 'week', ['2026-03-29 04:00', '2026-03-29 05:00'], dragged(inHours, sunday(4.2), sunday(2.2)), ['2026-03-29 02:00 > 2026-03-29 03:00']),
    change('forward: ended in it', PARIS, 'week', ['2026-03-29 01:00', '2026-03-29 04:00'], dragged(`${inHours} [data-end=end]`, sunday(4), sunday(2.6)), ['2026-03-29 01:00 > 2026-03-29 02:30']),
    change('forward: started in it', PARIS, 'week', ['2026-03-29 01:00', '2026-03-29 04:00'], dragged(`${inHours} [data-end=start]`, sunday(1), sunday(2.6)), ['2026-03-29 02:30 > 2026-03-29 04:00']),
    change('forward: drawn over it', PARIS, 'week', ['2026-03-27 04:00', '2026-03-27 05:00'], dragged(gridSlot(7, 2), sunday(2.2), sunday(3.1)), ['2026-03-29 02:00 > 2026-03-29 03:00']),
    change('forward: a step at a time through it', PARIS, 'week', ['2026-03-29 01:30', '2026-03-29 02:20'], [...Array.from({ length: 3 }, () => alt('ArrowDown')), alt('ArrowUp')], ['2026-03-29 01:45 > 2026-03-29 02:35', '2026-03-29 02:00 > 2026-03-29 02:50', '2026-03-29 02:15 > 2026-03-29 03:05', '2026-03-29 02:00 > 2026-03-29 02:50']),
    change('forward: longer by a step, then shorter', PARIS, 'week', ['2026-03-29 01:00', '2026-03-29 01:45'], [alt('ArrowDown', { shift: true }), alt('ArrowDown', { shift: true }), alt('ArrowUp', { shift: true })], ['2026-03-29 01:00 > 2026-03-29 02:00', '2026-03-29 01:00 > 2026-03-29 02:15', '2026-03-29 01:00 > 2026-03-29 02:00']),
    change('forward: a day on, and back', PARIS, 'week', ['2026-03-28 02:00', '2026-03-28 02:45'], [alt('ArrowRight'), alt('ArrowLeft')], ['2026-03-29 02:00 > 2026-03-29 02:45', '2026-03-28 02:00 > 2026-03-28 02:45']),
    change('back: carried to that day in the month, and back', PARIS, 'month', ['2026-10-24 01:30', '2026-10-24 04:00'], [...dragged(monthEvent(1), day(4, 6), day(4, 7)), ...dragged(monthEvent(1), day(4, 7), day(4, 6))], ['2026-10-25 01:30 > 2026-10-25 04:00', '2026-10-24 01:30 > 2026-10-24 04:00']),
    change('back: a step at a time through the hour that comes twice', PARIS, 'week', ['2026-10-25 02:30', '2026-10-25 03:15'], [alt('ArrowDown'), alt('ArrowDown'), alt('ArrowUp')], ['2026-10-25 02:45 > 2026-10-25 03:30', '2026-10-25 03:00 > 2026-10-25 03:45', '2026-10-25 02:45 > 2026-10-25 03:30']),
    change('forward at midnight: a day on, a step on, then back to midnight, no further', CAIRO, 'week', ['2026-04-23 00:00', '2026-04-23 01:00'], [alt('ArrowRight'), alt('ArrowDown'), alt('ArrowUp'), alt('ArrowUp')], ['2026-04-24 00:00 > 2026-04-24 01:00', '2026-04-24 00:15 > 2026-04-24 01:15', '2026-04-24 00:00 > 2026-04-24 01:00']),
    change('forward at midnight: whole days', CAIRO, 'week', ['2026-04-22', '2026-04-23', true], [alt('ArrowRight'), alt('ArrowRight', { shift: true }), alt('ArrowLeft')], ['2026-04-23 > 2026-04-24', '2026-04-23 > 2026-04-25', '2026-04-22 > 2026-04-24']),
    change('back at midnight: a step at a time to midnight, no further', CAIRO, 'week', ['2026-10-29 22:45', '2026-10-29 23:45'], [alt('ArrowDown'), alt('ArrowDown')], ['2026-10-29 23:00 > 2026-10-30 00:00']),
];

/** The same, for what stays within the hours shown (`options`: those of the calendar). */
const OFFICE = { options: { hourStart: 8, hourEnd: 21 } };
const down = alt('ArrowDown');
const up = alt('ArrowUp');
export const HOURS_KEPT = [
    change('moved down to the last hour shown', 'UTC', 'week', ['2026-05-13 19:40', '2026-05-13 20:40'], [down, down, down, up], ['2026-05-13 19:55 > 2026-05-13 20:55', '2026-05-13 20:00 > 2026-05-13 21:00', '2026-05-13 19:45 > 2026-05-13 20:45'], OFFICE),
    change('moved up to the first', 'UTC', 'week', ['2026-05-13 08:15', '2026-05-13 09:00'], [up, up, up], ['2026-05-13 08:00 > 2026-05-13 08:45'], OFFICE),
    change('one begun before them comes in, and goes no further out', 'UTC', 'week', ['2026-05-13 07:30', '2026-05-13 09:00'], [up, down], ['2026-05-13 07:45 > 2026-05-13 09:15'], OFFICE),
    change('stretched to the last', 'UTC', 'week', ['2026-05-13 19:00', '2026-05-13 20:45'], [alt('ArrowDown', { shift: true }), alt('ArrowDown', { shift: true }), alt('ArrowUp', { shift: true })], ['2026-05-13 19:00 > 2026-05-13 21:00', '2026-05-13 19:00 > 2026-05-13 20:45'], OFFICE),
    change('another day, at the hours it had', 'UTC', 'week', ['2026-05-13 20:00', '2026-05-13 21:00'], [down, alt('ArrowRight')], ['2026-05-14 20:00 > 2026-05-14 21:00'], OFFICE),
    change('days are still moved by weeks', 'UTC', 'week', ['2026-05-13', '2026-05-13', true], [down], ['2026-05-20 > 2026-05-20'], OFFICE),
    change('its end pulled past midnight', 'UTC', 'week', ['2026-05-17 23:50', '2026-05-17 23:58'], dragged(`${inHours} [data-end=end]`, sunday(23.9), sunday(24.3)), ['2026-05-17 23:50 > 2026-05-18 00:00']),
];
/** The changes among what calendarNews() heard, as CLOCK_CHANGES writes them. */
export const changesTold = (heard) => heard.filter(({ type }) => ['event-moved', 'event-resized', 'slot-selected'].includes(type)).map(({ detail }) => `${detail.start} > ${detail.end}`);

/* --------------------------------------------------------------- the check */

/** What the calendar sends the page, as it reaches `host`: the name of each event and what it carries. */
export function calendarNews(host) {
    const heard = [];
    for (const type of ['event-clicked', 'day-selected', 'slot-selected', 'range-changed', 'date-selected', 'event-moved', 'event-resized', 'event-copied', 'event-dropped', 'event-edit', 'event-delete']) {
        host.addEventListener(type, (event) => heard.push({ type, detail: JSON.parse(JSON.stringify(event.detail)) }));
    }

    return heard;
}

/** Where the grid was scrolled to: its hours, or nowhere. */
export const scrolledTo = (root) => root.querySelector('.overflow-y-auto.relative')?.scrollTop ?? null;

/** The calendar as it shows: what the views x-show hides hold is left out, unless `whole`. */
export function shownCalendar(root, whole = false) {
    const copy = freeze(root);
    if (!whole) for (const frame of copy.querySelectorAll('.nk-ec-stage > [data-view]')) if (frame.style.display === 'none') frame.innerHTML = '';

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
 * Lengths as a page keeps them: Alpine writes a style as text, all its decimals
 * (690.6666666666666px), the packages through the style object, which rounds them.
 */
function rounded(root) {
    for (const el of root.querySelectorAll('[style*="px"]')) el.setAttribute('style', el.getAttribute('style').replace(/\d+\.\d+(?=px)/g, (length) => String(Number(Number(length).toFixed(4)))));

    return root;
}

/** One state of the event calendar, against Blade's. */
export function checkEventCalendarState(state, root, caught) {
    compare(rounded(bladeRoot(state.html)), rounded(shownCalendar(root, state.whole)), { live: true });
    assert.deepEqual(caught.heard, state.heard, 'the events sent');
    assert.equal(caught.scroll, state.scroll, 'the hour the grid opens on');
}
