import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { act, cleanup, errors, h, kit, render, teardown } from './support/dom.mjs';
import { menuCases } from './support/menus.mjs';
import { likeABrowser, stubLayout, stubMotion } from '../../shared/test/live.mjs';
import { DROPDOWN_CHECKS } from '../../shared/test/dropdown-behaviour.mjs';

/** The dropdown with the keyboard, under <StrictMode> (shared/test/dropdown-behaviour.mjs). */
stubLayout(window);
likeABrowser(window);
stubMotion(window);

afterEach(cleanup);
after(teardown);

const cases = menuCases(kit, h, () => h('svg'));
const drive = {
    run: (fn) => act(async () => void (await fn())),
    mount: async (name) => (await render(cases[name]())).host,
};

for (const [name, check] of Object.entries(DROPDOWN_CHECKS)) test(name, () => check(drive));

test('no error was thrown', () => assert.deepEqual(errors, []));
