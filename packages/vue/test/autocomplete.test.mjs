import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Vue, errors, cleanup, h, kit, render, settle, teardown } from './support/dom.mjs';
import { likeABrowser, play, stubMotion } from '../../shared/test/live.mjs';
import { byName } from '../../shared/test/markup.mjs';
import { adapt, grow } from '../../shared/test/described.mjs';
import { autocompleteFocus, autocompleteStates, checkAutocompleteState } from '../../shared/test/autocompletes.mjs';
import * as behaviour from '../../shared/test/autocomplete-behaviour.mjs';

/**
 * The autocomplete against the Blade view as Alpine runs it
 * (tests/fixtures/autocomplete-states.json, from tests/js/parity/autocomplete-states.test.ts):
 * each state drawn from its case, played, then checked (shared/test/autocompletes.mjs). An
 * x-model or wire:model case is an app holding the v-model, which takes each change back.
 */

likeABrowser(window);
const motion = stubMotion(window);
// happy-dom does not scroll: the list's walk to its highlight is the behaviour tests'.
window.Element.prototype.scrollIntoView = function () {};
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const icon = () => h('svg', null, [h('path')]);
const CITIES = [['par', 'Paris'], ['lyo', 'Lyon'], ['mar', 'Marseille']];

/** A case as Vue takes it: its props (icons as stand-ins) and its options. */
const build = (entry) => {
    if (!entry.component) return { props: { name: 'city' }, children: () => CITIES.map(([value, label]) => h(kit.AutocompleteOption, { value, label })) };
    const { props } = adapt(entry, icon);
    const options = Array.isArray(entry.slot) ? grow(entry.slot, (name, given, inner, key) => h(kit.AutocompleteOption, { ...given, key }), icon) : null;
    return { props, children: options ? () => options : undefined };
};

afterEach(async () => {
    document.activeElement?.blur?.();
    await cleanup();
    motion.manual(false);
});
after(teardown);

for (const state of autocompleteStates()) {
    test(state.name, async () => {
        motion.reset();
        const sets = [];
        const { props, children } = build(byName[state.case]);
        // The app holding the value, as x-model and wire:model do: each change taken back.
        const model = Vue.shallowRef(state.model);
        const draw = () => h(kit.Autocomplete, { ...props, modelValue: model.value, 'onUpdate:modelValue': (next) => (sets.push(next), (model.value = next)) }, children);
        const { host } = await render('model' in state ? draw : () => h(kit.Autocomplete, props, children));
        const root = host.firstElementChild;
        await pause(20);
        await play(root, state.steps, { wait: pause });
        await pause(30);
        checkAutocompleteState(state, root, { focus: autocompleteFocus(root), sets, value: model.value });
    });
}

/** The behaviour checks' props, as Vue takes them: the value as v-model, the options as its slot. */
const vue = ({ value, onChange, options = [], ...rest }) =>
    h(kit.Autocomplete, { ...rest, ...(value === undefined ? {} : { modelValue: value }), ...(onChange ? { 'onUpdate:modelValue': onChange } : {}) }, () => options.map(([v, label]) => h(kit.AutocompleteOption, { key: v, value: v, label })));
const drive = {
    async mount(props) {
        const given = Vue.shallowRef(props);
        const { host, app } = await render(() => vue(given.value));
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

behave('autocomplete: new options offered', behaviour.checkAutocompleteNewOptions);
behave("autocomplete: the app's value followed", behaviour.checkAutocompleteAppValue);
behave('autocomplete: only a pick or a clear told', behaviour.checkAutocompleteTellsOnlyPicks);
behave('autocomplete: back in the field within the blur', behaviour.checkAutocompleteRefocus);
behave('autocomplete: a blur drops the wait', behaviour.checkAutocompleteBlurDropsWait);
behave('autocomplete: Escape on nothing found', behaviour.checkAutocompleteEscapeNothing);
behave('autocomplete: the highlight scrolled into view', behaviour.checkAutocompleteScroll);
behave('autocomplete: taken away', behaviour.checkAutocompleteUnmount);

test('no errors or Vue warnings', () => assert.deepEqual(errors, []));
