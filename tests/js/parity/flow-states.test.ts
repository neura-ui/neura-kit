import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { likeABrowser } from '../../../packages/shared/test/live.mjs';
import { FLOWS, flowStates, freezeFlowStates, frozenFlow, hearFlow, layFlow, playFlow, settledFlow, steady } from '../../../packages/shared/test/flows.mjs';
import { flowSettings } from '../../../packages/shared/src/flow.ts';

/**
 * The flow (<neura::flow> and its script) as Alpine runs it: each state of FLOWS drawn from its
 * case in tests/fixtures/markup.json, then played (nodes, edges and the view dragged, linked,
 * chosen, zoomed; the keys, the toolbar, the methods a page calls). Recorded with the page as
 * drawn, every event sent and the view remembered. Frozen in tests/fixtures/flow-states.json
 * (rewritten with NEURA_KIT_UPDATE_FIXTURES=1); packages/{react,vue}/test/flow.test.mjs replay each.
 */

const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8')) as any[];
const blade = (name: string) => markup.find((entry) => entry.name === name).html as string;

likeABrowser(window);
const page = layFlow(window);
await import('../../../packages/laravel/resources/js/features/flow/index.ts');
start();
after(teardown);

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const flow = (root: Element) => Alpine.$data(root) as any;
const play = (root: HTMLElement, steps: any[]) => playFlow(root, steps, { page, wait, call: (name: string, args: any[]) => flow(root)[name](...args) });

/** The case on the page, once its view is settled. */
async function draw(name: string, lay: any = {}) {
    page.reset();
    Object.assign(page, lay);
    const events = hearFlow(document.body);
    const root = await mount(blade(name));
    await settledFlow(events, wait, { lay });

    return { root, events };
}
async function leave() {
    await cleanup();
    await settle();
}
const paths = (root: Element) => [...root.querySelectorAll('path.flow-edge')].map((path) => path.getAttribute('d'));

async function states() {
    const all = [];
    for (const state of FLOWS as any[]) {
        const { root, events } = await draw(state.case, state.lay);
        await play(root, state.steps);
        await wait(20);
        all.push({ ...state, ...steady({ html: frozenFlow(root), events }), kept: { ...sessionStorage } });
        await leave();
    }

    return all;
}

test('the flow, state by state, as Alpine draws it', async () => {
    const all = JSON.parse(JSON.stringify(await states()));
    if (process.env.NEURA_KIT_UPDATE_FIXTURES) return freezeFlowStates(all);
    const frozen = flowStates();
    assert.deepEqual(all.map((state: any) => state.name), frozen.map((state: any) => state.name), 'other states: rewrite the fixture');
    all.forEach((state: any, index: number) => assert.deepEqual(state, frozen[index], state.name));
});

test("the packages' settings are the view's, case by case", () => {
    const cases = markup.filter((entry) => entry.component === 'flow');
    assert.ok(cases.length > 10);
    for (const entry of cases) {
        const box = document.createElement('div');
        box.innerHTML = entry.html;
        const root = box.firstElementChild!;
        const given = /JSON\.parse\('(.*)'\)\)$/s.exec(root.getAttribute('x-data')!)![1];
        const { nodes, edges, markerId, ...config } = JSON.parse(JSON.parse(`"${given}"`));
        const { className, height, engine } = flowSettings(entry.props, markerId);
        const { markerId: id, ...mine } = engine;
        assert.deepEqual(mine, config, entry.name);
        assert.equal(id, markerId);
        assert.equal([className, entry.props.class].filter(Boolean).join(' '), root.className, entry.name);
        assert.ok(root.getAttribute('style')!.startsWith(`height: ${height}; min-height: 200px;`), entry.name);
    }
});

/* What no state holds. */

test('over a node, the connectors stay where they were', async () => {
    const { root } = await draw('flow: steps');
    const before = paths(root);
    await play(root, [['hover', '[data-node-id="w2"] > .flow-card']]);
    assert.deepEqual(paths(root), before);
    await play(root, [['hover', null]]);
    assert.deepEqual(paths(root), before);
    await leave();
});

test("each flow of a page remembers its own view", async () => {
    page.reset();
    const host = await mount(`<div>${blade('flow: steps')}${blade('flow: tables')}</div>`);
    await wait(40);
    sessionStorage.clear();
    await play(host.lastElementChild as HTMLElement, [['wheel', 300, 100, 0, -120]]);
    assert.deepEqual(Object.keys({ ...sessionStorage }), ['nk-flow-viewport:/:1']);
    await leave();
});

test("a flow taken off the page no longer takes the page's keys", async () => {
    const { root } = await draw('flow: steps');
    const state = flow(root);
    const nodes = state.nodes.length;
    await leave();
    assert.ok(!root.isConnected);
    await play(document.body, [['key', 'a', { ctrl: true }], ['key', 'Delete']]);
    assert.deepEqual([state.nodes.length, state.selectedNodeIds.length], [nodes, 0]);
});

test("the map's view follows the flow's size", async () => {
    const { root } = await draw('flow: steps');
    const width = () => parseFloat((root.querySelector('.flow-map-view') as HTMLElement).style.width);
    const before = width();
    await play(root, [['resize', 400, 250]]);
    assert.ok(width() < before * 0.6, 'the page shows half as much of the diagram');
    await leave();
});

test('a flow only looked at hides every connector, those of a branching card taller than its shape too', async () => {
    for (const lay of [{}, { tall: { w2: 140 } }]) {
        const { root } = await draw('flow: to look at', lay);
        const ports = [...root.querySelectorAll<HTMLElement>('[data-node-id="w2"] .flow-port.out:not(.is-top)')];
        assert.deepEqual(ports.map((port) => port.style.display), ['none', 'none']);
        await leave();
    }
});

test("the app's style adds to the flow's height", async () => {
    const { root } = await draw('flow: a style');
    assert.match(root.getAttribute('style')!, /^height: .+; min-height: 200px; max-width: 40rem;$/);
    await leave();
});

test('nothing threw', () => assert.deepEqual(errors, []));
