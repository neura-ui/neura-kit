import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Vue, errors, cleanup, h, kit, render, settle, teardown } from './support/dom.mjs';
import { likeABrowser, play, stubMotion } from '../../shared/test/live.mjs';
import { byName } from '../../shared/test/markup.mjs';
import { adapt } from '../../shared/test/described.mjs';
import { checkColorState, colorFocus, colorStates, listenColors } from '../../shared/test/colors.mjs';
import * as behaviour from '../../shared/test/color-behaviour.mjs';

/**
 * The color picker against the Blade view as Alpine runs it (tests/fixtures/color-states.json,
 * from tests/js/parity/color-states.test.ts): each state drawn from its case, played, then
 * checked (shared/test/colors.mjs). A wire:model case is an app holding the v-model, which
 * takes each change back, as Livewire does.
 */

likeABrowser(window);
const motion = stubMotion(window);
const heard = listenColors(window);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const icon = () => h('svg', null, [h('path')]);
/** A case's props (its value where it starts, its icon a stand-in). */
const props = (entry) => (entry.component ? adapt(entry, icon).props : {});
/** The behaviour checks' props, as Vue takes them: the value as v-model. */
const vue = ({ value, onChange, ...rest }) => ({ ...rest, ...(value === undefined ? {} : { modelValue: value }), ...(onChange ? { 'onUpdate:modelValue': onChange } : {}) });

afterEach(async () => {
    document.activeElement?.blur?.();
    await cleanup();
    motion.manual(false);
});
after(teardown);

for (const state of colorStates()) {
    test(state.name, async () => {
        motion.reset();
        if (state.manual) motion.manual(true, null, { now: true });
        heard.length = 0;
        const changes = [];
        const given = props(byName[state.case]);
        // The app holding the value, as wire:model does: each change taken back.
        const model = Vue.shallowRef(state.model);
        const draw = () => h(kit.ColorPicker, { ...given, modelValue: model.value, 'onUpdate:modelValue': (hex) => (changes.push(hex), (model.value = hex)) });
        const { host } = await render('model' in state ? draw : () => h(kit.ColorPicker, given));
        const root = host.firstElementChild;
        await pause(20);
        await play(root, state.steps, {
            wrap: (fn) => (heard.push('|'), fn()),
            wait: pause,
            sync: async (next) => {
                model.value = next.value;
                await settle();
            },
        });
        await pause(20);
        checkColorState(state, root, { focus: colorFocus(root), heard: [...heard], changes });
        motion.manual(false);
    });
}

const drive = {
    async mount(props) {
        const given = Vue.shallowRef(props);
        const { host, app } = await render(() => h(kit.ColorPicker, vue(given.value)));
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
const behave = (name, check) => test(name, () => check(drive));

behave('color picker: a short hex typed stays short', behaviour.checkColorShortHex);
behave('color picker: disabled, its value shown', behaviour.checkColorDisabledValue);
behave('color picker: the hidden input holds the value from the start', behaviour.checkColorHiddenFromStart);
behave('color picker: a color with no token picked', behaviour.checkColorNoToken);
behave("color picker: the app's value and its changes", behaviour.checkColorAppValue);
behave('color picker: taken away', behaviour.checkColorUnmount);

test('no errors or Vue warnings', () => assert.deepEqual(errors, []));
