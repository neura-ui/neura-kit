import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bladeRoot, byName, compare } from './markup.mjs';
import { freeze } from './live.mjs';
import { datePickerFixes } from './described.mjs';
import { CALENDAR_FIELD, CALENDAR_NEXT, calendarDay, calendarFocus, outsideDay } from './calendars.mjs';

/**
 * The date picker's states: tests/fixtures/date-picker-{days,times}.json, from
 * tests/js/parity/date-picker-{days,times}.test.ts (its cases in tests/fixtures/markup.json,
 * run by Alpine), played and checked here by packages/{react,vue}/test/date-picker-{days,times}.test.mjs.
 * Today is held on Wednesday 13 May 2026, at 10 (calendars.mjs freezeDay()).
 */

export const datePickerStates = (part) => JSON.parse(readFileSync(new URL(`../../../tests/fixtures/date-picker-${part}.json`, import.meta.url), 'utf8'));

export const DATE_FIELD = 'input[data-control-id=input]';
export const DATE_PANEL = '[data-side]';
/** The k-th option (from 1) of the hours, the minutes or AM / PM. */
export const dateHour = (k) => `[aria-label=Hour] > button:nth-of-type(${k})`;
export const dateMinute = (k) => `[aria-label=Minute] > button:nth-of-type(${k})`;
export const datePeriod = (k) => `[aria-label="AM or PM"] > button:nth-of-type(${k})`;

const day = (date) => calendarDay(`2026-${date}`);
const OPEN = { click: DATE_FIELD };
const SHUT = { wait: 250 };
const OUTSIDE = { outside: true };
const NEXT = { click: CALENDAR_NEXT };
const pick = (date) => ({ click: day(date) });
/** Reached with the keys, or pressed with the mouse in a browser: the day has the focus. */
const press = (date) => [{ focus: day(date) }, pick(date)];
const key = (name, on = 'focused') => ({ key: name, on });
const write = (text) => [{ focus: CALENDAR_FIELD }, { type: text, on: CALENDAR_FIELD }];
const ENTER = key('Enter', CALENDAR_FIELD);
const FIELD = { focusFix: 'field' };
const REDRAWN = { redrawn: true };

/**
 * [name, case, steps, extra]: `model`, the app's value (x-model or wire:model); `focusFix`, where
 * the packages put the focus when a pick or Escape shuts the panel it was in (the field), which
 * Blade leaves on what it hides (in a browser, on the page); `setsFix` and `valueFix`, what the
 * app was sent and holds, where Blade sends it its own value back; `redrawn`, the columns drawn
 * again before they are recorded, where the view leaves them stale (`stale`, what they showed).
 */
const DAYS = [
    ...['default', 'a name, a day', 'a date and time', 'a range, a name', 'an empty range, French', 'several, a name', 'disabled', 'its attributes'].map((name) => [`${name}: at rest`, `date picker: ${name}`, []]),
    ['opened', 'date picker: default', [OPEN]],
    ['the field clicked again', 'date picker: default', [OPEN, OPEN, SHUT]],
    ['clicked outside', 'date picker: default', [OPEN, OUTSIDE, SHUT]],
    ['Escape in the field', 'date picker: default', [{ focus: DATE_FIELD }, OPEN, key('Escape'), SHUT]],
    ['Escape on a day', 'date picker: default', [OPEN, { focus: day('05-20') }, key('Escape'), SHUT], FIELD],
    ['Escape, shut', 'date picker: default', [{ focus: DATE_FIELD }, key('Escape'), SHUT]],
    ['a day picked', 'date picker: default', [OPEN, ...press('05-20'), SHUT], FIELD],
    ['a day picked, the panel going', 'date picker: a name, a day', [OPEN, pick('05-20')]],
    ['a day of the month after picked', 'date picker: default', [OPEN, { focus: outsideDay('2026-06-03') }, { click: outsideDay('2026-06-03') }, SHUT], FIELD],
    ['the same day picked', 'date picker: a name, a day', [OPEN, pick('05-06'), SHUT]],
    ['a day picked, opened again', 'date picker: default', [OPEN, pick('05-20'), SHUT, OPEN]],
    ['the month after, shut and opened again', 'date picker: a name, a day', [OPEN, NEXT, OUTSIDE, SHUT, OPEN]],
    ['bounds, a day off: opened', 'date picker: bounds, a day off', [OPEN, pick('05-14'), pick('05-08')]],
    ['disabled: the field clicked', 'date picker: disabled', [OPEN]],
    ['a range: opened', 'date picker: a range, a name', [OPEN]],
    ['a range: started', 'date picker: a range, a name', [OPEN, ...press('05-14')]],
    ['a range: started, shut', 'date picker: a range, a name', [OPEN, pick('05-14'), OUTSIDE, SHUT]],
    ['a range: started, ended', 'date picker: a range, a name', [OPEN, pick('05-14'), pick('05-11')]],
    ['a range: words', 'date picker: an empty range, French', [OPEN, ...write('du 18 au 22 mai')]],
    ['a range: words applied', 'date picker: an empty range, French', [OPEN, ...write('du 3 au 7 juin'), ENTER]],
    ['several: one more', 'date picker: several, a name', [OPEN, pick('05-21')]],
    ['several: none left', 'date picker: several, a name', [OPEN, pick('05-04'), pick('05-12'), OUTSIDE, SHUT]],
    ['words applied', 'date picker: plain words, their hint', [OPEN, ...write('next friday'), ENTER, SHUT], FIELD],
    ['words not understood, Enter', 'date picker: plain words, their hint', [OPEN, ...write('blue cheese'), ENTER, SHUT]],
    ['words, Escape', 'date picker: plain words, their hint', [OPEN, ...write('tomorrow'), key('Escape'), SHUT]],
    ['words, Escape twice', 'date picker: plain words, their hint', [OPEN, ...write('tomorrow'), key('Escape'), key('Escape'), SHUT], FIELD],
    ['x-model: nothing', 'date picker: x-model', [], { model: '' }],
    ['x-model: null, picked', 'date picker: x-model', [OPEN, pick('05-20'), SHUT], { model: null, setsFix: ['2026-05-20'] }],
    ['x-model: a day, picked', 'date picker: x-model', [OPEN, pick('05-20'), SHUT], { model: '2026-05-02' }],
    ['x-model: the same day picked', 'date picker: x-model', [OPEN, pick('05-02'), SHUT], { model: '2026-05-02' }],
    ['x-model: a date and time', 'date picker: x-model', [], { model: '2026-05-02T08:00:00Z', setsFix: [], valueFix: '2026-05-02T08:00:00Z' }],
    ['x-model: a date in words', 'date picker: x-model', [], { model: 'June 3, 2026' }],
    ['x-model: not a date', 'date picker: x-model', [], { model: 'someday' }],
    ['x-model: the app changes it, open', 'date picker: x-model', [OPEN, { sync: { value: '2026-07-09' } }], { model: '2026-05-02' }],
    ['x-model: the app empties it', 'date picker: x-model', [{ sync: { value: '' } }], { model: '2026-05-02' }],
    ['wire: picked', 'date picker: wire:model', [OPEN, pick('05-20'), SHUT], { model: '2026-05-02' }],
    ['range x-model: nothing, started, ended', 'date picker: a range, x-model', [OPEN, pick('05-14'), pick('05-20')], { model: { start: null, end: null } }],
    ['range x-model: the app moves it', 'date picker: a range, x-model', [{ sync: { value: { start: '2026-06-04', end: '2026-06-18' } } }], { model: { start: '2026-06-02', end: '2026-06-12' } }],
    ['several wire: one less', 'date picker: several, wire:model', [OPEN, pick('05-04')], { model: ['2026-05-04', '2026-05-12'] }],
];

const TIMES = [
    ...['a time', 'a time, a name', 'a time, a day only', 'a time, a database value', 'a time, French', 'a time, disabled', 'a time does not go with a range'].map((name) => [`${name}: at rest`, `date picker: ${name}`, []]),
    ['a time: opened', 'date picker: a time', [OPEN]],
    ['a time: a day first', 'date picker: a time', [OPEN, ...press('05-20')]],
    ['a time: an hour first', 'date picker: a time', [OPEN, { click: dateHour(4) }]],
    ['a time: a minute first', 'date picker: a time', [OPEN, { click: dateMinute(4) }]],
    ['a time: PM first', 'date picker: a time', [OPEN, { click: datePeriod(2) }]],
    ['a time: a day, then an hour', 'date picker: a time', [OPEN, pick('05-20'), { click: dateHour(4) }]],
    ['a time: clicked outside', 'date picker: a time', [OPEN, pick('05-20'), OUTSIDE, SHUT]],
    ['a time: Escape on an hour', 'date picker: a time, a name', [OPEN, { focus: dateHour(3) }, key('Escape'), SHUT], FIELD],
    ['a time: the hours with the keys', 'date picker: a time, a name', [OPEN, { focus: dateHour(3) }, key('ArrowDown'), key('ArrowDown')]],
    ['a time: another day keeps it', 'date picker: a time, a name', [OPEN, pick('05-20')]],
    ['a time: the same day again', 'date picker: a time, a name', [OPEN, pick('05-06')]],
    ['a time, a day only: the same day', 'date picker: a time, a day only', [OPEN, pick('05-06')]],
    ['a time, a day only: an hour', 'date picker: a time, a day only', [OPEN, { click: dateHour(9) }]],
    ['a time, a database value: another day', 'date picker: a time, a database value', [OPEN, pick('05-07')]],
    ['a time, French: opened, a minute', 'date picker: a time, French', [OPEN, { click: dateMinute(7) }]],
    ['bounds, a default: opened', 'date picker: a time, bounds, a default', [OPEN]],
    ['bounds, a default: a day', 'date picker: a time, bounds, a default', [OPEN, pick('05-20')], REDRAWN],
    ['bounds, a default: the first day', 'date picker: a time, bounds, a default', [OPEN, pick('05-15')], REDRAWN],
    ['bounds, a default: the last day, its last hour', 'date picker: a time, bounds, a default', [OPEN, pick('05-20'), { click: dateHour(23) }, pick('05-29')], REDRAWN],
    ['bounds, a default: an hour first', 'date picker: a time, bounds, a default', [OPEN, { click: dateHour(9) }], REDRAWN],
    ['a time, disabled: the field clicked', 'date picker: a time, disabled', [OPEN]],
    ['a time with a range: a day', 'date picker: a time does not go with a range', [OPEN, pick('05-20')]],
    ['time x-model: nothing', 'date picker: a time, x-model', [], { model: null }],
    ['time x-model: a day and a time in words', 'date picker: a time, x-model', [OPEN, ...write('tomorrow at 3pm'), ENTER, SHUT], { model: '' }],
    ['time x-model: a day in words', 'date picker: a time, x-model', [OPEN, ...write('tomorrow'), ENTER, SHUT], { model: '2026-05-06T14:30' }],
    ['time x-model: a day only, not rewritten', 'date picker: a time, x-model', [], { model: '2026-05-06' }],
    ['time x-model: a day, then a time', 'date picker: a time, x-model', [OPEN, pick('05-20'), { click: dateHour(4) }], { model: '' }],
    ['time wire: the app changes it, open', 'date picker: a time, wire:model', [OPEN, { sync: { value: '2026-07-09T08:15' } }], { model: '2026-05-06T14:30' }],
    ['time wire: the app empties it', 'date picker: a time, wire:model', [{ sync: { value: '' } }], { model: '2026-05-06T14:30' }],
    ['time wire: the same time again', 'date picker: a time, wire:model', [OPEN, { click: dateHour(3) }], { model: '2026-05-06T14:30' }],
];

const states = (list) => list.map(([name, kase, steps, extra = {}]) => ({ name: `date picker: ${name}`, case: kase, steps, ...extra }));
/** A day, several or a range; a day and its time. */
export const DATE_PICKERS = { days: states(DAYS), times: states(TIMES) };

/** What the time columns show: the time over them, and the hour and the minute picked out. */
export function timeColumnsShown(root) {
    const text = (el) => el?.textContent.trim() ?? null;

    return {
        shown: text(root.querySelector('[data-slot=time-columns] span.tabular-nums')),
        hour: text(root.querySelector('[aria-label=Hour] [aria-selected=true]')),
        minute: text(root.querySelector('[aria-label=Minute] [aria-selected=true]')),
    };
}

/** Where the focus is: the field, an hour, a day, or what the calendar names. */
export function datePickerFocus(root) {
    const active = root.ownerDocument.activeElement;
    if (!active || active === root.ownerDocument.body || !root.contains(active)) return null;
    if (active.matches(DATE_FIELD)) return 'field';
    if (active.getAttribute('role') === 'option') return `option ${active.parentElement.getAttribute('aria-label')} ${active.textContent.trim()}`;

    return calendarFocus(root);
}

/** The props of a state's case that its fixes look at (x-model and wire:model cases by their tag). */
export function datePickerProps(name) {
    const entry = byName[name];
    if (entry.component) return entry.props;
    return Object.fromEntries(['time', 'range', 'multiple', 'natural'].filter((flag) => new RegExp(` ${flag} `).test(entry.blade)).map((flag) => [flag, true]));
}

/** The tag cases' props: what their tag gives. */
export const DATE_PICKER_TAGS = Object.fromEntries(['x-model', 'wire:model', 'a range, x-model', 'several, wire:model', 'a time, x-model', 'a time, wire:model'].map((name) => [`date picker: ${name}`, datePickerProps(`date picker: ${name}`)]));

/** One state of the date picker, against Blade's. */
export function checkDatePickerState(state, mine, caught) {
    compare(bladeRoot(state.html), freeze(mine), { live: true, ...datePickerFixes(datePickerProps(state.case)) });
    assert.equal(caught.focus, state.focusFix ?? state.focus, 'the focus');
    assert.deepEqual(caught.events, state.events, 'the events sent');
    if (state.sets) assert.deepEqual(caught.sets, state.setsFix ?? state.sets, 'what the app was sent');
    if ('value' in state) assert.deepEqual(caught.value, state.valueFix ?? state.value, "the app's value");
}
