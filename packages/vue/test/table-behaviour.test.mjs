import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import fr from '@neura-kit/core/lang/fr';
import { Vue, cleanup, errors, fire, h, key, kit, render, settle, teardown, type, until, wait } from './support/dom.mjs';
import { likeABrowser, noTransforms, stubMotion, widePage } from '../../shared/test/live.mjs';
import { TABLE_CHECKS, checkPageWindow } from '../../shared/test/table-behaviour.mjs';

/** What the table does in a page (shared/test/table-behaviour.mjs), in Vue. */

likeABrowser(window);
noTransforms(window);
widePage(window);
stubMotion(window);

afterEach(cleanup);
after(teardown);

/** The tests' names for props, as Vue takes them: v-model:selected, a slot for each cell drawn by the app. */
const slotsOf = ({ renderCell = {}, toolbar }) => ({
    ...Object.fromEntries(Object.entries(renderCell).map(([name, draw]) => [`cell-${name}`, ({ cell, row, column }) => draw(cell, row, column)])),
    ...(toolbar ? { toolbar: () => toolbar } : {}),
});
const vue = ({ renderCell, toolbar, className, onSelectedChange, ...props }) => ({ ...props, ...(className ? { class: className } : {}), ...(onSelectedChange ? { 'onUpdate:selected': onSelectedChange } : {}) });

const drive = {
    h,
    icon: () => h('svg', null, [h('path')]),
    async mount(props, { dialog = false, config, locale = 'en' } = {}) {
        const given = Vue.shallowRef(props);
        // The slots of a template keep their functions from one drawing to the next.
        const slots = slotsOf(props);
        const table = () => h(kit.Table, vue(given.value), slots);
        const { host, app } = await render(() => h(kit.NeuraKitProvider, { config, ...(locale === 'fr' ? { locale, messages: fr } : {}) }, () => (dialog ? h(kit.DialogProvider, null, table) : table())));
        return {
            root: () => host.firstElementChild,
            update: async (next) => {
                given.value = { ...given.value, ...next };
                await settle();
            },
            unmount: async () => {
                app.unmount();
                await settle();
            },
        };
    },
    wrap: async (fn) => {
        fn();
        await wait(0);
    },
    click: (el) => fire(el, new window.MouseEvent('click', { bubbles: true, cancelable: true, button: 0, detail: 1 })),
    fire,
    key,
    type,
    pause: wait,
    until: async (check) => assert.ok(await until(check, 2000), `never: ${check}`),
};

const only = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
for (const [name, check] of TABLE_CHECKS) if (!only || only.test(name)) test(`table: ${name}`, () => check(drive));
test("the page numbers are Laravel's", checkPageWindow);

test('no errors or Vue warnings', () => assert.deepEqual(errors.map(String), []));
