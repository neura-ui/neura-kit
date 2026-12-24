import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { React, act, cleanup, errors, h, kit, render, teardown } from './support/dom.mjs';
import { likeABrowser, stubMedia } from '../../shared/test/live.mjs';
import { stubContext2d, stubFrames, stubGeo, stubMapFrame, stubResize } from '../../shared/test/graph-page.mjs';
import { MAP_CHECKS, checkMapName, checkMapState, mapStates } from '../../shared/test/map-behaviour.mjs';

/**
 * The map against the Blade view as Alpine runs it (tests/fixtures/map-states.json, from
 * tests/js/parity/map-states.test.ts), then what a state cannot show, all under <StrictMode>. The
 * network is a table of files (stubGeo()): nothing is asked of a real one.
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
    run: (fn) => act(async () => void (await fn())),
    settle: () => act(async () => {}),
    attributes: ({ class: className, ...rest }) => ({ className, ...rest }),
    on: (name) => `onMap-${name}`.replace(/-(\w)/g, (_, letter) => letter.toUpperCase()),
    async mount(props, config, locale) {
        let kept = null;
        const ref = (handle) => void (kept = handle ?? kept);
        const wrap = (given) => (config ? h(kit.NeuraKitProvider, { config, locale }, h(kit.Map, { ...given, ref })) : h(kit.Map, { ...given, ref }));
        const { host, root, rerender } = await render(wrap(props));
        return { root: host.firstElementChild, update: (next) => rerender(wrap(next)), unmount: () => act(async () => root.unmount()), handle: () => kept };
    },
};

for (const state of mapStates()) test(`map: ${state.name}`, () => checkMapState(state, drive));
for (const [name, check] of Object.entries(MAP_CHECKS)) test(`map: ${name}`, () => check(drive));

test("map: exported as Map, and nothing in the built package is named so: the language's own is never hidden", () => {
    checkMapName(new URL('../dist/index.js', import.meta.url));
    assert.notEqual(kit.Map, globalThis.Map);
});
test('no errors or React warnings', () => assert.deepEqual(errors, []));
