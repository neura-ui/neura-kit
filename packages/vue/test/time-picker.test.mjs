import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Vue, errors, cleanup, h, kit, render, settle, teardown } from './support/dom.mjs';
import { likeABrowser, noTransforms, play, stubMotion, widePage } from '../../shared/test/live.mjs';
import { byName } from '../../shared/test/markup.mjs';
import { adapt } from '../../shared/test/described.mjs';
import { checkTimePickerState, freezeHour, timePickerFocus, timePickerStates } from '../../shared/test/time-pickers.mjs';
import * as behaviour from '../../shared/test/time-picker-behaviour.mjs';

/**
 * The time picker and its columns against the Blade views as Alpine runs them
 * (tests/fixtures/time-picker-states.json, from tests/js/parity/time-picker-states.test.ts):
 * each state drawn from its case, played, then checked (shared/test/time-pickers.mjs). An
 * x-model or wire:model case is an app holding the v-model, which takes each change back.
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

/** A case as Vue takes it: its component and its props. */
const build = (name) => {
    const entry = byName[name];
    if (!entry.component) return STRINGS[name];
    return [entry.component === 'time-picker' ? kit.TimePicker : kit.TimePickerColumns, adapt(entry, () => null).props];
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
        // The app holding the value, as x-model and wire:model do: each change taken back.
        const model = Vue.shallowRef(state.model);
        const draw = () => h(Component, { ...props, modelValue: model.value, 'onUpdate:modelValue': (next) => (sets.push(JSON.parse(JSON.stringify(next ?? null))), (model.value = next)) });
        const { host } = await render('model' in state ? draw : () => h(Component, props));
        const root = host.firstElementChild;
        await pause(20);
        await play(root, state.steps, {
            wait: pause,
            sync: async (next) => {
                model.value = next.value;
                await settle();
            },
        });
        await pause(30);
        checkTimePickerState(state, root, { focus: timePickerFocus(root), sets, value: JSON.parse(JSON.stringify(model.value ?? null)) });
    });
}

/** The behaviour checks' props, as Vue takes them: the value as v-model, className as class. */
const vue = ({ value, onChange, className, ...rest }) => ({
    ...rest,
    ...(value === undefined ? {} : { modelValue: value }),
    ...(onChange ? { 'onUpdate:modelValue': onChange } : {}),
    ...(className ? { class: className } : {}),
});
const drive = {
    async mount(Name, props) {
        const given = Vue.shallowRef(props);
        const { host, app } = await render(() => h(kit[Name], vue(given.value)));
        await pause(20);
        return {
            current: () => host.firstElementChild,
            update: async (next) => {
                given.value = next;
                await settle();
                await pause(10);
            },
            unmount: async () => app.unmount(),
        };
    },
    play: (el, steps) => play(el, steps, { wait: pause }),
    pause,
};
const behave = (name, check) => test(name, () => check(drive, window));

for (const [name, check] of Object.entries(behaviour.CHECKS)) behave(`time picker: ${name}`, check);

test('no errors or Vue warnings', () => assert.deepEqual(errors, []));
