import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { StrictMode, useState } from 'react';
import { errors, act, cleanup, h, kit, render, teardown } from './support/dom.mjs';
import { reactField } from './support/fields.mjs';
import { FRAME, checkTimeGridState, gesture, gridProps, layGrid, timeGridStates } from '../../shared/test/time-grids.mjs';

/**
 * The time grid against the Blade view and its script as Alpine runs them
 * (tests/fixtures/time-grid-states.json): each state drawn from its case, its slots held by the
 * app, played, then checked (shared/test/time-grids.mjs). In StrictMode: started twice.
 */

layGrid(window);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

afterEach(cleanup);
after(teardown);

for (const state of timeGridStates()) {
    test(state.name, async () => {
        const props = reactField('time-grid', gridProps(state));
        const told = [];
        const prevented = [];
        let give;
        // The app holds the slots, and takes what the grid says.
        const App = () => {
            const [slots, set] = useState(state.value);
            give = set;
            const change = (value) => {
                told.push(value);
                set(value);
            };
            return h(kit.TimeGrid, { ...props, value: slots, onChange: change });
        };
        const { host } = await render(h(StrictMode, null, h(App)));
        const root = host.firstElementChild;
        for (const step of state.steps) {
            await act(async () => {
                if (step.wait) await pause(step.wait);
                else if ('give' in step) give(step.give);
                else {
                    const kept = gesture(root, step);
                    if (kept !== undefined) prevented.push(kept);
                }
            });
            await act(() => pause(FRAME));
        }
        checkTimeGridState(state, root, { told, prevented });
    });
}

test('no errors or React warnings', () => assert.deepEqual(errors, []));
