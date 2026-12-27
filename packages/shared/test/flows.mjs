import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { compare, styleMap } from './markup.mjs';
import { freeze } from './live.mjs';

/**
 * The flow's states: a case of tests/fixtures/markup.json, then what is done to it. The Blade view
 * runs them under a real Alpine (tests/js/parity/flow-states.test.ts, which freezes them in
 * tests/fixtures/flow-states.json); the packages replay each and must draw the same page and send
 * the same events (packages/{react,vue}/test/flow.test.mjs).
 *
 * happy-dom lays nothing out, and the script measures its connectors: layFlow() gives the canvas,
 * the cards and the connectors the places the CSS gives them, half a pixel off their computed ones,
 * as in a browser (their border), so a line drawn from a computed place shows.
 */

const FIXTURE = new URL('../../../tests/fixtures/flow-states.json', import.meta.url);

/** The frozen states. Their pages are kept in pieces (a node, an edge), each once: most states change one or two. */
export function flowStates() {
    const { pieces, states } = JSON.parse(readFileSync(FIXTURE, 'utf8'));

    return states.map((state) => ({ ...state, html: state.html.map((index) => pieces[index]).join('') }));
}

export function freezeFlowStates(all) {
    const pieces = [];
    const kept = (piece) => (pieces.includes(piece) ? pieces.indexOf(piece) : pieces.push(piece) - 1);
    const states = all.map((state) => ({ ...state, html: state.html.split(/(?=<div class="flow-node |<g class="flow-edge-group)/).map(kept) }));
    const lines = (list) => list.map((one) => `    ${JSON.stringify(one)}`).join(',\n');
    writeFileSync(FIXTURE, `{\n"pieces": [\n${lines(pieces)}\n],\n"states": [\n${lines(states)}\n]\n}\n`);
}

/** The page's layout, as the script reads it: `canvas`, its size; `tall`, a card's own height, by node. */
export function layFlow(window) {
    const page = { canvas: [800, 500], tall: {}, under: null };
    const element = window.HTMLElement.prototype;
    const hidden = (el) => {
        for (let up = el; up; up = up.parentElement) if (up.style?.display === 'none') return true;
        return false;
    };
    const node = (el) => el.closest('.flow-node');
    const size = (el) => {
        const own = node(el);
        const height = page.tall[own.dataset.nodeId] ?? parseFloat(own.style.height);

        return [parseFloat(own.style.width), height];
    };
    const at = (el, name) => (el.style[name] ? (el.style[name].endsWith('%') ? parseFloat(el.style[name]) / 100 : parseFloat(el.style[name])) : null);
    const measures = {
        clientWidth: (el) => (el.matches('.flow-canvas') ? page.canvas[0] : 0),
        clientHeight: (el) => (el.matches('.flow-canvas') ? page.canvas[1] : 0),
        offsetWidth: (el) => (el.matches('.flow-card') ? size(el)[0] : el.matches('.flow-port') ? 10 : 0),
        offsetHeight: (el) => (el.matches('.flow-card') ? size(el)[1] : el.matches('.flow-port') ? 10 : 0),
        offsetLeft(el) {
            if (!el.matches('.flow-port')) return 0;
            const [width] = size(el);
            if (el.matches('.is-top')) return width / 2;
            if (el.matches('.is-bottom')) return width * at(el, 'left');

            return (el.matches('.in') ? 0 : width) - 5 + 0.5;
        },
        offsetTop(el) {
            if (!el.matches('.flow-port')) return 0;
            const [, height] = size(el);
            if (el.matches('.is-top')) return -5;
            if (el.matches('.is-bottom')) return height - 5;

            return at(el, 'top') ?? height / 2;
        },
        offsetParent: (el) => (hidden(el) ? null : el.parentElement),
    };
    for (const [name, read] of Object.entries(measures)) Object.defineProperty(element, name, { configurable: true, get() { return read(this); } });

    // What is under the pointer: the step says it.
    window.document.elementsFromPoint = () => {
        const stack = [];
        for (let el = page.under; el; el = el.parentElement) stack.push(el);
        return stack;
    };
    // Called at once, as a browser does, then by a `resize` step.
    const watching = new Set();
    window.ResizeObserver = globalThis.ResizeObserver = class {
        constructor(tell) {
            this.tell = tell;
        }
        observe() {
            watching.add(this);
            queueMicrotask(() => watching.has(this) && this.tell([]));
        }
        unobserve() {}
        disconnect() {
            watching.delete(this);
        }
    };
    page.watching = watching;
    page.resize = (width, height) => {
        page.canvas = [width, height];
        for (const one of [...watching]) one.tell([]);
    };
    page.reset = () => {
        page.canvas = [800, 500];
        page.tall = {};
        page.under = null;
        window.sessionStorage.clear();
    };

    return page;
}

/**
 * Plays `steps` on a flow, by what a visitor or the app does: `down`, `move`, `up` and `hover` a
 * pointer (at a place of the window, over an element), `click`, `dblclick`, `wheel`, `pinch`,
 * `key`, `resize` the page around it, and `call`, a method of the flow's (`call(name, args)`).
 */
export async function playFlow(root, steps, { page, call, wait, wrap = (fn) => fn() }) {
    const { document } = window;
    const find = (selector) => {
        const el = selector === 'root' ? root : root.querySelector(selector);
        assert.ok(el, `no ${selector} in the flow`);
        return el;
    };
    const pointer = (type, x, y, { shift = false, button = 0, ...init } = {}) => new window.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, clientX: x, clientY: y, shiftKey: shift, button, ...init });
    const chain = (el) => {
        const all = [];
        for (let up = el; up; up = up.parentElement) all.push(up);
        return all;
    };
    let over = null;
    const moves = {
        down: (selector, x, y, init) => find(selector).dispatchEvent(pointer('pointerdown', x, y, init)),
        move(x, y, under) {
            page.under = under ? find(under) : null;
            window.dispatchEvent(pointer('pointermove', x, y));
        },
        up(x, y, under) {
            page.under = under ? find(under) : null;
            window.dispatchEvent(pointer('pointerup', x, y));
        },
        /** One event after the other, what each writes drawn in between, as the browser sends them. */
        async hover(selector) {
            const send = async (el, type, relatedTarget, bubbles) => {
                el.dispatchEvent(pointer(type, 0, 0, { bubbles, relatedTarget }));
                for (let i = 0; i < 10; i++) await null;
            };
            const next = selector ? find(selector) : null;
            const [from, to] = [chain(over), chain(next)];
            const left = over;
            over = next;
            if (left) await send(left, 'pointerout', next ?? document.body, true);
            for (const el of from) if (!to.includes(el)) await send(el, 'pointerleave', next, false);
            if (next) await send(next, 'pointerover', left ?? document.body, true);
            for (const el of to.reverse()) if (!from.includes(el)) await send(el, 'pointerenter', left, false);
        },
        click: (selector, { shift = false } = {}) => find(selector).dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: shift })),
        dblclick: (selector) => find(selector).dispatchEvent(new window.MouseEvent('dblclick', { bubbles: true, cancelable: true })),
        wheel(x, y, deltaX, deltaY, { ctrl = false } = {}) {
            const event = new window.WheelEvent('wheel', { bubbles: true, cancelable: true, deltaX, deltaY });
            // happy-dom's WheelEvent keeps neither a place nor a key.
            for (const [name, value] of Object.entries({ clientX: x, clientY: y, ctrlKey: ctrl })) Object.defineProperty(event, name, { value });
            find('.flow-canvas').dispatchEvent(event);
        },
        pinch(...gaps) {
            const send = (type, gap) => {
                const event = new window.Event(type, { bubbles: true, cancelable: true });
                event.touches = gap === undefined ? [] : [{ clientX: 400 - gap / 2, clientY: 250 }, { clientX: 400 + gap / 2, clientY: 250 }];
                find('.flow-canvas').dispatchEvent(event);
            };
            gaps.forEach((gap, index) => send(index ? 'touchmove' : 'touchstart', gap));
            send('touchend');
        },
        key: (name, { ctrl = false, up = false } = {}) => document.body.dispatchEvent(new window.KeyboardEvent(up ? 'keyup' : 'keydown', { key: name, code: name === ' ' ? 'Space' : name, ctrlKey: ctrl, bubbles: true, cancelable: true })),
        resize: (width, height) => page.resize(width, height),
        call: (name, ...args) => call(name, args),
    };
    for (const [move, ...args] of steps) {
        await wrap(() => moves[move](...args));
        // Longer than a frame: the script draws its connections on one.
        await wait(25);
    }
}

export const FLOW_EVENT_NAMES = ['flow-init', 'flow-change', 'flow-connect', 'flow-edge-update', 'flow-edge-insert', 'flow-node-add', 'flow-node-select', 'flow-node-run', 'flow-node-toggle', 'flow-node-open', 'flow-nodes-deleted'];

/** The events the flows under `target` send from now on: name and detail. */
export function hearFlow(target) {
    const heard = [];
    for (const name of FLOW_EVENT_NAMES) target.addEventListener(name, (event) => heard.push([name, JSON.parse(JSON.stringify(event.detail))]));

    return heard;
}

/** Waits for the flow to be settled in the page (`flow-init`), where the page is laid out. */
export async function settledFlow(events, wait, state) {
    for (let i = 0; i < 100 && !state.lay?.canvas && !events.some(([name]) => name === 'flow-init'); i++) await wait(10);
    await wait(20);
}

/** The ids the script draws at random, numbered as they come. */
export function steady(value) {
    const made = new Map();

    return JSON.parse(
        JSON.stringify(value).replace(/\b(edge|node)_[0-9a-z]+/g, (id) => {
            if (!made.has(id)) made.set(id, `${id.slice(0, 4)}-made-${made.size + 1}`);
            return made.get(id);
        }),
    );
}

/**
 * The flow as it stands, without what is Alpine's own: its templates and directives. Its styles as
 * the page reads them: Alpine writes some as text, the packages property by property.
 */
export function frozenFlow(root) {
    const copy = freeze(root);
    for (const template of copy.querySelectorAll('template')) template.remove();
    for (const el of [copy, ...copy.querySelectorAll('*')]) {
        for (const { name } of [...el.attributes]) if (/^(x-|@|:)/.test(name)) el.removeAttribute(name);
        const read = document.createElement('i');
        for (const [name, value] of Object.entries(styleMap(el.getAttribute('style')))) read.style.setProperty(name, value);
        if (read.getAttribute('style')) el.setAttribute('style', read.getAttribute('style'));
        else el.removeAttribute('style');
    }

    return copy.outerHTML.replace(/<!--.*?-->/gs, '').replace(/\s*\n\s*/g, ' ');
}

/**
 * The kit's icons in a case, as Blade drew them, for the app to hand over: name => element.
 * `h` is createElement (React) or h (Vue).
 */
export function flowIcons(html, h, react) {
    const named = (name) => (!react || /^(aria|data)-/.test(name) ? name : name === 'class' ? 'className' : name.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase()));

    return Object.fromEntries(
        [...html.matchAll(/data-flow-icon="([^"]+)">\s*<svg([^>]*)>([\s\S]*?)<\/svg>/g)].map(([, name, attributes, inner]) => {
            const props = Object.fromEntries([...attributes.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, key, value]) => [named(key), value]));

            return [name, h('svg', { ...props, ...(react ? { dangerouslySetInnerHTML: { __html: inner } } : { innerHTML: inner }) })];
        }),
    );
}

const card = (id) => `[data-node-id="${id}"] > .flow-card`;
const port = (id, side, handle) => `[data-node-id="${id}"] .flow-port.${side}[data-handle-id="${handle}"]`;
const action = (id, n) => `[data-node-id="${id}"] .flow-action:nth-child(${n})`;
const edge = (id) => `path.flow-edge-hit[data-edge-id="${id}"]`;
const tool = (id, name) => `[data-edge-action="${name}"][data-edge-id="${id}"]`;
const end = (name) => `[data-edge-end="${name}"]`;
const button = (title) => `.flow-bar button[title="${title}"]`;
const CANVAS = '.flow-canvas';

/** `lay`: what layFlow() is told first. */
export const FLOWS = [
    { name: 'empty', case: 'flow: empty', steps: [] },
    { name: 'steps', case: 'flow: steps', steps: [] },
    { name: 'an agent and its sub-nodes', case: 'flow: an agent', steps: [] },
    { name: 'tables', case: 'flow: tables', steps: [] },
    { name: 'the signal theme', case: 'flow: the signal theme', steps: [] },
    { name: 'to look at', case: 'flow: to look at', steps: [] },
    { name: 'only looked at', case: 'flow: only looked at', steps: [['hover', card('w1')], ['down', card('w1'), 100, 100], ['move', 300, 200], ['up', 300, 200], ['wheel', 400, 250, 30, 60]] },
    { name: 'every setting', case: 'flow: every setting', steps: [] },
    { name: 'settings as text', case: 'flow: settings as text', steps: [] },
    { name: 'names it does not know', case: 'flow: names it does not know', steps: [] },
    { name: 'places left out', case: 'flow: places left out', steps: [] },
    { name: 'a card taller than its shape', case: 'flow: steps', lay: { tall: { w2: 96 } }, steps: [] },
    { name: 'a page not laid out yet, then laid out', case: 'flow: steps', lay: { canvas: [0, 0] }, steps: [['resize', 640, 400]] },

    { name: 'a node hovered', case: 'flow: steps', steps: [['hover', card('w2')]] },
    { name: 'a node hovered, then left', case: 'flow: steps', steps: [['hover', card('w2')], ['hover', null]] },
    { name: 'a table row hovered', case: 'flow: tables', steps: [['hover', '[data-node-id="customers"] .flow-row:nth-of-type(2) .flow-row-label']] },
    { name: 'a table row left for the table', case: 'flow: tables', steps: [['hover', '[data-node-id="customers"] .flow-row:nth-of-type(1)'], ['hover', '[data-node-id="customers"] .flow-title']] },

    { name: 'a node dragged on the grid', case: 'flow: steps', steps: [['down', card('w2'), 200, 200], ['move', 210, 207], ['move', 251, 233], ['up', 251, 233]] },
    { name: 'a node dragged, not let go', case: 'flow: steps', steps: [['down', card('w2'), 200, 200], ['move', 290, 233]] },
    { name: 'a node pressed, moved a hair', case: 'flow: steps', steps: [['down', card('w2'), 200, 200], ['move', 201, 200], ['up', 201, 200]] },
    { name: 'a node dragged off the grid', case: 'flow: every setting', steps: [['down', card('w2'), 200, 200], ['move', 217, 213], ['up', 217, 213]] },
    { name: 'a node pressed with the right button', case: 'flow: steps', steps: [['down', card('w2'), 200, 200, { button: 2 }], ['move', 260, 260], ['up', 260, 260]] },
    { name: 'two nodes chosen and dragged', case: 'flow: steps', steps: [['down', card('w1'), 100, 100], ['up', 100, 100], ['down', card('w3'), 300, 100, { shift: true }], ['move', 340, 130], ['up', 340, 130]] },
    { name: 'a node taken out of the choice', case: 'flow: steps', steps: [['down', card('w1'), 100, 100], ['up', 100, 100], ['down', card('w3'), 300, 100, { shift: true }], ['up', 300, 100], ['down', card('w1'), 100, 100, { shift: true }], ['up', 100, 100]] },
    { name: 'nodes that neither move nor get chosen', case: 'flow: to look at', steps: [['down', card('w1'), 100, 100], ['move', 200, 200], ['up', 200, 200], ['key', 'a', { ctrl: true }]] },

    { name: 'the view dragged', case: 'flow: steps', steps: [['down', CANVAS, 20, 20], ['move', 70, 45], ['up', 70, 45]] },
    { name: 'the view being dragged', case: 'flow: steps', steps: [['down', CANVAS, 20, 20], ['move', 70, 45]] },
    { name: 'the view dragged: the choice goes', case: 'flow: steps', steps: [['down', card('w1'), 100, 100], ['up', 100, 100], ['down', CANVAS, 20, 20], ['up', 20, 20]] },
    { name: 'the wheel zooms at the pointer', case: 'flow: steps', steps: [['wheel', 300, 100, 0, -120], ['wheel', 300, 100, 0, -120]] },
    { name: 'the wheel stops at the bounds', case: 'flow: every setting', steps: [['wheel', 300, 100, 0, 4000]] },
    { name: 'the wheel moves the view', case: 'flow: to look at', steps: [['wheel', 300, 100, 30, 50]] },
    { name: 'the wheel and Ctrl zoom', case: 'flow: to look at', steps: [['wheel', 300, 100, 0, 120, { ctrl: true }]] },
    { name: 'two fingers', case: 'flow: steps', steps: [['pinch', 100, 150, 220]] },
    { name: 'two fingers, no pinch', case: 'flow: only looked at', steps: [['pinch', 100, 150, 220]] },
    { name: 'the toolbar', case: 'flow: steps', steps: [['click', button('Zoom in')], ['click', button('Zoom in')], ['click', button('Zoom out')]] },
    { name: 'the toolbar: actual size', case: 'flow: steps', steps: [['wheel', 300, 100, 0, -300], ['click', button('Actual size')]] },
    { name: 'the toolbar: fit', case: 'flow: steps', steps: [['wheel', 300, 100, 0, -300], ['click', button('Fit view')]] },
    { name: 'the toolbar: delete the choice', case: 'flow: steps', steps: [['down', card('w2'), 200, 200], ['up', 200, 200], ['click', button('Delete selection')]] },

    { name: 'a link on its way', case: 'flow: steps', steps: [['down', port('w1', 'out', 'out'), 150, 150], ['move', 260, 220], ['move', 300, 260, card('w4')]] },
    { name: 'a link made, port to port', case: 'flow: steps', steps: [['down', port('w1', 'out', 'out'), 150, 150], ['move', 300, 260, port('w4', 'in', 'in')], ['up', 300, 260, port('w4', 'in', 'in')]] },
    { name: 'a link made, on a card', case: 'flow: steps', steps: [['down', port('w3', 'out', 'out'), 150, 150], ['move', 300, 260, card('w4')], ['up', 300, 260, card('w4')]] },
    { name: 'a link there already', case: 'flow: steps', steps: [['down', port('w1', 'out', 'out'), 150, 150], ['up', 300, 260, port('w2', 'in', 'in')]] },
    { name: 'a link to nothing', case: 'flow: steps', steps: [['down', port('w1', 'out', 'out'), 150, 150], ['move', 300, 400], ['up', 300, 400]] },
    { name: 'a link given up', case: 'flow: steps', steps: [['down', port('w1', 'out', 'out'), 150, 150], ['move', 300, 400], ['key', 'Escape']] },
    { name: 'a link to its own port', case: 'flow: steps', steps: [['down', port('w3', 'out', 'out'), 150, 150], ['move', 300, 260, port('w3', 'in', 'in')], ['up', 300, 260, port('w3', 'in', 'in')]] },
    { name: 'a trigger card takes a link', case: 'flow: steps', steps: [['down', port('w3', 'out', 'out'), 150, 150], ['up', 300, 260, card('w1')]] },
    { name: 'a trigger tile takes none', case: 'flow: an agent', steps: [['down', port('reply', 'out', 'out'), 150, 150], ['up', 300, 260, card('chat')]] },
    { name: 'a sub-node plugged into its agent', case: 'flow: an agent', steps: [['down', port('tool', 'out', 'ai'), 150, 150], ['move', 300, 260, card('agent')], ['up', 300, 260, card('agent')]] },
    { name: 'a step takes no sub-node, nor a sub-port a step', case: 'flow: an agent', steps: [['down', port('tool', 'out', 'ai'), 150, 150], ['up', 300, 260, card('reply')], ['down', port('chat', 'out', 'out'), 150, 150], ['up', 300, 260, port('agent', 'in', 'model')]] },
    { name: 'a table row linked to a row', case: 'flow: tables', steps: [['down', port('customers', 'out', 'email'), 150, 150], ['up', 300, 260, port('orders', 'in', 'country')]] },

    { name: 'an edge chosen', case: 'flow: steps', steps: [['click', edge('e1')]] },
    { name: 'an edge chosen, then a node with it', case: 'flow: steps', steps: [['click', edge('e1')], ['down', card('w3'), 300, 100, { shift: true }], ['up', 300, 100]] },
    { name: 'an edge cut by its tool', case: 'flow: steps', steps: [['click', tool('e2', 'delete')]] },
    { name: 'a step asked for on an edge', case: 'flow: steps', steps: [['click', tool('e2', 'insert')]] },
    { name: 'an end slid along its node', case: 'flow: steps', steps: [['click', edge('e1')], ['down', end('target'), 300, 260], ['move', 300, 268, card('w2')], ['up', 300, 268, card('w2')]] },
    { name: 'an end on its way to another node', case: 'flow: steps', steps: [['click', edge('e1')], ['down', end('target'), 300, 260], ['move', 420, 300, card('w4')]] },
    { name: 'an end moved to another node', case: 'flow: steps', steps: [['click', edge('e1')], ['down', end('target'), 300, 260], ['move', 420, 300, card('w4')], ['up', 420, 300, card('w4')]] },
    { name: 'an end let go nowhere', case: 'flow: steps', steps: [['click', edge('e1')], ['down', end('source'), 300, 260], ['move', 420, 300], ['up', 420, 300]] },

    { name: 'Run, off and on, Delete over a node', case: 'flow: steps', steps: [['click', action('w3', 1)], ['click', action('w3', 2)], ['click', action('w3', 2)], ['click', action('w3', 3)]] },
    { name: 'a node deactivated', case: 'flow: an agent', steps: [['click', action('chat', 2)]] },
    { name: 'a node opened', case: 'flow: steps', steps: [['dblclick', card('w2')]] },

    { name: 'Ctrl+A, then Delete', case: 'flow: steps', steps: [['key', 'a', { ctrl: true }], ['key', 'Delete']] },
    { name: 'Ctrl+A, then Escape', case: 'flow: steps', steps: [['key', 'a', { ctrl: true }], ['key', 'Escape']] },
    { name: 'Backspace takes an edge', case: 'flow: steps', steps: [['click', edge('e1')], ['key', 'Backspace']] },
    { name: 'the zoom keys', case: 'flow: steps', steps: [['key', '=', { ctrl: true }], ['key', '+', { ctrl: true }], ['key', '-', { ctrl: true }]] },
    { name: 'Ctrl+0', case: 'flow: steps', steps: [['key', '=', { ctrl: true }], ['key', '0', { ctrl: true }]] },
    { name: 'Space held', case: 'flow: steps', steps: [['key', ' ']] },
    { name: 'Space let go', case: 'flow: steps', steps: [['key', ' '], ['key', ' ', { up: true }]] },

    { name: 'a node added by the app, an icon of the page', case: 'flow: an agent', steps: [['call', 'addNode', { id: 'n1', position: { x: 640, y: 380 }, data: { label: 'Added', icon: 'star' } }]] },
    { name: 'a node added by the app, an icon it does not have', case: 'flow: steps', steps: [['call', 'addNode', { type: 'node', data: { label: 'Bare', icon: 'not-an-icon' } }]] },
    { name: 'a first node added', case: 'flow: empty', steps: [['call', 'addNode', { id: 'n1', data: { label: 'First' } }]] },
    { name: 'nodes removed by the app', case: 'flow: steps', steps: [['call', 'removeNodes', ['w2', 'gone']]] },
    { name: 'edges added, changed and removed by the app', case: 'flow: steps', steps: [['call', 'addEdge', { source: 'w1', target: 'w3', label: 'new', status: 'running' }], ['call', 'updateEdge', 'e1', { label: 'renamed', animated: true, type: 'smoothstep' }], ['call', 'removeEdges', ['e2']]] },
    { name: 'the app chooses and clears', case: 'flow: steps', steps: [['call', 'selectNodes', ['w1', 'w4']], ['call', 'selectEdge', 'e1', { additive: true }]] },
    { name: 'the app moves the view', case: 'flow: steps', steps: [['call', 'setViewport', { x: 10, y: 20, zoom: 9 }]] },
    { name: 'the app fits the view with more room', case: 'flow: steps', steps: [['call', 'zoomIn', 2], ['call', 'fitView', { padding: 0.4 }]] },
];

/** The packages' page against Blade's. `react`: React writes no src at all where Blade leaves src="". */
export function checkFlowState(state, root, { events, called, react = false }) {
    const page = (html) => {
        const box = document.createElement('div');
        box.innerHTML = html;
        return box.firstElementChild;
    };
    // Each side's ids in the order they come, in its page and its events alike.
    const mine = steady({ html: frozenFlow(root), events, called });
    const blade = page(state.html);
    if (react) for (const img of blade.querySelectorAll('img[src=""]')) img.removeAttribute('src');
    assert.deepEqual(mine.events, state.events, 'the events sent');
    assert.deepEqual(mine.called, state.events, 'the callbacks called');
    compare(blade, page(mine.html), { live: true, svg: 'exact', ids: /flow-arrow-[0-9a-f]{8}/g });
    assert.deepEqual({ ...window.sessionStorage }, state.kept, 'the view remembered');
}
