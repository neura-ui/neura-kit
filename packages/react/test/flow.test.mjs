import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createRef } from 'react';
import { errors, act, cleanup, h, kit, render, teardown, wait } from './support/dom.mjs';
import { likeABrowser } from '../../shared/test/live.mjs';
import { byName } from '../../shared/test/markup.mjs';
import { flowProps } from '../../shared/test/described.mjs';
import { checkFlowState, flowIcons, flowStates, hearFlow, layFlow, playFlow, settledFlow } from '../../shared/test/flows.mjs';

/**
 * The flow against the Blade view as Alpine runs it (tests/fixtures/flow-states.json, from
 * tests/js/parity/flow-states.test.ts): each state drawn from its case, played, then checked
 * (shared/test/flows.mjs): the page, the events sent from the root, the callbacks called.
 */

likeABrowser(window);
const page = layFlow(window);

/** Every callback, told apart as the events are. */
const CALLBACKS = { onInit: 'init', onChange: 'change', onConnect: 'connect', onEdgeUpdate: 'edge-update', onEdgeInsert: 'edge-insert', onNodeAdd: 'node-add', onNodeSelect: 'node-select', onNodeRun: 'node-run', onNodeToggle: 'node-toggle', onNodeOpen: 'node-open', onNodesDeleted: 'nodes-deleted' };

afterEach(cleanup);
after(teardown);

for (const state of flowStates()) {
    test(state.name, async () => {
        page.reset();
        Object.assign(page, state.lay);
        const events = hearFlow(document.body);
        const called = [];
        const on = Object.fromEntries(Object.entries(CALLBACKS).map(([name, event]) => [name, (detail) => called.push([`flow-${event}`, JSON.parse(JSON.stringify(detail))])]));
        const entry = byName[state.case];
        const { class: className, ...props } = flowProps(entry, entry.props, () => null);
        const flow = createRef();
        const { host } = await render(h(kit.Flow, { ...props, className, icons: flowIcons(entry.html, h, true), ...on, ref: flow }));
        await settledFlow(events, wait, state);
        await playFlow(host.firstElementChild, state.steps, { page, wait, wrap: (fn) => act(async () => fn()), call: (name, args) => flow.current[name](...args) });
        await wait(20);
        checkFlowState(state, host.firstElementChild, { events, called, react: true });
    });
}

test('no errors or React warnings', () => assert.deepEqual(errors, []));
