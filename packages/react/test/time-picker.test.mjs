import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { useState } from 'react';
import { errors, act, cleanup, h, kit, render, teardown } from './support/dom.mjs';
import { likeABrowser, noTransforms, play, stubMotion, widePage } from '../../shared/test/live.mjs';
import { byName } from '../../shared/test/markup.mjs';
import { adapt } from '../../shared/test/described.mjs';
import { checkTimePickerState, freezeHour, timePickerFocus, timePickerStates } from '../../shared/test/time-pickers.mjs';
import * as behaviour from '../../shared/test/time-picker-behaviour.mjs';

/**
 * The time picker and its columns against the Blade views as Alpine runs them
 * (tests/fixtures/time-picker-states.json, from tests/js/parity/time-picker-states.test.ts):
 * each state drawn from its case, played, then checked (shared/test/time-pickers.mjs). An
 * x-model or wire:model case is an app holding the value, which takes each change back.
 */

likeABrowser(window);
const motion = stubMotion(window);
widePage(window);
noTransforms(window);
freezeHour(globalThis);
// happy-dom does not scroll: where the keys bring an option is the browser's.
window.Element.prototype.scrollIntoView = function () {};
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** The string cases: the props their markup gives. */
const STRINGS = {
    'time picker: x-model': [kit.TimePicker, {}],
    'time picker: wire:model': [kit.TimePicker, {}],
    'time picker: range, x-model': [kit.TimePicker, { range: true }],
    'time picker: several slots, wire:model': [kit.TimePicker, { range: true, multiple: true }],
    'time columns: x-model': [kit.TimePickerColumns, {}],
};

/** A case as React takes it: its component and its props (class as className). */
const build = (name) => {
    const entry = byName[name];
    if (!entry.component) return STRINGS[name];
    const { class: className, ...props } = adapt(entry, () => null).props;
    return [entry.component === 'time-picker' ? kit.TimePicker : kit.TimePickerColumns, { ...props, ...(className === undefined ? {} : { className }) }];
};

afterEach(async () => {
    document.activeElement?.blur?.();
    await cleanup();
});
after(teardown);

for (const state of timePickerStates()) {
    test(state.name, async () => {
        motion.reset();
        const sets = [];
        const [Component, props] = build(state.case);
        let value = state.model;
        let give = () => {};
        // The app holding the value, as x-model and wire:model do: each change taken back.
        function App() {
            const [held, set] = useState(state.model);
            value = held;
            give = set;
            return h(Component, { ...props, value: held, onChange: (next) => (sets.push(JSON.parse(JSON.stringify(next ?? null))), set(next)) });
        }
        const { host } = await render('model' in state ? h(App) : h(Component, props));
        const root = host.firstElementChild;
        await pause(20);
        await play(root, state.steps, { wrap: (fn) => act(fn), wait: pause, sync: async (next) => give(next.value) });
        await pause(30);
        checkTimePickerState(state, root, { focus: timePickerFocus(root), sets, value: JSON.parse(JSON.stringify(value ?? null)) });
    });
}

const drive = {
    async mount(Name, props) {
        let give;
        const Component = kit[Name];
        function App() {
            const [given, set] = useState(props);
            give = set;
            return h(Component, given);
        }
        const { host, root } = await render(h(App));
        await pause(20);
        return {
            current: () => host.firstElementChild,
            update: async (next) => {
                await act(async () => give(next));
                await pause(10);
            },
            unmount: () => act(async () => root.unmount()),
        };
    },
    play: (el, steps) => play(el, steps, { wrap: (fn) => act(fn), wait: pause }),
    pause,
};
const behave = (name, check) => test(name, () => check(drive, window));

for (const [name, check] of Object.entries(behaviour.CHECKS)) behave(`time picker: ${name}`, check);

test('no errors or React warnings', () => assert.deepEqual(errors, []));
