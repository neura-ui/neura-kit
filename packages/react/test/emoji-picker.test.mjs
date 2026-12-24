import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { StrictMode, useState } from 'react';
import fr from '@neura-kit/core/lang/fr';
import { errors, act, cleanup, h, kit, render, teardown } from './support/dom.mjs';
import { likeABrowser, play, stubMotion } from '../../shared/test/live.mjs';
import { byName } from '../../shared/test/markup.mjs';
import { adapt } from '../../shared/test/described.mjs';
import { EMOJI_BEHAVIOUR } from '../../shared/test/emoji-behaviour.mjs';
import { EMOJI_TOGGLE, emoji, RECENT_KEY, addNote, caughtEmojis, checkEmojiState, emojiStates, listenEmojis, placeCaret } from '../../shared/test/emojis.mjs';

/**
 * The emoji picker against the Blade view as Alpine runs it (tests/fixtures/emoji-states.json,
 * from tests/js/parity/emoji-states.test.ts): each state drawn from its case, played, then
 * checked (shared/test/emojis.mjs). A wire:model case is an app holding the value, which
 * takes each change back, as Livewire does.
 */

likeABrowser(window);
const motion = stubMotion(window);
const heard = listenEmojis(window);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
/** Time for the emojis to come (a file apart) and be drawn. */
const settled = (ms = 20) => act(() => pause(ms));
/** A case's props, as React names them. */
const props = (entry) => {
    if (!entry.component) return {};
    const { class: className, ...rest } = adapt(entry).props;
    return className ? { ...rest, className } : rest;
};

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
        const given = props(byName[state.case]);
        const changes = [];
        let give;
        function App() {
            const [value, set] = useState(state.model);
            give = set;
            return h(kit.EmojiPicker, { ...given, value, onChange: (next) => (changes.push(next), set(next)) });
        }
        const { host } = await render('model' in state ? h(App) : h(kit.EmojiPicker, given));
        const root = host.firstElementChild;
        await settled();
        placeCaret(state, root, note);
        heard.length = 0;
        await play(root, state.steps, { wrap: (fn) => (heard.push('|'), act(fn)), wait: pause, sync: (next) => act(async () => give(next.value)) });
        await pause(20);
        checkEmojiState(state, caughtEmojis(root, note, heard), changes);
        motion.manual(false);
    });
}

const drive = {
    pause,
    async mount(first, messages) {
        let give;
        function App() {
            const [given, set] = useState(first);
            give = set;
            const picker = h(kit.EmojiPicker, given);
            return messages ? h(kit.NeuraKitProvider, { locale: 'fr', messages }, picker) : picker;
        }
        const { host, root } = await render(h(StrictMode, null, h(App)));
        await settled();
        return {
            current: () => host.firstElementChild,
            play: (steps) => play(host.firstElementChild, steps, { wrap: (fn) => act(fn), wait: pause }),
            update: async (next) => {
                await act(async () => give(next));
                await pause(80);
            },
            unmount: () => act(async () => root.unmount()),
        };
    },
};
for (const [name, check] of Object.entries(EMOJI_BEHAVIOUR)) test(`emojis: ${name}`, () => check(drive, fr));

test("emojis: a field React holds (value and onChange) takes them at its caret, for `for`", async () => {
    const heard = [];
    function App() {
        const [text, set] = useState('Hi you');
        return h('div', null, h('textarea', { id: 'reply', value: text, onChange: (event) => (heard.push(event.target.value), set(event.target.value)) }), h(kit.EmojiPicker, { variant: 'button', for: 'reply' }));
    }
    const { host } = await render(h(StrictMode, null, h(App)));
    await settled();
    const [reply, picker] = host.firstElementChild.children;
    reply.setSelectionRange(2, 2);
    await play(picker, [{ click: EMOJI_TOGGLE }, { wait: 100 }, { click: emoji(1) }, { wait: 100 }], { wrap: (fn) => act(fn), wait: pause });
    assert.deepEqual(heard, ['Hi😀 you']);
    assert.deepEqual([reply.value, reply.selectionStart, document.activeElement === reply], ['Hi😀 you', 4, true]);
});

test('no errors or React warnings', () => assert.deepEqual(errors, []));
