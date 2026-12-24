import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { useState } from 'react';
import { errors, act, cleanup, h, kit, render, teardown } from './support/dom.mjs';
import { likeABrowser, play, stubMotion } from '../../shared/test/live.mjs';
import { byName } from '../../shared/test/markup.mjs';
import { startingTags } from '../../shared/test/described.mjs';
import { checkTagsState, tagsFocus, tagsStates, widePage } from '../../shared/test/tags.mjs';
import * as behaviour from '../../shared/test/tags-behaviour.mjs';

/**
 * The tags input against the Blade view as Alpine runs it (tests/fixtures/tags-states.json,
 * from tests/js/parity/tags-states.test.ts): each state drawn from its case, played, then
 * checked (shared/test/tags.mjs). A wire:model case is an app holding the tags, which takes
 * each change back, as Livewire does.
 */

likeABrowser(window);
const motion = stubMotion(window);
widePage(window);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
/** A case's props as React takes them, its class as className; the string cases' own props. */
const STRING_CASES = { 'tags input: wire:model': { name: 'tags' }, 'tags input: wire:model.live, suggestions': { name: 'tags', suggestions: ['vue', 'react', 'svelte'] }, 'tags input: wire:model, sorted': { name: 'tags', sortTags: true } };
const react = (name) => {
    const entry = byName[name];
    if (!entry.component) return STRING_CASES[name] ?? {};
    const { class: className, ...props } = startingTags(entry.props);
    return { ...props, ...(className === undefined ? {} : { className }) };
};

afterEach(async () => {
    document.activeElement?.blur?.();
    await cleanup();
    motion.manual(false);
});
after(teardown);

for (const state of tagsStates()) {
    test(state.name, async () => {
        motion.reset();
        if (state.manual) motion.manual(true, null, { now: true });
        const sets = [];
        const props = react(state.case);
        let give;
        let value = state.model;
        // The app holding the tags, as wire:model does: each change taken back.
        function App() {
            const [held, set] = useState(state.model);
            give = set;
            value = held;
            return h(kit.TagsInput, { ...props, value: held, onChange: (next) => (sets.push(next), set(next)) });
        }
        const { host } = await render('model' in state ? h(App) : h(kit.TagsInput, props));
        const root = host.firstElementChild;
        await pause(20);
        await play(root, state.steps, { wrap: (fn) => act(fn), wait: pause, sync: (next) => act(async () => give(next.value)) });
        await pause(state.manual ? 20 : 250);
        checkTagsState(state, root, { focus: tagsFocus(root), sets, value });
        motion.manual(false);
    });
}

const drive = {
    async mount(props) {
        let give;
        function App() {
            const [given, set] = useState(props);
            give = set;
            return h(kit.TagsInput, given);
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

behave("tags input: the app's tags", behaviour.checkTagsAppValue);
behave('tags input: sorted tags told', behaviour.checkTagsSorted);
behave('tags input: a suggestion clicked', behaviour.checkTagsSuggestionClick);
behave('tags input: the suggestions after a tag', behaviour.checkTagsSuggestionsAfterAdd);
behave('tags input: a paste', behaviour.checkTagsPaste);
behave('tags input: a drag let go', behaviour.checkTagsDragLetGo);
behave('tags input: each message its time', behaviour.checkTagsMessageTime);
behave('tags input: what a form sends', behaviour.checkTagsForm);
test('tags input: two on a page', async () => {
    const one = () => h(kit.TagsInput, { defaultValue: ['vue'] });
    const { host } = await render(h('div', null, one(), one()));
    await behaviour.checkTagsTwo(drive, host);
});
behave('tags input: taken away', behaviour.checkTagsUnmount);

test('no errors or React warnings', () => assert.deepEqual(errors, []));
