import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Vue, errors, cleanup, h, kit, render, settle, teardown } from './support/dom.mjs';
import { likeABrowser, play, stubMotion } from '../../shared/test/live.mjs';
import { byName } from '../../shared/test/markup.mjs';
import { checkPhoneState, phoneFocus, phoneStates } from '../../shared/test/phones.mjs';
import * as behaviour from '../../shared/test/phone-behaviour.mjs';

/**
 * The phone input against the Blade view as Alpine runs it (tests/fixtures/phone-states.json,
 * from tests/js/parity/phone-states.test.ts): each state drawn from its case, played, then
 * checked (shared/test/phones.mjs). A wire:model case is an app holding the v-model, which
 * takes each change back, as Livewire does.
 */

likeABrowser(window);
const motion = stubMotion(window);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
/** A case's props; wire:model names its hidden input. */
const props = (entry) => (entry.component ? { ...entry.props } : { name: 'phone' });
/** The behaviour checks' props, as Vue takes them: the number as v-model. */
const vue = ({ value, onChange, ...rest }) => ({ ...rest, ...(value === undefined ? {} : { modelValue: value }), ...(onChange ? { 'onUpdate:modelValue': onChange } : {}) });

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
        const given = props(byName[state.case]);
        // The app holding the number, as wire:model does: each change taken back.
        const model = Vue.shallowRef(state.model);
        const draw = () => h(kit.PhoneInput, { ...given, modelValue: model.value, 'onUpdate:modelValue': (full) => (changes.push(full), (model.value = full)) });
        const { host } = await render('model' in state ? draw : () => h(kit.PhoneInput, given));
        const root = host.firstElementChild;
        await pause(20);
        await play(root, state.steps, {
            wait: pause,
            sync: async (next) => {
                model.value = next.value;
                await settle();
            },
        });
        await pause(20);
        checkPhoneState(state, root, { focus: phoneFocus(root), changes });
        motion.manual(false);
    });
}

const drive = {
    async mount(props) {
        const given = Vue.shallowRef(props);
        const { host, app } = await render(() => h(kit.PhoneInput, vue(given.value)));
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
    act: async (fn) => {
        fn();
        await settle();
    },
    input: async (el, text, after) => {
        Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(el, text);
        el.dispatchEvent(new window.Event('input', { bubbles: true }));
        after();
        await settle();
    },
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

test('no errors or Vue warnings', () => assert.deepEqual(errors, []));
