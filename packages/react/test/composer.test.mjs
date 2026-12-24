import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { useState } from 'react';
import { errors, act, cleanup, h, kit, render, teardown } from './support/dom.mjs';
import { likeABrowser, play, stubMotion } from '../../shared/test/live.mjs';
import { checkComposerState, composerStates, listenComposers, stubComposerLayout } from '../../shared/test/composers.mjs';
import { composerElement } from './support/composers.mjs';
import * as behaviour from '../../shared/test/composer-behaviour.mjs';

/**
 * The composer against the Blade view as Alpine runs it (tests/fixtures/composer-states.json,
 * from tests/js/parity/composer-states.test.ts): each state drawn from its case, played, then
 * checked (shared/test/composers.mjs).
 */

likeABrowser(window);
const motion = stubMotion(window);
stubComposerLayout(window);
const heard = listenComposers(window);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

afterEach(async () => {
    document.activeElement?.blur?.();
    await cleanup();
    motion.manual(false);
});
after(teardown);

for (const state of composerStates()) {
    test(state.name, async () => {
        motion.reset();
        if (state.manual) motion.manual(true, null, { now: true });
        heard.length = 0;
        let model = state.model;
        // The app holding the text (its state), as an x-model does.
        function App() {
            const [text, setText] = useState(state.model);
            model = text;
            return composerElement(state.case, { value: text, onChange: (event) => setText(event.target.value) });
        }
        const { host } = await render(state.model !== undefined ? h(App) : composerElement(state.case));
        const root = host.firstElementChild;
        if (state.manual) await motion.tick(1);
        await pause(20);
        await play(root, state.steps, { wrap: (fn) => act(fn), wait: pause });
        await pause(state.manual ? 20 : 200);
        checkComposerState(state, root, { heard: [...heard], model });
    });
}

const drive = {
    async mount(props) {
        let give;
        // The app holding the props, its text among them (a controlled value it keeps up to date).
        function App() {
            const [given, set] = useState(props);
            give = set;
            const { send, autofocus, onChange, fixed, ...rest } = given;
            return h(kit.Composer, {
                ...rest,
                ...(autofocus === undefined ? {} : { autoFocus: autofocus }),
                ...(send ? { submit: h('button', { type: 'submit' }, 'Send') } : {}),
                ...(onChange ? { onChange: (event) => (onChange(event), fixed || set((now) => ({ ...now, value: event.target.value }))) } : {}),
            });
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
    /** The text as the app gives it, and what the app hears. */
    model: (value, heard) => ({ value, onChange: (event) => heard.push(event.target.value) }),
    /** The app's text, kept whatever is typed. */
    fixed: (value) => ({ value, onChange: () => {}, fixed: true }),
    /** Each text sent (Enter), as the app hears it. */
    hooks: (sent) => ({ onComposerSubmit: (text) => sent.push(text) }),
};
const behave = (name, check) => test(name, () => check(drive));

behave('composer: the text the app sets', behaviour.checkComposerAppText);
behave('composer: new props', behaviour.checkComposerNewProps);
behave('composer: the focus asked for', behaviour.checkComposerFocus);
behave('composer: taken away', behaviour.checkComposerUnmount);
behave('composer: its default text', behaviour.checkComposerDefaultValue);
behave('composer: a key the app refuses', behaviour.checkComposerRefusedKey);

test('no errors or React warnings', () => assert.deepEqual(errors, []));
