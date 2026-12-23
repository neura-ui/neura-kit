import assert from 'node:assert/strict';
import { EVENTS, MORE, NEXT, PREVIOUS, THE_13TH, TODAY, calendarNews, gridEvent, gridSlot, heading, minuteTimers, monthCell, passMinutes, resetClock, tab } from './event-calendars.mjs';

/**
 * What the event calendar does beside its Blade states, the same for React and Vue: what the app
 * is told, its date and its view held or not, the view's faults put right (each pinned in
 * tests/js/parity/event-calendar-states.test.ts), and the end of it all. `drive` mounts the
 * calendar with its props, updates them, clicks in it and unmounts it. Now is 13 May 2026, 10:00.
 */

const title = (root) => root.querySelector('h2').textContent;
const shownView = (root) => root.querySelector('[role=tab][aria-selected=true]')?.textContent ?? null;
const texts = (root, selector) => [...root.querySelectorAll(selector)].map((el) => el.textContent.replace(/\s+/g, ' ').trim());
/** The bars of each column of the week, and the events in its hours: 'title at top, as high'. */
const bars = (root) => [...root.querySelectorAll('.p-1.gap-1')].map((column) => texts(column, 'button').join(', '));
const blocks = (root, column) => [...root.querySelectorAll(gridEvent(column, 1).replace(':nth-of-type(1)', ''))].map((el) => `${el.firstElementChild.textContent}: ${el.style.top}, ${el.style.height}`);

/** Every event of the view, as a callback and as a DOM event, with the same detail; the app's own object given back. */
async function told(drive) {
    const heard = [];
    const tell = (name) => (detail) => heard.push([name, detail]);
    const news = calendarNews(document.body);
    const props = { events: EVENTS, defaultDate: '2026-05-13', onEventClick: tell('event'), onDaySelect: tell('day'), onSlotSelect: tell('slot'), onRangeChange: tell('range'), onDateChange: tell('date'), onViewChange: tell('view') };
    const calendar = await drive.mount(props);
    assert.deepEqual(heard.splice(0), [['range', { view: 'month', start: '2026-05-01', end: '2026-05-31' }]], 'once, though the page mounts twice');
    await calendar.click(`${THE_13TH} button:nth-of-type(2)`);
    assert.equal(heard[0][1].event, EVENTS[0], "the app's own object");
    assert.deepEqual(heard.splice(0), [['event', { event: EVENTS[0] }]], 'and no day under it');
    await calendar.click(THE_13TH);
    await calendar.click(tab(2));
    await calendar.click(gridSlot(4, 9));
    await calendar.click(NEXT);
    assert.deepEqual(heard.splice(0), [
        ['day', { date: '2026-05-13' }],
        ['view', 'week'],
        ['range', { view: 'week', start: '2026-05-10', end: '2026-05-16' }],
        ['slot', { start: '2026-05-13 09:00', end: '2026-05-13 10:00' }],
        ['date', '2026-05-20'],
        ['range', { view: 'week', start: '2026-05-17', end: '2026-05-23' }],
    ]);
    assert.deepEqual(news.map(({ type }) => type), ['range-changed', 'event-clicked', 'day-selected', 'range-changed', 'slot-selected', 'range-changed'], 'the page hears them too');
    await calendar.unmount();
}

/** The app's date and view: followed when they change, told of what the calendar does. */
async function held(drive) {
    const heard = [];
    const props = { date: '2026-05-13', view: 'month', onDateChange: (date) => heard.push(date), onViewChange: (view) => heard.push(view), onRangeChange: ({ view, start }) => heard.push(`${view} ${start}`) };
    const calendar = await drive.mount(props);
    heard.length = 0;
    await calendar.update({ ...props, date: '2026-08-20' });
    assert.equal(title(calendar.current()), 'August 2026');
    assert.deepEqual(heard.splice(0), ['month 2026-08-01'], 'the days to load, not a change of its own');
    await calendar.update({ ...props, date: '2026-09-02', view: 'day' });
    assert.equal(title(calendar.current()), 'Wednesday, September 2, 2026');
    assert.deepEqual(heard.splice(0), ['day 2026-09-02', 'day 2026-09-02'], 'both changed before either is told');
    await calendar.update({ ...props, date: new Date(2026, 8, 2, 23, 30), view: 'day' });
    assert.deepEqual(heard.splice(0), [], 'a Date of the same day is no change');
    await calendar.click(NEXT);
    assert.deepEqual(heard.splice(0), ['2026-09-03', 'day 2026-09-03']);
    // What the app does not take stays shown, as in the kit's other pickers, until it gives another.
    assert.equal(title(calendar.current()), 'Thursday, September 3, 2026');
    await calendar.update({ ...props, date: '2026-10-01', view: 'agenda' });
    assert.equal(title(calendar.current()), 'October 2026');
    assert.equal(shownView(calendar.current()), 'Agenda');
    await calendar.unmount();
}

/** Without a date, today; a date and its hour, a Date, or one nobody can read. */
async function starts(drive) {
    for (const [defaultDate, expected] of [[undefined, 'Wednesday, May 13, 2026'], [null, 'Wednesday, May 13, 2026'], ['2026-02-03T23:59:00Z', 'Tuesday, February 3, 2026'], [new Date(2026, 1, 3, 23, 59), 'Tuesday, February 3, 2026'], ['soon', 'Wednesday, May 13, 2026']]) {
        const calendar = await drive.mount({ defaultDate, defaultView: 'day' });
        assert.equal(title(calendar.current()), expected, String(defaultDate));
        await calendar.unmount();
    }
    const calendar = await drive.mount({ defaultView: 'decade', views: ['agenda', 'week'] });
    assert.deepEqual([...calendar.current().querySelectorAll('[role=tab]')].map((el) => el.textContent), ['Week', 'Agenda'], 'in the order of the view');
    assert.equal(shownView(calendar.current()), 'Week', 'the first it offers');
    await calendar.unmount();
}

/** Other events while a day is listed: the list follows. */
async function eventsFollowed(drive) {
    const props = { events: EVENTS, defaultDate: '2026-05-13' };
    const calendar = await drive.mount(props);
    await calendar.click(MORE);
    assert.equal(calendar.current().querySelectorAll('.max-h-64 > button').length, 6);
    await calendar.update({ ...props, events: EVENTS.slice(1) });
    assert.equal(calendar.current().querySelectorAll('.max-h-64 > button').length, 5);
    await calendar.update({ ...props, events: null });
    assert.equal(calendar.current().querySelectorAll('[data-event]').length, 0, 'none at all');
    await calendar.unmount();
}

/** Markup in a title or a place is text. */
async function textOnly(drive) {
    const html = '<img src=x onerror=alert(1)>';
    const calendar = await drive.mount({ events: [{ id: 1, title: html, location: html, start: '2026-05-13 09:00', end: '2026-05-13 11:00' }], defaultDate: '2026-05-13' });
    assert.equal(calendar.current().querySelectorAll('img').length, 0);
    assert.equal(texts(calendar.current(), '.space-y-1 p:first-child')[0], html);
    assert.equal(calendar.current().querySelector('.space-y-1 p:last-child').textContent, `9 AM – 11 AM ·${html}`, 'a space before the dot, as the view lays it out');
    await calendar.unmount();
}

/** Up to midnight is that day, with or without an end. */
async function midnight(drive) {
    const events = [
        { id: 1, title: 'Late', start: '2026-05-13 22:00', end: '2026-05-14 00:00' },
        { id: 2, title: 'No end', start: '2026-05-15 23:30' },
        { id: 3, title: 'To the 12th', start: '2026-05-10 20:00', end: '2026-05-13 00:00' },
        { id: 4, title: 'Overnight', start: '2026-05-15 22:00', end: '2026-05-16 02:00' },
        { id: 5, title: 'Two days', start: '2026-05-13', end: '2026-05-14 00:00', allDay: true },
    ];
    const calendar = await drive.mount({ events, defaultDate: '2026-05-13', defaultView: 'week' });
    const root = calendar.current();
    assert.deepEqual(bars(root), ['To the 12th', 'To the 12th', 'To the 12th', 'Two days', 'Two days', 'Overnight', 'Overnight'], 'an all day event holds its last day; a night is a bar over both days, as in Blade');
    assert.deepEqual([blocks(root, 4), blocks(root, 5)], [['Late: 1232px, 112px'], []], 'from ten to the end of the day, and none of the next');
    assert.deepEqual(blocks(root, 6), ['No end: 1316px, 28px'], 'what is left of the day');
    assert.match(root.querySelector(gridEvent(4, 1)).textContent, /10 PM – 12 AM/);
    await calendar.unmount();
}

/** Outside the hours shown, an event is not drawn, before them no more than after. */
async function hoursShown(drive) {
    const events = [
        { id: 1, title: 'Early', start: '2026-05-13 05:00', end: '2026-05-13 06:00' },
        { id: 2, title: 'To the opening', start: '2026-05-13 07:00', end: '2026-05-13 08:00' },
        { id: 3, title: 'Over it', start: '2026-05-13 07:00', end: '2026-05-13 08:30' },
        { id: 4, title: 'Late', start: '2026-05-13 18:00', end: '2026-05-13 19:00' },
    ];
    const calendar = await drive.mount({ events, defaultDate: '2026-05-13', defaultView: 'day', hourStart: 8, hourEnd: 18 });
    assert.deepEqual(blocks(calendar.current(), 1), ['Over it: 0px, 28px']);
    await calendar.unmount();
}

/** Minutes are read with a zone after them; what the zone is counts for nothing. */
async function minutesRead(drive) {
    const calendar = await drive.mount({ events: [{ id: 1, title: 'Zulu', start: '2026-05-13T10:30Z', end: '2026-05-13T11:45+09:00' }], defaultDate: '2026-05-13', defaultView: 'day' });
    assert.match(calendar.current().querySelector(gridEvent(1, 1)).textContent, /10:30 AM – 11:45 AM/);
    await calendar.unmount();
}

/** Where there is no day view, a heading moves the date and stays in the week. */
async function headingsKeep(drive) {
    const dates = [];
    const calendar = await drive.mount({ views: ['week', 'agenda'], defaultView: 'week', defaultDate: '2026-05-13', onDateChange: (date) => dates.push(date) });
    await calendar.click(heading(3));
    assert.equal(shownView(calendar.current()), 'Week');
    assert.deepEqual(dates, ['2026-05-12']);
    await calendar.unmount();
}

/** Two events with one id, and a colour named as what every object has. */
async function twins(drive) {
    const events = [1, 2, 3].map((n) => ({ id: 'same', title: `Twin ${n}`, start: `2026-05-13 0${n}:00`, end: `2026-05-13 0${n + 1}:00`, color: 'constructor' }));
    const calendar = await drive.mount({ events, defaultDate: '2026-05-13' });
    assert.deepEqual(texts(calendar.current(), `${THE_13TH} button span:last-child`), ['Twin 1', 'Twin 2', 'Twin 3']);
    assert.ok(calendar.current().querySelector(`${THE_13TH} button span`).classList.contains('bg-blue-500'));
    await calendar.unmount();
}

/** In another time zone, and back. */
async function inZone(zone, run) {
    const own = process.env.TZ;
    process.env.TZ = zone;
    try {
        await run();
    } finally {
        if (own === undefined) delete process.env.TZ;
        else process.env.TZ = own;
    }
}

/** The days the clocks change: 25 hours, 23, and a midnight that is not. */
async function clocksChange(drive) {
    await inZone('Europe/Paris', async () => {
        const slots = [];
        const props = { defaultView: 'day', onSlotSelect: ({ start, end }) => slots.push(`${start} > ${end}`) };
        const events = [{ id: 1, title: 'Through it', start: '2026-10-25 01:30', end: '2026-10-25 04:00' }, { id: 2, title: 'No end', start: '2026-10-25 02:30' }];
        const autumn = await drive.mount({ ...props, events, defaultDate: '2026-10-25' });
        assert.deepEqual(blocks(autumn.current(), 1), ['Through it: 84px, 140px', 'No end: 140px, 56px'], 'by the clock on the wall');
        for (const hour of [1, 2, 3, 23]) await autumn.click(gridSlot(1, hour));
        assert.deepEqual(slots.splice(0), ['2026-10-25 01:00 > 2026-10-25 02:00', '2026-10-25 02:00 > 2026-10-25 03:00', '2026-10-25 03:00 > 2026-10-25 04:00', '2026-10-25 23:00 > 2026-10-26 00:00']);
        await autumn.click(NEXT);
        assert.equal(title(autumn.current()), 'Monday, October 26, 2026', 'one day on');
        await autumn.click(PREVIOUS);
        await autumn.click(PREVIOUS);
        assert.equal(title(autumn.current()), 'Saturday, October 24, 2026');
        await autumn.unmount();
        const spring = await drive.mount({ ...props, defaultDate: '2026-03-29' });
        for (const hour of [1, 2, 3]) await spring.click(gridSlot(1, hour));
        assert.deepEqual(slots, ['2026-03-29 01:00 > 2026-03-29 03:00', '2026-03-29 03:00 > 2026-03-29 04:00', '2026-03-29 03:00 > 2026-03-29 04:00'], 'there is no two that day: the hour after one is three, as in Blade');
        await spring.unmount();
    });
    await inZone('Africa/Cairo', async () => {
        const events = ['2026-04-24', '2026-04-29', '2026-04-30'].map((start) => ({ id: start, title: start, start, allDay: true }));
        const calendar = await drive.mount({ events, defaultView: 'agenda', defaultDate: '2026-04-10' });
        assert.deepEqual(texts(calendar.current(), '.space-y-1 p:first-child'), ['2026-04-24', '2026-04-29', '2026-04-30'], "the month's last day too");
        await calendar.click(tab(1));
        assert.equal(calendar.current().querySelectorAll('[data-cell]').length, 42);
        assert.equal(texts(calendar.current(), `${monthCell(5, 5)} > div:first-child`)[0], '30');
        await calendar.unmount();
    });
}

/** The grid's scroll bar takes room: the headings and the all day row leave as much. */
async function scrollBarRoom(drive, window) {
    const Real = globalThis.ResizeObserver;
    const watched = [];
    globalThis.ResizeObserver = class {
        constructor(callback) {
            this.callback = callback;
        }
        observe(el) {
            if (el.classList.contains('overflow-y-auto')) watched.push({ el, tell: this.callback, by: this });
        }
        unobserve() {}
        disconnect() {
            for (let i = watched.length - 1; i >= 0; i--) if (watched[i].by === this) watched.splice(i, 1);
        }
    };
    const width = Object.getOwnPropertyDescriptor(window.HTMLElement.prototype, 'offsetWidth');
    let bar = 15;
    Object.defineProperty(window.HTMLElement.prototype, 'offsetWidth', { configurable: true, get() { return this.classList.contains('overflow-y-auto') ? this.clientWidth + bar : width.get.call(this); } });
    try {
        const calendar = await drive.mount({ events: EVENTS, defaultDate: '2026-05-13', defaultView: 'week' });
        assert.equal(watched.length, 1);
        const rows = () => [calendar.current().querySelector('.pe-\\[var\\(--nk-cal-scrollbar\\,0px\\)\\]').style.getPropertyValue('--nk-cal-scrollbar'), calendar.current().querySelector('.bg-surface-inset\\/30').style.paddingInlineEnd];
        await drive.act(() => watched[0].tell());
        assert.deepEqual(rows(), ['15px', '15px']);
        bar = 0;
        await drive.act(() => watched[0].tell());
        assert.deepEqual(rows(), ['', ''], 'and none when it takes none');
        await calendar.unmount();
        assert.equal(watched.length, 0, 'no longer watched');
    } finally {
        globalThis.ResizeObserver = Real;
        Object.defineProperty(window.HTMLElement.prototype, 'offsetWidth', width);
    }
}

/** Gone, it waits for nothing: no timer, nothing told. */
async function goes(drive) {
    const heard = [];
    const calendar = await drive.mount({ defaultDate: '2026-05-13', onRangeChange: (range) => heard.push(range) });
    assert.equal(minuteTimers(), 1);
    await calendar.unmount();
    assert.equal(minuteTimers(), 0);
    passMinutes(2026, 4, 14, 0, 0);
    resetClock();
    await drive.pause(20);
    assert.equal(heard.length, 1);
}

/** In the toolbar and under the small month, what the app puts there; its height, its style. */
async function placed(drive) {
    const calendar = await drive.mount({ showMiniCalendar: true, children: 'New event', sidebar: 'My calendars', height: '80vh', style: { color: 'red' } });
    const root = calendar.current();
    assert.equal(root.style.height, '80vh', "the app's style leaves it its height");
    assert.equal(root.style.color, 'red');
    assert.match(root.querySelector('h2').nextElementSibling.textContent, /^New event/);
    assert.equal(root.querySelector('.border-separator.pt-4').textContent, 'My calendars');
    await calendar.click(TODAY);
    await calendar.unmount();
}

export const CHECKS = {
    'what the app is told, once, its own event given back': told,
    "the app's date and view": held,
    'where it starts': starts,
    'other events while a day is listed': eventsFollowed,
    'markup in an event is text': textOnly,
    'up to midnight': midnight,
    'only the hours shown': hoursShown,
    'minutes with a zone after them': minutesRead,
    'a heading without a day view': headingsKeep,
    'events that share an id': twins,
    'the days the clocks change': clocksChange,
    "the scroll bar's room": scrollBarRoom,
    'nothing left behind': goes,
    'its slots, its height': placed,
};

/** The words of the view, in the app's messages; the days and months from `locale`. */
export const FRENCH = { Today: "Aujourd'hui", Previous: 'Précédent', Next: 'Suivant', Month: 'Mois', Week: 'Semaine', Day: 'Jour', Agenda: 'Planning', 'Calendar view': 'Vue du calendrier', 'All day': 'Toute la journée', 'No events this month': 'Aucun événement ce mois-ci', Close: 'Fermer' };
export function checkFrench(root) {
    assert.equal(title(root), 'mai 2026');
    assert.deepEqual([...root.querySelectorAll('[role=tab]')].map((el) => el.textContent), ['Mois', 'Semaine', 'Jour', 'Planning']);
    assert.equal(root.querySelector(TODAY).textContent, "Aujourd'hui");
    for (const name of ['Précédent', 'Suivant', 'Vue du calendrier']) assert.ok(root.querySelector(`[aria-label="${name}"]`), name);
    assert.equal(texts(root, '.bg-surface-inset\\/30 > div:first-child')[0], 'Toute la journée');
    assert.equal(texts(root, '.py-16')[0], 'Aucun événement ce mois-ci');
    assert.deepEqual(texts(root, '.text-center > .sm\\:inline'), ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.']);
}
