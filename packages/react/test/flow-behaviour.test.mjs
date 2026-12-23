import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createRef } from 'react';
import { errors, act, cleanup, h, kit, pendingFrames, render, teardown, wait } from './support/dom.mjs';
import { likeABrowser } from '../../shared/test/live.mjs';
import { hearFlow, layFlow, playFlow, settledFlow } from '../../shared/test/flows.mjs';
import { CHECKS, WORDED, WORDS, checkWords } from '../../shared/test/flow-behaviour.mjs';

/** What the flow does beside the Blade states: shared/test/flow-behaviour.mjs. All under <StrictMode>. */

likeABrowser(window);
const page = layFlow(window);

afterEach(cleanup);
after(teardown);

const drive = {
    async mount(props, { settled = true } = {}) {
        const flow = createRef();
        const events = hearFlow(document.body);
        const { host, root, rerender } = await render(h(kit.Flow, { ...props, ref: flow }));
        if (settled) await settledFlow(events, wait, {});
        return {
            root: () => host.firstElementChild,
            handle: () => flow.current,
            act: async (fn) => {
                let result;
                await act(async () => {
                    result = fn();
                });
                await wait(25);
                return result;
            },
            play: (steps) => playFlow(host.firstElementChild, steps, { page, wait, wrap: (fn) => act(async () => fn()) }),
            update: async (next) => {
                await rerender(h(kit.Flow, { ...next, ref: flow }));
                await wait(25);
            },
            unmount: () => act(async () => root.unmount()),
        };
    },
    icon: (name) => h('svg', { 'data-test': name }),
    pendingFrames,
    wait,
};

for (const [name, check] of Object.entries(CHECKS)) {
    test(`flow: ${name}`, () => {
        page.reset();
        return check(drive, window, page);
    });
}

test("flow: the app's words", async () => {
    page.reset();
    const { host } = await render(h(kit.NeuraKitProvider, { messages: WORDS }, h(kit.Flow, { defaultValue: WORDED })));
    await wait(40);
    checkWords(host.firstElementChild);
});

test('no errors or React warnings', () => assert.deepEqual(errors, []));
