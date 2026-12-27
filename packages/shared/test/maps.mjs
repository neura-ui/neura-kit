/**
 * The map's states (tests/fixtures/map-states.json, from tests/js/parity/map-states.test.ts): each
 * drawn from its described case, then played step by step on the page of graph-page.mjs. What is
 * compared is all the script draws in the viewport, the buttons around it, and the events that
 * leave the root.
 *
 * Steps: `{ tick }` frames; `{ press }` a button by its label, as Enter does; `{ call, with }` a method of the component;
 * `{ over, at }`, `{ down, at }`, `{ move }`, `{ up }` the pointer, on an element or not; `{ tap, at }`
 * down and up; `{ out }`; `{ wheel, at, pinch }`; `{ twice, at }`; `{ key }`; `{ data }` new data;
 * `{ width }` the room; `{ release }` the network answers; `{ rest }` the pause after which a map says
 * where it is.
 */
import { createHash } from 'node:crypto';

const T = { tick: 2 };
const land = (n) => `.nk-map-layer-land > path:nth-child(${n})`;
const zone = (n) => `.nk-map-layer-zones > path:nth-child(${n})`;
const marker = (n) => `.nk-map-marker:nth-child(${n})`;
const city = (n) => `.nk-map-city:nth-child(${n})`;
const division = (key) => ({ division: key });
const NEAR = 'Bring the distant territories closer';

const square = (key, code, name, lng, lat, side, more = {}) => ({
    type: 'Feature',
    properties: { key, code, name, level: 'states', parent: null, LABEL_X: lng + side / 2, LABEL_Y: lat + side / 2, ...more },
    geometry: { type: 'Polygon', coordinates: [[[lng, lat], [lng + side, lat], [lng + side, lat + side], [lng, lat + side], [lng, lat]]] },
});
const collection = (...features) => ({ type: 'FeatureCollection', features });
const country = (code, name, lng, lat, side) => ({ type: 'Feature', properties: { ISO_A2_EH: code, NAME: name, LABELRANK: 2, MIN_LABEL: 1 }, geometry: square('', '', '', lng, lat, side).geometry });
const NE = 'https://cdn.jsdelivr.net/gh/nvkelso/natural-earth-vector@v5.1.2/geojson';
/** A lake as TopoJSON, its ring in two arcs, one walked backwards. */
const TOPOLOGY = {
    type: 'Topology',
    transform: { scale: [1, 1], translate: [5, 5] },
    arcs: [[[0, 0], [6, 0], [0, 6]], [[0, 0], [0, 6], [6, 0]]],
    objects: { lakes: { type: 'GeometryCollection', geometries: [{ type: 'Polygon', arcs: [[0, -2]], properties: { name: 'Lake' } }] } },
};

export const MAPS = [
    {
        name: 'the data of the config: asked for, awaited, finer with the zoom', case: 'map: default', hold: true,
        files: { [`${NE}/ne_110m_admin_0_countries.geojson`]: collection(country('AA', 'Alphaland', -40, 0, 30)), [`${NE}/ne_110m_lakes.geojson`]: TOPOLOGY, [`${NE}/ne_50m_admin_0_countries.geojson`]: collection(country('AA', 'Alphaland', -40, 0, 30), country('BB', 'Betaland', 0, 10, 30)), [`${NE}/ne_50m_lakes.geojson`]: collection() },
        steps: [T, { release: true }, T, { press: 'Zoom in' }, { tick: 20 }, { press: 'Zoom in' }, { tick: 20 }, T, { rest: true }],
    },
    { name: 'a dataset that does not answer', case: 'map: an overlay by URL, no land', files: { 'https://geo.test/overlay.json': 500 }, steps: [T, T], warns: true },
    { name: 'its own world, zoomed and let rest', case: 'map: its own world', steps: [T, T, { press: 'Zoom in' }, { tick: 5 }, { tick: 20 }, { rest: true }, { press: 'Zoom out' }, { tick: 20 }, { rest: true }] },
    { name: 'motion reduced: the zoom is there at once', case: 'map: its own world', reduced: true, steps: [T, T, { press: 'Zoom in' }, { tick: 1 }, { tick: 1 }] },
    { name: 'the keyboard', case: 'map: its own world', steps: [T, T, { key: 'ArrowRight' }, { key: 'ArrowUp' }, T, { key: '+' }, { tick: 20 }, { key: '-' }, { tick: 20 }, { key: 'ArrowLeft' }, { key: 'ArrowDown' }, T, { key: 'a' }, T, { rest: true }] },
    { name: 'the wheel, a pinch of the trackpad, a double click', case: 'map: its own world', steps: [T, T, { wheel: -400, at: [100, 80] }, T, { wheel: 100, at: [100, 80], pinch: true }, T, { twice: true, at: [400, 200] }, { tick: 20 }, { twice: true, at: [400, 200], shift: true }, { tick: 20 }, { rest: true }] },
    { name: 'its view, its zooms, the wheel left to the page', case: 'map: its view, its zooms', steps: [T, T, { wheel: -400, at: [100, 80] }, T, { wheel: -400, at: [100, 80], pinch: true }, T, { call: 'zoomIn' }, { tick: 20 }] },
    { name: 'dragged, thrown, caught again', case: 'map: its own world', steps: [T, T, { down: null, at: [300, 200] }, { move: [330, 200] }, T, { move: [390, 210] }, T, { up: [390, 210] }, { tick: 6 }, { down: null, at: [300, 200] }, { up: [300, 200] }, T, { rest: true }] },
    { name: 'dragged slowly, let go at rest', case: 'map: its own world', steps: [T, T, { down: null, at: [300, 200] }, { move: [360, 230] }, { tick: 10 }, { up: [360, 230] }, T, { rest: true }] },
    { name: 'two fingers', case: 'map: its own world', steps: [T, T, { down: null, at: [250, 200], finger: 1 }, { down: null, at: [350, 200], finger: 2 }, { move: [400, 200], finger: 2 }, T, { up: [400, 200], finger: 2 }, { move: [260, 220], finger: 1 }, T, { up: [260, 220], finger: 1 }, { tick: 160 }, { rest: true }] },
    { name: 'values: the tooltip, a click', case: 'map: values, markers', steps: [T, T, { over: land(1), at: [200, 150] }, { over: land(2), at: [620, 300] }, { over: null, at: [5, 5] }, { over: land(3), at: [300, 150] }, { out: true }, { tap: land(2), at: [360, 120] }, { tap: null, at: [10, 10] }] },
    { name: 'markers: the popup, moved with the map, closed', case: 'map: values, markers', steps: [T, T, { tap: marker(1), at: [250, 130] }, T, { key: 'ArrowRight' }, T, { tap: marker(2), at: [400, 180] }, { tap: marker(3), at: [300, 90] }, { key: 'Escape' }] },
    { name: 'new values, colours, details, selected', case: 'map: its own world', steps: [T, T, { data: { values: { AA: 5, BB: 7 } } }, { over: land(1), at: [200, 150] }, { data: { colors: { AA: 'danger', BB: 'transparent' }, selected: ['AA', 'CC'], details: { AA: { title: 'Alpha', lines: ['one', 'two'] } } } }, { over: land(2), at: [220, 150] }, { over: land(3), at: [221, 150] }, { data: { values: {}, colors: {}, selected: [], details: {} } }, T] },
    { name: 'Enter on a marker, then new values, then new markers', case: 'map: values, markers', steps: [T, T, { press: 'Office' }, { data: { values: { AA: 1 } } }, T, { data: { markers: [{ lat: 10, lng: 10, label: 'One' }] } }, T] },
    { name: 'Enter on a city', case: 'map: a country, its cities', steps: [T, T, { press: 'Bravo' }] },
    { name: 'nulls', case: 'map: its own world', steps: [T, T, { data: { values: { AA: null, CC: 4 }, colors: { AA: null }, details: { AA: null }, markers: [{ lat: null, lng: null }, { lat: 1, lng: 2 }] } }, { over: land(1), at: [200, 150] }, T] },
    { name: 'new markers', case: 'map: its own world', steps: [T, T, { data: { markers: [{ lat: 10, lng: 10, label: 'One' }] } }, T, { data: { markers: [{ lat: 10, lng: 20, label: 'One' }, { lat: '40.5', lng: '-3', color: 'success' }] } }, T, { data: { markers: [] } }, T] },
    { name: 'values of zero, under zero, as text', case: 'map: its own world', steps: [T, T, { data: { values: { AA: 0, BB: -12.5, CC: '1234567.891' } } }, { over: land(1), at: [200, 150] }, { over: land(2), at: [201, 150] }, { over: land(3), at: [202, 150] }, { data: { values: { AA: 3 } } }] },
    { name: 'colours, details, selected', case: 'map: colours, details, selected', steps: [T, T, { over: land(1), at: [200, 150] }, { over: land(2), at: [201, 150] }, { over: land(3), at: [202, 150] }, { tap: land(3), at: [360, 220] }] },
    { name: 'framed on its data', case: 'map: framed on its data', steps: [T, T, { key: 'ArrowUp' }, T, { call: 'fit' }, T] },
    { name: 'an overlay', case: 'map: an overlay', steps: [T, T, { over: '.nk-map-layer-overlay > path', at: [260, 190] }, { tap: '.nk-map-layer-overlay > path', at: [260, 190] }] },
    { name: 'a country, its cities, their zones', case: 'map: a country, its cities', steps: [T, T, { over: city(1), at: [200, 150] }, { over: zone(2), at: [300, 100] }, { tap: city(2), at: [300, 100] }, { tap: zone(3), at: [340, 300] }, { data: { cityValues: { Bravo: 1 } } }, { over: city(3), at: [340, 300] }, { data: { cityValues: {} } }, { over: city(3), at: [340, 300] }] },
    { name: 'a country, its cities, no zones', case: 'map: a country, its cities, no zones', steps: [T, T] },
    { name: 'a country and the islands close to it, the far ones left out', case: 'map: a country in parts', steps: [T, T, { rest: true }, { key: 'ArrowLeft' }, T, { call: 'fit' }, T] },
    { name: 'a small country on both sides of the antimeridian', case: 'map: a small country', steps: [T, T, { rest: true }, { press: 'Zoom in' }, { tick: 20 }, { width: 320 }, T, { call: 'fit' }, T] },
    { name: 'a tiny country, closer than the map goes by itself', case: 'map: a tiny country', steps: [T, T, { rest: true }, { press: 'Zoom in' }, { tick: 20 }, { press: 'Zoom out' }, { tick: 20 }, { width: 320 }, T, { call: 'fit' }, T] },
    { name: 'a tiny country, no closer than the app says', case: 'map: a tiny country, its closest zoom', steps: [T, T, { press: 'Zoom in' }, { tick: 20 }] },
    { name: 'a country, no city', case: 'map: a country, no city', steps: [T, T, { over: land(2), at: [300, 200] }] },
    {
        name: 'divisions: one opened, then left', case: 'map: divisions, a finer level in them',
        files: {
            '/neura-kit/map/divisions/BB/states': collection(square('BB-S', 'S', 'South', 0, 10, 15), square('BB-N', 'N', 'North', 15, 25, 15)),
            '/neura-kit/map/divisions/BB/adm2?of=states&within=BB-S': collection(square('BB-S-1', null, 'Port', 0, 10, 7, { level: 'adm2', parent: 'BB-S' }), square('BB-S-2', null, 'Hill', 7, 17, 8, { level: 'adm2', parent: 'BB-S' })),
        },
        steps: [T, T, { over: division('BB-S'), at: [200, 250] }, { tap: division('BB-S'), at: [200, 250] }, T, T, { over: division('BB-S-1'), at: [200, 250] }, { tap: division('BB-S-1'), at: [200, 250] }, T, { press: 'South' }, T, { tap: division('BB-N'), at: [400, 100] }, T, { key: 'Escape' }, T, { rest: true }],
    },
    {
        name: 'far territories: their cities, a marker, a click in a frame, put back, brought near', case: 'map: far territories beside their country',
        steps: [
            T, T, { over: zone(4), at: [200, 250] }, { over: city(4), at: [200, 250] }, { tap: city(4), at: [200, 250] }, { tap: marker(1), at: [210, 240] }, { tap: null, at: [80, 300] }, { data: { cityValues: { Farport: 1 } } },
            { press: NEAR }, T, { tap: null, at: [80, 300] }, { press: NEAR }, T,
            { call: 'toggleTerritories', with: true }, { call: 'toggleTerritories', with: false }, T, { call: 'toggleTerritories', with: false }, { call: 'toggleTerritories' }, T, { rest: true },
        ],
    },
    { name: 'far territories: another room, then the map moved', case: 'map: far territories beside their country', steps: [T, T, { width: 320 }, T, { width: 900 }, T, { key: 'ArrowRight' }, T, { width: 640 }, T, { call: 'fit' }, T] },
    { name: 'far territories: other data, then zoomed', case: 'map: far territories beside their country', steps: [T, T, { data: { markers: [{ lat: 41, lng: -118, label: 'Up there' }], values: { DD: 3 } } }, T, { press: 'Zoom in' }, { tick: 20 }] },
    { name: 'far territories at their own place first', case: 'map: far territories at their own place', steps: [T, T, { press: NEAR }, T, { over: land(1), at: [200, 150] }, { press: NEAR }, T] },
    { name: 'far territories, none', case: 'map: far territories of a country that has none', steps: [T, T, { call: 'toggleTerritories', with: true }, T] },
    {
        name: 'far territories, divisions: one of them opened', case: 'map: far territories, divisions',
        files: {
            '/neura-kit/map/divisions/DD/states': collection(square('DD-S', 'S', 'South', 0, 10, 15), square('DD-F', 'F', 'Far Isle', 100, -40, 5)),
            '/neura-kit/map/divisions/DD/adm2?of=states&within=DD-F': collection(square('DD-F-1', null, 'Quay', 100, -40, 2, { level: 'adm2', parent: 'DD-F' }), square('DD-F-2', null, 'Cliff', 102, -38, 3, { level: 'adm2', parent: 'DD-F' })),
        },
        steps: [T, T, { over: division('DD-F'), at: [200, 250] }, { tap: division('DD-F'), at: [200, 250] }, T, T, { over: division('DD-F-2'), at: [200, 250] }, { press: 'Far Isle' }, T, { tap: division('DD-F'), at: [200, 250] }, T, { press: NEAR }, T, { rest: true }],
    },
    { name: 'divisions by name', case: 'map: divisions by name', files: { '/neura-kit/map/divisions/BB/adm1': collection(square('BB-1', '01', 'First', 0, 10, 15), square('BB-2', '02', 'Second', 15, 25, 15)) }, steps: [T, T, { data: { selected: ['bb-2'], details: { '01': ['A line'] } } }, { over: division('BB-1'), at: [200, 250] }, { tap: division('BB-1'), at: [200, 250] }] },
    { name: 'another look', case: 'map: looks to choose from', steps: [T, T, { press: 'Dots' }, { press: 'Dots' }, { call: 'useStyle', with: 'standard' }, { call: 'useStyle', with: 'nope' }, T] },
    { name: 'dots', case: 'map: dots', steps: [T, T, { press: 'Zoom in' }, { tick: 20 }] },
    { name: 'the room changes', case: 'map: its own world', steps: [T, T, { width: 320 }, T, { width: 900 }, T] },
    { name: 'no room at first, then some', case: 'map: framed on its data', width: 0, steps: [T, T, { width: 640 }, T] },
];

const digest = (text) => createHash('sha1').update(text).digest('hex').slice(0, 8);

/** All the script drew: the viewport's markup, its paths by digest, the two counters in its ids left out. */
function drawn(viewport) {
    const tag = (el) => {
        const attributes = [...el.attributes]
            .map(({ name, value }) => [name, name === 'd' && value ? digest(value) : value.replace(/nk-map-(dots|country)-\d+/g, 'nk-map-$1')])
            .filter(([name]) => !(el === viewport && name !== 'style' && name !== 'class' && !name.startsWith('data-')))
            .map(([name, value]) => [name, name === 'class' ? value.split(/\s+/).filter(Boolean).join(' ') : value])
            // happy-dom keeps an attribute a browser empties or drops with its last declaration.
            .filter(([name, value]) => !((name === 'style' || name === 'class') && value === ''))
            .sort(([a], [b]) => (a < b ? -1 : 1))
            .map(([name, value]) => `${name}="${value}"`);
        return [el.localName, ...attributes].join(' ');
    };
    const walk = (el, depth) => {
        const own = el.children.length ? '' : el.textContent;
        return [`${'  '.repeat(depth)}${tag(el)}${own ? ` | ${own}` : ''}`, ...[...el.children].flatMap((child) => walk(child, depth + 1))];
    };
    return walk(viewport, 0);
}

/** What stands around it: its buttons, what they say, what is hidden. */
function around(root) {
    const shown = (el) => !!el && el.style.display !== 'none';
    const back = root.querySelector('.nk-map-back');
    const near = root.querySelector('.nk-map-control[title]');

    return {
        back: shown(back) ? back.textContent.trim() : null,
        ...(near ? { territories: `${shown(near) ? 'shown' : 'hidden'} ${near.getAttribute('aria-pressed')}${near.classList.contains('is-active') ? ' active' : ''}` } : {}),
        loading: shown(root.querySelector('.nk-map-status')),
        looks: [...root.querySelectorAll('.nk-map-style')].map((el) => `${el.textContent.trim()} ${el.getAttribute('aria-checked')}${el.classList.contains('is-active') ? ' active' : ''}`),
    };
}

const EVENTS = ['busy', 'error', 'move', 'click', 'marker-click', 'city-click', 'feature-click', 'division-click', 'drill', 'undrill', 'style', 'territories'];

/** Plays a state's steps on a page `drive` runs; each step's film holds only the lines that changed. */
export async function playMap(root, state, drive) {
    const viewport = root.querySelector('.nk-map-viewport');
    const heard = [];
    const hear = (event) => heard.push([event.type, JSON.parse(JSON.stringify(event.detail))]);
    for (const name of EVENTS) document.addEventListener(`map-${name}`, hear);
    const find = (on) => {
        if (!on) return viewport;
        // A shape hovered goes last in its layer: a division is found by its place in the data, kept in its label's order.
        const el = typeof on === 'string' ? root.querySelector(on) : on;
        if (!el) throw new Error(`nothing at ${JSON.stringify(on)}`);
        return el;
    };
    const marks = new Map();
    // The shapes in the order of the data, before a hover moves one.
    const mark = () => {
        const layers = [['divisions', state.divisions], ['children', state.children]];
        for (const [layer, keys] of layers) (keys ?? []).forEach((key, i) => {
            const el = viewport.querySelectorAll(`.nk-map-layer-${layer} > path`)[i];
            if (el && !marks.get(key)?.isConnected) marks.set(key, el);
        });
        for (let n = 1; n <= 3; n++) {
            const el = viewport.querySelector(land(n));
            if (el && !marks.get(land(n))?.isConnected) marks.set(land(n), el);
        }
    };
    const target = (on) => (on && typeof on === 'object' ? find(marks.get(on.division)) : marks.get(on)?.isConnected ? marks.get(on) : find(on));
    const pointer = (type, el, [x, y], finger) =>
        el.dispatchEvent(new window.PointerEvent(type, { bubbles: true, cancelable: true, button: 0, pointerId: finger ?? 1, pointerType: finger ? 'touch' : 'mouse', clientX: 10 + x, clientY: 20 + y }));
    // happy-dom's wheel event has neither the pointer's place nor its keys.
    const mouse = (type, el, [x, y], more = {}) => {
        const at = { clientX: 10 + x, clientY: 20 + y, ...more };
        const event = new window[type === 'wheel' ? 'WheelEvent' : 'MouseEvent'](type, { bubbles: true, cancelable: true, ...at });
        for (const [name, value] of Object.entries(at)) if (event[name] !== value) Object.defineProperty(event, name, { value });
        return el.dispatchEvent(event);
    };

    const films = [];
    let before = [];
    for (const step of state.steps) {
        mark();
        if (step.release) await drive.run(() => drive.geo.release());
        if (step.tick) await drive.run(() => drive.frames.tick(step.tick));
        if (step.press) await drive.run(() => [...root.querySelectorAll('button')].find((el) => (el.getAttribute('aria-label') ?? el.textContent.trim()) === step.press && el.style.display !== 'none').click());
        if (step.call) await drive.run(() => drive.component()[step.call](...('with' in step ? [step.with] : [])));
        if ('over' in step) await drive.run(() => pointer('pointermove', target(step.over), step.at));
        if (step.out) await drive.run(() => viewport.dispatchEvent(new window.PointerEvent('pointerleave')));
        if ('down' in step) await drive.run(() => pointer('pointerdown', target(step.down), step.at, step.finger));
        if (step.move) await drive.run(() => pointer('pointermove', viewport, step.move, step.finger));
        if (step.up) await drive.run(() => pointer('pointerup', viewport, step.up, step.finger));
        if ('tap' in step) await drive.run(() => { const el = target(step.tap); pointer('pointerdown', el, step.at); pointer('pointerup', el, step.at); mouse('click', el, step.at, { detail: 1 }); });
        if ('wheel' in step) await drive.run(() => mouse('wheel', viewport, step.at, { deltaY: step.wheel, ctrlKey: !!step.pinch }));
        if (step.twice) await drive.run(() => mouse('dblclick', viewport, step.at, { shiftKey: !!step.shift }));
        if (step.key) await drive.run(() => viewport.dispatchEvent(new window.KeyboardEvent('keydown', { key: step.key, bubbles: true, cancelable: true })));
        if (step.data) await drive.give(step.data);
        if ('width' in step) {
            drive.page.width = step.width;
            await drive.run(() => drive.resize.report());
        }
        if (step.rest) await drive.run(() => new Promise((resolve) => setTimeout(resolve, 140)));
        await drive.settle();
        const now = drawn(viewport);
        // Line by line: what this step made different, by its place.
        const changed = now.flatMap((text, i) => (text === before[i] ? [] : [[i, text]]));
        films.push({ lines: now.length, changed, around: around(root), heard: heard.splice(0) });
        before = now;
    }
    for (const name of EVENTS) document.removeEventListener(`map-${name}`, hear);

    return { films, asked: [...drive.geo.asked] };
}

/** The keys of a state's divisions, in the order of its files (found by key in its steps). */
export function withKeys(state) {
    const files = Object.entries(state.files ?? {}).filter(([url]) => url.includes('/divisions/'));
    const keys = (within) => files.filter(([url]) => url.includes('within=') === within).flatMap(([, file]) => file.features.map((feature) => feature.properties.key));
    return { ...state, divisions: keys(false), children: keys(true) };
}

/** The page as a state asks for it, and as it was after. */
export function setMapPage(state, { page, frames, media, resize, geo }) {
    media.reset({ reduced: !!state.reduced });
    page.width = state.width ?? 640;
    resize.forget();
    geo.reset();
    geo.files = { ...state.files };
    geo.hold = !!state.hold;
    frames.on();
}
export function endMapPage({ page, frames, media, resize, geo }) {
    frames.off();
    media.reset({});
    page.width = 640;
    resize.forget();
    geo.reset();
}
