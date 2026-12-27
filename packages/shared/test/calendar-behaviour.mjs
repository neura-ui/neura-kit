import assert from 'node:assert/strict';
import { CALENDAR_FIELD, CALENDAR_NEXT, CALENDAR_PREVIOUS, calendarDay, calendarFocus, outsideDay } from './calendars.mjs';

/**
 * What the calendar does beside its Blade states, the same for React and Vue: longer walks with
 * the keys, the day Tab reaches, Today, the focus, the app's value held by what it holds, its
 * props followed, its footer, and the end of it all. `drive` mounts the calendar with its props
 * (an app holding them), updates them, plays steps on it and unmounts it. Today is held on 13 May 2026.
 */

const day = (date) => calendarDay(`2026-${date}`);
const key = (name) => ({ key: name, on: 'focused' });
const caption = (root) => root.querySelector('.gap-4 [aria-live=polite]').textContent;
const hidden = (root) => [...root.querySelectorAll('input[type=hidden]')].map((input) => [input.name, input.value]);
const button = (root, label) => [...root.querySelectorAll('button')].find((el) => el.textContent.trim() === label);
const reached = (root) => [...root.querySelectorAll('[data-date][tabindex="0"]')].map((el) => el.dataset.date);

/** The keys go on past the days that can't be picked, and stay where there is none. */
async function keysGoPast(drive) {
    const off = { disabledDates: ['2026-05-14', '2026-05-20'], disabledDaysOfWeek: [0, 6] };
    const calendar = await drive.mount(off);
    const go = async (...steps) => {
        await drive.play(calendar.current(), steps);
        return calendarFocus(calendar.current());
    };
    assert.equal(await go({ focus: day('05-13') }, key('ArrowRight')), 'day 2026-05-15', 'past the 14th');
    assert.equal(await go(key('ArrowRight')), 'day 2026-05-18', 'past the weekend');
    assert.equal(await go(key('ArrowLeft'), key('ArrowLeft')), 'day 2026-05-13', 'and back');
    assert.equal(await go(key('ArrowDown')), 'day 2026-05-27', 'the same weekday, a week further');
    assert.equal(await go(key('Home')), 'day 2026-05-25', "the week's first day that can be picked");
    assert.equal(await go(key('End')), 'day 2026-05-29', 'and its last');
    await calendar.unmount();
}

/** The keys stay inside the bounds, on the month shown. */
async function keysStayInside(drive) {
    const calendar = await drive.mount({ minDate: '2026-05-11', maxDate: '2026-06-17' });
    const shown = caption(calendar.current());
    for (const name of ['PageUp', 'ArrowUp', 'ArrowLeft']) {
        await drive.play(calendar.current(), [{ focus: day('05-11') }, key(name)]);
        assert.equal(calendarFocus(calendar.current()), 'day 2026-05-11', name);
        assert.equal(caption(calendar.current()), shown, `${name}: May still shown`);
    }
    await drive.play(calendar.current(), [{ focus: day('05-20') }, key('PageDown')]);
    assert.equal(calendarFocus(calendar.current()), 'day 2026-06-17', 'the last day that can be picked');
    await drive.play(calendar.current(), [key('PageDown'), key('ArrowRight')]);
    assert.equal(calendarFocus(calendar.current()), 'day 2026-06-17', 'and no further');
    await calendar.unmount();
}

/** Page Up and Page Down from a month's last day keep to the month asked for. */
async function monthsKept(drive) {
    const calendar = await drive.mount({});
    await drive.play(calendar.current(), [{ focus: day('05-31') }, key('PageUp')]);
    assert.equal(calendarFocus(calendar.current()), 'day 2026-04-30');
    await drive.play(calendar.current(), [key('PageDown'), { focus: day('05-31') }, key('PageDown')]);
    assert.equal(calendarFocus(calendar.current()), 'day 2026-06-30');
    await calendar.unmount();
}

/** The one day Tab reaches can be picked. */
async function tabReachesADay(drive) {
    const calendar = await drive.mount({ disabledDates: ['2026-05-13'] });
    assert.deepEqual(reached(calendar.current()), ['2026-05-01'], 'today is off: the first day that can be');
    await drive.play(calendar.current(), [{ focus: day('05-01') }, key('ArrowRight')]);
    assert.deepEqual(reached(calendar.current()), ['2026-05-02'], 'then where the keys are');
    await calendar.update({ disabledDates: ['2026-05-13'], defaultValue: '', minDate: '2026-05-20' });
    assert.deepEqual(reached(calendar.current()), ['2026-05-20'], 'new bounds followed');
    await calendar.unmount();
}

/** Today shows today; it picks it only when it can be picked, and never a range's. */
async function todayHeld(drive) {
    const picked = [];
    const props = { showToday: true, defaultValue: '2026-08-05', onSelect: (value) => picked.push(value) };
    const calendar = await drive.mount({ ...props, minDate: '2026-05-20' });
    const shown = caption(calendar.current());
    await drive.click(() => button(calendar.current(), 'Today'));
    assert.notEqual(caption(calendar.current()), shown, 'May shown');
    assert.ok(calendar.current().querySelector('[aria-current=date]'), 'with today');
    assert.deepEqual(picked, [], 'not picked, before the first day');
    await calendar.update(props);
    await drive.click(() => button(calendar.current(), 'Today'));
    assert.deepEqual(picked, ['2026-05-13'], 'picked without the bound');
    await calendar.unmount();
}

/** The app's value is no pick: written as days, it is not sent back; written anew, it is no change. */
async function valueHeld(drive) {
    const sent = [];
    const onChange = (value) => sent.push(value);
    const calendar = await drive.mount({ range: true, name: 'stay', value: { start: '2026-05-04T10:00', end: null }, onChange });
    assert.deepEqual(sent, [], 'not sent back');
    assert.deepEqual(hidden(calendar.current()), [['stay[start]', '2026-05-04'], ['stay[end]', '']]);
    await drive.play(calendar.current(), [{ click: CALENDAR_NEXT }]);
    const shown = caption(calendar.current());
    await calendar.update({ range: true, name: 'stay', value: { start: '2026-05-04T10:00', end: null }, onChange });
    assert.equal(caption(calendar.current()), shown, 'the same value written anew: the month shown stays');
    await calendar.update({ range: true, name: 'stay', value: { start: '2026-05-05', end: null }, onChange });
    assert.notEqual(caption(calendar.current()), shown, 'another value: its month shown');
    assert.deepEqual(sent, [], "and the app's own changes never sent");
    await calendar.unmount();
}

/** Every pick is told (the same day again too), a change only when it is one; the page hears both events. */
async function picksTold(drive, window) {
    const heard = [];
    const listen = (event) => heard.push([event.type, event.detail]);
    for (const type of ['date-selected', 'time-selected']) window.document.addEventListener(type, listen);
    const selected = [];
    const changed = [];
    const times = [];
    const props = { onSelect: (value, dates) => selected.push([value, dates]), onChange: (value) => changed.push(value), onTimeSelect: (time) => times.push(time) };
    const calendar = await drive.mount({ ...props, natural: true, naturalTime: true });
    await drive.play(calendar.current(), [{ click: day('05-20') }, { click: day('05-20') }]);
    assert.deepEqual(selected, [['2026-05-20', ['2026-05-20']], ['2026-05-20', ['2026-05-20']]]);
    assert.deepEqual(changed, ['2026-05-20']);
    heard.length = 0;
    await drive.play(calendar.current(), [{ type: 'tomorrow at 3pm', on: CALENDAR_FIELD }, { key: 'Enter', on: CALENDAR_FIELD }]);
    assert.deepEqual(changed, ['2026-05-20', '2026-05-14']);
    assert.deepEqual(times, ['15:00']);
    assert.deepEqual(heard, [['date-selected', { date: '2026-05-14', dates: ['2026-05-14'] }], ['time-selected', { time: '15:00' }]]);
    for (const type of ['date-selected', 'time-selected']) window.document.removeEventListener(type, listen);
    await calendar.unmount();
}

/** What the app gives later is followed: bounds, days off, labels, the language, how many months. */
async function propsFollowed(drive) {
    const calendar = await drive.mount({ defaultValue: '2026-05-06' });
    const at = (date) => calendar.current().querySelector(day(date));
    assert.equal(at('05-08').disabled, false);
    await calendar.update({ defaultValue: '2026-05-06', maxDate: '2026-05-07', dayLabels: { '2026-05-06': '€120' }, locale: 'fr', months: 2 });
    assert.equal(at('05-08').disabled, true, 'the bound');
    assert.equal(calendar.current().querySelector(CALENDAR_NEXT).disabled, true, 'and its button');
    assert.match(at('05-06').textContent, /€120/, 'the label');
    assert.match(caption(calendar.current()), /mai/i, 'the language');
    assert.equal(calendar.current().querySelectorAll('.nk-cal-days').length, 2, 'the months');
    const discs = () => [...calendar.current().querySelectorAll('.nk-cal-selected[data-shown="1"]')].map((disc) => [disc.dataset.key, disc.style.transform]);
    assert.deepEqual(discs(), [['2026-05-06', 'translate(108px, 44px)']], 'the disc on Wednesday, the fourth column');
    await calendar.update({ defaultValue: '2026-05-06', firstDayOfWeek: 1 });
    assert.deepEqual(discs(), [['2026-05-06', 'translate(72px, 44px)']], 'and on the third once the week starts on Monday');
    await calendar.unmount();
}

/** The focus stays with what had it when the months change. */
async function focusKept(drive) {
    const calendar = await drive.mount({ captionLayout: 'dropdown', fromYear: 2020, toYear: 2030 });
    await drive.play(calendar.current(), [{ focus: '[aria-label=Month]' }, { choose: 0, on: '[aria-label=Month]' }]);
    assert.equal(calendarFocus(calendar.current()), 'Month');
    assert.equal(calendar.current().querySelector('[aria-label=Month]').value, '0');
    await drive.play(calendar.current(), [{ focus: '[aria-label=Year]' }, { choose: 2024, on: '[aria-label=Year]' }]);
    assert.equal(calendarFocus(calendar.current()), 'Year');
    await drive.play(calendar.current(), [{ down: outsideDay('2024-02-01') }, { up: outsideDay('2024-02-01') }]);
    assert.equal(calendarFocus(calendar.current()), 'day 2024-02-01');
    await drive.play(calendar.current(), [{ focus: CALENDAR_PREVIOUS }, { click: CALENDAR_PREVIOUS }]);
    assert.equal(calendarFocus(calendar.current()), 'Previous month', 'its buttons are not drawn anew');
    await calendar.unmount();
}

/**
 * The focus on a day when the app shows another month: it goes to the app's day there, without
 * bringing the tint, which follows the user only.
 */
async function focusFollowsTheApp(drive) {
    const calendar = await drive.mount({ value: '2026-05-06', onChange: () => {} });
    await drive.play(calendar.current(), [{ focus: day('05-20') }]);
    await calendar.update({ value: '2026-08-19', onChange: () => {} });
    assert.equal(calendarFocus(calendar.current()), 'day 2026-08-19');
    const tint = calendar.current().querySelector('[data-cal-highlight]');
    assert.notEqual(tint.dataset.shown, '1', 'no tint');
    await calendar.update({ value: '2026-08-03', onChange: () => {} });
    assert.equal(calendarFocus(calendar.current()), 'day 2026-08-19', 'in the month shown, it stays');
    await calendar.unmount();
}

/** The footer under the months: given the value, its day's events, and any day's. */
async function footerGiven(drive) {
    const events = { '2026-05-06': [{ title: 'Standup' }, { title: 'Review' }], '2026-05-08': [{ title: 'Demo' }] };
    const footer = ({ value, selectedEvents, eventsFor }) => `${value || 'nothing'}: ${selectedEvents.map((event) => event.title).join(', ')} / ${eventsFor('2026-05-08').length}`;
    const calendar = await drive.mount({ events, defaultValue: '2026-05-06', footer });
    assert.match(calendar.current().textContent, /2026-05-06: Standup, Review \/ 1/);
    await drive.play(calendar.current(), [{ click: day('05-08') }]);
    assert.match(calendar.current().textContent, /2026-05-08: Demo \/ 1/);
    await calendar.unmount();
}

/** Taken away, what it listened to on the window and its ResizeObserver go with it. */
async function unmounted(drive, window) {
    const listening = [];
    const { addEventListener: add, removeEventListener: remove } = window;
    const same = (a, b) => a[0] === b[0] && a[1] === b[1];
    window.addEventListener = function (type, listener, ...rest) {
        listening.push([type, listener]);
        return add.call(this, type, listener, ...rest);
    };
    window.removeEventListener = function (type, listener, ...rest) {
        const index = listening.findIndex((held) => same(held, [type, listener]));
        if (index >= 0) listening.splice(index, 1);
        return remove.call(this, type, listener, ...rest);
    };
    let observers = 0;
    const scopes = [...new Set([globalThis, window])].filter((scope) => typeof scope.ResizeObserver === 'function').map((scope) => [scope, scope.ResizeObserver]);
    for (const [scope, Observer] of scopes) {
        scope.ResizeObserver = class extends Observer {
            constructor(callback) {
                super(callback);
                observers++;
                this.live = true;
            }
            disconnect() {
                if (this.live) observers--;
                this.live = false;
                return super.disconnect();
            }
        };
    }
    try {
        const calendar = await drive.mount({ defaultValue: '2026-05-06' });
        assert.deepEqual(listening.map(([type]) => type).filter((type) => type.startsWith('pointer')), ['pointerup', 'pointercancel'], 'it listened to the window');
        assert.ok(observers > 0, 'and watched its size');
        await drive.play(calendar.current(), [{ click: day('05-20') }]);
        await calendar.unmount();
        await drive.pause(50);
        assert.deepEqual(listening.map(([type]) => type).filter((type) => type.startsWith('pointer')), [], 'its listeners gone');
        assert.equal(observers, 0, 'its ResizeObserver gone');
    } finally {
        Object.assign(window, { addEventListener: add, removeEventListener: remove });
        for (const [scope, Observer] of scopes) scope.ResizeObserver = Observer;
    }
}

/** The arrows and the menus, in French. */
export const FRENCH = ['Mois précédent', 'Mois suivant', 'Mois', 'Année'];

export const CHECKS = {
    "the keys go past the days that can't be picked": keysGoPast,
    'the keys stay inside the bounds': keysStayInside,
    'Page Up and Page Down keep to the month': monthsKept,
    'Tab reaches a day that can be picked': tabReachesADay,
    "Today picks today only when it can be": todayHeld,
    "the app's value held, not sent back": valueHeld,
    'the picks told': picksTold,
    'its props followed': propsFollowed,
    'the focus kept when the months change': focusKept,
    'the focus on a day when the app shows another month': focusFollowsTheApp,
    'the footer given the value and the events': footerGiven,
    'taken away, its listeners with it': unmounted,
};
