import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import fr from '@neura-kit/core/lang/fr';
import { renderToString } from 'react-dom/server';
import { act, cleanup, errors, h, kit, render, teardown } from './support/dom.mjs';
import { make } from './support/slots.mjs';
import { ignore } from '../../shared/test/dom.mjs';
import { likeABrowser, noTransforms, stubClipboard, stubMotion, widePage } from '../../shared/test/live.mjs';
import { classesOnPage } from '../../shared/test/classes.mjs';
import { checkServedTable, checkTable, checkTableState, playTable, drawnAlone, tableCases, tableSets, tableStates } from '../../shared/test/tables.mjs';

/** The table against the Livewire table's HTML for each of its states (shared/test/tables.mjs). */

// React 18 says it of a page drawn as a server does while there is a window, as here. A server
// has none, and the components then take useEffect: ssr.test.mjs holds them to say nothing there.
ignore(/useLayoutEffect does nothing on the server/);

likeABrowser(window);
noTransforms(window);
widePage(window);
stubMotion(window);
const copied = stubClipboard(window);
const pause = (ms) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));
const icon = () => h('svg', null, h('path'));
const sets = tableSets(h, icon);

afterEach(cleanup);
after(teardown);

const { hydrateRoot } = await import('react-dom/client');
const page = (props, slots, locale) => h(kit.NeuraKitProvider, locale === 'fr' ? { locale, messages: fr } : { locale }, make(kit.Table, props, slots));

const mount = async (props, slots = {}, locale = 'en') => {
    let given = props;
    const element = () => page(given, slots, locale);
    const { host, rerender } = await render(element());

    return {
        root: () => host.firstElementChild,
        update: async (next) => {
            given = { ...given, ...next };
            await rerender(element());
        },
        click: (el) => act(async () => el.click()),
        fire: (el, event) => act(async () => void el.dispatchEvent(event)),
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


const served = {
    server: (...given) => renderToString(page(...given)),
    async hydrate(host, ...given) {
        const problems = [];
        let root;
        await act(async () => {
            root = hydrateRoot(host, page(...given), { onRecoverableError: (error) => problems.push(String(error)) });
        });

        return { problems, unmount: () => act(async () => root.unmount()) };
    },
};
for (const entry of tableCases.filter(drawnAlone)) if (!only || only.test(entry.name)) test(`on the server: ${entry.name}`, () => checkServedTable(entry, sets, served));

const alive = { copied, play: (root, steps) => playTable(root, steps, { wrap: (fn) => act(async () => fn()), wait: pause }) };
for (const state of tableStates()) if (!only || only.test(state.name)) test(`live: ${state.name}`, () => checkTableState(state, sets, mount, alive));

test('no errors or React warnings', () => assert.deepEqual(errors, []));
