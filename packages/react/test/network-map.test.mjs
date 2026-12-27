import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { React, act, cleanup, errors, h, kit, render, teardown } from './support/dom.mjs';
import { likeABrowser, stubMedia } from '../../shared/test/live.mjs';
import { stubFrames, stubResize } from '../../shared/test/graph-page.mjs';
import { NETWORK_CHECKS, checkNetworkState, networkStates } from '../../shared/test/network-behaviour.mjs';
import { stubNetworkFrame } from '../../shared/test/networks.mjs';

/**
 * The network map against the Blade view as Alpine runs it (tests/fixtures/network-states.json, from
 * tests/js/parity/network-states.test.ts), then what a state cannot show, all under <StrictMode>.
 */

const media = stubMedia(window);
likeABrowser(window);
const page = stubNetworkFrame(window);
const frames = stubFrames(window);
const resize = stubResize(window);

afterEach(cleanup);
after(teardown);

const drive = {
    media, page, frames, resize,
    run: (fn) => act(async () => void (await fn())),
    settle: () => act(async () => {}),
    attributes: ({ class: className, ...rest }) => ({ className, ...rest }),
    on: (name) => `onNetwork-${name}`.replace(/-(\w)/g, (_, letter) => letter.toUpperCase()),
    async mount(props, provider) {
        let kept = null;
        const ref = (handle) => void (kept = handle ?? kept);
        const wrap = (given) => (provider ? h(kit.NeuraKitProvider, provider, h(kit.NetworkMap, { ...given, ref })) : h(kit.NetworkMap, { ...given, ref }));
        const { host, root, rerender } = await render(wrap(props));
        return { root: host.firstElementChild, update: (next) => rerender(wrap(next)), unmount: () => act(async () => root.unmount()), handle: () => kept };
    },
};

for (const state of networkStates()) test(`network map: ${state.name}`, () => checkNetworkState(state, drive));
for (const [name, check] of Object.entries(NETWORK_CHECKS)) test(`network map: ${name}`, () => check(drive));

test('no errors or React warnings', () => assert.deepEqual(errors, []));
