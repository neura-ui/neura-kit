import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanup, errors, h, kit, render, settle, teardown } from './support/dom.mjs';
import { menuCases } from './support/menus.mjs';
import { likeABrowser, stubLayout, stubMotion } from '../../shared/test/live.mjs';
import { DROPDOWN_CHECKS } from '../../shared/test/dropdown-behaviour.mjs';

/** The dropdown with the keyboard (shared/test/dropdown-behaviour.mjs). */
stubLayout(window);
likeABrowser(window);
stubMotion(window);

afterEach(cleanup);
after(teardown);

const cases = menuCases(kit, h, () => h('svg'));
const drive = {
    async run(fn) {
        await fn();
        await settle();
    },
    mount: async (name) => (await render(cases[name])).host,
};

for (const [name, check] of Object.entries(DROPDOWN_CHECKS)) test(name, () => check(drive));

test('no error was thrown', () => assert.deepEqual(errors, []));
