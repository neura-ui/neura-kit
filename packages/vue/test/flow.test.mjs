import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Vue, errors, cleanup, h, kit, render, teardown, wait } from './support/dom.mjs';
import { likeABrowser } from '../../shared/test/live.mjs';
import { byName } from '../../shared/test/markup.mjs';
import { flowProps } from '../../shared/test/described.mjs';
import { checkFlowState, flowIcons, flowStates, hearFlow, layFlow, playFlow, settledFlow } from '../../shared/test/flows.mjs';

/**
 * The flow against the Blade view as Alpine runs it (tests/fixtures/flow-states.json, from
 * tests/js/parity/flow-states.test.ts): each state drawn from its case, played, then checked
 * (shared/test/flows.mjs): the page, the events sent from the root, the emits.
 */

likeABrowser(window);
const page = layFlow(window);

/** Every emit, told apart as the events are. */
const EMITS = { onInit: 'init', onChange: 'change', onConnect: 'connect', onEdgeUpdate: 'edge-update', onEdgeInsert: 'edge-insert', onNodeAdd: 'node-add', onNodeSelect: 'node-select', onNodeRun: 'node-run', onNodeToggle: 'node-toggle', onNodeOpen: 'node-open', onNodesDeleted: 'nodes-deleted' };

afterEach(cleanup);
after(teardown);

for (const state of flowStates()) {
    test(state.name, async () => {
        page.reset();
        Object.assign(page, state.lay);
        const events = hearFlow(document.body);
        const called = [];
        const on = Object.fromEntries(Object.entries(EMITS).map(([name, event]) => [name, (detail) => called.push([`flow-${event}`, JSON.parse(JSON.stringify(detail))])]));
        const entry = byName[state.case];
        const props = flowProps(entry, entry.props, () => null);
        const flow = Vue.ref(null);
        const { host } = await render(() => h(kit.Flow, { ...props, icons: flowIcons(entry.html, h, false), ...on, ref: flow }));
        await settledFlow(events, wait, state);
        await playFlow(host.firstElementChild, state.steps, { page, wait, call: (name, args) => flow.value[name](...args) });
        await wait(20);
        checkFlowState(state, host.firstElementChild, { events, called });
    });
}

test('no errors or Vue warnings', () => assert.deepEqual(errors, []));
