import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Vue, cleanup, errors, h, kit, render, settle, teardown } from './support/dom.mjs';
import { likeABrowser, stubMedia } from '../../shared/test/live.mjs';
import { stubContext2d, stubFrames, stubGeo, stubMapFrame, stubResize } from '../../shared/test/graph-page.mjs';
import { MAP_CHECKS, checkMapName, checkMapState, mapStates } from '../../shared/test/map-behaviour.mjs';
import { endMapPage, setMapPage } from '../../shared/test/maps.mjs';

/**
 * The map against the Blade view as Alpine runs it (tests/fixtures/map-states.json, from
 * tests/js/parity/map-states.test.ts), then what a state cannot show. The network is a table of
 * files (stubGeo()): nothing is asked of a real one.
 */

const media = stubMedia(window);
likeABrowser(window);
const page = stubMapFrame(window);
stubContext2d(window);
const frames = stubFrames(window);
const resize = stubResize(window);
const geo = stubGeo(window);

afterEach(cleanup);
after(teardown);

const drive = {
    media, page, frames, resize, geo,
    async run(fn) {
        await fn();
        await settle();
    },
    settle,
    attributes: (given) => given,
    on: (name) => `onMap-${name}`.replace(/-(\w)/g, (_, letter) => letter.toUpperCase()),
    async mount(props, config, locale) {
        const given = Vue.shallowRef(props);
        let kept = null;
        const ref = (instance) => (kept = instance ?? kept);
        const map = () => h(kit.Map, { ...given.value, ref });
        const { host, app } = await render(() => (config ? h(kit.NeuraKitProvider, { config, locale }, map) : map()));
        return {
            root: host.querySelector('[data-nk-map]'),
            update: async (next) => {
                given.value = next;
                await settle();
            },
            unmount: async () => app.unmount(),
            handle: () => kept,
        };
    },
};

for (const state of mapStates()) test(`map: ${state.name}`, () => checkMapState(state, drive));
for (const [name, check] of Object.entries(MAP_CHECKS)) test(`map: ${name}`, () => check(drive));

test('map: data changed in place is painted', async () => {
    setMapPage({}, drive);
    const land = { type: 'FeatureCollection', features: [{ type: 'Feature', properties: { ISO_A2: 'AA', NAME: 'Alphaland' }, geometry: { type: 'Polygon', coordinates: [[[0, 0], [20, 0], [20, 20], [0, 0]]] } }] };
    const data = Vue.reactive({ land, values: {}, markers: [] });
    const { host } = await render(() => h(kit.Map, { ...data, lakes: false }));
    await drive.run(() => frames.tick(4));
    const shape = host.querySelector('.nk-map-land');
    data.values.AA = 3;
    data.markers.push({ lat: 1, lng: 2, label: 'Here' });
    await settle();
    assert.equal(host.querySelector('.nk-map-land'), shape);
    assert.ok(shape.classList.contains('has-value'));
    data.markers[0].label = 'There';
    await settle();
    assert.equal(host.querySelector('.nk-map-marker').getAttribute('aria-label'), 'There');
    endMapPage(drive);
});

test("map: exported as Map, and nothing in the built package is named so: the language's own is never hidden", () => {
    checkMapName(new URL('../dist/index.js', import.meta.url));
    assert.notEqual(kit.Map, globalThis.Map);
});
test('no errors or Vue warnings', () => assert.deepEqual(errors, []));
