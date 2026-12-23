import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Vue, errors, cleanup, h, kit, render, settle, teardown } from './dom.mjs';
import { likeABrowser, noTransforms, play, stubMotion } from '../../../shared/test/live.mjs';
import { byName } from '../../../shared/test/markup.mjs';
import { adapt } from '../../../shared/test/described.mjs';
import { calendarEvents, calendarFocus, calendarStates, checkCalendarState, freezeDay, layDays, reduceMotion } from '../../../shared/test/calendars.mjs';

/**
 * The calendar against the Blade view as Alpine runs it
 * (tests/fixtures/calendar-{days,ranges,words}.json, from tests/js/parity/): each state drawn
 * from its case, played, then checked (shared/test/calendars.mjs). An x-model or wire:model
 * case is an app holding the v-model, which takes each change back.
 */

likeABrowser(window);
export const motion = stubMotion(window);
noTransforms(window);
layDays(window);
freezeDay(globalThis);
export const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** The string cases: the props and slots their markup gives. */
const STRINGS = {
    'calendar: x-model': [{ name: 'day' }],
    'calendar: wire:model': [{ name: 'day' }],
    'calendar: a range, x-model': [{ name: 'stay', range: true }],
    'calendar: several, wire:model': [{ name: 'days', multiple: true }],
    'calendar: two months, wire:model': [{ name: 'day', months: 2 }],
    'calendar: a footer, an aside': [{ showToday: true, natural: true, defaultValue: '2026-05-06', asideClass: 'w-40' }, { footer: () => h('p', 'Closed on Sundays'), aside: () => h('p', 'Beside') }],
};

/** A case as Vue takes it: its props and its slots. */
const build = (name) => {
    const entry = byName[name];
    return entry.component ? [adapt(entry, () => null).props] : STRINGS[name];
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
            const [props, slots] = build(state.case);
            // The app holding the value, as x-model and wire:model do: each change taken back.
            const model = Vue.shallowRef(state.model);
            const draw = () => h(kit.Calendar, { ...props, modelValue: model.value, 'onUpdate:modelValue': (next) => (sets.push(JSON.parse(JSON.stringify(next ?? null))), (model.value = next)) }, slots);
            const { host } = await render('model' in state ? draw : () => h(kit.Calendar, props, slots));
            const events = calendarEvents(host);
            const root = host.firstElementChild;
            await pause(40);
            for (const step of state.steps) {
                await play(root, [step], {
                    wait: pause,
                    sync: async (next) => {
                        model.value = next.value;
                        await settle();
                    },
                });
                await pause(5);
            }
            await pause(40);
            checkCalendarState(state, root, { focus: calendarFocus(root), events, motion: JSON.parse(JSON.stringify(motion.record())), sets, value: JSON.parse(JSON.stringify(model.value ?? null)) });
        });
    }

    test('no errors or Vue warnings', () => assert.deepEqual(errors, []));
}
