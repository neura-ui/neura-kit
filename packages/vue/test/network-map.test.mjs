import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Vue, cleanup, errors, h, kit, render, settle, teardown } from './support/dom.mjs';
import { likeABrowser, stubMedia } from '../../shared/test/live.mjs';
import { stubFrames, stubResize } from '../../shared/test/graph-page.mjs';
import { NETWORK_CHECKS, checkNetworkState, networkStates } from '../../shared/test/network-behaviour.mjs';
import { endNetworkPage, setNetworkPage, stubNetworkFrame } from '../../shared/test/networks.mjs';

/**
 * The network map against the Blade view as Alpine runs it (tests/fixtures/network-states.json, from
 * tests/js/parity/network-states.test.ts), then what a state cannot show.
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
    async run(fn) {
        await fn();
        await settle();
    },
    settle,
    attributes: (given) => given,
    on: (name) => `onNetwork-${name}`.replace(/-(\w)/g, (_, letter) => letter.toUpperCase()),
    async mount(props, provider) {
        const given = Vue.shallowRef(props);
        let kept = null;
        const ref = (instance) => (kept = instance ?? kept);
        const map = () => h(kit.NetworkMap, { ...given.value, ref });
        const { host, app } = await render(() => (provider ? h(kit.NeuraKitProvider, provider, map) : map()));
        return {
            root: host.querySelector('[data-nk-network]'),
            update: async (next) => {
                given.value = next;
                await settle();
            },
            unmount: async () => app.unmount(),
            handle: () => kept,
        };
    },
};

for (const state of networkStates()) test(`network map: ${state.name}`, () => checkNetworkState(state, drive));
for (const [name, check] of Object.entries(NETWORK_CHECKS)) test(`network map: ${name}`, () => check(drive));

test('network map: data changed in place is drawn', async () => {
    setNetworkPage({}, drive);
    const data = Vue.reactive({ team: [{ id: 'a', name: 'Ada' }], groups: [{ id: 'g', name: 'Works', people: [] }] });
    const { host } = await render(() => h(kit.NetworkMap, { ...data }));
    const people = () => [...host.querySelectorAll('.nk-network-person')].map((el) => el.getAttribute('aria-label'));
    assert.deepEqual(people(), []);
    data.groups[0].people.push({ id: 'p', name: 'Noé', links: ['a'] });
    await settle();
    assert.deepEqual(people(), ['Noé, Works']);
    data.groups[0].people[0].strength = 'good';
    await settle();
    assert.deepEqual(people(), ['Noé, Works, Good']);
    assert.equal(host.querySelector('.nk-network-count').textContent, '1');
    endNetworkPage(drive);
});

test('no errors or Vue warnings', () => assert.deepEqual(errors, []));
