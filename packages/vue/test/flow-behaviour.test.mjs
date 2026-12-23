import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Vue, errors, cleanup, h, kit, pendingFrames, render, settle, teardown, wait } from './support/dom.mjs';
import { likeABrowser } from '../../shared/test/live.mjs';
import { hearFlow, layFlow, playFlow, settledFlow } from '../../shared/test/flows.mjs';
import { CHECKS, WORDED, WORDS, checkWords } from '../../shared/test/flow-behaviour.mjs';

/** What the flow does beside the Blade states: shared/test/flow-behaviour.mjs. */

likeABrowser(window);
const page = layFlow(window);

afterEach(cleanup);
after(teardown);

/** The checks' props, as Vue takes them: the value as v-model. */
const vue = ({ value, ...rest }) => ({ ...rest, ...(value === undefined ? {} : { modelValue: value }) });
const drive = {
    async mount(props, { settled = true } = {}) {
        const flow = Vue.ref(null);
        const given = Vue.shallowRef(props);
        const events = hearFlow(document.body);
        const { host, app } = await render(() => h(kit.Flow, { ...vue(given.value), ref: flow }));
        if (settled) await settledFlow(events, wait, {});
        return {
            root: () => host.firstElementChild,
            handle: () => flow.value,
            act: async (fn) => {
                const result = fn();
                await wait(25);
                return result;
            },
            play: (steps) => playFlow(host.firstElementChild, steps, { page, wait }),
            update: async (next) => {
                given.value = next;
                await settle();
                await wait(25);
            },
            unmount: async () => app.unmount(),
        };
    },
    icon: (name) => h('svg', { 'data-test': name }),
    pendingFrames,
    wait,
};

for (const [name, check] of Object.entries(CHECKS)) {
    test(`flow: ${name}`, () => {
        page.reset();
        return check(drive, window, page);
    });
}

test('flow: a diagram written to in place by the app', async () => {
    page.reset();
    const diagram = Vue.ref({ nodes: [{ id: 'a', data: { label: 'First' } }], edges: [] });
    const { host } = await render(() => h(kit.Flow, { modelValue: diagram.value, 'onUpdate:modelValue': (next) => (diagram.value = next) }));
    await wait(40);
    const labels = () => [...host.querySelectorAll('.flow-meta .flow-title')].map((el) => el.textContent);
    diagram.value.nodes.push({ id: 'b', position: { x: 300, y: 0 }, data: { label: 'Second' } });
    diagram.value.edges.push({ source: 'a', target: 'b' });
    await wait(25);
    assert.deepEqual(labels(), ['First', 'Second']);
    assert.equal(host.querySelectorAll('path.flow-edge').length, 1);
    diagram.value.nodes[0].data.label = 'Renamed';
    await wait(25);
    assert.deepEqual(labels(), ['Renamed', 'Second']);
});

test("flow: the app's words", async () => {
    page.reset();
    const { host } = await render(() => h(kit.NeuraKitProvider, { messages: WORDS }, () => h(kit.Flow, { defaultValue: WORDED })));
    await wait(40);
    checkWords(host.firstElementChild);
});

test('no errors or Vue warnings', () => assert.deepEqual(errors, []));
