import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { useState } from 'react';
import { errors, act, cleanup, h, kit, render, teardown } from './support/dom.mjs';
import { likeABrowser, play, stubMotion } from '../../shared/test/live.mjs';
import { byName } from '../../shared/test/markup.mjs';
import { adapt, grow } from '../../shared/test/described.mjs';
import { autocompleteFocus, autocompleteStates, checkAutocompleteState } from '../../shared/test/autocompletes.mjs';
import * as behaviour from '../../shared/test/autocomplete-behaviour.mjs';

/**
 * The autocomplete against the Blade view as Alpine runs it
 * (tests/fixtures/autocomplete-states.json, from tests/js/parity/autocomplete-states.test.ts):
 * each state drawn from its case, played, then checked (shared/test/autocompletes.mjs). An
 * x-model or wire:model case is an app holding the value, which takes each change back.
 */

likeABrowser(window);
const motion = stubMotion(window);
// happy-dom does not scroll: the list's walk to its highlight is the behaviour tests'.
window.Element.prototype.scrollIntoView = function () {};
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const icon = () => h('svg', null, h('path'));
const CITIES = [['par', 'Paris'], ['lyo', 'Lyon'], ['mar', 'Marseille']];

/** A case as React takes it: its props (class as className, icons as stand-ins) and its options. */
const build = (entry) => {
    if (!entry.component) return { props: { name: 'city' }, children: CITIES.map(([value, label]) => h(kit.AutocompleteOption, { key: value, value, label })) };
    const { class: className, ...props } = adapt(entry, icon).props;
    const children = grow(entry.slot ?? undefined, (name, given, inner, key) => h(kit.AutocompleteOption, { ...given, key }), icon);
    return { props: { ...props, ...(className === undefined ? {} : { className }) }, children };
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
        let value = state.model;
        // The app holding the value, as x-model and wire:model do: each change taken back.
        function App() {
            const [held, set] = useState(state.model);
            value = held;
            return h(kit.Autocomplete, { ...props, value: held, onChange: (next) => (sets.push(next), set(next)) }, children);
        }
        const { host } = await render('model' in state ? h(App) : h(kit.Autocomplete, props, children));
        const root = host.firstElementChild;
        await pause(20);
        await play(root, state.steps, { wrap: (fn) => act(fn), wait: pause });
        await pause(30);
        checkAutocompleteState(state, root, { focus: autocompleteFocus(root), sets, value });
    });
}

/** An app holding the autocomplete's props: its `options` as <AutocompleteOption>s. */
const draw = ({ options = [], ...props }) => h(kit.Autocomplete, props, options.map(([value, label]) => h(kit.AutocompleteOption, { key: value, value, label })));
const drive = {
    async mount(props) {
        let give;
        function App() {
            const [given, set] = useState(props);
            give = set;
            return draw(given);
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

behave('autocomplete: new options offered', behaviour.checkAutocompleteNewOptions);
behave("autocomplete: the app's value followed", behaviour.checkAutocompleteAppValue);
behave('autocomplete: only a pick or a clear told', behaviour.checkAutocompleteTellsOnlyPicks);
behave('autocomplete: back in the field within the blur', behaviour.checkAutocompleteRefocus);
behave('autocomplete: a blur drops the wait', behaviour.checkAutocompleteBlurDropsWait);
behave('autocomplete: Escape on nothing found', behaviour.checkAutocompleteEscapeNothing);
behave('autocomplete: the highlight scrolled into view', behaviour.checkAutocompleteScroll);
behave('autocomplete: taken away', behaviour.checkAutocompleteUnmount);

test('no errors or React warnings', () => assert.deepEqual(errors, []));
