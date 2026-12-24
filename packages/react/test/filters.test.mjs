import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { StrictMode, useState } from 'react';
import fr from '@neura-kit/core/lang/fr';
import { errors, act, cleanup, h, kit, render, teardown } from './support/dom.mjs';
import { likeABrowser, play, stubMotion } from '../../shared/test/live.mjs';
import { byName } from '../../shared/test/markup.mjs';
import { filtersProps } from '../../shared/test/described.mjs';
import { FILTERS_BEHAVIOUR } from '../../shared/test/filter-behaviour.mjs';
import { checkFiltersState, filtersStates, listenFilters } from '../../shared/test/filter-bars.mjs';

/**
 * The filters against the Blade view as Alpine runs it (tests/fixtures/filters-states.json,
 * from tests/js/parity/filters-states.test.ts): each state drawn from its case, played, then
 * checked (shared/test/filter-bars.mjs). An x-model state is an app holding the filters.
 */

likeABrowser(window);
const motion = stubMotion(window);
const heard = listenFilters(window);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const icon = () => h('svg', null, h('path'));

afterEach(async () => {
    document.activeElement?.blur?.();
    await cleanup();
    motion.manual(false);
});
after(teardown);

for (const state of filtersStates()) {
    test(state.name, async () => {
        motion.reset();
        if (state.manual) motion.manual(true, null, { now: true });
        const props = filtersProps(byName[state.case].props, icon);
        let give;
        let held = state.model;
        function App() {
            const [value, set] = useState(state.model);
            give = set;
            held = value;
            return h(kit.Filters, { ...props, value, onChange: set });
        }
        const { host } = await render('model' in state ? h(App) : h(kit.Filters, props));
        const root = host.firstElementChild;
        await pause(20);
        heard.length = 0;
        await play(root, state.steps, { wrap: (fn) => act(fn), wait: pause, sync: (next) => act(async () => give(next)) });
        await pause(20);
        checkFiltersState(state, root, [...heard], held);
        motion.manual(false);
    });
}

const drive = {
    pause,
    async mount({ trigger, ...props }, messages) {
        let give;
        function App() {
            const [given, set] = useState(props);
            give = set;
            const bar = h(kit.Filters, { ...given, ...(trigger ? { trigger: h('button', { type: 'button' }, trigger) } : {}) });
            return messages ? h(kit.NeuraKitProvider, { locale: 'fr', messages }, bar) : bar;
        }
        const { host, root } = await render(h(StrictMode, null, h(App)));
        await pause(20);
        return {
            current: () => host.firstElementChild,
            play: (steps) => play(host.firstElementChild, steps, { wrap: (fn) => act(fn), wait: pause }),
            update: async (next) => {
                await act(async () => give(next));
                await pause(80);
            },
            unmount: () => act(async () => root.unmount()),
        };
    },
};
drive.pair = async (props) => {
    const { host } = await render(h(StrictMode, null, h('div', null, h(kit.Filters, props), h(kit.Filters, props))));
    await pause(20);
    return [0, 1].map((n) => ({ current: () => host.firstElementChild.children[n], play: (steps) => play(host.firstElementChild.children[n], steps, { wrap: (fn) => act(fn), wait: pause }) }));
};
for (const [name, check] of Object.entries(FILTERS_BEHAVIOUR)) test(`filters: ${name}`, () => check(drive, fr));

test('no errors or React warnings', () => assert.deepEqual(errors, []));
