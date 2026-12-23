import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import fr from '@neura-kit/core/lang/fr';
import { Vue, cleanup, errors, h, kit, render, settle, teardown } from './support/dom.mjs';
import { make } from './support/slots.mjs';
import { likeABrowser, noTransforms, stubClipboard, stubMotion, widePage } from '../../shared/test/live.mjs';
import { classesOnPage } from '../../shared/test/classes.mjs';
import { checkServedTable, checkTable, checkTableState, playTable, drawnAlone, tableCases, tableSets, tableStates } from '../../shared/test/tables.mjs';

/** The table against the Livewire table's HTML for each of its states (shared/test/tables.mjs). */

likeABrowser(window);
noTransforms(window);
widePage(window);
stubMotion(window);
const copied = stubClipboard(window);
const pause = async (ms) => {
    await new Promise((resolve) => setTimeout(resolve, ms));
    await settle();
};
const icon = () => h('svg', null, [h('path')]);
const sets = tableSets(h, icon);

afterEach(cleanup);
after(teardown);

const { renderToString } = await import('vue/server-renderer');
const page = (props, slots, locale) => h(kit.NeuraKitProvider, locale === 'fr' ? { locale, messages: fr } : { locale }, () => make(kit.Table, props, slots));

const mount = async (props, slots = {}, locale = 'en') => {
    const given = Vue.shallowRef(props);
    const { host } = await render(() => page(given.value, slots, locale));

    return {
        root: () => host.firstElementChild,
        update: async (next) => {
            given.value = { ...given.value, ...next };
            await settle();
        },
        click: async (el) => {
            el.click();
            await settle();
        },
        fire: async (el, event) => {
            el.dispatchEvent(event);
            await settle();
        },
    };
};

const only = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
for (const entry of tableCases) {
    if (only && !only.test(entry.name)) continue;
    test(entry.name, async () => {
        await checkTable(entry, sets, mount);
        // font-base: a class the view's box label writes, which Tailwind has no rule for.
        assert.deepEqual(classesOnPage().missing.filter((name) => name !== 'font-base'), [], 'every class has a rule in the compiled sheet');
    });
}


const app = (problems, given) => {
    const made = Vue.createSSRApp({ render: () => page(...given) });
    made.config.warnHandler = (message) => problems.push(message);
    made.config.errorHandler = (error) => problems.push(String(error));

    return made;
};
const served = {
    server: (...given) => renderToString(app([], given)),
    async hydrate(host, ...given) {
        const problems = [];
        const made = app(problems, given);
        made.mount(host);
        await settle();

        return { problems, unmount: async () => made.unmount() };
    },
};
for (const entry of tableCases.filter(drawnAlone)) if (!only || only.test(entry.name)) test(`on the server: ${entry.name}`, () => checkServedTable(entry, sets, served));

const alive = {
    copied,
    play: (root, steps) =>
        playTable(root, steps, {
            wrap: async (fn) => {
                fn();
                await settle();
            },
            wait: pause,
        }),
};
for (const state of tableStates()) if (!only || only.test(state.name)) test(`live: ${state.name}`, () => checkTableState(state, sets, mount, alive));

test('no errors or Vue warnings', () => assert.deepEqual(errors.map(String), []));
