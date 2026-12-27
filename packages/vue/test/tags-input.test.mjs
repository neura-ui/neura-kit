import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Vue, errors, cleanup, h, kit, render, settle, teardown } from './support/dom.mjs';
import { likeABrowser, play, stubMotion } from '../../shared/test/live.mjs';
import { byName } from '../../shared/test/markup.mjs';
import { startingTags } from '../../shared/test/described.mjs';
import { checkTagsState, tagsFocus, tagsStates, widePage } from '../../shared/test/tags.mjs';
import * as behaviour from '../../shared/test/tags-behaviour.mjs';

/**
 * The tags input against the Blade view as Alpine runs it (tests/fixtures/tags-states.json,
 * from tests/js/parity/tags-states.test.ts): each state drawn from its case, played, then
 * checked (shared/test/tags.mjs). A wire:model case is an app holding the v-model, which takes
 * each change back, as Livewire does.
 */

likeABrowser(window);
const motion = stubMotion(window);
widePage(window);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
/** A case's props; the string cases' own. */
const STRING_CASES = { 'tags input: wire:model': { name: 'tags' }, 'tags input: wire:model.live, suggestions': { name: 'tags', suggestions: ['vue', 'react', 'svelte'] }, 'tags input: wire:model, sorted': { name: 'tags', sortTags: true } };
const props = (name) => (byName[name].component ? startingTags(byName[name].props) : (STRING_CASES[name] ?? {}));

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
        const given = props(state.case);
        // The app holding the tags, as wire:model does: each change taken back.
        const model = Vue.shallowRef(state.model);
        const draw = () => h(kit.TagsInput, { ...given, modelValue: model.value, 'onUpdate:modelValue': (next) => (sets.push(next), (model.value = next)) });
        const { host } = await render('model' in state ? draw : () => h(kit.TagsInput, given));
        const root = host.firstElementChild;
        await pause(20);
        await play(root, state.steps, {
            wait: pause,
            sync: async (next) => {
                model.value = next.value;
                await settle();
            },
        });
        await pause(state.manual ? 20 : 250);
        checkTagsState(state, root, { focus: tagsFocus(root), sets, value: model.value });
        motion.manual(false);
    });
}

/** The behaviour checks' props, as Vue takes them: the tags as v-model. */
const vue = ({ value, onChange, ...rest }) => ({ ...rest, ...(value === undefined ? {} : { modelValue: value }), ...(onChange ? { 'onUpdate:modelValue': onChange } : {}) });
const drive = {
    async mount(props) {
        const given = Vue.shallowRef(props);
        const { host, app } = await render(() => h(kit.TagsInput, vue(given.value)));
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
    const { host } = await render(() => h('div', null, [one(), one()]));
    await behaviour.checkTagsTwo(drive, host);
});
behave('tags input: taken away', behaviour.checkTagsUnmount);

test('no errors or Vue warnings', () => assert.deepEqual(errors, []));
