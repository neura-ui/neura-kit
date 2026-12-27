import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import fr from '@neura-kit/core/lang/fr';
import { Vue, errors, cleanup, h, kit, render, settle, teardown } from './support/dom.mjs';
import { likeABrowser, play, stubMotion } from '../../shared/test/live.mjs';
import { byName } from '../../shared/test/markup.mjs';
import { filtersProps } from '../../shared/test/described.mjs';
import { FILTERS_BEHAVIOUR } from '../../shared/test/filter-behaviour.mjs';
import { checkFiltersState, filtersStates, listenFilters } from '../../shared/test/filter-bars.mjs';

/**
 * The filters against the Blade view as Alpine runs it (tests/fixtures/filters-states.json,
 * from tests/js/parity/filters-states.test.ts): each state drawn from its case, played, then
 * checked (shared/test/filter-bars.mjs). An x-model state is an app holding the v-model.
 */

likeABrowser(window);
const motion = stubMotion(window);
const heard = listenFilters(window);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const icon = () => h('svg', null, [h('path')]);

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
        const model = Vue.shallowRef(state.model);
        const app = () => h(kit.Filters, { ...props, modelValue: model.value, 'onUpdate:modelValue': (filters) => (model.value = filters) });
        const { host } = await render('model' in state ? app : () => h(kit.Filters, props));
        const root = host.firstElementChild;
        await pause(20);
        heard.length = 0;
        await play(root, state.steps, {
            wait: pause,
            sync: async (next) => {
                model.value = next;
                await settle();
            },
        });
        await pause(20);
        checkFiltersState(state, root, [...heard], model.value);
        motion.manual(false);
    });
}

/** The behaviour checks' props, as Vue takes them: the value as v-model. */
const vue = ({ value, onKeyDown, ...rest }) => ({ ...rest, ...(value === undefined ? {} : { modelValue: value }), ...(onKeyDown ? { onKeydown: onKeyDown } : {}) });
const drive = {
    pause,
    async mount({ trigger, ...props }, messages) {
        const given = Vue.shallowRef(props);
        const slots = trigger ? { trigger: () => h('button', { type: 'button' }, trigger) } : undefined;
        const bar = () => h(kit.Filters, vue(given.value), slots);
        const { host, app } = await render(messages ? () => h(kit.NeuraKitProvider, { locale: 'fr', messages }, { default: bar }) : bar);
        await pause(20);
        return {
            current: () => host.firstElementChild,
            play: (steps) => play(host.firstElementChild, steps, { wait: pause }),
            update: async (next) => {
                given.value = next;
                await settle();
                await pause(80);
            },
            unmount: async () => app.unmount(),
        };
    },
};
drive.pair = async (props) => {
    const { host } = await render(() => h('div', [h(kit.Filters, props), h(kit.Filters, props)]));
    await pause(20);
    return [0, 1].map((n) => ({ current: () => host.firstElementChild.children[n], play: (steps) => play(host.firstElementChild.children[n], steps, { wait: pause }) }));
};
for (const [name, check] of Object.entries(FILTERS_BEHAVIOUR)) test(`filters: ${name}`, () => check(drive, fr));

test('v-model: filters changed in place reach the bar', async () => {
    const model = Vue.ref([{ id: 'f1', field: 'title', operator: 'is', values: ['a'] }]);
    const { host } = await render(() => h(kit.Filters, { fields: [{ key: 'title', type: 'text' }], modelValue: model.value, 'onUpdate:modelValue': (filters) => (model.value = filters) }));
    model.value[0].values[0] = 'b';
    model.value.push({ id: 'f2', field: 'title', operator: 'is', values: ['c'] });
    await settle();
    assert.deepEqual([...host.querySelectorAll('[data-filter-input]')].map((input) => input.value), ['b', 'c']);
});

test('no errors or Vue warnings', () => assert.deepEqual(errors, []));
