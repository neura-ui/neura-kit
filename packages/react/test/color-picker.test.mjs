import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { useState } from 'react';
import { errors, act, cleanup, h, kit, render, teardown } from './support/dom.mjs';
import { likeABrowser, play, stubMotion } from '../../shared/test/live.mjs';
import { byName } from '../../shared/test/markup.mjs';
import { adapt } from '../../shared/test/described.mjs';
import { checkColorState, colorFocus, colorStates, listenColors } from '../../shared/test/colors.mjs';
import * as behaviour from '../../shared/test/color-behaviour.mjs';

/**
 * The color picker against the Blade view as Alpine runs it (tests/fixtures/color-states.json,
 * from tests/js/parity/color-states.test.ts): each state drawn from its case, played, then
 * checked (shared/test/colors.mjs). A wire:model case is an app holding the value, which takes
 * each change back, as Livewire does.
 */

likeABrowser(window);
const motion = stubMotion(window);
const heard = listenColors(window);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
/** A case's props as React takes them (its value where it starts, its icon a stand-in), its class as className. */
const icon = () => h('svg', null, h('path'));
const react = (entry) => {
    const { class: className, ...props } = entry.component ? adapt(entry, icon).props : {};
    return { ...props, ...(className === undefined ? {} : { className }) };
};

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
        const props = react(byName[state.case]);
        let give;
        // The app holding the value, as wire:model does: each change taken back.
        function App() {
            const [value, set] = useState(state.model);
            give = set;
            return h(kit.ColorPicker, { ...props, value, onChange: (hex) => (changes.push(hex), set(hex)) });
        }
        const { host } = await render('model' in state ? h(App) : h(kit.ColorPicker, props));
        const root = host.firstElementChild;
        await pause(20);
        await play(root, state.steps, {
            wrap: (fn) => (heard.push('|'), act(fn)),
            wait: pause,
            sync: (next) => act(async () => give(next.value)),
        });
        await pause(20);
        checkColorState(state, root, { focus: colorFocus(root), heard: [...heard], changes });
        motion.manual(false);
    });
}

const drive = {
    async mount(props) {
        let give;
        function App() {
            const [given, set] = useState(props);
            give = set;
            return h(kit.ColorPicker, given);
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
const behave = (name, check) => test(name, () => check(drive));

behave('color picker: a short hex typed stays short', behaviour.checkColorShortHex);
behave('color picker: disabled, its value shown', behaviour.checkColorDisabledValue);
behave('color picker: the hidden input holds the value from the start', behaviour.checkColorHiddenFromStart);
behave('color picker: a color with no token picked', behaviour.checkColorNoToken);
behave("color picker: the app's value and its changes", behaviour.checkColorAppValue);
behave('color picker: taken away', behaviour.checkColorUnmount);

test('no errors or React warnings', () => assert.deepEqual(errors, []));
