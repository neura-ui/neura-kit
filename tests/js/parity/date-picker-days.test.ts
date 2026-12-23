import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blade, checkBladeStates, inApp, wait } from '../support/date-states.ts';
import { cleanup, errors, mount, settle } from '../support/alpine-dom.ts';
import { DATE_FIELD, DATE_PICKERS, dateHour, datePickerFocus } from '../../../packages/shared/test/date-pickers.mjs';
import { calendarDay } from '../../../packages/shared/test/calendars.mjs';
import { play } from '../../../packages/shared/test/live.mjs';

// The date picker (<neura::date-picker>, its inline Alpine): a day, several or a range, words typed, the app's value.
checkBladeStates('the Blade date picker', 'date-picker-days.json', DATE_PICKERS.days, datePickerFocus);

/**
 * The view's faults, kept here and not in the packages (packages/shared/test/date-picker-behaviour.mjs
 * holds what they do instead). A focus lost as the panel shuts is in the states (`focusFix`).
 */
const pause = async (ms = 20) => {
    await wait(ms);
    await settle();
};
const steps = async (root: Element, ...list: any[]) => {
    for (const step of list) {
        await play(root, [step], { wait: pause });
        await pause();
    }
};
const OPEN = { click: DATE_FIELD };
const open = (root: Element) => (root.querySelector('.nk-menu-motion') as HTMLElement).style.display !== 'none';
const names = (root: Element) => [...root.querySelectorAll('input[type=hidden]')].map((input: any) => input.name);

test("fault: without a time the form is given `value`, not the picker's name", async () => {
    for (const [kase, given] of [['a name, a day', ['value']], ['a range, a name', ['value[start]', 'value[end]']], ['several, a name', ['value[]', 'value[]']], ['default', ['value']], ['a time, a name', ['at']]] as const) {
        assert.deepEqual(names(await mount(blade(`date picker: ${kase}`))), given, kase);
    }
    await cleanup();
});

test('fault: no key opens it from its field', async () => {
    const root = await mount(blade('date picker: default'));
    for (const key of ['Enter', 'ArrowDown', ' ']) {
        await steps(root, { focus: DATE_FIELD }, { key, on: DATE_FIELD });
        assert.ok(!open(root), key);
    }
    await cleanup();
});

test("fault: a click on another picker's field leaves this one open", async () => {
    const one = await mount(blade('date picker: default'));
    const two = await mount(blade('date picker: default'));
    await steps(one, OPEN);
    await steps(two, OPEN);
    assert.deepEqual([open(one), open(two)], [true, true]);
    await steps(two, { click: calendarDay('2026-05-20') }, { wait: 250 });
    assert.deepEqual([open(one), open(two)], [true, false], 'nor does a click in its calendar');
    await cleanup();
});

test('fault: a time picked first lands on today, a day off or not', async () => {
    const root = await mount(blade('date picker: a time, days off'));
    await steps(root, OPEN);
    assert.equal((root.querySelector(calendarDay('2026-05-13')) as HTMLButtonElement).disabled, true, 'today is off');
    await steps(root, { click: dateHour(10) });
    assert.match((root.querySelector(DATE_FIELD) as HTMLInputElement).value, /^May 13, 2026/);
    await cleanup();
});

test("fault: the app's class is dropped, its other attributes kept", async () => {
    const root = await mount(blade('date picker: its attributes'));
    assert.equal(root.className, 'w-full relative');
    assert.notEqual(root.id, '');
    await cleanup();
});

test("fault: a range bound to null breaks the calendar's hidden inputs", async () => {
    errors.length = 0;
    // Alpine writes each error with its element, which is the whole page.
    const { warn, error } = console;
    console.warn = console.error = () => {};
    const host = await mount(inApp(blade('date picker: a range, x-model'), 'stay', null));
    await pause();
    assert.ok(errors.length > 0);
    assert.match(String(errors[0]), /Cannot read properties of null \(reading '(start|end)'\)/);
    host.remove();
    await cleanup();
    Object.assign(console, { warn, error });
    errors.length = 0;
});
