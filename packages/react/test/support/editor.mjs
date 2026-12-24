import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { useState } from 'react';
import { errors, act, cleanup, h, kit, render, teardown } from './dom.mjs';
import { likeABrowser, noTransforms, stubMotion, widePage } from '../../../shared/test/live.mjs';
import { byName } from '../../../shared/test/markup.mjs';
import { adapt } from '../../../shared/test/described.mjs';
import { checkEditorState, editorFocus, editorPage, editorStates, hearEditor, playEditor } from '../../../shared/test/editors.mjs';

/**
 * The editor against the Blade view as Alpine runs it (tests/fixtures/editor-states.json, from
 * tests/js/parity/editor-states.test.ts): each state drawn from its case, with its document,
 * played, then checked (shared/test/editors.mjs). The app holds the value and takes each
 * change back, as wire:model does.
 */

likeABrowser(window);
const motion = stubMotion(window);
widePage(window);
noTransforms(window);
editorPage(window);
const heard = hearEditor(window);
const pause = (ms) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));

/** A case as React takes it: its document, and its props (class as className). */
const build = (name) => {
    const { class: className, defaultValue, ...props } = adapt(byName[name], () => null).props;
    return [defaultValue ?? null, { ...props, ...(className === undefined ? {} : { className }) }];
};

afterEach(async () => {
    document.activeElement?.blur?.();
    await cleanup();
});
after(teardown);

/** The states of one part, a test each, and nothing thrown nor warned of along the way. */
export function replayEditors(part) {
    for (const state of editorStates(part)) {
        test(state.name, async () => {
            motion.reset();
            window.localStorage.clear();
            heard.length = 0;
            const { state: document = undefined, ...config } = state.config;
            const [first, props] = build(state.case);
            const start = document === undefined ? first : document;
            let value = start;
            let give = () => {};
            function App() {
                const [held, set] = useState(start);
                value = held;
                give = set;
                return h(kit.Editor, { ...props, ...config, value: held, onChange: set });
            }
            const { host } = await render(h(App));
            const root = host.firstElementChild;
            await pause(60);
            await playEditor(root, state.steps, { wrap: (fn) => act(fn), wait: pause, sync: async (next) => give(next) });
            checkEditorState(state, root, { heard, value, at: editorFocus(root) });
        });
    }

    test('no errors or React warnings', () => assert.deepEqual(errors, []));
}
