import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanup, errors, h, kit, render, settle, teardown, Vue } from './support/dom.mjs';
import { likeABrowser, play, stubEditing, stubMedia, stubMentionLayout, stubMotion } from '../../shared/test/live.mjs';
import { checkMentionState, listenMentions, mentionCase, mentionStates } from '../../shared/test/mentions.mjs';
import * as behaviour from '../../shared/test/mention-behaviour.mjs';

/**
 * The mention input against the Blade view as Alpine runs it (tests/fixtures/mention-states.json,
 * from tests/js/parity/mention-states.test.ts): each state drawn from its described case, played,
 * then checked (shared/test/mentions.mjs); then what the states cannot show
 * (shared/test/mention-behaviour.mjs).
 */

const media = stubMedia(window);
stubMotion(window);
const editing = stubEditing(window);
stubMentionLayout(window);
likeABrowser(window);
const heard = listenMentions(window);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

afterEach(async () => {
    document.activeElement?.blur?.();
    await cleanup();
    media.reset();
    editing.handled = true;
});
after(teardown);

for (const state of mentionStates()) {
    test(`mention input: ${state.name}`, async () => {
        media.reset({ reduced: !!state.reduced });
        editing.handled = !state.refused;
        heard.length = 0;
        const { props } = mentionCase(state.case);
        const { host } = await render(() => h(kit.MentionInput, props));
        await pause(20);
        await play(host.firstElementChild, state.steps, { wait: pause });
        await pause(10);
        checkMentionState(state, host.firstElementChild, [...heard]);
    });
}

const drive = {
    async mount(name, props) {
        const given = Vue.shallowRef(props);
        const { host, app } = await render(() => h(kit[name], given.value));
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
    key: async (el, key) => {
        el.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
        await settle();
    },
    pause,
    editing,
    /** The text as the app gives it (v-model), and what the app hears. */
    model: (value, heard) => ({ modelValue: value, 'onUpdate:modelValue': (text) => heard.push(text) }),
    /** The mentions as the app gives them (v-model:mentions). */
    mentions: (mentions) => ({ mentions }),
    /** What a person chose, what was sent and each change (the text, then its mentions), as the app hears them. */
    hooks: (added, sent, changes) => ({
        onMentionAdd: (mention) => added.push(mention),
        onSubmit: (detail) => sent.push(detail),
        'onUpdate:modelValue': (text) => changes.push([text]),
        'onUpdate:mentions': (mentions) => changes.at(-1).push(mentions),
    }),
};
const behave = (name, check) => test(name, () => check(drive));

behave("mention input: the app's text keeps the mentions it reads, never heard back", behaviour.checkMentionFromApp);
behave("mention input: the app's mentions", behaviour.checkMentionAppMentions);
behave('mention input: mentions that do not read as their token are left out', behaviour.checkMentionMismatched);
behave('mention input: new lists reach an open panel', behaviour.checkMentionNewLists);
behave('mention input: pressing outside or leaving shuts it', behaviour.checkMentionOutside);
behave('mention input: people with one id each listed', behaviour.checkMentionSameId);
behave('mention input: a chosen channel fades out as channels', behaviour.checkMentionFadeKind);
behave('mention input: drawn only in its motion, so it fades in', behaviour.checkMentionShownInMotion);
behave('mention input: a moving pointer makes an option active, a still one does not', behaviour.checkMentionHoverMoves);
behave('mention input: what the app hears', behaviour.checkMentionHeard);
behave('mention input: disabled', behaviour.checkMentionDisabled);
behave('mention input: taken away', behaviour.checkMentionUnmount);

test('no errors or Vue warnings', () => assert.deepEqual(errors, []));
