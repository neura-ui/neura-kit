import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bladeRoot, compare } from './markup.mjs';
import { freeze } from './live.mjs';
import { enabledButtons } from './described.mjs';

/**
 * The time picker's states: tests/fixtures/time-picker-states.json, from
 * tests/js/parity/time-picker-states.test.ts (its cases in tests/fixtures/markup.json, run by
 * Alpine), played and checked here by packages/{react,vue}/test/time-picker.test.mjs.
 */

export const timePickerStates = () => JSON.parse(readFileSync(new URL('../../../tests/fixtures/time-picker-states.json', import.meta.url), 'utf8'));

/** The hour a minute picked first takes: the view's `new Date().getHours()`, held at 10. */
export const FROZEN_HOUR = 10;

/**
 * A clock held at FROZEN_HOUR for `new Date()` with no argument (the day and the minutes run
 * on); a date made from parts is left as it is. The same in the recorder and both replays.
 */
export function freezeHour(scope = globalThis) {
    const Real = scope.Date;
    if (Real.frozenHour !== undefined) return;
    class Held extends Real {
        constructor(...args) {
            if (args.length) super(...args);
            else {
                super(Real.now());
                this.setHours(FROZEN_HOUR);
            }
        }
    }
    Object.defineProperty(Held, 'frozenHour', { value: FROZEN_HOUR });
    scope.Date = Held;
}

/** The n-th row (from 1). */
export const timeRow = (n) => `[data-slot=time-picker-row]:nth-of-type(${n})`;
export const timeField = (n) => `${timeRow(n)} input[data-control-id=input]`;
export const timeRemove = (n) => `${timeRow(n)} > button`;
export const TIME_ADD = '.flex-col.gap-2 > div:last-child > button';
const LISTS = { hour: 'Hour', minute: 'Minute', period: 'AM or PM' };
/**
 * An option: of row n's start or end columns (`n` 0: the columns alone), in its hour, minute
 * or AM / PM list, the k-th (from 1).
 */
export const timeOption = (n, part, list, k) => `${n ? `${timeRow(n)} [data-side] .border-edge > div:${part === 'end' ? 'nth-child(2)' : 'first-child'} ` : ''}[aria-label="${LISTS[list]}"] > button:nth-of-type(${k})`;

const open = (n = 1) => ({ click: timeField(n) });
const key = (name, on = 'focused') => ({ key: name, on });
const OUTSIDE = { outside: true };
const pick = (n, part, list, k) => ({ click: timeOption(n, part, list, k) });
const SHUT = { wait: 250 };

/**
 * [name, case, steps, extra]: `model`, the app's value (x-model or wire:model); `untimed`, a
 * slot just added and not timed yet, which only Blade posts; `focusFix`, where the packages
 * put the focus on Escape in the panel (the row's field, or Add when the row goes), which
 * Blade leaves on an option it hides (in a browser, on the page).
 */
export const TIME_PICKERS = [
    ['at rest', 'time picker: default', []],
    ['a name, a time: at rest', 'time picker: a name, a time', []],
    ['opened', 'time picker: default', [open()]],
    ['opened with Enter', 'time picker: default', [{ focus: timeField(1) }, key('Enter')]],
    ['opened with ArrowDown', 'time picker: default', [{ focus: timeField(1) }, key('ArrowDown')]],
    ['ArrowDown twice', 'time picker: default', [{ focus: timeField(1) }, key('ArrowDown'), key('ArrowDown'), SHUT]],
    ['the field clicked again', 'time picker: default', [open(), open(), SHUT]],
    ['an hour picked', 'time picker: default', [open(), pick(1, 'start', 'hour', 3)]],
    ['a minute picked first', 'time picker: default', [open(), pick(1, 'start', 'minute', 4)]],
    ['AM or PM picked first', 'time picker: default', [open(), pick(1, 'start', 'period', 2)]],
    ['a name, a time: opened', 'time picker: a name, a time', [open()]],
    ['a name, a time: PM picked', 'time picker: a name, a time', [open(), pick(1, 'start', 'period', 2)]],
    ['a name, a time: a minute picked', 'time picker: a name, a time', [open(), pick(1, 'start', 'minute', 12)]],
    ['a name, a time: the hours walked down', 'time picker: a name, a time', [open(), { focus: timeOption(1, 'start', 'hour', 10) }, key('ArrowDown'), key('ArrowDown')]],
    ['a name, a time: the minutes to the end', 'time picker: a name, a time', [open(), { focus: timeOption(1, 'start', 'minute', 7) }, key('End')]],
    ['a name, a time: the minutes to the start', 'time picker: a name, a time', [open(), { focus: timeOption(1, 'start', 'minute', 7) }, key('Home')]],
    ['a name, a time: the hours up past the first', 'time picker: a name, a time', [open(), { focus: timeOption(1, 'start', 'hour', 10) }, ...Array.from({ length: 11 }, () => key('ArrowUp'))]],
    ['a name, a time: AM to PM with the keys', 'time picker: a name, a time', [open(), { focus: timeOption(1, 'start', 'period', 1) }, key('ArrowDown')]],
    ['a name, a time: a key that does nothing', 'time picker: a name, a time', [open(), { focus: timeOption(1, 'start', 'hour', 10) }, key('ArrowRight')]],
    ['Escape', 'time picker: default', [open(), key('Escape', timeField(1)), SHUT]],
    ['Escape from an option', 'time picker: a name, a time', [open(), { focus: timeOption(1, 'start', 'hour', 10) }, key('Escape'), SHUT], { focusFix: 'field 1' }],
    ['clicked outside', 'time picker: default', [open(), OUTSIDE, SHUT]],
    ['picked, then outside', 'time picker: default', [open(), pick(1, 'start', 'hour', 5), OUTSIDE, SHUT]],
    ['bounds: opened', 'time picker: 24 hours, a quarter, bounds', [open()]],
    ['bounds: an hour past the last minute', 'time picker: 24 hours, a quarter, bounds', [open(), pick(1, 'start', 'minute', 4), pick(1, 'start', 'hour', 19)]],
    ['bounds: the first hour', 'time picker: 24 hours, a quarter, bounds', [open(), pick(1, 'start', 'hour', 9)]],
    ['bounds: the keys to the end', 'time picker: 24 hours, a quarter, bounds', [open(), { focus: timeOption(1, 'start', 'hour', 13) }, key('End')]],
    ['French: opened', 'time picker: French', [open()]],
    ['12 hours in French: opened', 'time picker: 12 hours in French, ten minutes', [open()]],
    ['12 hours in French: AM picked', 'time picker: 12 hours in French, ten minutes', [open(), pick(1, 'start', 'period', 1)]],
    ['off the step: opened', 'time picker: a step it does not take', [open()]],
    ['off the step: another minute', 'time picker: a step it does not take', [open(), pick(1, 'start', 'minute', 3)]],
    ['disabled: clicked', 'time picker: disabled, several', [open(), { click: TIME_ADD }, { click: timeRemove(1) }]],
    ['small: opened', 'time picker: small, rounded, a shadow', [open()]],
    ['large, its words: one added', 'time picker: large, its words', [{ click: TIME_ADD }]],
    ['a size it does not know: opened', 'time picker: a size it does not know', [open()]],
    ['range: at rest', 'time picker: a range, a name', []],
    ['range: opened', 'time picker: a range, a name', [open()]],
    ['range: the start moved, the length kept', 'time picker: a range, a name', [open(), pick(1, 'start', 'hour', 11)]],
    ['range: the end moved', 'time picker: a range, a name', [open(), pick(1, 'end', 'hour', 9)]],
    ['range: the end before the start', 'time picker: a range, a name', [open(), pick(1, 'end', 'period', 1)]],
    ['range, bounds: opened', 'time picker: a range, bounds', [open()]],
    ['range, bounds: a start', 'time picker: a range, bounds', [open(), pick(1, 'start', 'hour', 11)]],
    ['range, bounds: a start, then an end', 'time picker: a range, bounds', [open(), pick(1, 'start', 'hour', 11), pick(1, 'end', 'period', 2), pick(1, 'end', 'hour', 2)]],
    ['range, bounds: the length held at the latest', 'time picker: a range, bounds', [open(), pick(1, 'start', 'hour', 11), pick(1, 'end', 'period', 2), pick(1, 'end', 'hour', 2), pick(1, 'start', 'period', 2)]],
    ['several: at rest', 'time picker: several, a name', []],
    ['several: one opened', 'time picker: several, a name', [open(2)]],
    ['several: another opened', 'time picker: several, a name', [open(1), open(2)]],
    ['several: one added', 'time picker: several, a name', [{ click: TIME_ADD }], { untimed: true }],
    ['several: one added, shut empty', 'time picker: several, a name', [{ click: TIME_ADD }, OUTSIDE, SHUT]],
    ['several: one added, Escape', 'time picker: several, a name', [{ click: TIME_ADD }, key('Escape', timeField(3)), SHUT]],
    ['several: one added, Escape from an option', 'time picker: several, a name', [{ click: TIME_ADD }, { focus: timeOption(3, 'start', 'minute', 2) }, key('Escape'), SHUT], { focusFix: 'button' }],
    ['several: one added, Escape from its field', 'time picker: several, a name', [{ click: TIME_ADD }, { focus: timeField(3) }, key('Escape'), SHUT], { focusFix: 'button' }],
    ['several: one added, Escape from the first field', 'time picker: several, a name', [{ click: TIME_ADD }, { focus: timeField(1) }, key('Escape'), SHUT]],
    ['several: the second, Escape from an option', 'time picker: several, a name', [open(2), { focus: timeOption(2, 'start', 'minute', 2) }, key('Escape'), SHUT], { focusFix: 'field 2' }],
    ['several: one added and given a time', 'time picker: several, a name', [{ click: TIME_ADD }, pick(3, 'start', 'hour', 7), OUTSIDE, SHUT]],
    ['several: two added', 'time picker: several, a name', [{ click: TIME_ADD }, { click: TIME_ADD }], { untimed: true }],
    ['several: one removed', 'time picker: several, a name', [{ click: timeRemove(1) }]],
    ['several: the open one removed', 'time picker: several, a name', [open(2), { click: timeRemove(2) }]],
    ['several slots: at rest', 'time picker: several slots, a name', []],
    ['several slots: one added', 'time picker: several slots, a name', [{ click: TIME_ADD }], { untimed: true }],
    ['several slots: one added, a start', 'time picker: several slots, a name', [{ click: TIME_ADD }, pick(3, 'start', 'hour', 8)]],
    ['several slots: one added, an end', 'time picker: several slots, a name', [{ click: TIME_ADD }, pick(3, 'end', 'period', 2), OUTSIDE, SHUT]],
    ['several slots: the second moved', 'time picker: several slots, a name', [open(2), pick(2, 'start', 'period', 1)]],
    ['several slots: one removed', 'time picker: several slots, a name', [{ click: timeRemove(1) }]],
    ['x-model: at rest', 'time picker: x-model', [], { model: '07:45' }],
    ['x-model: nothing', 'time picker: x-model', [], { model: null }],
    ['x-model: picked', 'time picker: x-model', [open(), pick(1, 'start', 'hour', 3)], { model: '07:45' }],
    ['x-model: the app changes it', 'time picker: x-model', [open(), { sync: { value: '18:20' } }], { model: '07:45' }],
    ['x-model: the app gives it back', 'time picker: x-model', [open(), pick(1, 'start', 'hour', 3), { sync: { value: '02:45' } }], { model: '07:45' }],
    ['wire: at rest', 'time picker: wire:model', [], { model: '13:05' }],
    ['wire: picked', 'time picker: wire:model', [open(), pick(1, 'start', 'minute', 1)], { model: '13:05' }],
    ['wire: picked twice the same', 'time picker: wire:model', [open(), pick(1, 'start', 'minute', 2), pick(1, 'start', 'minute', 2)], { model: '13:05' }],
    ['wire: the app empties it', 'time picker: wire:model', [{ sync: { value: '' } }], { model: '13:05' }],
    ['range x-model: at rest', 'time picker: range, x-model', [], { model: { start: '9:00', end: '17:30:00', day: 'mon' } }],
    ['range x-model: the start moved', 'time picker: range, x-model', [open(), pick(1, 'start', 'hour', 11)], { model: { start: '9:00', end: '17:30:00', day: 'mon' } }],
    ['range x-model: nothing, a start', 'time picker: range, x-model', [open(), pick(1, 'start', 'hour', 6)], { model: null }],
    ['slots wire: at rest', 'time picker: several slots, wire:model', [], { model: [{ start: '08:00', end: '09:00', id: 7 }] }],
    ['slots wire: one added and given a start', 'time picker: several slots, wire:model', [{ click: TIME_ADD }, pick(2, 'start', 'hour', 3)], { model: [{ start: '08:00', end: '09:00', id: 7 }] }],
    ['slots wire: one removed', 'time picker: several slots, wire:model', [{ click: timeRemove(1) }], { model: [{ start: '08:00', end: '09:00', id: 7 }] }],
    ['slots wire: the app adds one', 'time picker: several slots, wire:model', [open(1), { sync: { value: [{ start: '08:00', end: '09:00', id: 7 }, { start: '10:00', end: '11:00' }] } }], { model: [{ start: '08:00', end: '09:00', id: 7 }] }],
    ['columns: at rest', 'time columns: default', []],
    ['columns: an hour picked', 'time columns: default', [pick(0, 'start', 'hour', 4)]],
    ['columns: a minute picked first', 'time columns: default', [pick(0, 'start', 'minute', 3)]],
    ['columns: the keys', 'time columns: default', [pick(0, 'start', 'hour', 4), { focus: timeOption(0, 'start', 'hour', 4) }, key('ArrowDown'), key('ArrowDown')]],
    ['columns, a label: PM picked', 'time columns: a label, 12 hours, small', [pick(0, 'start', 'hour', 1), pick(0, 'start', 'period', 2)]],
    ['columns, French: a minute picked', 'time columns: French, ten minutes, large', [pick(0, 'start', 'hour', 23), pick(0, 'start', 'minute', 6)]],
    ['columns x-model: at rest', 'time columns: x-model', [], { model: '16:40' }],
    ['columns x-model: picked', 'time columns: x-model', [pick(0, 'start', 'minute', 1)], { model: '16:40' }],
    ['columns x-model: the app changes it', 'time columns: x-model', [{ sync: { value: '06:05' } }], { model: '16:40' }],
].map(([name, kase, steps, extra = {}]) => ({ name: `time picker: ${name}`, case: kase, steps, ...extra }));

/** Where the focus is: row n's field, an option (its list and text), or nothing. */
export function timePickerFocus(root) {
    const active = root.ownerDocument.activeElement;
    if (!active || active === root.ownerDocument.body || !root.contains(active)) return null;
    if (active.matches('input[data-control-id=input]')) return `field ${[...root.querySelectorAll('[data-slot=time-picker-row]')].findIndex((row) => row.contains(active)) + 1}`;
    if (active.getAttribute('role') === 'option') return `option ${active.parentElement.getAttribute('aria-label')} ${active.textContent.trim()}`;
    return active.tagName.toLowerCase();
}

/** Whether a case's Add and Remove buttons are disabled (Blade's aria-disabled is then right). */
const disabledCase = (state) => /disabled/.test(state.case);

/**
 * One state of a component, against Blade's: the markup in live mode, the focus, the app's
 * value and the values it was sent (`sets`, with wire:model).
 */
export function checkTimePickerState(state, mine, caught) {
    const blade = bladeRoot(state.html);
    // `untimed`: a slot just added, not timed yet, which Blade posts with the form (its hidden
    // inputs, last) and the packages do not.
    if (state.untimed) [...blade.querySelectorAll(':scope > div[hidden]')].at(-1).remove();
    compare(blade, freeze(mine), { live: true, ...(disabledCase(state) ? {} : { bladeFix: enabledButtons }) });
    assert.equal(caught.focus, state.focusFix ?? state.focus, 'the focus');
    if (state.sets) assert.deepEqual(caught.sets, state.sets, 'what the app was sent');
    if ('value' in state) assert.deepEqual(caught.value, state.value, "the app's value");
}
