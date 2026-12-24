import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bladeRoot, compare } from './markup.mjs';
import { freeze } from './live.mjs';
import { saysDisabled } from './described.mjs';

/**
 * The calendar's states: tests/fixtures/calendar-{days,ranges,words}.json, from
 * tests/js/parity/calendar-{days,ranges,words}.test.ts (its cases in
 * tests/fixtures/markup.json, run by Alpine), played and checked here by
 * packages/{react,vue}/test/calendar-{days,ranges,words}.test.mjs. Three parts, so the three
 * run side by side.
 */

export const calendarStates = (part) => JSON.parse(readFileSync(new URL(`../../../tests/fixtures/calendar-${part}.json`, import.meta.url), 'utf8'));

/** Today, wherever the calendar asks for it: Wednesday 13 May 2026, at 10. */
export const FROZEN_DAY = '2026-05-13';

/**
 * A clock held on FROZEN_DAY for `new Date()` with no argument; a date made from parts is left
 * as it is. The same in the recorder, both replays and the server's checks.
 */
export function freezeDay(scope = globalThis) {
    const Real = scope.Date;
    if (Real.frozenDay !== undefined) return;
    class Held extends Real {
        constructor(...args) {
            if (args.length) super(...args);
            else super(2026, 4, 13, 10);
        }
    }
    Object.defineProperty(Held, 'frozenDay', { value: FROZEN_DAY });
    scope.Date = Held;
}

/** The reader asks for less motion, or no longer: window.matchMedia answers it. */
export function reduceMotion(window, reduced) {
    window.matchMedia = (query) => ({ matches: reduced && query.includes('prefers-reduced-motion: reduce'), media: query, addEventListener() {}, removeEventListener() {} });
}

/** A cell, and the row it is in with its margin, as the page lays them out. */
const CELL = 36;
const ROW = 40;

/**
 * The days laid out as a browser does (stubMotion's page puts every one at 0, 0): seven to a
 * row, each month's days a box of their own. Hidden, they have no size, as in a page.
 */
export function layDays(window) {
    const proto = window.HTMLElement.prototype;
    const rectOf = window.Element.prototype.getBoundingClientRect;
    const width = Object.getOwnPropertyDescriptor(proto, 'offsetWidth');
    const isDays = (el) => el.classList?.contains('nk-cal-days');
    const box = (x, y, w, h) => ({ x, y, left: x, top: y, width: w, height: h, right: x + w, bottom: y + h, toJSON() {} });
    window.Element.prototype.getBoundingClientRect = function () {
        const drawn = rectOf.call(this);
        if (!drawn.width) return drawn;
        if (isDays(this)) return box(0, 0, 7 * CELL, 6 * ROW);
        if (this.tagName !== 'BUTTON' || !this.hasAttribute('data-date')) return drawn;
        const cell = this.parentElement;
        const row = cell.parentElement;
        const rows = [...row.parentElement.children].filter((el) => el.getAttribute('role') === 'row');
        const cells = [...row.children].filter((el) => el.getAttribute('role') === 'gridcell');

        return box(cells.indexOf(cell) * CELL, rows.indexOf(row) * ROW + ROW - CELL, CELL, CELL);
    };
    Object.defineProperty(proto, 'offsetWidth', { configurable: true, get() { return isDays(this) ? this.getBoundingClientRect().width : width.get.call(this); } });
    Object.defineProperty(proto, 'offsetHeight', { configurable: true, get() { return isDays(this) ? this.getBoundingClientRect().height : 0; } });
}

/** A day of the month shown, or one of its neighbours' it draws too. */
export const calendarDay = (date) => `[data-date="${date}"]:not([data-outside])`;
export const outsideDay = (date) => `[data-date="${date}"][data-outside]`;
export const CALENDAR_PREVIOUS = '[aria-label="Previous month"]';
export const CALENDAR_NEXT = '[aria-label="Next month"]';
export const CALENDAR_FIELD = '[data-slot=calendar-natural] input';
/** The months' own box: after the skeleton, which has the same class. */
const MONTHS = '.pointer-events-none[aria-hidden=true] ~ div .gap-4';
const DAYS = '.nk-cal-days';

const day = (date) => calendarDay(`2026-${date}`);
const pick = (date) => ({ click: day(date) });
const press = (selector) => [{ down: selector }, { up: selector }];
const key = (name, on = 'focused') => ({ key: name, on });
const from = (date, ...keys) => [{ focus: day(date) }, ...keys.map((name) => key(name))];
const hover = (date) => ({ mouseenter: day(date) });
/** The pointer over the days, in their box: by column and row (from 0), or at a point. */
const at = (column, row, more = {}) => ({ move: DAYS, x: column * CELL + 18, y: row * ROW + 22, ...more });
const PREVIOUS = { click: CALENDAR_PREVIOUS };
const NEXT = { click: CALENDAR_NEXT };
const preset = (n) => ({ click: `${MONTHS.replace(' .gap-4', '')} button.whitespace-nowrap.text-start:nth-of-type(${n})` });
const TODAY = { click: `${MONTHS.replace(' .gap-4', '')} button.flex-1:nth-of-type(1)` };
const RESET = { click: `${MONTHS.replace(' .gap-4', '')} button.flex-1:nth-of-type(2)` };
const write = (text) => ({ type: text, on: CALENDAR_FIELD });
const APPLY = { click: '[data-slot=calendar-natural] button' };
/** Every glide and fade at its end. */
const DONE = { finish: 'motion' };

const REST = [
    'default', 'a name, a day', 'a date and time', 'a range, a name', 'an empty range', 'several, a name', 'bounds', 'bounds in the past', 'days off', 'two months, a range',
    'more months than it takes', 'menus', 'menus, bounds', 'menus need one month', 'Monday first, French', 'no outside days', 'Today and Reset', 'Today and Reset, a range', 'presets',
    'presets, a range', 'presets, several', 'day labels, events', 'disabled', 'plain words', 'plain words, several, French', 'plain words and a time', 'its attributes', 'a footer, an aside',
];

/**
 * [name, case, steps, extra]: `model`, the app's value (x-model or wire:model); `reduced`,
 * less motion asked for; `setsFix` and
 * `valueFix`, what the app was sent and holds, where Blade sends it its own value back.
 */
const DAY_STATES = [
    ...REST.map((name) => [`${name}: at rest`, `calendar: ${name}`, []]),
    ['today out of bounds: at rest', 'calendar: today out of bounds', []],
    ['today out of bounds: Today', 'calendar: today out of bounds', [NEXT, TODAY]],
    ['a day picked', 'calendar: default', [pick('05-20')]],
    ['a day picked, the disc in', 'calendar: default', [pick('05-20'), DONE]],
    ['a day picked, then another: the disc glides', 'calendar: default', [pick('05-20'), DONE, pick('05-05')]],
    ['a day picked, then another at once', 'calendar: default', [pick('05-20'), pick('05-05')]],
    ['the glide at its end', 'calendar: a name, a day', [DONE, pick('05-29'), DONE]],
    ['the same day picked again', 'calendar: a name, a day', [DONE, pick('05-06')]],
    ['today picked', 'calendar: default', [pick('05-13')]],
    ['a day of the month before', 'calendar: default', [{ click: outsideDay('2026-04-28') }]],
    ['a day of the month after, with the mouse', 'calendar: default', press(outsideDay('2026-06-03'))],
    ['a day out of the bounds', 'calendar: bounds', [pick('05-08')]],
    ['a day off', 'calendar: days off', [pick('05-14'), pick('05-16')]],
    ['the month before', 'calendar: a name, a day', [DONE, PREVIOUS]],
    ['the month before and back', 'calendar: a name, a day', [DONE, PREVIOUS, NEXT]],
    ['three months on', 'calendar: default', [NEXT, NEXT, NEXT]],
    ['past the year', 'calendar: a date and time', [PREVIOUS, PREVIOUS, PREVIOUS, PREVIOUS]],
    ['bounds: the month before', 'calendar: bounds', [PREVIOUS]],
    ['bounds: past the last month', 'calendar: bounds', [NEXT, NEXT]],
    ['the keys: right', 'calendar: default', from('05-13', 'ArrowRight')],
    ['the keys: left', 'calendar: default', from('05-13', 'ArrowLeft', 'ArrowLeft')],
    ['the keys: up and down', 'calendar: default', from('05-13', 'ArrowUp', 'ArrowDown', 'ArrowDown')],
    ['the keys: the ends of the week', 'calendar: default', from('05-13', 'Home')],
    ['the keys: the end of the week, Monday first', 'calendar: Monday first, French', from('05-06', 'End')],
    ['the keys: into the month before', 'calendar: default', from('05-13', 'ArrowUp', 'ArrowUp')],
    ['the keys: into the month after', 'calendar: a name, a day', from('05-31', 'ArrowRight')],
    ['the keys: a month back', 'calendar: a name, a day', from('05-13', 'PageUp')],
    ['the keys: a month on', 'calendar: default', from('05-13', 'PageDown')],
    ['the keys: past a day off', 'calendar: days off', from('05-13', 'ArrowRight')],
    ['the keys: past a weekend off', 'calendar: days off', from('05-15', 'ArrowRight')],
    ['the keys: a week on, past a day off', 'calendar: days off', from('05-18', 'ArrowDown')],
    ['the keys: the ends of a week, days off', 'calendar: days off', from('05-13', 'Home', 'End')],
    ['the keys: no further than the bounds', 'calendar: bounds', from('05-11', 'ArrowLeft', 'ArrowUp', 'PageUp')],
    ['the keys: a month on, to the last day', 'calendar: bounds', from('05-20', 'PageDown', 'PageDown')],
    ['the keys: a month back from the 31st', 'calendar: default', from('05-31', 'PageUp')],
    ['the keys: a month on from the 31st', 'calendar: default', from('05-31', 'PageDown')],
    ['the keys: one that does nothing', 'calendar: default', from('05-13', 'a')],
    ['the keys, on a button', 'calendar: default', [{ focus: CALENDAR_NEXT }, key('ArrowRight')]],
    ['the keys, then a pick', 'calendar: default', [...from('05-13', 'ArrowRight'), pick('05-14')]],
    ['the pointer over a day', 'calendar: default', [at(3, 1)]],
    ['the pointer between two days', 'calendar: default', [{ move: DAYS, x: 300, y: 41 }]],
    ['the pointer from day to day', 'calendar: default', [at(3, 1), DONE, at(4, 2)]],
    ['the pointer from day to day, at its end', 'calendar: default', [at(3, 1), DONE, at(4, 2), DONE]],
    ['the pointer near a day it can’t take', 'calendar: days off', [at(4, 2)]],
    ['the pointer, days hidden', 'calendar: no outside days', [at(0, 0)]],
    ['a finger', 'calendar: default', [at(3, 1, { pointer: 'touch' })]],
    ['the pointer gone', 'calendar: default', [at(3, 1), DONE, { leave: DAYS }]],
    ['the pointer gone, faded', 'calendar: default', [at(3, 1), DONE, { leave: DAYS }, DONE]],
    ['the pointer gone, the focus on a day', 'calendar: default', [at(3, 1), { focus: day('05-20') }, { leave: DAYS }]],
    ['pressed', 'calendar: default', [{ press: day('05-20') }]],
    ['pressed, let go', 'calendar: default', [{ press: day('05-20') }, { pointerup: day('05-20') }]],
    ['pressed, taken away', 'calendar: default', [{ press: day('05-20') }, { pointercancel: day('05-20') }]],
    ['pressed, then on to another', 'calendar: default', [{ press: day('05-20') }, at(1, 1)]],
    ['pressed with the other button', 'calendar: default', [{ press: day('05-20'), button: 2 }]],
    ['pressed and picked', 'calendar: default', [at(3, 3), ...press(day('05-20'))]],
    ['less motion: a day picked', 'calendar: default', [pick('05-20')], { reduced: true }],
    ['less motion: a day picked, then another', 'calendar: a name, a day', [pick('05-20')], { reduced: true }],
    ['less motion: the pointer from day to day', 'calendar: default', [at(3, 1), at(4, 2)], { reduced: true }],
    ['less motion: the pointer gone', 'calendar: default', [at(3, 1), { leave: DAYS }], { reduced: true }],
    ['less motion: one of several less', 'calendar: several, a name', [pick('05-12')], { reduced: true }],
    ['less motion: the month before and back', 'calendar: a name, a day', [PREVIOUS, NEXT], { reduced: true }],
];

const RANGE_STATES = [
    ['a range: started', 'calendar: an empty range', [pick('05-12')]],
    ['a range: the pointer after its start', 'calendar: an empty range', [pick('05-12'), hover('05-20')]],
    ['a range: the pointer before its start', 'calendar: an empty range', [pick('05-12'), hover('05-08')]],
    ['a range: the pointer on its start', 'calendar: an empty range', [pick('05-12'), hover('05-20'), hover('05-12')]],
    ['a range: the pointer gone', 'calendar: an empty range', [pick('05-12'), hover('05-20'), { mouseleave: MONTHS }]],
    ['a range: ended', 'calendar: an empty range', [pick('05-12'), DONE, hover('05-26'), pick('05-26')]],
    ['a range: ended before its start', 'calendar: an empty range', [pick('05-12'), DONE, hover('05-02'), pick('05-02')]],
    ['a range: one day', 'calendar: an empty range', [pick('05-12'), pick('05-12')]],
    ['a range: started again', 'calendar: a range, a name', [DONE, pick('05-14')]],
    ['a range: started again, the pointer on', 'calendar: a range, a name', [DONE, pick('05-14'), hover('05-15')]],
    ['a range: the month after', 'calendar: a range, a name', [DONE, NEXT]],
    ['several: one more', 'calendar: several, a name', [DONE, pick('05-21')]],
    ['several: one less', 'calendar: several, a name', [DONE, pick('05-12')]],
    ['several: one less, faded, and back', 'calendar: several, a name', [DONE, pick('05-12'), DONE, pick('05-12')]],
    ['several: one of the month after', 'calendar: several, a name', [DONE, { click: outsideDay('2026-06-02') }]],
    ['two months: the next', 'calendar: two months, a range', [DONE, NEXT]],
    ['two months: the one before', 'calendar: two months, a range', [DONE, PREVIOUS]],
    ['two months: a range over both', 'calendar: two months, a range', [DONE, pick('05-28'), hover('06-03'), pick('06-03')]],
    ['two months: a day drawn in both', 'calendar: two months, a range', [DONE, { click: outsideDay('2026-06-02') }]],
    ['two months: a day after both', 'calendar: two months, a range', [DONE, { click: outsideDay('2026-07-04') }]],
    ['two months: the keys, to the second', 'calendar: two months, a range', from('05-31', 'ArrowRight')],
    ['two months: the keys, past the second', 'calendar: two months, a range', from('06-30', 'ArrowRight')],
    ['menus: another month', 'calendar: menus', [{ choose: 8, on: '[aria-label=Month]' }]],
    ['menus: another month, from its menu', 'calendar: menus', [{ focus: '[aria-label=Month]' }, { choose: 8, on: '[aria-label=Month]' }]],
    ['menus: another year, from its menu', 'calendar: menus', [{ focus: '[aria-label=Year]' }, { choose: 2029, on: '[aria-label=Year]' }]],
    ['menus: a year that starts later', 'calendar: menus, bounds', [{ choose: 2025, on: '[aria-label=Year]' }]],
    ['menus: the month before', 'calendar: menus', [PREVIOUS]],
    ['presets: one', 'calendar: presets', [preset(1)]],
    ['presets: one of another month', 'calendar: presets', [preset(1), DONE, preset(2)]],
    ['presets: the same twice', 'calendar: presets', [preset(1), DONE, preset(1)]],
    ['presets: a range', 'calendar: presets, a range', [preset(1)]],
    ['presets: a month', 'calendar: presets, a range', [preset(2)]],
    ['presets: a start', 'calendar: presets, a range', [preset(3), hover('06-04')]],
    ['presets: a range of one day', 'calendar: presets, a range', [preset(4)]],
    ['presets: several', 'calendar: presets, several', [preset(1), DONE, preset(2)]],
    ['Today', 'calendar: Today and Reset', [DONE, TODAY]],
    ['Today, already there', 'calendar: Today and Reset', [TODAY, DONE, TODAY]],
    ['Today, a range', 'calendar: Today and Reset, a range', [DONE, TODAY]],
    ['Today, several', 'calendar: Today and Reset, several', [DONE, TODAY]],
    ['Reset', 'calendar: Today and Reset', [DONE, RESET]],
    ['Reset, faded', 'calendar: Today and Reset', [DONE, RESET, DONE]],
    ['Reset, a range', 'calendar: Today and Reset, a range', [DONE, RESET]],
    ['Reset, several', 'calendar: Today and Reset, several', [DONE, RESET]],
    ['Reset, nothing picked', 'calendar: Today and Reset, several', [RESET, DONE, RESET]],
    ['events: a day with some', 'calendar: day labels, events', [DONE, pick('05-08')]],
    ['disabled: everything pressed', 'calendar: disabled', [pick('05-20'), PREVIOUS, preset(1), TODAY, RESET]],
];

const WORD_STATES = [
    ['plain words: a day', 'calendar: plain words', [write('tomorrow')]],
    ['plain words: a day of another month', 'calendar: plain words', [write('june 12')]],
    ['plain words: applied with Enter', 'calendar: plain words', [write('june 12'), key('Enter', CALENDAR_FIELD)]],
    ['plain words: applied with its button', 'calendar: plain words', [write('next friday'), APPLY]],
    ['plain words: not understood', 'calendar: plain words', [write('blue cheese')]],
    ['plain words: not understood, Enter', 'calendar: plain words', [write('blue cheese'), key('Enter', CALENDAR_FIELD)]],
    ['plain words: spaces', 'calendar: plain words', [write('  ')]],
    ['plain words: Escape', 'calendar: plain words', [write('tomorrow'), key('Escape', CALENDAR_FIELD)]],
    ['plain words: Escape on nothing', 'calendar: plain words', [key('Escape', CALENDAR_FIELD)]],
    ['plain words: the day already picked', 'calendar: plain words, a range', [DONE, write('may 8')]],
    ['plain words: a range', 'calendar: plain words, a range', [DONE, write('from may 18 to 22')]],
    ['plain words: a range applied', 'calendar: plain words, a range', [DONE, write('from june 3 to 7'), key('Enter', CALENDAR_FIELD)]],
    ['plain words: a start applied', 'calendar: plain words, a range', [DONE, write('tomorrow'), APPLY]],
    ['plain words: several, French', 'calendar: plain words, several, French', [write('lundi et mercredi')]],
    ['plain words: several applied, French', 'calendar: plain words, several, French', [write('tous les vendredis de juin'), key('Enter', CALENDAR_FIELD)]],
    ['plain words: a time', 'calendar: plain words and a time', [write('tomorrow at 3pm')]],
    ['plain words: a time applied', 'calendar: plain words and a time', [write('tomorrow at 3pm'), key('Enter', CALENDAR_FIELD)]],
    ['plain words: out of the bounds', 'calendar: plain words, its hint, bounds', [write('may 4')]],
    ['plain words: out of the bounds, Enter', 'calendar: plain words, its hint, bounds', [write('may 4'), key('Enter', CALENDAR_FIELD)]],
    ['x-model: nothing', 'calendar: x-model', [], { model: '' }],
    ['x-model: null', 'calendar: x-model', [pick('05-20')], { model: null, setsFix: ['2026-05-20'] }],
    ['x-model: a day of another month', 'calendar: x-model', [], { model: '2026-08-02' }],
    ['x-model: a day of this month', 'calendar: x-model', [], { model: '2026-05-02' }],
    ['x-model: picked', 'calendar: x-model', [DONE, pick('05-20')], { model: '2026-05-02' }],
    ['x-model: the app changes it', 'calendar: x-model', [DONE, { sync: { value: '2026-07-09' } }], { model: '2026-05-02' }],
    ['x-model: the app changes it in the month', 'calendar: x-model', [DONE, { sync: { value: '2026-05-22' } }], { model: '2026-05-02' }],
    ['x-model: the app changes it, the focus on a day', 'calendar: x-model', [DONE, { focus: day('05-20') }, { sync: { value: '2026-08-19' } }], { model: '2026-05-02' }],
    ['x-model: the app empties it', 'calendar: x-model', [DONE, { sync: { value: '' } }], { model: '2026-05-02' }],
    ['x-model: a date and time', 'calendar: x-model', [], { model: '2026-05-02T08:00:00Z', setsFix: [], valueFix: '2026-05-02T08:00:00Z' }],
    ['wire: a day', 'calendar: wire:model', [DONE, pick('05-20')], { model: '2026-05-02' }],
    ['range x-model: at rest', 'calendar: a range, x-model', [], { model: { start: '2026-06-02', end: '2026-06-12' } }],
    ['range x-model: started, ended', 'calendar: a range, x-model', [DONE, pick('06-20'), DONE, pick('06-24')], { model: { start: '2026-06-02', end: '2026-06-12' } }],
    ['range x-model: the app moves it', 'calendar: a range, x-model', [DONE, { sync: { value: { start: '2026-06-04', end: '2026-06-18' } } }], { model: { start: '2026-06-02', end: '2026-06-12' } }],
    ['several wire: one more', 'calendar: several, wire:model', [DONE, pick('05-21')], { model: ['2026-05-04', '2026-05-12'] }],
    ['several wire: the app takes one away', 'calendar: several, wire:model', [DONE, { sync: { value: ['2026-05-12'] } }], { model: ['2026-05-04', '2026-05-12'] }],
    ['two months wire: a day of the second', 'calendar: two months, wire:model', [DONE, pick('06-20')], { model: '2026-05-06' }],
    ['two months wire: the app goes past the second', 'calendar: two months, wire:model', [DONE, { sync: { value: '2026-07-09' } }], { model: '2026-06-24' }],
];

const states = (list) => list.map(([name, kase, steps, extra = {}]) => ({ name: `calendar: ${name}`, case: kase, steps, ...extra }));
/** Each part's states: each case at rest, the days, the keys and the pointer; what is picked otherwise; the words and the app's value. */
export const CALENDARS = { days: states(DAY_STATES), ranges: states(RANGE_STATES), words: states(WORD_STATES) };

/** Where the focus is: a day, a menu or a button by its name, the field, or nothing. */
export function calendarFocus(root) {
    const active = root.ownerDocument.activeElement;
    if (!active || active === root.ownerDocument.body || !root.contains(active)) return null;
    if (active.dataset.date) return `day ${active.dataset.date}${active.hasAttribute('data-outside') ? ' (outside)' : ''}`;

    return active.getAttribute('aria-label') ?? active.tagName.toLowerCase();
}

/** The events the calendar sends the page, as they reach `host`: their name and what they carry. */
export function calendarEvents(host) {
    const heard = [];
    for (const type of ['date-selected', 'time-selected']) host.addEventListener(type, (event) => heard.push({ type, detail: JSON.parse(JSON.stringify(event.detail)) }));

    return heard;
}

/** One state of the calendar, against Blade's. */
export function checkCalendarState(state, mine, caught) {
    const blade = bladeRoot(state.html);
    const own = freeze(mine);
    // A menu's choice is a property in the packages, and Alpine's selected="selected" in Blade.
    // Vue writes a select's value as an attribute too, which no browser reads.
    own.querySelectorAll('select').forEach((select) => select.removeAttribute('value'));
    const menus = [...mine.querySelectorAll('select')];
    [...blade.querySelectorAll('select')].forEach((select, index) => {
        const chosen = [...select.options].filter((option) => option.hasAttribute('selected'));
        assert.equal(menus[index].value, chosen[0]?.getAttribute('value') ?? '', `the ${select.getAttribute('aria-label')} menu`);
        chosen.forEach((option) => option.removeAttribute('selected'));
    });
    compare(blade, own, { live: true, bladeFix: saysDisabled });
    assert.equal(caught.focus, state.focus, 'the focus');
    assert.deepEqual(caught.events, state.events, 'the events sent');
    assert.deepEqual(caught.motion, state.motion, 'what moved');
    if (state.sets) assert.deepEqual(caught.sets, state.setsFix ?? state.sets, 'what the app was sent');
    if ('value' in state) assert.deepEqual(caught.value, state.valueFix ?? state.value, "the app's value");
}
