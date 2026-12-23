import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { StrictMode, useState } from 'react';
import fr from '@neura-kit/core/lang/fr';
import { act, cleanup, errors, fire, h, key, kit, render, teardown, type, until } from './support/dom.mjs';
import { likeABrowser, noTransforms, stubMotion, widePage } from '../../shared/test/live.mjs';
import { TABLE_CHECKS, checkPageWindow } from '../../shared/test/table-behaviour.mjs';

/** What the table does in a page (shared/test/table-behaviour.mjs), in React. */

likeABrowser(window);
noTransforms(window);
widePage(window);
stubMotion(window);
const pause = (ms) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));

afterEach(cleanup);
after(teardown);

const drive = {
    h,
    icon: () => h('svg', null, h('path')),
    async mount(props, { strict = true, dialog = false, config, locale = 'en' } = {}) {
        let give;
        function App() {
            const [given, set] = useState(props);
            give = set;
            const table = h(kit.Table, given);
            return h(kit.NeuraKitProvider, { config, ...(locale === 'fr' ? { locale, messages: fr } : {}) }, dialog ? h(kit.DialogProvider, null, table) : table);
        }
        const { host, root } = await render(strict ? h(StrictMode, null, h(App)) : h(App), { strict });
        return {
            root: () => host.firstElementChild,
            update: (next) => act(async () => give((given) => ({ ...given, ...next }))),
            unmount: () => act(async () => root.unmount()),
        };
    },
    wrap: (fn) => act(async () => void fn()),
    click: (el) => fire(el, new window.MouseEvent('click', { bubbles: true, cancelable: true, button: 0, detail: 1 })),
    fire,
    key,
    type,
    pause,
    until: async (check) => assert.ok(await until(check, 2000), `never: ${check}`),
};

const only = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
for (const [name, check] of TABLE_CHECKS) if (!only || only.test(name)) test(`table: ${name}`, () => check(drive));
test("the page numbers are Laravel's", checkPageWindow);

test('no errors or React warnings', () => assert.deepEqual(errors, []));
