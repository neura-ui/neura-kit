import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { React, act, cleanup, errors, h, kit, render, teardown } from './support/dom.mjs';
import { likeABrowser, stubMotion } from '../../shared/test/live.mjs';
import { DIALOG_CHECKS } from '../../shared/test/dialogs-behaviour.mjs';

/** The keyboard and the names of the dialogs, under <StrictMode> (shared/test/dialogs-behaviour.mjs). */
likeABrowser(window);
stubMotion(window);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

afterEach(cleanup);
after(teardown);

const run = async (fn) => {
    await act(async () => void (await fn()));
    for (let i = 0; i < 3; i++) await act(() => pause(20));
};
const drive = {
    kit,
    run,
    items: (type, props, draw) => h(type, props, draw()),
    async show(draw) {
        let change = null;
        const Page = () => {
            const [state, set] = React.useState({});
            const dialog = kit.useDialog();
            change = (next) => set((before) => ({ ...before, ...next }));
            return draw({ el: h, state, set: change, dialog });
        };
        await render(h(kit.DialogProvider, null, h(Page)));
        return (next) => run(() => change(next));
    },
};

for (const [name, check] of Object.entries(DIALOG_CHECKS)) test(name, () => check(drive));

test('no error was thrown', () => assert.deepEqual(errors, []));
