import assert from 'node:assert/strict';
import { ALL_DAY, CLOCK_CHANGES, EVENTS, HOURS_KEPT, MORE, NEXT, PREVIOUS, THE_13TH, TODAY, calendarNews, changesTold, day, dragged, gridEvent, gridEvents, gridSlot, heading, hour, minuteTimers, monthCell, monthEvent, passMinutes, resetClock, tab } from './event-calendars.mjs';

/**
 * What the event calendar does beside its Blade states, the same for React and Vue: what the app
 * is told, its date and its view held or not, the events and the hours no state holds (Blade's are
 * in tests/js/parity/event-calendar-states.test.ts), and the end of it all. `drive` mounts the
 * calendar with its props, updates them, clicks in it and unmounts it. Now is 13 May 2026, 10:00.
 */

const title = (root) => root.querySelector('h2').textContent;
const shownView = (root) => root.querySelector('[role=tab][aria-selected=true]')?.textContent ?? null;
const texts = (root, selector) => [...root.querySelectorAll(selector)].map((el) => el.textContent.replace(/\s+/g, ' ').trim());
/** The bars above the hours: 'title at its first day, over how many'; and the events in the hours of a day: 'title: top, height'. */
const bars = (root) => [...root.querySelectorAll(ALL_DAY)].map((el) => `${el.querySelector('.nk-ec-title').textContent} at ${el.style.getPropertyValue('--at')}, over ${el.style.getPropertyValue('--span')}`);
const blocks = (root, column) => [...root.querySelectorAll(gridEvents(column))].map((el) => `${el.firstElementChild.textContent}: ${el.style.top}, ${el.style.height}`);
const listed = (root) => root.querySelectorAll('.nk-ec-card .nk-ec-row').length;
/** The day of the month an event is on: its week and its place in it, from 1. */
const dayOf = (root, id) => {
    const bar = root.querySelector(monthEvent(id));

    return bar && [[...root.querySelectorAll('.nk-ec-week')].indexOf(bar.parentElement) + 1, Number(bar.style.getPropertyValue('--at')) + 1].join('.');
};

/** Every event of the view, as a callback and as a DOM event, with the same detail; the app's own object given back. */
async function told(drive) {
    const heard = [];
    const tell = (name) => (detail) => heard.push([name, detail]);
    const news = calendarNews(document.body);
    const props = { events: EVENTS, defaultDate: '2026-05-13', onEventClick: tell('event'), onDaySelect: tell('day'), onSlotSelect: tell('slot'), onRangeChange: tell('range'), onDateChange: tell('date'), onViewChange: tell('view') };
    const calendar = await drive.mount(props);
    assert.deepEqual(heard.splice(0), [['range', { view: 'month', start: '2026-05-01', end: '2026-05-31' }]], 'once, though the page mounts twice');
    await calendar.click(monthEvent(1));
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
        ['slot', { start: '2026-05-13 09:00', end: '2026-05-13 10:00', allDay: false }],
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
    assert.equal(listed(calendar.current()), 6);
    await calendar.update({ ...props, events: EVENTS.slice(1) });
    assert.equal(listed(calendar.current()), 5);
    await calendar.update({ ...props, events: null });
    assert.equal(calendar.current().querySelectorAll('[data-event]').length, 0, 'none at all');
    await calendar.unmount();
}

/** Markup in a title or a place is text. */
async function textOnly(drive) {
    const html = '<img src=x onerror=alert(1)>';
    const calendar = await drive.mount({ events: [{ id: 1, title: html, location: html, start: '2026-05-13 09:00', end: '2026-05-13 11:00' }], defaultDate: '2026-05-13' });
    assert.equal(calendar.current().querySelectorAll('img').length, 0);
    for (const where of ['.nk-ec-agenda-row > .truncate', '.nk-ec-row-place', '.nk-ec-block > .nk-ec-title', '.nk-ec-bar > .nk-ec-title']) assert.equal(texts(calendar.current(), where)[0], html, where);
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
    assert.deepEqual(bars(root), ['To the 12th at 0, over 3', 'Two days at 3, over 2', 'Overnight at 5, over 2'], 'an all day event holds its last day; a night is a bar over both days, as in Blade');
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
    assert.deepEqual(texts(calendar.current(), '.nk-ec-bar > .nk-ec-title'), ['Twin 1', 'Twin 2', 'Twin 3']);
    assert.equal(calendar.current().querySelector(monthEvent('same')).getAttribute('data-color'), 'blue');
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
        assert.deepEqual(slots, ['2026-03-29 01:00 > 2026-03-29 02:00', '2026-03-29 02:00 > 2026-03-29 03:00', '2026-03-29 03:00 > 2026-03-29 04:00'], 'the hour pressed, as one drawn over');
        await spring.unmount();
    });
    await inZone('Africa/Cairo', async () => {
        const events = ['2026-04-24', '2026-04-29', '2026-04-30'].map((start) => ({ id: start, title: start, start, allDay: true }));
        const calendar = await drive.mount({ events, defaultView: 'agenda', defaultDate: '2026-04-10' });
        assert.deepEqual(texts(calendar.current(), '.nk-ec-agenda-row > .truncate'), ['2026-04-24', '2026-04-29', '2026-04-30'], "the month's last day too");
        await calendar.click(tab(1));
        assert.equal(calendar.current().querySelectorAll('[data-cell]').length, 35, 'the weeks April touches');
        assert.equal(texts(calendar.current(), `${monthCell(5, 5)} > .nk-ec-date`)[0], '30');
        await calendar.unmount();
    });
}

/** Worked with there: the hours the event is told, and drawn, are the ones it was given. */
async function clocksWorked(drive) {
    const heard = calendarNews(document.body);
    for (const { name, zone, view, date, event, steps, told, options } of [...CLOCK_CHANGES, ...HOURS_KEPT]) {
        await inZone(zone, async () => {
            const calendar = await drive.mount({ events: [event], defaultView: view, defaultDate: date, firstDayOfWeek: 1, scrollTo: 0, editable: true, ...options });
            heard.length = 0;
            await calendar.play(steps);
            assert.deepEqual(changesTold(heard), told, name);
            await calendar.unmount();
        });
    }
    await inZone('Europe/Paris', async () => {
        const event = { id: 1, title: 'Early', start: '2026-03-29 02:30', end: '2026-03-29 03:30' };
        const calendar = await drive.mount({ events: [event], defaultView: 'day', defaultDate: '2026-03-29' });
        assert.deepEqual(blocks(calendar.current(), 1), ['Early: 140px, 56px'], 'where it is written');
        assert.match(calendar.current().querySelector(gridEvent(1, 1)).textContent, /2:30 AM – 3:30 AM/);
        await calendar.unmount();
    });
}

/** Now and today are the browser's, wherever it is. */
async function nowThere(drive) {
    for (const zone of ['UTC', 'Asia/Tokyo', 'America/Los_Angeles', 'Pacific/Kiritimati']) {
        await inZone(zone, async () => {
            try {
                passMinutes(2026, 4, 13, 23, 30);
                const calendar = await drive.mount({ defaultView: 'week', events: [{ id: 1, title: "The app's own", start: new Date(2026, 4, 13, 1, 15), end: new Date(2026, 4, 13, 2, 0) }] });
                const root = calendar.current();
                assert.deepEqual(texts(root, '.nk-ec-heading[data-today]').map((text) => text.match(/\d+/)[0]), ['13'], zone);
                assert.equal(root.querySelector('.nk-ec-now').style.top, `${23.5 * 56}px`, zone);
                assert.match(root.querySelector('.nk-ec-now-time').textContent, /11:30 PM/, zone);
                assert.deepEqual(blocks(root, 4), ["The app's own: 70px, 42px"], zone);
                await calendar.click(NEXT);
                await calendar.click(TODAY);
                assert.match(title(calendar.current()), /May 10 – 16, 2026/, zone);
                await calendar.unmount();
            } finally {
                resetClock();
            }
        });
    }
}

/** The view shown, no longer among those offered: the first that is. */
async function viewsChange(drive) {
    const heard = [];
    const props = { defaultView: 'week', defaultDate: '2026-05-13', onViewChange: (view) => heard.push(view), onRangeChange: ({ view, start }) => heard.push(`${view} ${start}`) };
    const calendar = await drive.mount({ ...props, views: ['month', 'week', 'day'] });
    heard.length = 0;
    await calendar.update({ ...props, views: ['week', 'day'] });
    assert.equal(shownView(calendar.current()), 'Week', 'still offered: it stays');
    assert.deepEqual(heard.splice(0), []);
    await calendar.update({ ...props, views: ['day', 'agenda'] });
    assert.equal(shownView(calendar.current()), 'Day');
    assert.equal(title(calendar.current()), 'Wednesday, May 13, 2026');
    assert.deepEqual(heard.splice(0), ['day 2026-05-13'], 'the days to load, not a change of its own');
    await calendar.update({ ...props, views: ['agenda'] });
    assert.equal(title(calendar.current()), 'May 2026');
    assert.equal(calendar.current().querySelector('[data-view=agenda]') !== null, true, 'the only one');
    await calendar.update({ ...props, views: ['month', 'week'], view: 'week' });
    assert.equal(shownView(calendar.current()), 'Week', "the app's view, given with them");
    await calendar.unmount();
}

/** The small month goes where the calendar goes. */
async function smallMonth(drive) {
    const props = { showMiniCalendar: true, date: '2026-05-13' };
    const calendar = await drive.mount(props);
    const small = (key) => calendar.current().querySelector(`.nk-cal-days [data-date="${key}"]`);
    const picked = () => [...calendar.current().querySelectorAll('.nk-cal-days [aria-selected=true] > [data-date]')].map((el) => el.dataset.date);
    assert.deepEqual(picked(), ['2026-05-13']);
    await calendar.click(NEXT);
    await calendar.click(NEXT);
    assert.equal(small('2026-07-15') !== null, true, 'two months on');
    await calendar.update({ ...props, date: '2026-10-20' });
    assert.deepEqual(picked(), ['2026-10-20'], "the app's date");
    small('2026-10-21').focus();
    await calendar.click('.nk-cal-days [data-date="2026-10-21"]');
    assert.deepEqual(picked(), ['2026-10-21']);
    await calendar.click(TODAY);
    assert.deepEqual(picked(), ['2026-05-13']);
    await calendar.click('.nk-cal-days [data-date="2026-05-14"]');
    await calendar.click('.nk-cal-days [data-date="2026-05-13"]');
    await calendar.click(NEXT);
    await calendar.click(TODAY);
    assert.deepEqual(picked(), ['2026-05-13'], 'back on the day last picked in it');
    await calendar.unmount();
}

/** A ResizeObserver told by hand, and lengths of the calendar's own. */
async function sized(window, lengths, run) {
    const Real = globalThis.ResizeObserver;
    const watched = [];
    globalThis.ResizeObserver = class {
        constructor(callback) {
            this.callback = callback;
        }
        observe(el) {
            if (el.closest('[data-view]')) watched.push({ el, tell: this.callback, by: this });
        }
        unobserve() {}
        disconnect() {
            for (let i = watched.length - 1; i >= 0; i--) if (watched[i].by === this) watched.splice(i, 1);
        }
    };
    const proto = window.HTMLElement.prototype;
    const was = Object.keys(lengths).map((name) => [name, Object.getOwnPropertyDescriptor(proto, name)]);
    for (const [name, own] of was) Object.defineProperty(proto, name, { configurable: true, get() { return lengths[name](this) ?? own.get.call(this); } });
    try {
        await run(watched);
    } finally {
        globalThis.ResizeObserver = Real;
        for (const [name, own] of was) Object.defineProperty(proto, name, own);
    }
}

/** The hours' scroll bar takes room: the headings and the all-day row leave as much. */
async function scrollBarRoom(drive, window) {
    let bar = 15;
    await sized(window, { offsetWidth: (el) => (el.classList.contains('overflow-y-auto') && el.querySelector('.nk-ec-columns') ? el.clientWidth + bar : null) }, async (watched) => {
        const calendar = await drive.mount({ events: EVENTS, defaultDate: '2026-05-13', defaultView: 'week' });
        assert.equal(watched.length, 2, 'the hours, and the weeks of the month');
        const rows = () => ['.nk-ec-heading', '.nk-ec-allday'].map((name) => calendar.current().querySelector(name).parentElement.style.paddingInlineEnd);
        assert.deepEqual(rows(), ['15px', '15px'], 'from the first drawing');
        bar = 0;
        await drive.act(() => watched[0].tell());
        assert.deepEqual(rows(), ['', ''], 'and none when it takes none');
        await calendar.unmount();
        assert.equal(watched.length, 0, 'no longer watched');
    });
}

/** As many events a day as it has room for; the last line says how many are left. */
async function monthRoom(drive, window) {
    let height = 6 * (30 + 1 + 21 * 5);
    await sized(window, { clientHeight: (el) => (el.classList.contains('auto-rows-fr') ? height : null) }, async (watched) => {
        const calendar = await drive.mount({ events: EVENTS, defaultDate: '2026-05-13' });
        const lines = () => [calendar.current().querySelectorAll('.nk-ec-week:nth-of-type(3) > .nk-ec-bar').length, calendar.current().querySelector(MORE)?.textContent];
        assert.deepEqual(lines(), [5, '+ 2 more+2'], 'five lines, from the first drawing: four of the six of the 13th, and the fair');
        height *= 2;
        await drive.act(() => watched.at(-1).tell());
        assert.deepEqual(lines(), [7, undefined], 'all of them');
        await calendar.unmount();
    });
    // The views the app offers change what there is to measure.
    await sized(window, {}, async (watched) => {
        const props = { events: EVENTS, defaultDate: '2026-05-13', views: ['agenda'] };
        const calendar = await drive.mount(props);
        assert.equal(watched.length, 0);
        await calendar.update({ ...props, views: ['month', 'agenda'], view: 'month' });
        assert.equal(watched.length, 1);
        await calendar.unmount();
    });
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
    assert.match(root.querySelector('h2').nextElementSibling.textContent, /New event$/, 'after the views');
    assert.equal(root.querySelector('.border-separator.pt-4').textContent, 'My calendars');
    await calendar.click(TODAY);
    await calendar.unmount();
}

/* ------------------------------------------------------- who has the last word */

const STANDUP = { id: 1, title: 'Standup', start: '2026-05-13 09:00', end: '2026-05-13 09:30', owner: { name: 'Ada' } };
const REVIEW = { id: 2, title: 'Review', start: '2026-05-20 09:00', end: '2026-05-20 09:30' };
/** The list written again, as a component does at each drawing of its own. */
const again = (events) => events.map((event) => ({ ...event, ...(event.owner ? { owner: { ...event.owner } } : {}) }));
const at = (event, place) => ({ ...event, start: place.start, end: place.end, allDay: place.allDay });

/** What the app does not take stays where it was put: until its events say something else, not until it draws. */
async function moveIgnored(drive) {
    const mine = Object.freeze([STANDUP, REVIEW].map(Object.freeze));
    const props = { events: mine, defaultDate: '2026-05-13', editable: true };
    const calendar = await drive.mount(props);
    await calendar.play(dragged(monthEvent(1), day(3, 4), day(4, 6)));
    assert.equal(dayOf(calendar.current(), 1), '4.6', 'shown at once, the list of the app untouched');
    const now = Date.now;
    try {
        await calendar.update({ ...props, events: again(mine) });
        assert.equal(dayOf(calendar.current(), 1), '4.6', 'the same list, written again');
        Date.now = () => now() + 6000;
        await calendar.update({ ...props, events: again(mine), onEventClick: () => {} });
        assert.equal(dayOf(calendar.current(), 1), '4.6', 'long after too');
        Date.now = now;
        await calendar.update({ ...props, events: [STANDUP, { ...REVIEW, title: 'Other' }] });
        assert.equal(dayOf(calendar.current(), 1), '4.6', 'something else changed: the answer to the move may be on its way');
        Date.now = () => now() + 6000;
        await calendar.update({ ...props, events: [STANDUP, { ...REVIEW, title: 'Another' }] });
        assert.equal(dayOf(calendar.current(), 1), '3.4', 'no longer: what the app gives is what is shown');
    } finally {
        Date.now = now;
    }
    await calendar.unmount();
}

/** What the app takes, it gives back; what it refuses, revert() puts back. */
async function moveTaken(drive) {
    const heard = [];
    const props = { events: [STANDUP, REVIEW], defaultDate: '2026-05-13', editable: true, onEventMove: (change) => heard.push(change), onEventResize: (change) => heard.push(change) };
    const calendar = await drive.mount(props);
    await calendar.play(dragged(monthEvent(1), day(3, 4), day(4, 6)));
    const [moved] = heard.splice(0);
    assert.deepEqual([moved.start, moved.end, moved.allDay, moved.previous], ['2026-05-22 09:00', '2026-05-22 09:30', false, { start: '2026-05-13 09:00', end: '2026-05-13 09:30', allDay: false }]);
    assert.deepEqual(moved.event, at(STANDUP, moved), 'all the app keeps on it');
    await calendar.update({ ...props, events: [moved.event, REVIEW] });
    assert.equal(dayOf(calendar.current(), 1), '4.6');
    await calendar.play([{ key: 'z', on: '.nk-ec-stage', ctrl: true }]);
    assert.equal(dayOf(calendar.current(), 1), '3.4', 'taken back with Ctrl + Z');
    const [back] = heard.splice(0);
    assert.equal(back.start, '2026-05-13 09:00', 'and the app told');
    await calendar.update({ ...props, events: [back.event, REVIEW] });

    await calendar.play(dragged(monthEvent(2), day(4, 4), day(2, 2)));
    assert.equal(dayOf(calendar.current(), 2), '2.2');
    await drive.act(() => heard[0].revert());
    assert.equal(dayOf(calendar.current(), 2), '4.4', 'refused');
    await calendar.play([{ key: 'z', on: '.nk-ec-stage', ctrl: true }]);
    assert.equal(dayOf(calendar.current(), 2), '4.4', 'nothing left to take back');
    await calendar.unmount();
}

/** Two moves, one after the other, and the app's answer to the first: the event does not jump back meanwhile. */
async function lateAnswer(drive) {
    const heard = [];
    const props = { events: [STANDUP, REVIEW], defaultDate: '2026-05-13', editable: true, onEventMove: (change) => heard.push(change) };
    const calendar = await drive.mount(props);
    await calendar.play(dragged(monthEvent(1), day(3, 4), day(3, 5)));
    await calendar.play(dragged(monthEvent(1), day(3, 5), day(4, 6)));
    await calendar.update({ ...props, events: [heard[0].event, REVIEW] });
    assert.equal(dayOf(calendar.current(), 1), '4.6', 'the answer to the first');
    await calendar.update({ ...props, events: [heard[1].event, REVIEW] });
    assert.equal(dayOf(calendar.current(), 1), '4.6', 'to the second');
    await calendar.update({ ...props, events: [heard[0].event, REVIEW] });
    assert.equal(dayOf(calendar.current(), 1), '3.5', 'then what the app says is what is shown');
    await calendar.unmount();
}

/** Dropped on another month, whose events the app has given meanwhile: shown there, though they do not hold it. */
async function droppedAway(drive) {
    const heard = [];
    const props = { events: [STANDUP], defaultDate: '2026-05-13', editable: true, onEventMove: ({ start }) => heard.push(start) };
    const calendar = await drive.mount({ ...props });
    await calendar.play([{ press: monthEvent(1), ...day(3, 4) }, { move: '.nk-ec-stage', x: 745, y: 300 }, { wait: 720 }]);
    assert.equal(title(calendar.current()), 'June 2026');
    await calendar.update({ ...props, events: [{ id: 9, title: 'June', start: '2026-06-02' }] });
    await calendar.play([{ move: '.nk-ec-stage', ...day(3, 3) }, { pointerup: '.nk-ec-stage', ...day(3, 3) }]);
    assert.deepEqual(heard, ['2026-06-16 09:00']);
    assert.equal(dayOf(calendar.current(), 1), '3.3');
    await calendar.unmount();
}

/** Events without an id are told apart by their place in the app's list. */
async function nameless(drive) {
    const events = [1, 2, 3].map((n) => ({ title: `Task ${n}`, start: `2026-05-1${n} 09:00` }));
    const calendar = await drive.mount({ events, defaultDate: '2026-05-13', editable: true });
    await calendar.play(dragged(monthEvent('ev-1'), day(3, 3), day(4, 6)));
    assert.deepEqual([0, 1, 2].map((n) => dayOf(calendar.current(), `ev-${n}`)), ['3.2', '4.6', '3.4']);
    await calendar.play([{ key: 'z', on: '.nk-ec-stage', ctrl: true }]);
    assert.equal(dayOf(calendar.current(), 'ev-1'), '3.3');
    await calendar.unmount();
}

/** `editable` given or taken away, `snap`: from the next press. */
async function editableChanges(drive) {
    const heard = [];
    const props = { events: [STANDUP], views: ['week'], defaultView: 'week', defaultDate: '2026-05-13', hourStart: 7, hourEnd: 20, onEventMove: ({ start }) => heard.push(start) };
    const calendar = await drive.mount(props);
    const move = () => calendar.play(dragged(`${gridEvents(4)}`, hour(4, 9.2), hour(4, 10.35)));
    await move();
    assert.deepEqual(heard, []);
    assert.equal(calendar.current().querySelectorAll('.nk-ec-grip').length, 0);
    await calendar.update({ ...props, editable: true, snap: 5 });
    assert.equal(calendar.current().querySelectorAll('.nk-ec-grip').length, 2);
    await move();
    assert.deepEqual(heard.splice(0), ['2026-05-13 10:10']);
    await calendar.unmount();
}

/** An event partly out of the hours shown keeps its own when it is only taken to another day. */
async function outOfHours(drive) {
    const heard = [];
    const events = [
        { id: 1, title: 'Early', start: '2026-05-13 06:00', end: '2026-05-13 08:30' },
        { id: 2, title: 'Late', start: '2026-05-13 19:00', end: '2026-05-13 23:30' },
    ];
    const calendar = await drive.mount({ events, views: ['week'], defaultView: 'week', defaultDate: '2026-05-13', hourStart: 7, hourEnd: 20, editable: true, onEventMove: ({ start, end }) => heard.push([start, end]) });
    await calendar.play(dragged(gridEvent(4, 1), hour(4, 7.5), hour(5, 7.5)));
    assert.deepEqual(heard.splice(0), [['2026-05-14 06:00', '2026-05-14 08:30']], 'the day after, at its hours');
    await calendar.play(dragged(gridEvent(4, 1), hour(4, 19.5), hour(5, 19.5)));
    assert.deepEqual(heard.splice(0), [['2026-05-14 19:00', '2026-05-14 23:30']]);
    await calendar.play(dragged(gridEvent(5, 2), hour(5, 19.5), hour(5, 19.95)));
    assert.deepEqual(heard.splice(0).filter(([, end]) => !end.startsWith('2026-05-14')), [], 'never past midnight');
    await calendar.unmount();
}

/** Gone in the middle of a drag, it leaves the page as it was. */
async function goneMidDrag(drive) {
    const calendar = await drive.mount({ events: [STANDUP], defaultDate: '2026-05-13', editable: true });
    await calendar.play([{ press: monthEvent(1), ...day(3, 4) }, { move: '.nk-ec-stage', ...day(4, 6) }]);
    assert.equal(document.documentElement.getAttribute('data-nk-cal-drag'), 'move');
    await calendar.unmount();
    assert.equal(document.documentElement.hasAttribute('data-nk-cal-drag'), false);
}

/** The keyboard goes on from the event it moved, wherever it is drawn again. */
async function focusKept(drive) {
    const calendar = await drive.mount({ events: [STANDUP, REVIEW], defaultDate: '2026-05-13', editable: true });
    calendar.current().querySelector(monthEvent(1)).focus();
    await calendar.play([{ key: 'ArrowDown', on: 'focused', alt: true }, { key: 'ArrowRight', on: 'focused', alt: true }]);
    assert.equal(dayOf(calendar.current(), 1), '4.5');
    assert.equal(document.activeElement, calendar.current().querySelector(monthEvent(1)));
    assert.match(calendar.current().querySelector('[role=status]').textContent, /^Standup: Thu, May 21 · 9 AM – 9:30 AM$/, 'and it is said');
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
    'worked with on the days the clocks change': clocksWorked,
    'now and today, wherever the browser is': nowThere,
    'the view shown no longer offered': viewsChange,
    'the small month follows': smallMonth,
    "the scroll bar's room": scrollBarRoom,
    'as many events a day as there is room for': monthRoom,
    'a move the app does not take': moveIgnored,
    'a move the app takes, one it refuses': moveTaken,
    'an answer that comes late': lateAnswer,
    'dropped on a month given meanwhile': droppedAway,
    'events without an id': nameless,
    'worked with, or not': editableChanges,
    'an event partly out of the hours shown': outOfHours,
    'gone in the middle of a drag': goneMidDrag,
    'the focus follows what the keyboard moves': focusKept,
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
    assert.equal(root.querySelector('.nk-ec-allday').previousElementSibling.textContent, 'Toute la journée');
    assert.equal(texts(root, '.py-16')[0], 'Aucun événement ce mois-ci');
    assert.deepEqual(texts(root, '.nk-ec-weekday > .sm\\:inline'), ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.']);
}
