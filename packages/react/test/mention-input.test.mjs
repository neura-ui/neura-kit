import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { act, cleanup, errors, h, kit, render, teardown } from './support/dom.mjs';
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
const react = ({ class: className, style, ...props }) => ({
    ...props,
    ...(className === undefined ? {} : { className }),
    ...(typeof style === 'string' ? { style: Object.fromEntries(style.split(';').filter((part) => part.includes(':')).map((part) => part.split(':').map((side) => side.trim())).map(([name, given]) => [name.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase()), given])) } : {}),
});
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
        const { host } = await render(h(kit.MentionInput, react(props)));
        await pause(20);
        await play(host.firstElementChild, state.steps, { wrap: (fn) => act(fn), wait: pause });
        await pause(10);
        checkMentionState(state, host.firstElementChild, [...heard]);
    });
}

const drive = {
    async mount(name, props) {
        const draw = (given) => h(kit[name], given);
        const { host, root, rerender } = await render(draw(props));
        await pause(20);
        return {
            current: () => host.firstElementChild,
            update: async (next) => {
                await rerender(draw(next));
                await pause(10);
            },
            unmount: () => act(async () => root.unmount()),
        };
    },
    play: (el, steps) => play(el, steps, { wrap: (fn) => act(fn), wait: pause }),
    key: (el, key) => act(async () => el.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))),
    pause,
    editing,
    /** The text as the app gives it, and what the app hears. */
    model: (value, heard) => ({ value, onChange: (text) => heard.push(text) }),
    /** The mentions as the app gives them. */
    mentions: (mentions) => ({ mentions }),
    /** What a person chose, what was sent and each change (the text and its mentions), as the app hears them. */
    hooks: (added, sent, changes) => ({ onMentionAdd: (mention) => added.push(mention), onSubmit: (detail) => sent.push(detail), onChange: (text, mentions) => changes.push([text, mentions]) }),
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

test('no errors or React warnings', () => assert.deepEqual(errors, []));
