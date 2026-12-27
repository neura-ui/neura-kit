import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Vue, cleanup, errors, h, kit, render, settle, teardown } from './support/dom.mjs';
import { likeABrowser, stubMotion } from '../../shared/test/live.mjs';
import { DIALOG_CHECKS } from '../../shared/test/dialogs-behaviour.mjs';

/** The keyboard and the names of the dialogs (shared/test/dialogs-behaviour.mjs). */
likeABrowser(window);
stubMotion(window);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

afterEach(cleanup);
after(teardown);

const run = async (fn) => {
    await fn();
    await settle();
    await pause(40);
};
const el = (type, props, ...children) => (typeof type === 'string' ? h(type, props, children) : h(type, props, { default: () => children }));
const drive = {
    kit,
    run,
    items: (type, props, draw) => h(type, props, { menu: draw }),
    async show(draw) {
        const state = Vue.reactive({});
        const set = (next) => void Object.assign(state, next);
        const Page = {
            setup() {
                const dialog = kit.useDialog();
                return () => draw({ el, state, set, dialog });
            },
        };
        await render(() => h(kit.DialogProvider, null, () => h(Page)));
        return (next) => run(() => set(next));
    },
};

for (const [name, check] of Object.entries(DIALOG_CHECKS)) test(name, () => check(drive));

test('no error was thrown', () => assert.deepEqual(errors, []));
