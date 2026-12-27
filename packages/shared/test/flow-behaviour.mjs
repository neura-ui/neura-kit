import assert from 'node:assert/strict';

/**
 * What the flow does beside its Blade states, the same for React and Vue: the app's diagram held
 * and changed, its settings and icons followed, its methods, and the end of it all. `drive` mounts
 * the flow with its props, updates them, plays steps on it (shared/test/flows.mjs) and unmounts it;
 * `page` is the layout layFlow() gives.
 */

const copy = (value) => JSON.parse(JSON.stringify(value));
/** An app's diagram, which nothing may write to. */
const given = (value) => {
    for (const inner of Object.values(value)) if (typeof inner === 'object' && inner !== null) given(inner);
    return Object.freeze(value);
};
const diagram = () =>
    given({
        nodes: [
            { id: 'a', position: { x: 0, y: 0 }, data: { label: 'First' } },
            { id: 'b', position: { x: 320, y: 0 }, width: 300, draggable: false, data: { label: 'Second', status: 'running' } },
            { id: 'c', position: { x: 320, y: 160 }, data: { label: 'Third' } },
        ],
        edges: [{ source: 'a', target: 'b' }, { id: 'ac', source: 'a', target: 'c', label: 'then' }],
    });
const card = (id) => `[data-node-id="${id}"] > .flow-card`;
const node = (root, id) => root.querySelector(`[data-node-id="${id}"]`);
const place = (root, id) => /translate3d\(([^)]*)\)/.exec(node(root, id).getAttribute('style'))[1];
const lines = (root) => [...root.querySelectorAll('path.flow-edge')].map((path) => path.getAttribute('d'));
const labels = (root) => [...root.querySelectorAll('.flow-meta .flow-title')].map((el) => el.textContent);
const view = (root) => root.querySelector('.flow-world').style.transform;
const drag = (id, x, y) => [['down', card(id), 100, 100], ['move', 100 + x, 100 + y], ['up', 100 + x, 100 + y]];

/** The app holds the diagram and gives back what it is sent: nothing is drawn or sent again for it. */
async function held(drive) {
    const sent = [];
    let flow;
    const props = { value: diagram(), onChange: (next) => sent.push(next) };
    flow = await drive.mount(props);
    const first = node(flow.root(), 'a');
    await flow.update({ ...props, value: given(copy(sent.at(-1))) });
    await flow.play(drag('a', 64, 32));
    const [moved, after] = [place(flow.root(), 'a'), sent.length];
    await flow.update({ ...props, value: given(copy(sent.at(-1))) });
    assert.equal(place(flow.root(), 'a'), moved);
    assert.equal(sent.length, after, 'nothing sent for a diagram given back');
    assert.equal(node(flow.root(), 'a'), first, 'the same element');

    // Two changes before the app gives the first back: the last one stays.
    await flow.play([...drag('c', 64, 32), ...drag('c', 64, 64)]);
    const last = place(flow.root(), 'c');
    await flow.update({ ...props, value: given(copy(sent.at(-2))) });
    assert.equal(place(flow.root(), 'c'), last, 'a late one is no step back');
    await flow.update({ ...props, value: given(copy(sent.at(-1))) });
    assert.equal(place(flow.root(), 'c'), last);
    await flow.unmount();
}

/** What a diagram sent does not hold (a node's size, whether it moves) stays until the app says otherwise. */
async function ownKept(drive) {
    const sent = [];
    const props = { value: diagram(), onChange: (next) => sent.push(next) };
    const flow = await drive.mount(props);
    await flow.play(drag('b', 64, 64));
    assert.match(place(flow.root(), 'b'), /^320px, 0px/, 'it does not move');
    await flow.play(drag('a', 64, 64));
    const back = copy(sent.at(-1));
    assert.ok(!('draggable' in back.nodes[1]), 'a diagram sent does not say so');
    back.nodes[1].data.label = 'Renamed';
    await flow.update({ ...props, value: given(back) });
    assert.equal(labels(flow.root())[1], 'Renamed');
    assert.equal(node(flow.root(), 'b').style.width, '300px', 'its size kept');
    await flow.play(drag('b', 64, 64));
    assert.match(place(flow.root(), 'b'), /^320px, 0px/, 'and still');
    await flow.update({ ...props, value: given({ ...back, nodes: back.nodes.map((one) => (one.id === 'b' ? { ...one, draggable: true, width: 260 } : one)) }) });
    assert.equal(node(flow.root(), 'b').style.width, '260px');
    await flow.play(drag('b', 64, 64));
    assert.doesNotMatch(place(flow.root(), 'b'), /^320px, 0px/, 'freed by the app');
    await flow.unmount();
}

/** The app changes its diagram: drawn, and not sent back. */
async function changedByTheApp(drive) {
    const sent = [];
    const start = diagram();
    const props = { value: start, onChange: (next) => sent.push(next) };
    const flow = await drive.mount(props);
    const [a, before] = [node(flow.root(), 'a'), lines(flow.root())];
    const ids = () => [...flow.root().querySelectorAll('g.flow-edge-group')].map((el) => el.dataset.edgeId);
    const [made] = ids();
    await flow.play([['key', 'a', { ctrl: true }]]);
    sent.length = 0;

    const next = given({
        nodes: [{ ...start.nodes[0], position: { x: 0, y: 48 } }, start.nodes[2], { id: 'd', data: { label: 'Fourth' } }],
        edges: [{ ...start.edges[1], label: 'later', status: 'success' }, { source: 'c', target: 'd' }],
    });
    await flow.update({ ...props, value: next });
    assert.deepEqual(labels(flow.root()), ['First', 'Third', 'Fourth']);
    assert.equal(node(flow.root(), 'a'), a, 'the same element, moved');
    assert.match(place(flow.root(), 'a'), /^0px, 48px/);
    assert.equal(lines(flow.root()).length, 2);
    assert.notEqual(lines(flow.root())[0], before[1], 'its lines follow');
    assert.equal(flow.root().querySelector('.flow-edge-label')?.textContent.trim(), 'later');
    assert.deepEqual([...flow.root().querySelectorAll('.flow-node.is-on')].map((el) => el.dataset.nodeId), ['a', 'c'], 'those left stay chosen');
    assert.deepEqual(sent, [], 'and nothing is sent');
    assert.notEqual(ids()[1], made);
    await flow.update({ ...props, value: given({ ...next, edges: [...next.edges, { source: 'a', target: 'd' }] }) });
    assert.equal(new Set(ids()).size, 3, 'an edge without an id keeps the one it was given');
    await flow.update({ ...props, value: null });
    assert.equal(flow.root().querySelectorAll('.flow-node').length, 0);
    assert.notEqual(flow.root().querySelector('.flow-empty').style.display, 'none');
    await flow.unmount();
}

/** `defaultValue` is where it starts, no more; the app's objects are never written to, nor what it is sent the flow's. */
async function leftAlone(drive) {
    const sent = [];
    const props = { defaultValue: diagram(), onChange: (next) => sent.push(next) };
    const flow = await drive.mount(props);
    await flow.play(drag('a', 64, 32));
    const moved = place(flow.root(), 'a');
    sent.at(-1).nodes[0].position.x = 999;
    sent.at(-1).nodes.length = 0;
    await flow.update({ ...props, defaultValue: given({ nodes: [], edges: [] }) });
    assert.equal(place(flow.root(), 'a'), moved);
    assert.equal(flow.handle().toObject().nodes.length, 3);
    await flow.unmount();
}

/** The app's viewport: where the view starts instead of fitted, then followed when it changes. */
async function viewport(drive) {
    const sent = [];
    const props = { onChange: (next) => sent.push(next) };
    const flow = await drive.mount({ ...props, value: { ...diagram(), viewport: { x: 12, y: 34, zoom: 0.75 } } });
    assert.equal(view(flow.root()), 'translate(12px, 34px) scale(0.75)');
    assert.deepEqual(sent, [], 'not fitted, not sent');
    await flow.update({ ...props, value: { ...diagram(), viewport: { x: 50, y: 60, zoom: 99 } } });
    assert.equal(view(flow.root()), 'translate(50px, 60px) scale(2.5)', 'within the bounds');
    assert.deepEqual(sent, []);
    await flow.play([['click', '.flow-btn[title="Zoom out"]']]);
    const zoomed = view(flow.root());
    await flow.update({ ...props, value: { ...diagram(), viewport: sent.at(-1).viewport } });
    assert.equal(view(flow.root()), zoomed);
    await flow.update({ ...props, value: diagram() });
    assert.equal(view(flow.root()), zoomed, 'left out: the view stays');
    await flow.unmount();
}

/** New settings are followed, the diagram kept. */
async function settings(drive, window, page) {
    const props = { defaultValue: diagram() };
    const flow = await drive.mount(props);
    const root = flow.root();
    await flow.play(drag('a', 64, 32));
    const [at, curved, out] = [place(root, 'a'), lines(root), root.querySelector('.flow-port.out[data-handle-id="out"]')];
    assert.ok(curved[0].includes('C'));

    await flow.update({ ...props, theme: 'signal', shape: 'agent', backgroundClasses: 'grid', toolbarClasses: 'top right', showMinimap: false, nodesConnectable: false, height: '200px', variant: 'soft' });
    assert.ok(root.classList.contains('flow-t-signal'));
    assert.equal(root.style.height, '200px');
    assert.equal(root.querySelector('.flow-canvas').className, 'flow-canvas grid');
    assert.equal(root.querySelector('.flow-tools').className, 'flow-tools is-top is-right');
    assert.equal(root.querySelector('.flow-map').style.display, 'none');
    assert.equal(out.style.display, 'none', 'no connector shown');
    assert.equal(node(root, 'a').dataset.shape, 'agent');
    assert.ok(node(root, 'a').classList.contains('flow-v-soft'));
    assert.equal(place(root, 'a'), at, 'where it was dragged');
    assert.notEqual(node(root, 'a').style.width, '208px', "the size of Signal's agent");
    assert.equal(node(root, 'b').style.width, '300px', 'its own size kept');
    assert.ok(!lines(root)[0].includes('C'), "Signal's lines");
    await flow.play([['down', '.flow-port.out', 100, 100], ['move', 200, 200]]);
    assert.ok(!root.classList.contains('is-connecting'));
    await flow.play([['up', 200, 200]]);

    await flow.update({ ...props, nodesDraggable: false, zoomOnWheelScroll: false });
    assert.ok(!root.classList.contains('flow-t-signal'));
    assert.ok(lines(root)[0].includes('C'));
    assert.notEqual(out.style.display, 'none');
    const still = view(root);
    await flow.play([...drag('a', 64, 32), ['wheel', 100, 100, 10, 0]]);
    assert.equal(place(root, 'a'), at);
    const moved = view(root);
    assert.notEqual(moved, still, 'the wheel moves the view now');
    await flow.unmount();
    assert.equal(page.watching.size, 0, 'no observer left');
    const again = await drive.mount(props);
    assert.equal(view(again.root()), moved, 'and it is remembered');
    await again.unmount();
}

/** Only looked at, no card shows its connectors, however tall it is. */
async function lookedAt(drive, window, page) {
    page.tall = { fork: 140 };
    const fork = { id: 'fork', data: { label: 'Fork', outputs: [{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }] } };
    const props = { defaultValue: { nodes: [fork] } };
    const flow = await drive.mount({ ...props, nodesConnectable: false });
    const ports = () => [...flow.root().querySelectorAll('.flow-port.out:not(.is-top)')].map((port) => [port.style.top, port.style.display]);
    assert.deepEqual(ports().map(([top, display]) => [Math.round(parseFloat(top)), display]), [[47, 'none'], [93, 'none']]);
    await flow.update(props);
    assert.deepEqual(ports().map(([, display]) => display), ['', '']);
    await flow.unmount();
}

/** Over a row, its node is lit first and drawn, then the row: the connections drawn for it fade from there. */
async function drawnBetween(drive) {
    const table = (id, x) => ({ id, type: 'table', position: { x, y: 0 }, data: { label: id, rows: [{ id: 'one', label: 'one' }, { id: 'two', label: 'two' }] } });
    const edges = [{ source: 'left', target: 'right', sourceHandle: 'one', targetHandle: 'one' }, { source: 'left', target: 'right', sourceHandle: 'two', targetHandle: 'two' }];
    const flow = await drive.mount({ defaultValue: { nodes: [table('left', 0), table('right', 400)], edges } });
    const root = flow.root();
    const layer = root.querySelector('.flow-edges > g');
    const lit = [];
    layer.appendChild = function (el) {
        lit.push(root.classList.contains('is-tracing'));
        return Element.prototype.appendChild.call(this, el);
    };
    await flow.play([['hover', '[data-node-id="left"] .flow-row:nth-of-type(1)']]);
    delete layer.appendChild;
    assert.deepEqual(lit, lit.toSorted(), 'never drawn unlit once it is lit');
    assert.deepEqual([...new Set(lit)], [false, true], 'drawn for the node, then for its row');
    await flow.unmount();
}

/** Icons handed over later reach the nodes that name them. */
async function icons(drive) {
    const props = { defaultValue: { nodes: [{ id: 'a', data: { label: 'Mail', icon: 'mail' } }] } };
    const flow = await drive.mount(props);
    const glyph = () => flow.root().querySelector('.flow-glyph');
    assert.equal(glyph().textContent, 'M', 'its initial, without the icon');
    await flow.update({ ...props, icons: { mail: drive.icon('one'), 'Not a name': drive.icon('two') } });
    assert.equal(glyph().querySelector('svg').getAttribute('data-test'), 'one');
    assert.equal(glyph().querySelector('svg').getAttribute('data-slot'), 'icon');
    assert.equal(flow.root().querySelectorAll('[data-flow-icon]').length, 1);
    await flow.update({ ...props, icons: { mail: drive.icon('three') } });
    assert.equal(glyph().querySelector('svg').getAttribute('data-test'), 'three');
    await flow.update(props);
    assert.equal(glyph().innerHTML, 'M', 'and taken back');
    await flow.unmount();
}

/** A place, a size, a view and a colour end in a style attribute: what else they carry stays out of it. */
async function noStyleOfItsOwn(drive) {
    const more = ';position:fixed;inset:0';
    const nodes = [{ id: 'a', position: { x: `16px${more}`, y: '32' }, width: `10px${more}`, height: 80, data: { label: 'A', color: `red${more}` } }];
    const flow = await drive.mount({ defaultValue: { nodes, viewport: { x: `5${more}`, y: 7, zoom: `2${more}` } } });
    assert.equal(view(flow.root()), 'translate(0px, 7px) scale(1)');
    const styles = ['.flow-node', '.flow-map-node', '.flow-world'].map((part) => flow.root().querySelector(part).getAttribute('style'));
    for (const style of styles) assert.doesNotMatch(style, /fixed|inset/);
    assert.match(styles[0], /, 32px, 0/, 'a number written as text is one');
    assert.match(styles[0], /height: ?80px/);
    await flow.unmount();
}

/** The methods a page calls. */
async function methods(drive) {
    const sent = [];
    const flow = await drive.mount({ defaultValue: diagram(), onChange: (next) => sent.push(next) });
    const [root, handle] = [flow.root(), flow.handle()];
    assert.equal(handle.element, root);
    const added = await flow.act(() => handle.addNode({ data: { label: 'Added' } }));
    assert.deepEqual(copy(handle.toObject()), copy(sent.at(-1)));
    await flow.act(() => {
        added.data = { ...added.data, label: 'Written to' };
        handle.getNode('a').position.x = 40;
        handle.refreshEdges();
    });
    assert.equal(labels(root).at(-1), 'Written to', 'a live node: what is written to it is drawn');
    assert.match(place(root, 'a'), /^40px/);
    assert.equal(handle.getNode('gone'), undefined);
    const edge = await flow.act(() => handle.addEdge({ source: 'c', target: added.id }));
    assert.equal(edge.target, added.id);
    assert.equal(await flow.act(() => handle.addEdge({ source: 'c', target: added.id })), null, 'there already');
    assert.equal((await flow.act(() => handle.updateEdge(edge.id, { label: 'new' }))).label, 'new');
    assert.equal(await flow.act(() => handle.updateEdge('gone', { label: 'new' })), null);
    await flow.act(() => handle.setViewport({ x: 100, y: 50, zoom: 2 }));
    assert.deepEqual(copy(handle.screenToFlow(300, 150)), { x: 100, y: 50 });
    await flow.act(() => handle.selectEdge(edge.id));
    await flow.act(() => handle.deleteSelection());
    assert.ok(!handle.toObject().edges.some((one) => one.id === edge.id));
    await flow.act(() => handle.toggleNode('a'));
    assert.ok(node(root, 'a').classList.contains('is-disabled'));
    await flow.act(() => handle.selectNodes(['a', 'b']));
    await flow.act(() => handle.clearSelection());
    assert.equal(root.querySelectorAll('.flow-node.is-on').length, 0);
    await flow.unmount();
}

/** The map shows what the flow shows, whatever its size. */
async function mapFollows(drive) {
    const flow = await drive.mount({ defaultValue: diagram() });
    const width = (part) => parseFloat(flow.root().querySelector(part).style.width);
    const shown = () => width('.flow-map-view') / width('.flow-map-node');
    const before = shown();
    await flow.play([['resize', 400, 250]]);
    assert.ok(Math.abs(shown() - before / 2) < 0.01, `${shown()} steps wide: half as much shown (${before})`);
    await flow.unmount();
}

/** Two flows on a page: each has its own view remembered, and comes back to it. */
async function remembered(drive) {
    const props = { defaultValue: diagram() };
    const [first, second] = [await drive.mount(props), await drive.mount(props)];
    await second.play([['wheel', 300, 100, 0, -120]]);
    const [one, two] = [view(first.root()), view(second.root())];
    assert.notEqual(one, two);
    await second.unmount();
    await first.unmount();
    const [again, other] = [await drive.mount(props), await drive.mount(props)];
    assert.equal(view(again.root()), one);
    assert.equal(view(other.root()), two);
    await other.unmount();
    await again.unmount();
}

/** Gone, it hears nothing, runs nothing, sends nothing. */
async function gone(drive, window, page) {
    const heard = new Map();
    const count = (target, by) => {
        const [add, remove] = [target.addEventListener, target.removeEventListener];
        target.addEventListener = function (type, ...rest) {
            if (/^(key|pointer|livewire)/.test(type)) heard.set(type, (heard.get(type) ?? 0) + 1);
            return add.call(this, type, ...rest);
        };
        target.removeEventListener = function (type, ...rest) {
            if (/^(key|pointer|livewire)/.test(type)) heard.set(type, (heard.get(type) ?? 0) - 1);
            return remove.call(this, type, ...rest);
        };
        by.push(() => Object.assign(target, { addEventListener: add, removeEventListener: remove }));
    };
    const undo = [];
    count(window, undo);
    count(window.document, undo);
    const sent = [];
    const all = Object.fromEntries(['onChange', 'onNodeSelect', 'onNodesDeleted', 'onInit'].map((name) => [name, () => sent.push(name)]));
    const flow = await drive.mount({ defaultValue: diagram(), ...all });
    const root = flow.root();
    assert.deepEqual(sent, ['onChange', 'onInit'], 'the view settled once');
    assert.deepEqual(Object.fromEntries(heard), { keydown: 1, keyup: 1, 'livewire:navigated': 1, pointermove: 1, pointerup: 1, pointercancel: 1 }, 'each once');
    await flow.play([['down', card('a'), 100, 100]]);
    // A frame asked for, not run yet.
    window.dispatchEvent(new window.PointerEvent('pointermove', { clientX: 200, clientY: 200 }));
    sent.length = 0;
    await flow.unmount();
    assert.ok([...heard.values()].every((n) => n === 0), JSON.stringify([...heard]));
    assert.equal(page.watching.size, 0, 'no observer left');
    assert.equal(drive.pendingFrames(), 0, 'no frame left');
    window.dispatchEvent(new window.PointerEvent('pointerup', { clientX: 200, clientY: 200 }));
    for (const init of [{ key: 'a', ctrlKey: true }, { key: 'Delete' }]) window.document.body.dispatchEvent(new window.KeyboardEvent('keydown', { ...init, bubbles: true }));
    await drive.wait(40);
    assert.deepEqual(sent, []);
    assert.ok(!root.isConnected);
    for (const back of undo) back();

    // Taken away before the page is laid out, its view not settled: laid out later, nothing is said of it.
    page.canvas = [0, 0];
    const short = await drive.mount({ defaultValue: diagram(), ...all }, { settled: false });
    await drive.wait(40);
    assert.equal(page.watching.size, 2, 'waiting for a size');
    await short.unmount();
    assert.equal(page.watching.size, 0);
    page.resize(800, 500);
    await drive.wait(40);
    assert.deepEqual(sent, []);
}

/** The wheel is kept from the page, and the app's attributes are the root's. */
async function attributes(drive) {
    const flow = await drive.mount({ id: 'pipeline', 'data-test': 'flow', 'aria-label': 'Orders', style: { maxWidth: '40rem' } });
    const root = flow.root();
    assert.deepEqual([root.id, root.dataset.test, root.getAttribute('aria-label')], ['pipeline', 'flow', 'Orders']);
    assert.deepEqual([root.style.height, root.style.minHeight, root.style.maxWidth], ['500px', '200px', '40rem']);
    const wheel = new window.WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 1 });
    await flow.act(() => root.querySelector('.flow-canvas').dispatchEvent(wheel));
    assert.ok(wheel.defaultPrevented);
    await flow.unmount();
}

export const CHECKS = {
    'the app holds its diagram': held,
    'what a diagram sent does not hold is kept': ownKept,
    'the app changes its diagram': changedByTheApp,
    'the app\'s objects are left alone': leftAlone,
    'the app\'s viewport': viewport,
    'its settings followed': settings,
    'only looked at, its connectors hidden': lookedAt,
    'a node and its row, lit one by one': drawnBetween,
    'its icons followed': icons,
    'a saved diagram brings no style of its own': noStyleOfItsOwn,
    'its methods': methods,
    'its map follows its size': mapFollows,
    'two on a page, each remembered': remembered,
    'gone, it leaves nothing': gone,
    'its attributes': attributes,
};

/** The app's own words for the view's: under their English text, as Blade's __() takes them. */
export const WORDS = {
    'Flow editor': 'Éditeur de flux',
    Input: 'Entrée',
    Output: 'Sortie',
    'Connect to an agent': 'Relier à un agent',
    'Run step': "Lancer l'étape",
    Activate: 'Activer',
    Deactivate: 'Désactiver',
    Delete: 'Supprimer',
    'Empty flow': 'Flux vide',
    'Add nodes to start building your workflow.': 'Ajoutez des nœuds.',
    'Flow controls': 'Commandes du flux',
    'Zoom in': 'Agrandir',
    'Zoom out': 'Réduire',
    'Actual size': 'Taille réelle',
    'Fit view': 'Tout voir',
    'Delete selection': 'Supprimer la sélection',
};
export const WORDED = { nodes: [{ id: 'a', data: { label: 'A' } }, { id: 'b', data: { label: 'B', disabled: true } }] };
export function checkWords(root) {
    const said = [root.textContent, ...[...root.querySelectorAll('[title], [aria-label]')].flatMap((el) => [el.title, el.getAttribute('aria-label')])].join('\n');
    for (const [english, word] of Object.entries(WORDS)) {
        assert.ok(said.includes(word), word);
        assert.ok(!said.includes(english), english);
    }
}
