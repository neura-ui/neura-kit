import assert from 'node:assert/strict';
import { TIME_ADD, timeField, timeOption, timeRemove } from './time-pickers.mjs';

/**
 * What the time picker does that a Blade state can't hold, the same for React and Vue: its
 * bounds and its untimed slots, the app's value held by what it holds, the selection brought into
 * view, the columns' event, and the end of it all. `drive` mounts a component by name with its
 * props (an app holding them), updates them, plays steps on it and unmounts it.
 */

const rows = (root) => root.querySelectorAll('[data-slot=time-picker-row]');
const hidden = (root) => [...root.querySelectorAll('input[type=hidden]')].map((input) => [input.name, input.value]);
const shown = (panel) => panel.style.display !== 'none';

/** A slot added and not timed yet is not sent when another is removed, nor posted. */
async function untimedSlot(drive) {
    const sets = [];
    const picker = await drive.mount('TimePicker', { multiple: true, name: 'alarms', defaultValue: ['08:00', '20:15'], onChange: (value) => sets.push(value) });
    await drive.play(picker.current(), [{ click: TIME_ADD }, { click: timeRemove(1) }]);
    assert.deepEqual(sets, [['20:15']], 'the untimed slot not sent');
    assert.deepEqual(hidden(picker.current()), [['alarms[]', '20:15']], 'nor posted');
    assert.equal(rows(picker.current()).length, 2, 'it is still there to be timed');
    await drive.play(picker.current(), [{ click: timeOption(2, 'start', 'hour', 3) }]);
    assert.deepEqual(sets.at(-1), ['20:15', '02:00'], 'once timed, it is sent');
    assert.deepEqual(hidden(picker.current()), [['alarms[]', '20:15'], ['alarms[]', '02:00']], 'and posted');
    await picker.unmount();
}

/** A range's start can't be picked past an end it has while it has no start. */
async function startStopsAtEnd(drive) {
    const sets = [];
    const picker = await drive.mount('TimePicker', { range: true, onChange: (value) => sets.push(value) });
    await drive.play(picker.current(), [{ click: timeField(1) }, { click: timeOption(1, 'end', 'hour', 11) }]);
    assert.deepEqual(sets.at(-1), { start: null, end: '10:00' });
    const at = (k) => picker.current().querySelector(timeOption(1, 'start', 'hour', k));
    assert.equal(at(11).disabled, false, 'ten is offered as a start');
    assert.equal(at(12).disabled, true, 'eleven is not');
    await drive.play(picker.current(), [{ click: timeOption(1, 'start', 'minute', 4) }]);
    assert.deepEqual(sets.at(-1), { start: '10:00', end: '10:00' }, 'a minute picked first at ten (the clock is held at 10) is kept at the end');
    // Once it has a start, moving it keeps the range's length, as in Blade.
    await drive.play(picker.current(), [{ click: timeOption(1, 'start', 'hour', 12) }]);
    assert.deepEqual(sets.at(-1), { start: '11:00', end: '11:00' });
    await picker.unmount();
}

/** The Add and Remove buttons say they are disabled only when they are. */
async function buttonsTold(drive) {
    const picker = await drive.mount('TimePicker', { multiple: true, defaultValue: ['08:00'] });
    assert.equal(picker.current().querySelector(TIME_ADD).getAttribute('aria-disabled'), 'false');
    assert.equal(picker.current().querySelector(timeRemove(1)).getAttribute('aria-disabled'), 'false');
    await picker.update({ multiple: true, defaultValue: ['08:00'], disabled: true });
    assert.equal(picker.current().querySelector(TIME_ADD).getAttribute('aria-disabled'), 'true');
    assert.equal(picker.current().querySelector(timeRemove(1)).getAttribute('aria-disabled'), 'true');
    await picker.unmount();
}

/** The app's class reaches the picker (the view drops it). */
async function classKept(drive) {
    const picker = await drive.mount('TimePicker', { className: 'max-w-xs' });
    assert.ok(picker.current().classList.contains('max-w-xs'));
    assert.ok(picker.current().classList.contains('w-full'));
    await picker.unmount();
}

/**
 * The app's value written anew in each render, holding the same times, is no change: a slot
 * just added stays, with its panel, the same element; a value that holds other times is one.
 */
async function sameValueKept(drive) {
    const props = { multiple: true, value: ['08:00', '20:15'], onChange: () => {} };
    const picker = await drive.mount('TimePicker', props);
    await drive.play(picker.current(), [{ click: TIME_ADD }]);
    const panel = picker.current().querySelector(`${'[data-slot=time-picker-row]:nth-of-type(3)'} [data-side]`);
    assert.ok(panel && shown(panel), 'the new slot open');
    await picker.update({ ...props, value: ['08:00', '20:15'], placeholder: 'Pick' });
    assert.equal(rows(picker.current()).length, 3, 'the new slot kept');
    assert.equal(picker.current().querySelector('[data-slot=time-picker-row]:nth-of-type(3) [data-side]'), panel, 'its panel the same element');
    assert.ok(shown(panel), 'and still open');
    await picker.update({ ...props, value: ['09:00'], placeholder: 'Pick' });
    assert.equal(rows(picker.current()).length, 1, 'other times: the rows built again');
    assert.equal(picker.current().querySelector(timeField(1)).value, '9:00 AM');
    await picker.unmount();
}

/** A column laid out: 100px high, its options 32px high, 4px apart, each at its place in the list of the moment. */
function layOut(root) {
    for (const column of root.querySelectorAll('[role=listbox]')) {
        Object.defineProperty(column, 'clientHeight', { value: 100, configurable: true });
        for (const option of column.children) {
            Object.defineProperty(option, 'offsetTop', { get: () => [...(option.parentNode?.children ?? [])].indexOf(option) * 36, configurable: true });
            Object.defineProperty(option, 'offsetHeight', { value: 32, configurable: true });
        }
    }
}

/** A time from outside centres each column's selection; a pick leaves the lists where they are. */
async function selectionRevealed(drive) {
    const columns = await drive.mount('TimePickerColumns', { value: '09:30', onChange: () => {}, hourCycle: 24 });
    const lists = () => [...columns.current().querySelectorAll('[role=listbox]')];
    layOut(columns.current());
    await columns.update({ value: '14:45', onChange: () => {}, hourCycle: 24 });
    layOut(columns.current());
    await drive.pause(20);
    // 14 is the 15th hour, 45 the 10th minute: offsetTop - (100 - 32) / 2.
    assert.deepEqual(lists().map((list) => list.scrollTop), [14 * 36 - 34, 9 * 36 - 34]);
    lists().forEach((list) => (list.scrollTop = 0));
    await drive.play(columns.current(), [{ click: timeOption(0, 'start', 'hour', 3) }]);
    await drive.pause(20);
    assert.deepEqual(lists().map((list) => list.scrollTop), [0, 0], 'a pick moves no list');
    await columns.unmount();
}

/** Another clock or language, once drawn: the lists, the field and the calendar's follow, the time is the same. */
async function clockChanged(drive) {
    const lists = (root) => [...root.querySelectorAll('[role=listbox]')].map((list) => list.querySelectorAll('[role=option], button').length);
    const said = (root) => root.querySelector('input:not([type=hidden])').value.replace(/\s/g, ' ');
    const heard = [];
    const columns = await drive.mount('TimePickerColumns', { defaultValue: '15:30', onChange: (time) => heard.push(time), hourCycle: 12 });
    assert.deepEqual(lists(columns.current()), [12, 12, 2]);
    layOut(columns.current());
    await columns.update({ defaultValue: '15:30', onChange: (time) => heard.push(time), hourCycle: 24 });
    layOut(columns.current());
    await drive.pause(20);
    assert.deepEqual(lists(columns.current()), [24, 12]);
    assert.equal(columns.current().querySelector('[role=listbox]').scrollTop, 15 * 36 - 34, 'the hour in view in its new list');
    await columns.update({ defaultValue: '15:30', onChange: (time) => heard.push(time), locale: 'en' });
    assert.deepEqual(lists(columns.current()), [12, 12, 2], "the language's own");
    await columns.update({ defaultValue: '15:30', onChange: (time) => heard.push(time), locale: 'fr' });
    assert.deepEqual(lists(columns.current()), [24, 12]);
    assert.deepEqual(heard, []);
    await columns.unmount();

    const picker = await drive.mount('TimePicker', { defaultValue: '15:30', hourCycle: 12 });
    assert.equal(said(picker.current()), '3:30 PM');
    await picker.update({ defaultValue: '15:30', hourCycle: 24 });
    assert.equal(said(picker.current()), '15:30');
    assert.deepEqual(lists(picker.current()), [24, 12]);
    await picker.update({ defaultValue: '15:30', locale: 'en' });
    assert.equal(said(picker.current()), '3:30 PM');
    await picker.unmount();

    const dates = await drive.mount('DatePicker', { time: true, defaultValue: '2026-05-13T15:30', hourCycle: 12 });
    assert.match(said(dates.current()), /3:30 PM/);
    await dates.update({ time: true, defaultValue: '2026-05-13T15:30', hourCycle: 24 });
    assert.match(said(dates.current()), /15:30/);
    await dates.unmount();
}

/** `time-selected` leaves the columns alone, with every pick (onSelect too; onChange with a change); not the picker's. */
async function selectedEvent(drive, window) {
    const heard = [];
    const listen = (event) => heard.push(event.detail.time);
    window.document.addEventListener('time-selected', listen);
    const selected = [];
    const changed = [];
    const columns = await drive.mount('TimePickerColumns', { defaultValue: '09:30', onSelect: (time) => selected.push(time), onChange: (time) => changed.push(time) });
    await drive.play(columns.current(), [{ click: timeOption(0, 'start', 'minute', 7) }, { click: timeOption(0, 'start', 'minute', 7) }, { click: timeOption(0, 'start', 'minute', 8) }]);
    assert.deepEqual(heard, ['09:30', '09:30', '09:35'], 'the same time again too');
    assert.deepEqual(selected, ['09:30', '09:30', '09:35'], 'onSelect with each pick');
    assert.deepEqual(changed, ['09:35'], 'onChange with a change only');
    await columns.unmount();
    heard.length = 0;
    const picker = await drive.mount('TimePicker', {});
    await drive.play(picker.current(), [{ click: timeField(1) }, { click: timeOption(1, 'start', 'hour', 3) }]);
    assert.deepEqual(heard, [], "the picker's stays in");
    await picker.unmount();
    window.document.removeEventListener('time-selected', listen);
}

/**
 * Taken away while open, a pick's reveal pending: what it listened to on the page and its
 * ResizeObservers go with it, and nothing runs after.
 */
async function unmounted(drive, window) {
    const targets = [window.document, window];
    const listening = new Map();
    const key = (target, type, listener, options) => [target === window ? 'window' : 'document', type, listener, typeof options === 'boolean' ? options : !!options?.capture];
    const originals = targets.map((target) => [target, target.addEventListener, target.removeEventListener]);
    for (const [target, add, remove] of originals) {
        target.addEventListener = function (type, listener, options) {
            const k = key(target, type, listener, options);
            listening.set(k.join('|') + listening.size, k);
            return add.call(this, type, listener, options);
        };
        target.removeEventListener = function (type, listener, options) {
            const k = key(target, type, listener, options);
            for (const [id, held] of listening) if (held.every((part, i) => part === k[i])) listening.delete(id);
            return remove.call(this, type, listener, options);
        };
    }
    // The page's ResizeObserver, wherever the engine finds it (the global or the window's).
    let observers = 0;
    const hosts = [...new Set([globalThis, window])].filter((scope) => typeof scope.ResizeObserver === 'function').map((scope) => [scope, scope.ResizeObserver]);
    for (const [scope, Observer] of hosts) {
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
        const picker = await drive.mount('TimePicker', { range: true, defaultValue: { start: '09:00', end: '10:00' } });
        await drive.play(picker.current(), [{ click: timeField(1) }, { click: timeOption(1, 'start', 'hour', 11) }]);
        assert.ok(listening.size > 0, 'it listened to the page while open');
        assert.ok(observers > 0, 'and watched its lists');
        await picker.unmount();
        await drive.pause(50);
        assert.deepEqual([...listening.values()].map(([target, type]) => `${target} ${type}`), [], 'its listeners gone');
        assert.equal(observers, 0, 'its ResizeObservers gone');
    } finally {
        for (const [target, add, remove] of originals) Object.assign(target, { addEventListener: add, removeEventListener: remove });
        for (const [scope, Observer] of hosts) scope.ResizeObserver = Observer;
    }
}

/** The app's own order, or its own rounding, of what was picked: the row stays, open. */
async function rowKept(drive) {
    let told = ['08:00', '09:30'];
    const props = { multiple: true, name: 'alarms', onChange: (value) => (told = value) };
    const picker = await drive.mount('TimePicker', { ...props, value: told });
    const open = () => [...picker.current().querySelectorAll('[data-slot=time-picker-row]')].map((row) => !!row.querySelector('[data-side]') && shown(row.querySelector('[data-side]')));
    await drive.play(picker.current(), [{ click: timeField(1) }, { click: timeOption(1, 'start', 'hour', 11) }]);
    assert.deepEqual([told, open()], [['10:00', '09:30'], [true, false]]);
    await picker.update({ ...props, value: ['09:30', '10:00'] });
    assert.deepEqual([hidden(picker.current()).map(([, value]) => value), open()], [['09:30', '10:00'], [false, true]], 'in order: the one being picked is now the second');
    await picker.update({ ...props, value: ['09:30', '10:05'] });
    assert.deepEqual([hidden(picker.current()).map(([, value]) => value), open()], [['09:30', '10:05'], [false, true]], 'rounded: it is still that one');
    await picker.unmount();
}

export const CHECKS = {
    "the app's order of what is picked": rowKept,
    'an untimed slot is not sent': untimedSlot,
    "a range's start stops at its end": startStopsAtEnd,
    'Add and Remove told disabled only when they are': buttonsTold,
    "the app's class kept": classKept,
    'the same value written anew is no change': sameValueKept,
    'the selection brought into view': selectionRevealed,
    'another clock, another language': clockChanged,
    'time-selected': selectedEvent,
    'taken away, its listeners with it': unmounted,
};
