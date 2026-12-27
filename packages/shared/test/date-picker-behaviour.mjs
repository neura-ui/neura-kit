import assert from 'node:assert/strict';
import { CALENDAR_FIELD, calendarDay } from './calendars.mjs';
import { DATE_FIELD, dateHour, datePickerFocus } from './date-pickers.mjs';
import fr from '@neura-kit/core/lang/fr';

/**
 * What the date picker does beside its Blade states, the same for React and Vue: each departure
 * from the view, the app's value held by what it holds, what is told and when, its props
 * followed, and the end of it all. `drive` mounts a component by name with its props (an app
 * holding them), updates them, plays steps on it and unmounts it. Today is held on Wednesday
 * 13 May 2026, at 10. tests/js/parity/date-picker-days.test.ts keeps what the view does instead.
 */

const day = (date) => calendarDay(`2026-${date}`);
const pick = (date) => ({ click: day(date) });
const key = (name, on) => ({ key: name, on });
const OPEN = { click: DATE_FIELD };
const said = (root) => root.querySelector(DATE_FIELD).value;
const shown = (root) => root.querySelector('.nk-menu-motion').style.display !== 'none' && !root.querySelector('.nk-menu-motion').classList.contains('nk-menu-leaving');
const hidden = (root) => [...root.querySelectorAll('input[type=hidden]')].map((input) => [input.name, input.value]);

/** The form posts the value under the picker's name, and nothing without one. */
async function named(drive) {
    const posted = async (props, ...steps) => {
        const picker = await drive.mount('DatePicker', props);
        await drive.play(picker.current(), [OPEN, ...steps]);
        const inputs = hidden(picker.current());
        await picker.unmount();
        return inputs;
    };
    assert.deepEqual(await posted({ name: 'due' }, pick('05-20')), [['due', '2026-05-20']]);
    assert.deepEqual(await posted({ name: 'stay', range: true }, pick('05-20'), pick('05-22')), [['stay[start]', '2026-05-20'], ['stay[end]', '2026-05-22']]);
    assert.deepEqual(await posted({ name: 'days', multiple: true }, pick('05-20'), pick('05-22')), [['days[]', '2026-05-20'], ['days[]', '2026-05-22']]);
    assert.deepEqual(await posted({ name: 'at', time: true }, pick('05-20')), [['at', '2026-05-20T10:00']]);
    assert.deepEqual(await posted({ range: true }, pick('05-20')), [], 'no name, no input');
}

/** The keys open it from the field: Enter opens and shuts, ArrowDown opens. */
async function keysOpen(drive) {
    const picker = await drive.mount('DatePicker', {});
    await drive.play(picker.current(), [{ focus: DATE_FIELD }, key('ArrowDown', DATE_FIELD)]);
    assert.ok(shown(picker.current()), 'ArrowDown opens it');
    await drive.play(picker.current(), [key('ArrowDown', DATE_FIELD)]);
    assert.ok(shown(picker.current()), 'and leaves it open');
    await drive.play(picker.current(), [key('Enter', DATE_FIELD)]);
    assert.ok(!shown(picker.current()), 'Enter shuts it');
    await drive.play(picker.current(), [key('Enter', DATE_FIELD), { focus: day('05-20') }, pick('05-20')]);
    assert.equal(said(picker.current()), 'May 20, 2026');
    assert.ok(!shown(picker.current()), 'a day picked shuts it');
    assert.equal(datePickerFocus(picker.current()), 'field', 'the focus back on the field, ready to open it again');
    await picker.unmount();
}

/** One open at a time: a click in another picker is outside this one. */
async function oneOpen(drive) {
    const one = await drive.mount('DatePicker', {});
    const two = await drive.mount('DatePicker', {});
    await drive.play(one.current(), [OPEN]);
    await drive.play(two.current(), [OPEN]);
    assert.deepEqual([shown(one.current()), shown(two.current())], [false, true]);
    await one.unmount();
    await two.unmount();
}

/** A time picked first lands on a day that can be picked. */
async function firstDayFree(drive) {
    const landed = async (props) => {
        const sent = [];
        const picker = await drive.mount('DatePicker', { time: true, onChange: (value) => sent.push(value), ...props });
        await drive.play(picker.current(), [OPEN, { click: dateHour(10) }]);
        await picker.unmount();
        return sent;
    };
    assert.deepEqual(await landed({}), ['2026-05-13T09:00'], 'today');
    assert.deepEqual(await landed({ disabledDates: ['2026-05-13', '2026-05-14'] }), ['2026-05-15T09:00'], 'the first day after that can be');
    assert.deepEqual(await landed({ disabledDates: ['2026-05-13'], maxDate: '2026-05-13' }), ['2026-05-12T09:00'], 'or before, past the last');
    assert.deepEqual(await landed({ minDate: '2026-06-02' }), ['2026-06-02T09:00'], 'the first day of all');
}

/** The app's class and attributes reach the picker. */
async function classKept(drive) {
    const picker = await drive.mount('DatePicker', { className: 'max-w-xs', id: 'due' });
    assert.equal(picker.current().className, 'w-full relative max-w-xs');
    assert.equal(picker.current().id, 'due');
    await picker.unmount();
}

/** The app's value is no pick: never sent back; written anew, no change; another, followed. */
async function valueHeld(drive) {
    const sent = [];
    const onChange = (value) => sent.push(value);
    const props = { range: true, name: 'stay', onChange };
    const picker = await drive.mount('DatePicker', { ...props, value: { start: '2026-05-04T10:00', end: null } });
    assert.equal(said(picker.current()), 'May 4, 2026');
    await drive.play(picker.current(), [OPEN]);
    await picker.update({ ...props, value: { start: '2026-05-04T10:00', end: null } });
    assert.ok(shown(picker.current()), 'the same value written anew: still open');
    await picker.update({ ...props, value: { start: '2026-05-05', end: '2026-05-07' } });
    assert.equal(said(picker.current()), 'May 5, 2026 - May 7, 2026');
    await picker.update({ ...props, value: null });
    assert.equal(said(picker.current()), '', 'null: nothing, in a range too');
    assert.deepEqual(sent, [], 'nothing sent');
    await drive.play(picker.current(), [pick('05-20')]);
    assert.deepEqual(sent, [{ start: '2026-05-20', end: null }], 'a pick from there is');
    await picker.unmount();
}

/** Without the app's value it holds its own. */
async function ownValue(drive) {
    const sent = [];
    const picker = await drive.mount('DatePicker', { defaultValue: '2026-05-06', onChange: (value) => sent.push(value) });
    await drive.play(picker.current(), [OPEN, pick('05-06')]);
    assert.deepEqual(sent, [], 'the day held, picked again: no change');
    assert.ok(!shown(picker.current()), 'but it shuts');
    await drive.play(picker.current(), [OPEN, pick('05-20')]);
    assert.deepEqual(sent, ['2026-05-20']);
    assert.equal(said(picker.current()), 'May 20, 2026');
    await picker.unmount();
}

/** A day and a time written together are sent once, together; picked one by one, one by one. */
async function wordsSentOnce(drive) {
    const sent = [];
    const picker = await drive.mount('DatePicker', { time: true, natural: true, onChange: (value) => sent.push(value) });
    await drive.play(picker.current(), [OPEN, { type: 'tomorrow at 3pm', on: CALENDAR_FIELD }, key('Enter', CALENDAR_FIELD)]);
    assert.deepEqual(sent, ['2026-05-14T15:00']);
    assert.ok(shown(picker.current()), 'a time leaves it open');
    await drive.play(picker.current(), [pick('05-20'), { click: dateHour(9) }]);
    assert.deepEqual(sent.slice(1), ['2026-05-20T15:00', '2026-05-20T20:00']);
    await picker.unmount();
}

/** The page hears the calendar's and the columns' own events, through the picker. */
async function eventsHeard(drive, window) {
    const heard = [];
    const listen = (event) => heard.push([event.type, event.detail.date ?? event.detail.time]);
    for (const type of ['date-selected', 'time-selected']) window.document.addEventListener(type, listen);
    const picker = await drive.mount('DatePicker', { time: true });
    await drive.play(picker.current(), [OPEN, pick('05-20'), { click: dateHour(9) }]);
    assert.deepEqual(heard, [['date-selected', '2026-05-20'], ['time-selected', '08:00']]);
    for (const type of ['date-selected', 'time-selected']) window.document.removeEventListener(type, listen);
    await picker.unmount();
}

/** What the app gives later is followed: bounds, days off, the language, the clock, disabled. */
async function propsFollowed(drive) {
    const picker = await drive.mount('DatePicker', { time: true, defaultValue: '2026-05-06T14:30' });
    const at = (date) => picker.current().querySelector(day(date));
    assert.equal(said(picker.current()).replace(/\u202f/g, ' '), 'May 6, 2026, 2:30 PM');
    await picker.update({ time: true, defaultValue: '2026-05-06T14:30', locale: 'fr', minDate: '2026-05-06T12:00', maxDate: '2026-05-20', disabledDates: ['2026-05-08'] });
    assert.deepEqual([at('05-05').disabled, at('05-06').disabled, at('05-08').disabled, at('05-21').disabled], [true, false, true, true]);
    const hours = [...picker.current().querySelectorAll('[aria-label=Hour] > button')].filter((option) => !option.disabled).map((option) => option.textContent);
    assert.equal(hours[0], '12', 'the first hour of the first day');
    await picker.update({ time: true, defaultValue: '2026-05-06T14:30', disabled: true });
    assert.equal(picker.current().querySelector(DATE_FIELD).disabled, true);
    assert.equal(at('05-12').disabled, true);
    await picker.unmount();
}

/** Taken away open, what it listened to on the page goes with it. */
async function unmounted(drive, window) {
    const { document } = window;
    const listening = [];
    const { addEventListener: add, removeEventListener: remove } = document;
    document.addEventListener = function (type, listener, ...rest) {
        listening.push([type, listener]);
        return add.call(this, type, listener, ...rest);
    };
    document.removeEventListener = function (type, listener, ...rest) {
        const index = listening.findIndex((held) => held[0] === type && held[1] === listener);
        if (index >= 0) listening.splice(index, 1);
        return remove.call(this, type, listener, ...rest);
    };
    try {
        const picker = await drive.mount('DatePicker', { time: true });
        // React listens to the page on its own account from its first render on: the picker's is a click.
        const before = listening.filter(([type]) => type === 'click').length;
        assert.ok(before > 0, 'it listened to the page');
        await drive.play(picker.current(), [OPEN, pick('05-20')]);
        await picker.unmount();
        await drive.pause(300);
        assert.equal(listening.filter(([type]) => type === 'click').length, before - 1, 'its listener gone');
    } finally {
        Object.assign(document, { addEventListener: add, removeEventListener: remove });
    }
}

export const CHECKS = {
    'the form given its name': named,
    'the keys open it from the field': keysOpen,
    'one open at a time': oneOpen,
    'a time picked first lands on a day that can be picked': firstDayFree,
    "the app's class kept": classKept,
    "the app's value held, not sent back": valueHeld,
    'its own value held': ownValue,
    'a day and its time in words sent once': wordsSentOnce,
    'its events heard by the page': eventsHeard,
    'its props followed': propsFollowed,
    'taken away, its listener with it': unmounted,
};

/** In French: the field of a date and time, its words and its value. */
export const FRENCH_PICKER = { time: true, locale: 'fr', natural: true, defaultValue: '2026-05-06T09:05' };
export function checkFrenchPicker(host) {
    const [set, empty] = host.querySelectorAll(DATE_FIELD);
    assert.equal(set.value, '6 mai 2026, 09:05');
    assert.equal(empty.placeholder, fr.datePickerSelectDateTime);
    assert.ok(host.querySelector('[aria-label=Heure]'), 'the hours');
    assert.ok(host.querySelector('[aria-label=Minute]'), 'the minutes');
}
