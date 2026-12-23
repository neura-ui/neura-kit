import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import fr from '@neura-kit/core/lang/fr';
import { Vue, errors, cleanup, h, kit, render, settle, teardown, wait } from './support/dom.mjs';
import { likeABrowser, play, stubMotion } from '../../shared/test/live.mjs';
import { byName } from '../../shared/test/markup.mjs';
import { adapt } from '../../shared/test/described.mjs';
import { EMOJI_BEHAVIOUR } from '../../shared/test/emoji-behaviour.mjs';
import { EMOJI_TOGGLE, emoji, RECENT_KEY, addNote, caughtEmojis, checkEmojiState, emojiStates, listenEmojis, placeCaret } from '../../shared/test/emojis.mjs';

/**
 * The emoji picker against the Blade view as Alpine runs it (tests/fixtures/emoji-states.json,
 * from tests/js/parity/emoji-states.test.ts): each state drawn from its case, played, then
 * checked (shared/test/emojis.mjs). A wire:model case is an app holding the v-model, which
 * takes each change back, as Livewire does.
 */

likeABrowser(window);
const motion = stubMotion(window);
const heard = listenEmojis(window);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

afterEach(async () => {
    document.activeElement?.blur?.();
    await cleanup();
    motion.manual(false);
    document.querySelector('#note')?.remove();
    localStorage.clear();
});
after(teardown);

for (const state of emojiStates()) {
    test(state.name, async () => {
        motion.reset();
        if (state.manual) motion.manual(true, null, { now: true });
        if (state.recent !== undefined) localStorage.setItem(RECENT_KEY, state.recent);
        const note = addNote(document, state.note);
        const entry = byName[state.case];
        const props = entry.component ? adapt(entry).props : {};
        const changes = [];
        const model = Vue.shallowRef(state.model);
        const app = () => h(kit.EmojiPicker, { ...props, modelValue: model.value, 'onUpdate:modelValue': (next) => (changes.push(next), (model.value = next)) });
        const { host } = await render('model' in state ? app : () => h(kit.EmojiPicker, props));
        const root = host.firstElementChild;
        await wait(20);
        placeCaret(state, root, note);
        heard.length = 0;
        await play(root, state.steps, {
            wrap: (fn) => (heard.push('|'), fn()),
            wait: pause,
            sync: async (next) => {
                model.value = next.value;
                await settle();
            },
        });
        await pause(20);
        checkEmojiState(state, caughtEmojis(root, note, heard), changes);
        motion.manual(false);
    });
}

/** The behaviour checks' props, as Vue takes them: the value as v-model. */
const vue = ({ value, onKeyDown, ...rest }) => ({ ...rest, ...(value === undefined ? {} : { modelValue: value }), ...(onKeyDown ? { onKeydown: onKeyDown } : {}) });
const drive = {
    pause,
    async mount(first, messages) {
        const given = Vue.shallowRef(first);
        const picker = () => h(kit.EmojiPicker, vue(given.value));
        const { host, app } = await render(messages ? () => h(kit.NeuraKitProvider, { locale: 'fr', messages }, { default: picker }) : picker);
        await wait(20);
        return {
            current: () => host.firstElementChild,
            play: (steps) => play(host.firstElementChild, steps, { wait: pause }),
            update: async (next) => {
                given.value = next;
                await settle();
                await pause(80);
            },
            unmount: async () => app.unmount(),
        };
    },
};
for (const [name, check] of Object.entries(EMOJI_BEHAVIOUR)) test(`emojis: ${name}`, () => check(drive, fr));

test("emojis: a field Vue holds (v-model) takes them at its caret, for `for`; the label and the hint as slots", async () => {
    const text = Vue.ref('Hi you');
    const { host } = await render(() => h('div', [Vue.withDirectives(h('textarea', { id: 'reply', 'onUpdate:modelValue': (next) => (text.value = next) }), [[Vue.vModelText, text.value]]), h(kit.EmojiPicker, { variant: 'button', for: 'reply' }), h(kit.EmojiPicker, null, { label: () => h('b', 'Face'), hint: () => 'One' })]));
    await wait(20);
    const [reply, picker, field] = host.firstElementChild.children;
    reply.setSelectionRange(2, 2);
    await play(picker, [{ click: EMOJI_TOGGLE }, { wait: 100 }, { click: emoji(1) }, { wait: 100 }], { wait: pause });
    assert.equal(text.value, 'Hi😀 you');
    assert.deepEqual([reply.value, reply.selectionStart, document.activeElement === reply], ['Hi😀 you', 4, true]);
    assert.equal(field.querySelector('label').innerHTML, '<b>Face</b>');
    assert.equal(field.querySelector('p').textContent, 'One');
});

test('no errors or Vue warnings', () => assert.deepEqual(errors, []));
