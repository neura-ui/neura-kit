import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { blade, checkBladeStates, wait } from '../support/date-states.ts';
import { cleanup, mount, settle } from '../support/alpine-dom.ts';
import { NEVER, ON, RECURRENCES, UNTIL_FIELD, recurrenceEvents, recurrenceFocus, recurrenceStates, untilDay } from '../../../packages/shared/test/recurrences.mjs';
import { play } from '../../../packages/shared/test/live.mjs';

// The recurrence editor (<neura::recurrence>, features/forms/recurrence): the app's value.
checkBladeStates("the Blade recurrence editor, the app's value", 'recurrence-app.json', RECURRENCES.app, recurrenceFocus, recurrenceEvents);

/**
 * The view's faults, kept here and not in the packages (packages/shared/test/recurrence-behaviour.mjs
 * holds what they do instead). A focus lost as the end date's calendar shuts is in the states
 * (`focusFix`), the date picker's fault.
 */
const state = (name: string) => recurrenceStates('app').find((one: any) => one.name === `recurrence: ${name}`);
const told = (name: string) => state(name).events.filter((event: any) => event.type === 'recurrence-change').map((event: any) => event.detail.value);

test("fault: the app's rule, written otherwise than the editor writes it, is sent back rewritten, what it can't show dropped", () => {
    assert.deepEqual(state('x-model: a rule with its prefix').sets, ['FREQ=WEEKLY;BYDAY=MO,TH;BYHOUR=9;BYMINUTE=0'], 'at load, with no change made');
    assert.deepEqual(state('x-model: a whole event').sets, ['FREQ=WEEKLY;BYDAY=MO,TH'], 'its DTSTART and WKST gone');
    assert.deepEqual(state('x-model: the app changes it, written otherwise').sets, ['FREQ=WEEKLY;BYDAY=MO,FR'], 'and at each change of its own');
});

test('fault: a rule bound with x-model, the page is told the default one first', () => {
    assert.deepEqual(told('x-model: a rule'), ['FREQ=WEEKLY;BYDAY=WE']);
    assert.deepEqual(state('x-model: a rule').sets, [], 'which the app never takes');
});

test("fault: its end date's calendar posts a field named `value`", async () => {
    const root = await mount(blade('recurrence: a name, a rule'));
    assert.deepEqual([...root.querySelectorAll('input[type=hidden]')].map((input: any) => input.name), ['value', 'repeat']);
    await cleanup();
});

test('fault: the end date held, picked again under Never, does not choose the end', async () => {
    const root = await mount(blade('recurrence: a name, a rule'));
    await wait(40);
    for (const step of [{ click: NEVER }, { click: UNTIL_FIELD }, { click: untilDay('2026-09-30') }]) {
        await play(root, [step], { wait });
        await settle();
    }
    assert.equal((root.querySelector(UNTIL_FIELD) as HTMLInputElement).value, 'Sep 30, 2026');
    assert.deepEqual([NEVER, ON].map((pill) => root.querySelector(pill)!.getAttribute('aria-pressed')), ['true', 'false']);
    await cleanup();
});

test('fault: a line is drawn above the first of the next dates, which the stylesheet takes away from the first child', async () => {
    const css = readFileSync(new URL('../../../packages/laravel/resources/css/themes/recurrence.css', import.meta.url), 'utf8');
    assert.match(css, /\.nk-recurrence-dates > li:first-child \{\s*border-top: 0;/);
    const root = await mount(blade('recurrence: a name, a rule'));
    await wait(40);
    const list = root.querySelector('.nk-recurrence-dates')!;
    assert.equal(list.querySelectorAll(':scope > li').length, 5);
    assert.equal(list.firstElementChild!.localName, 'template', "x-for's own template comes first");
    await cleanup();
});
