import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { useState } from 'react';
import { errors, act, cleanup, h, kit, render, teardown } from './dom.mjs';
import { likeABrowser, noTransforms, play, stubMotion } from '../../../shared/test/live.mjs';
import { byName } from '../../../shared/test/markup.mjs';
import { adapt } from '../../../shared/test/described.mjs';
import { calendarEvents, calendarFocus, calendarStates, checkCalendarState, freezeDay, layDays, reduceMotion } from '../../../shared/test/calendars.mjs';

/**
 * The calendar against the Blade view as Alpine runs it
 * (tests/fixtures/calendar-{days,ranges,words}.json, from tests/js/parity/): each state drawn
 * from its case, played, then checked (shared/test/calendars.mjs). An x-model or wire:model
 * case is an app holding the value, which takes each change back.
 */

likeABrowser(window);
export const motion = stubMotion(window);
noTransforms(window);
layDays(window);
freezeDay(globalThis);
export const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** The string cases: the props their markup gives. */
const STRINGS = {
    'calendar: x-model': { name: 'day' },
    'calendar: wire:model': { name: 'day' },
    'calendar: a range, x-model': { name: 'stay', range: true },
    'calendar: several, wire:model': { name: 'days', multiple: true },
    'calendar: two months, wire:model': { name: 'day', months: 2 },
    'calendar: a footer, an aside': { showToday: true, natural: true, defaultValue: '2026-05-06', footer: h('p', null, 'Closed on Sundays'), aside: h('p', null, 'Beside'), asideClassName: 'w-40' },
};

/** A case's props as React takes them (class as className). */
const build = (name) => {
    const entry = byName[name];
    if (!entry.component) return STRINGS[name];
    const { class: className, ...props } = adapt(entry, () => null).props;
    return { ...props, ...(className === undefined ? {} : { className }) };
};

afterEach(async () => {
    document.activeElement?.blur?.();
    await cleanup();
});
after(teardown);

/** The part's states, one test each. */
export function replay(part) {
    for (const state of calendarStates(part)) {
        test(state.name, async () => {
            motion.reset();
            reduceMotion(window, Boolean(state.reduced));
            const sets = [];
            const props = build(state.case);
            let value = state.model;
            let give = () => {};
            // The app holding the value, as x-model and wire:model do: each change taken back.
            function App() {
                const [held, set] = useState(state.model);
                value = held;
                give = set;
                return h(kit.Calendar, { ...props, value: held, onChange: (next) => (sets.push(JSON.parse(JSON.stringify(next ?? null))), set(next)) });
            }
            const { host } = await render('model' in state ? h(App) : h(kit.Calendar, props));
            const events = calendarEvents(host);
            const root = host.firstElementChild;
            await pause(40);
            for (const step of state.steps) {
                await play(root, [step], { wrap: (fn) => act(fn), wait: pause, sync: async (next) => give(next.value) });
                await pause(5);
            }
            await pause(40);
            checkCalendarState(state, root, { focus: calendarFocus(root), events, motion: JSON.parse(JSON.stringify(motion.record())), sets, value: JSON.parse(JSON.stringify(value ?? null)) });
        });
    }

    test('no errors or React warnings', () => assert.deepEqual(errors, []));
}
