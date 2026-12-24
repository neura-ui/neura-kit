import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { byName } from './markup.mjs';
import { MAPS, endMapPage, playMap, setMapPage, withKeys } from './maps.mjs';

/**
 * The map in React and in Vue: its states (tests/fixtures/map-states.json) replayed and compared
 * with what Blade's script draws, then what a state cannot show. A package gives a `drive`:
 * mount(props, config) → { root, update(props), unmount(), handle() }, run(fn), settle(), on(name, fn)
 * → the prop that hears an event, and the page's controls (graph-page.mjs).
 */
const recorded = JSON.parse(readFileSync(new URL('../../../tests/fixtures/map-states.json', import.meta.url), 'utf8'));
export const mapStates = () => MAPS.map((state, i) => ({ ...state, blade: recorded[i] }));
const caseOf = (name) => structuredClone(byName[name].props);

/** Runs `check` on the page a state asks for, what the script warns of kept. */
async function on(drive, check, state = {}) {
    const warned = [];
    const warn = console.warn;
    console.warn = (error) => void warned.push(String(error));
    setMapPage(state, drive);
    try {
        await check(warned);
    } finally {
        console.warn = warn;
        endMapPage(drive);
    }
}

export const checkMapState = (state, drive) => on(drive, async (warned) => {
    let props = caseOf(state.case);
    const map = await drive.mount(props);
    const { films, asked } = await playMap(map.root, withKeys(state), {
        ...drive,
        component: () => map.handle(),
        give: async (data) => {
            props = { ...props, ...data };
            await map.update(props);
        },
    });
    films.forEach((film, i) => assert.deepEqual(film, state.blade.films[i], `${state.name}: step ${i + 1}, ${JSON.stringify(state.steps[i])}`));
    assert.deepEqual(asked, state.blade.asked, 'what it asks the network for');
    assert.deepEqual(warned, state.blade.warned);
    await map.unmount();
}, state);

const viewportOf = (map) => map.root.querySelector('.nk-map-viewport');
const all = (map, selector) => [...map.root.querySelectorAll(selector)];
const OWN = () => ({ land: caseOf('map: its own world').land, lakes: false });
const PINS = [{ lat: 15, lng: -25, label: 'Office', popup: 'Head <b>office</b>' }, { lat: 40, lng: 10, label: 'Depot' }];
const run = async (drive, frames = 4) => {
    await drive.run(() => drive.frames.tick(frames));
    await drive.settle();
};
const enter = (el) => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 }));

/** The app's own handlers hear what the DOM events carry. */
export const checkMapListeners = (drive) => on(drive, async () => {
    const heard = [];
    const names = ['busy', 'move', 'click', 'marker-click', 'city-click', 'feature-click', 'style'];
    const listeners = Object.fromEntries(names.map((name) => [drive.on(name), (detail) => heard.push([name, detail])]));
    const dom = [];
    const hear = (event) => dom.push([event.type.slice(4), event.detail]);
    for (const name of names) document.addEventListener(`map-${name}`, hear);
    const map = await drive.mount({ ...OWN(), markers: PINS, mapStyles: ['standard', 'atlas'], ...listeners });
    await run(drive);
    const tap = (el) => drive.run(() => { for (const type of ['pointerdown', 'pointerup']) el.dispatchEvent(new window.PointerEvent(type, { bubbles: true, button: 0, pointerId: 1, pointerType: 'mouse', clientX: 300, clientY: 200 })); });
    await tap(all(map, '.nk-map-land')[1]);
    await tap(all(map, '.nk-map-marker')[0]);
    await drive.run(() => all(map, '.nk-map-style')[1].click());
    assert.deepEqual(heard.map(([name]) => name), ['busy', 'busy', 'feature-click', 'click', 'marker-click', 'style']);
    assert.deepEqual(heard, dom, 'each once, with the same payload');
    assert.equal(heard[2][1].key, 'BB');
    for (const name of names) document.removeEventListener(`map-${name}`, hear);
});

/** Enter and Space on a marker or a city do what a click does (Blade's do nothing). */
export const checkMapKeyboard = (drive) => on(drive, async () => {
    const heard = [];
    const map = await drive.mount({ ...caseOf('map: a country, its cities'), markers: PINS, [drive.on('marker-click')]: (marker) => heard.push(marker.label), [drive.on('city-click')]: (city) => heard.push(city.name) });
    await run(drive);
    await drive.run(() => enter(all(map, '.nk-map-marker')[0]));
    const popup = map.root.querySelector('.nk-map-popup');
    assert.equal(popup.hidden, false);
    assert.equal(popup.textContent, 'Head <b>office</b>', 'text, never markup');
    assert.equal(popup.children.length, 0);
    await drive.run(() => enter(all(map, '.nk-map-city')[1]));
    assert.deepEqual(heard, ['Office', 'Élan']);
    // The pointer's own click comes after its pointerup, which was heard: not twice.
    await drive.run(() => all(map, '.nk-map-marker')[1].dispatchEvent(new window.MouseEvent('click', { bubbles: true, detail: 1 })));
    assert.equal(heard.length, 2);
});

/** Only what changed is handed over: the popup stays open, the marker that holds the focus stays. */
export const checkMapKeepsWhatIsThere = (drive) => on(drive, async () => {
    const props = { ...OWN(), markers: PINS, values: { AA: 1 } };
    const map = await drive.mount(props);
    await run(drive);
    const [marker] = all(map, '.nk-map-marker');
    marker.focus();
    await drive.run(() => enter(marker));
    const paths = all(map, '.nk-map-land');
    await map.update({ ...props, values: { AA: 1, BB: 2 }, markers: structuredClone(PINS), land: structuredClone(props.land) });
    await run(drive);
    assert.equal(map.root.querySelector('.nk-map-popup').hidden, false, 'the popup still open');
    assert.equal(document.activeElement, marker);
    assert.deepEqual(all(map, '.nk-map-land').map((el, i) => el === paths[i]), [true, true, true], 'the same map');
    assert.ok(paths[1].classList.contains('has-value'), 'painted in place');
});

/** Null is nothing: no figure, no colour, no detail; a marker with no position is not drawn. */
export const checkMapNulls = (drive) => on(drive, async () => {
    const map = await drive.mount({
        ...OWN(), values: { AA: null, BB: undefined, CC: 4 }, colors: { AA: null }, details: { AA: null, BB: { title: 'No line' } }, cityValues: null, selected: null,
        markers: [{ lat: null, lng: null, label: 'Nowhere' }, { lat: 'abc', lng: 3 }, null, { lat: 1, lng: 2 }],
    });
    await run(drive);
    assert.deepEqual(all(map, '.nk-map-land').map((el) => el.classList.contains('has-value')), [false, false, true]);
    assert.deepEqual(all(map, '.nk-map-marker').map((el) => el.getAttribute('aria-label')), ['1, 2']);
    const over = (el) => drive.run(() => el.dispatchEvent(new window.PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse', clientX: 200, clientY: 200 })));
    const [aa, bb] = all(map, '.nk-map-land');
    await over(aa);
    assert.equal(map.root.querySelector('.nk-map-tooltip').textContent, 'Alphaland · No data');
    await over(bb);
    assert.equal(map.root.querySelector('.nk-map-tooltip-title').textContent, 'No line');
});

/** Another option is another map, from where the visitor had taken this one. */
export const checkMapOptions = (drive) => on(drive, async () => {
    const props = { ...OWN(), markers: PINS };
    const map = await drive.mount(props);
    await run(drive);
    await drive.run(() => map.handle().zoomIn());
    await run(drive, 30);
    const world = () => map.root.querySelector('.nk-map-world > g').getAttribute('transform');
    const place = world();
    assert.ok(all(map, '.nk-map-label').some((el) => el.textContent === 'Betaland'));
    await map.update({ ...props, labels: false });
    await run(drive);
    assert.equal(all(map, '.nk-map-label').length, 0);
    assert.equal(world(), place, 'still where it was');
    assert.equal(map.root.querySelectorAll('.nk-map-world').length, 1);
    assert.equal(all(map, '.nk-map-marker').length, 2);
    await map.update({ ...props, labels: false, center: [0, 100], zoom: 3 });
    await run(drive);
    assert.notEqual(world(), place, 'the app moved it');
    // Changed before its country was ever framed: framed all the same.
    const early = await drive.mount({ ...OWN(), country: 'BB', cities: false });
    await early.update({ ...OWN(), country: 'BB', cities: false, graticule: false });
    await run(drive);
    const framed = await drive.mount({ ...OWN(), country: 'BB', cities: false, graticule: false });
    await run(drive);
    const at = (one) => one.root.querySelector('.nk-map-world > g').getAttribute('transform');
    assert.equal(at(early), at(framed));
});

/** The look: the app's, then the visitor's, then the app's again when it changes its mind. */
export const checkMapLook = (drive) => on(drive, async () => {
    const heard = [];
    const props = { ...OWN(), mapStyle: 'atlas', mapStyles: ['atlas', 'dots', 'paper'], [drive.on('style')]: ({ style }) => heard.push(style) };
    const map = await drive.mount(props);
    await run(drive);
    const [first] = all(map, '.nk-map-land');
    const water = () => viewportOf(map).style.getPropertyValue('--nk-map-water');
    const chosen = () => all(map, '[aria-checked="true"]').map((el) => el.textContent);
    assert.equal(water(), '#aad3df');
    await drive.run(() => all(map, '.nk-map-style')[1].click());
    assert.equal(viewportOf(map).dataset.land, 'dots');
    await map.update({ ...props, values: { AA: 1 } });
    assert.deepEqual(chosen(), ['Dots'], "the visitor's");
    await map.update({ ...props, mapStyle: 'paper' });
    assert.equal(water(), '#ffffff');
    assert.deepEqual(chosen(), ['Paper']);
    assert.equal(map.handle().style, 'paper');
    assert.deepEqual(heard, ['dots'], "the app's own is not told to it");
    assert.equal(all(map, '.nk-map-land')[0], first, 'the same map, painted');
});

/** Taken away while its data is on its way: nothing drawn, asked for or said after. */
export const checkMapUnmount = (drive) => on(drive, async () => {
    const heard = [];
    const map = await drive.mount({ land: '/away/land.json', lakes: false, cities: '/away/places.json', geojson: '/away/over.json', [drive.on('busy')]: ({ busy }) => heard.push(busy), [drive.on('error')]: () => heard.push('error') });
    const viewport = viewportOf(map);
    await run(drive, 2);
    assert.deepEqual(drive.geo.asked, ['/away/land.json', '/away/over.json', '/away/places.json']);
    assert.deepEqual(heard, [true]);
    await drive.run(() => map.handle().zoomIn());
    await drive.run(() => drive.frames.tick(2));
    await map.unmount();
    assert.equal(drive.frames.asked(), 0, 'no frame asked for');
    assert.equal(drive.resize.left(), 0, 'no box watched');
    await drive.run(() => drive.geo.release());
    await drive.settle();
    assert.equal(drive.frames.asked(), 0, 'nor when the data comes');
    assert.deepEqual(heard, [true], 'nothing said');
    assert.equal(drive.geo.asked.length, 3);
    assert.equal(viewport.childNodes.length, 0, 'the viewport emptied');
}, { hold: true, files: { '/away/land.json': caseOf('map: its own world').land, '/away/over.json': 500 } });

/** What the ref gives: the methods and the state of the Blade component. */
export const checkMapHandle = (drive) => on(drive, async () => {
    const map = await drive.mount({ ...caseOf('map: divisions, a finer level in them'), divisionsUrl: '/api/{level}/{country}.json', drillDownUrl: '/api/{country}/{of}/{within}/{level}' });
    const handle = map.handle();
    assert.equal(handle.element, map.root);
    assert.deepEqual([handle.style, handle.loading, handle.failed, handle.drilled], ['standard', false, false, null]);
    await run(drive, 1);
    assert.equal(handle.loading, true);
    assert.equal(map.root.querySelector('.nk-map-status').style.display, '');
    await drive.run(() => drive.geo.release());
    await run(drive);
    assert.equal(handle.loading, false);
    assert.equal(map.root.querySelector('.nk-map-status').style.display, 'none');
    await drive.run(() => { for (const type of ['pointerdown', 'pointerup']) map.root.querySelector('.nk-map-division').dispatchEvent(new window.PointerEvent(type, { bubbles: true, button: 0, pointerId: 1, pointerType: 'mouse', clientX: 300, clientY: 200 })); });
    assert.deepEqual(handle.drilled, { key: 'A/1', name: 'First' });
    assert.equal(map.root.querySelector('.nk-map-back').textContent.trim(), 'First');
    await run(drive);
    assert.deepEqual(drive.geo.asked, ['/api/states/BB.json', '/api/BB/states/A%2F1/adm2'], "the app's own addresses");
    assert.equal(handle.failed, true, 'one did not answer');
    await drive.run(() => handle.back());
    assert.equal(handle.drilled, null);
    handle.fit();
    await map.unmount();
    handle.zoomIn();
    handle.useStyle('dark');
}, { hold: true, files: { '/api/states/BB.json': { type: 'FeatureCollection', features: [{ type: 'Feature', properties: { key: 'A/1', code: '1', name: 'First', LABEL_X: 5, LABEL_Y: 15 }, geometry: { type: 'Polygon', coordinates: [[[0, 10], [10, 10], [10, 20], [0, 10]]] } }] }, '/api/BB/states/A%2F1/adm2': 404 } });

/** The app's class, style and attributes on the root; its language; its config. */
export const checkMapPage = (drive) => on(drive, async () => {
    const map = await drive.mount({ ...OWN(), height: 300, highlight: 'orange', ...drive.attributes({ class: 'mt-4', style: { marginTop: '4px' }, id: 'offices' }) });
    assert.equal(map.root.className, 'nk-map border border-edge rounded-lg shadow-sm mt-4');
    assert.equal(map.root.style.height, '300px');
    assert.equal(map.root.style.marginTop, '4px');
    assert.equal(map.root.style.getPropertyValue('--nk-map-highlight'), 'var(--color-orange-500, var(--color-orange))');
    assert.equal(map.root.id, 'offices');

    const config = {
        style: { rounded: 'xl' },
        components: { map: { shadow: 'lg', style: 'brand' } },
        map: { datasets: { countries: ['/geo/coarse.json', '/geo/fine.json'], lakes: '/geo/lakes.json' }, credit: { text: 'Our own', url: null }, styles: { brand: { water: 'rgb(1, 2, 3)', land: 'white' } } },
    };
    const own = await drive.mount({ mapStyles: ['brand', 'standard'], zoom: 5 }, config, 'fr');
    await run(drive);
    assert.equal(own.root.className, 'nk-map border border-edge rounded-xl shadow-lg');
    assert.deepEqual(drive.geo.asked, ['/geo/fine.json', '/geo/lakes.json'], "the app's data, at the zoom's resolution");
    assert.equal(own.root.querySelector('.nk-map-credit').textContent, 'Our own');
    assert.equal(viewportOf(own).style.getPropertyValue('--nk-map-water'), 'rgb(1, 2, 3)');
    assert.deepEqual(all(own, '.nk-map-style').map((el) => el.textContent.trim()), ['Brand', 'Standard']);
    assert.ok(all(own, '.nk-map-label').some((el) => el.textContent === 'Bêtaland'), 'named in French');
}, { files: { '/geo/fine.json': { type: 'FeatureCollection', features: [{ type: 'Feature', properties: { ISO_A2_EH: 'BB', NAME: 'Betaland', NAME_FR: 'Bêtaland' }, geometry: { type: 'Polygon', coordinates: [[[0, 10], [30, 10], [30, 40], [0, 10]]] } }] } } });

/** The built file: `Map` is only ever the name it leaves under, never a binding of the package's own. */
export function checkMapName(file) {
    const code = readFileSync(file, 'utf8');
    assert.deepEqual(code.match(/(?:^|[;{}\s])(?:const|let|var|function|class)\s+Map\b/g), null, 'a binding that hides the language\'s Map');
    assert.match(code, /\bNeuraMap as Map\b/);
    assert.match(code, /\bnew Map\(/, "which the package uses");
}

export const MAP_CHECKS = {
    'its handlers hear the events, once each': checkMapListeners,
    'Enter and Space on a marker or a city': checkMapKeyboard,
    'what did not change stays: the popup, the focus': checkMapKeepsWhatIsThere,
    'null is nothing': checkMapNulls,
    'another option, from the same place': checkMapOptions,
    'the look, chosen by the app or the visitor': checkMapLook,
    'taken away while its data is on its way': checkMapUnmount,
    "its ref, the app's own addresses": checkMapHandle,
    "the app's attributes, language and config": checkMapPage,
};
