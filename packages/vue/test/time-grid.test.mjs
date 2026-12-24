import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Vue, cleanup, errors, h, kit, render, settle, teardown } from './support/dom.mjs';
import { FRAME, checkTimeGridState, gesture, gridProps, layGrid, timeGridStates } from '../../shared/test/time-grids.mjs';

/**
 * The time grid against the Blade view and its script as Alpine runs them
 * (tests/fixtures/time-grid-states.json): each state drawn from its case, its slots held with
 * v-model, played, then checked (shared/test/time-grids.mjs).
 */

layGrid(window);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

afterEach(cleanup);
after(teardown);

for (const state of timeGridStates()) {
    test(state.name, async () => {
        const props = gridProps(state);
        const told = [];
        const prevented = [];
        const slots = Vue.ref(state.value);
        const change = (value) => {
            told.push(JSON.parse(JSON.stringify(value)));
            slots.value = value;
        };
        const { host } = await render(() => h(kit.TimeGrid, { ...props, modelValue: slots.value, 'onUpdate:modelValue': change }));
        const root = host.firstElementChild;
        for (const step of state.steps) {
            if (step.wait) await pause(step.wait);
            else if ('give' in step) slots.value = step.give;
            else {
                const kept = gesture(root, step);
                if (kept !== undefined) prevented.push(kept);
            }
            await settle();
            await pause(FRAME);
            await settle();
        }
        checkTimeGridState(state, root, { told, prevented });
    });
}

test('no errors or Vue warnings', () => assert.deepEqual(errors, []));
