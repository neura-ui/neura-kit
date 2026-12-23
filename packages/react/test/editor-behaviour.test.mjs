import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createRef, useState } from 'react';
import { errors, act, cleanup, h, kit, render, teardown } from './support/dom.mjs';
import { likeABrowser, noTransforms, stubMotion, widePage } from '../../shared/test/live.mjs';
import { editorPage, playEditor } from '../../shared/test/editors.mjs';
import { CHECKS } from '../../shared/test/editor-behaviour.mjs';

/** The editor as an app uses it: shared/test/editor-behaviour.mjs, the same checks as Vue's. */

likeABrowser(window);
const motion = stubMotion(window);
widePage(window);
noTransforms(window);
editorPage(window);
const pause = (ms) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));

afterEach(async () => {
    document.activeElement?.blur?.();
    await cleanup();
});
after(teardown);

const drive = {
    async mount(props, provider) {
        const ref = createRef();
        let give;
        function App() {
            const [given, set] = useState(props);
            give = set;
            const editor = h(kit.Editor, { ...given, ref });
            return provider ? h(kit.NeuraKitProvider, provider, editor) : editor;
        }
        const { host, root } = await render(h(App));
        await pause(60);
        return {
            current: () => host.firstElementChild,
            handle: () => ref.current,
            update: async (next) => {
                await act(async () => give(next));
                await pause(30);
            },
            unmount: () => act(async () => root.unmount()),
        };
    },
    async mountTwo(...both) {
        const { host, root } = await render(h('main', null, ...both.map((props, key) => h(kit.Editor, { ...props, key }))));
        await pause(60);
        return { roots: () => [...host.firstElementChild.children], unmount: () => act(async () => root.unmount()) };
    },
    act: (fn) => act(async () => fn()),
    play: (root, steps) => playEditor(root, steps, { wrap: (fn) => act(fn), wait: pause }),
    pause,
};
for (const [name, check] of Object.entries(CHECKS)) {
    test(`editor: ${name}`, async () => {
        motion.reset();
        window.localStorage.clear();
        await check(drive, window);
    });
}

test('no errors or React warnings', () => assert.deepEqual(errors, []));
