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
 *
 * The states are recorded with `$el` held to the flow's root. As Blade runs it, `$el` is the
 * element the event was bound on, a fault the last tests pin with the others the packages do not
 * have (packages/shared/src/flow.ts).
 */

const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8')) as any[];
const blade = (name: string) => markup.find((entry) => entry.name === name).html as string;

likeABrowser(window);
const page = layFlow(window);
await import('../../../packages/laravel/resources/js/features/flow/index.ts');
let held = true;
Alpine.magic('el', (el: Element) => (held ? (el.closest('[data-nk-flow]') ?? el) : el));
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
        assert.ok(entry.html.includes(`style="height: ${height}; min-height: 200px;"`), entry.name);
    }
});

/* What the packages do not do as Blade does. */

test('fault: over a node, the connectors are no longer measured', async () => {
    const measured = [];
    for (const kept of [true, false]) {
        held = kept;
        const { root } = await draw('flow: steps');
        const before = paths(root);
        await play(root, [['hover', '[data-node-id="w2"] > .flow-card']]);
        measured.push(paths(root));
        assert.deepEqual(paths(root).length, before.length);
        if (kept) assert.deepEqual(paths(root), before, 'measured from the root: nothing moves');
        else assert.notDeepEqual(paths(root), before, 'measured from the node: the lines move');
        await play(root, [['hover', null]]);
        if (!kept) assert.notDeepEqual(paths(root), before, 'and stay so once it is left');
        await leave();
    }
    held = true;
});

test("fault: what is done on a page's second flow is remembered as the first one's view", async () => {
    held = false;
    page.reset();
    const host = await mount(`<div>${blade('flow: steps')}${blade('flow: tables')}</div>`);
    await wait(40);
    sessionStorage.clear();
    await play(host.lastElementChild as HTMLElement, [['wheel', 300, 100, 0, -120]]);
    assert.deepEqual(Object.keys({ ...sessionStorage }), ['nk-flow-viewport:/:0']);
    held = true;
    sessionStorage.clear();
    await play(host.lastElementChild as HTMLElement, [['wheel', 300, 100, 0, -120]]);
    assert.deepEqual(Object.keys({ ...sessionStorage }), ['nk-flow-viewport:/:1']);
    await leave();
});

test("fault: a flow taken off the page still takes the page's keys", async () => {
    const { root } = await draw('flow: steps');
    const state = flow(root);
    await leave();
    assert.ok(!root.isConnected);
    await play(document.body, [['key', 'a', { ctrl: true }], ['key', 'Delete']]);
    assert.equal(state.nodes.length, 0, 'its nodes chosen and deleted');
    // The event the script waits for, which nothing sends: sent here so the next tests are alone.
    root.dispatchEvent(new Event('alpine:destroying'));
});

test("fault: the map's view does not follow the flow's size", async () => {
    const { root } = await draw('flow: steps');
    const width = () => parseFloat((root.querySelector('.flow-map-view') as HTMLElement).style.width);
    const before = width();
    await play(root, [['resize', 400, 250]]);
    assert.equal(width(), before, 'the page shows half as much of the diagram');
    await play(root, [['wheel', 0, 0, 0, -1]]);
    assert.ok(width() < before * 0.6, 'shown at the next move');
    await leave();
});

test('fault: a flow only looked at shows the connectors of a branching card taller than its shape', async () => {
    const shown = [];
    for (const lay of [{}, { tall: { w2: 140 } }]) {
        const { root } = await draw('flow: to look at', lay);
        const ports = [...root.querySelectorAll<HTMLElement>('[data-node-id="w2"] .flow-port.out:not(.is-top)')];
        shown.push(ports.map((port) => port.style.display !== 'none'));
        await leave();
    }
    assert.deepEqual(shown, [[false, false], [true, true]], 'their new place written over what hides them');
});

test("fault: the app's style takes the flow's height away", async () => {
    const { root } = await draw('flow: a style');
    assert.equal(root.getAttribute('style'), 'max-width: 40rem;');
    await leave();
});

test('nothing threw', () => assert.deepEqual(errors, []));
