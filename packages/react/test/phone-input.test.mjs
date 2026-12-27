import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { useState } from 'react';
import { errors, act, cleanup, h, kit, render, teardown } from './support/dom.mjs';
import { likeABrowser, play, stubMotion } from '../../shared/test/live.mjs';
import { byName } from '../../shared/test/markup.mjs';
import { checkPhoneState, phoneFocus, phoneStates } from '../../shared/test/phones.mjs';
import * as behaviour from '../../shared/test/phone-behaviour.mjs';

/**
 * The phone input against the Blade view as Alpine runs it (tests/fixtures/phone-states.json,
 * from tests/js/parity/phone-states.test.ts): each state drawn from its case, played, then
 * checked (shared/test/phones.mjs). A wire:model case is an app holding the number, which
 * takes each change back, as Livewire does.
 */

likeABrowser(window);
const motion = stubMotion(window);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
/** A case's props as React takes them: its class as className; wire:model names its hidden input. */
const react = (entry) => {
    if (!entry.component) return { name: 'phone' };
    const { class: className, ...props } = entry.props;
    return { ...props, ...(className === undefined ? {} : { className }) };
};

afterEach(async () => {
    document.activeElement?.blur?.();
    await cleanup();
    motion.manual(false);
});
after(teardown);

for (const state of phoneStates()) {
    test(state.name, async () => {
        motion.reset();
        if (state.manual) motion.manual(true, null, { now: true });
        const changes = [];
        const props = react(byName[state.case]);
        let give;
        // The app holding the number, as wire:model does: each change taken back.
        function App() {
            const [value, set] = useState(state.model);
            give = set;
            return h(kit.PhoneInput, { ...props, value, onChange: (full) => (changes.push(full), set(full)) });
        }
        const { host } = await render('model' in state ? h(App) : h(kit.PhoneInput, props));
        const root = host.firstElementChild;
        await pause(20);
        await play(root, state.steps, { wrap: (fn) => act(fn), wait: pause, sync: (next) => act(async () => give(next.value)) });
        await pause(20);
        checkPhoneState(state, root, { focus: phoneFocus(root), changes });
        motion.manual(false);
    });
}

const drive = {
    async mount(props) {
        let give;
        function App() {
            const [given, set] = useState(props);
            give = set;
            return h(kit.PhoneInput, given);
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
    act: (fn) => act(async () => fn()),
    input: (el, text, after) => act(async () => {
        Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(el, text);
        el.dispatchEvent(new window.Event('input', { bubbles: true }));
        after();
    }),
};
const behave = (name, check) => test(name, () => check(drive));

behave('phone input: each key formatted as it comes', behaviour.checkPhoneFormatsAtOnce);
behave('phone input: its placeholder shown', behaviour.checkPhonePlaceholder);
behave("phone input: the app's number", behaviour.checkPhoneAppNumber);
behave('phone input: typed key by key, and pasted', behaviour.checkPhoneTyped);
behave('phone input: a saved number', behaviour.checkPhoneSaved);
behave('phone input: a saved number, new countries', behaviour.checkPhoneSavedCountries);
behave('phone input: a search of spaces', behaviour.checkPhoneBlankSearch);
behave('phone input: the highlight on a new search', behaviour.checkPhoneHighlight);
behave('phone input: new countries to offer', behaviour.checkPhoneNewCountries);
behave('phone input: taken away', behaviour.checkPhoneUnmount);

test("phone input: its form set back, it shows the number it posts", async () => {
    const { host } = await render(h('form', null, h(kit.PhoneInput, { name: 'phone', defaultValue: '+33612345678' })));
    const form = host.firstElementChild;
    const field = form.querySelector('input[type=tel]');
    await play(form, [{ type: '799887766', on: 'input[type=tel]' }], { wrap: (fn) => act(fn), wait: pause });
    assert.deepEqual([field.value, form.querySelector('input[type=hidden]').value], ['7 99 88 77 66', '+33799887766']);
    await act(async () => {
        form.reset();
        await pause(20);
    });
    assert.deepEqual([field.value, form.querySelector('input[type=hidden]').value], ['6 12 34 56 78', '+33612345678']);
});

test('no errors or React warnings', () => assert.deepEqual(errors, []));
