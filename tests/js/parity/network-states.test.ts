import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { cleanup, data, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { likeABrowser, stubMedia } from '../../../packages/shared/test/live.mjs';
import { stubFrames, stubResize } from '../../../packages/shared/test/graph-page.mjs';
import { networkData, networkSettings } from '../../../packages/shared/src/network-map.ts';
import { NETWORKS, endNetworkPage, playNetwork, setNetworkPage, stubNetworkFrame } from '../../../packages/shared/test/networks.mjs';

/**
 * The network map (<neura::network-map>, its script packages/laravel/resources/js/features/data/network-map)
 * as Alpine runs it: each state of NETWORKS drawn from its Blade case in tests/fixtures/markup.json,
 * then played. Frozen in tests/fixtures/network-states.json (rewritten with
 * NEURA_KIT_UPDATE_FIXTURES=1); packages/{react,vue}/test/network-map.test.mjs replay each state.
 */

const FIXTURE = new URL('../../fixtures/network-states.json', import.meta.url);
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const cases = markup.filter((entry: any) => entry.component === 'network-map');
const blade = (name: string) => cases.find((entry: any) => entry.name === name).html as string;

const media = stubMedia(window);
likeABrowser(window);
const page = stubNetworkFrame(window);
const frames = stubFrames(window);
const resize = stubResize(window);
await import('../../../packages/laravel/resources/js/features/data/network-map/index.ts');
// x-show shows on the next animation frame, which this page runs by hand for the map alone; on a page
// out of sight, in a task.
Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
start();
after(teardown);

const world = { page, frames, media, resize };
const states = NETWORKS as any[];

async function play(state: any) {
    setNetworkPage(state, world);
    const root = await mount(blade(state.case));
    const films = await playNetwork(root, state, {
        ...world,
        settle: async () => {
            await settle();
            await new Promise((resolve) => setTimeout(resolve));
            await settle();
        },
        run: async (fn: () => unknown) => void (await fn()),
        component: () => data(root),
        // What Livewire does: the attribute rewritten with all the data, as the view writes it.
        give: async ({ groups, focused }: any) => {
            const now = JSON.parse(root.getAttribute('data-network')!);
            root.setAttribute('data-network', JSON.stringify({ ...now, ...(groups ? { groups: networkData({ groups }).groups } : {}), ...(focused === undefined ? {} : { focused }) }));
        },
    }).catch((error: Error) => {
        throw new Error(`${state.name}: ${error.message}`);
    });
    await cleanup();
    const watched = resize.left();
    endNetworkPage(world);
    assert.equal(watched, 0, `${state.name}: nothing watched once it is gone`);

    return { name: state.name, films };
}

test('the Blade network map, as Alpine runs it, is frozen in network-states.json', async () => {
    const played = [];
    for (const state of states) played.push(await play(state));
    assert.deepEqual(errors, []);

    if (process.env.NEURA_KIT_UPDATE_FIXTURES) {
        writeFileSync(FIXTURE, `${JSON.stringify(played)}\n`);
        return;
    }

    const known = JSON.parse(readFileSync(FIXTURE, 'utf8'));
    assert.deepEqual(played.map((s) => s.name), known.map((s: any) => s.name), 'The states changed: rewrite the fixture.');
    played.forEach((state, i) => assert.deepEqual(JSON.parse(JSON.stringify(state)), known[i], `${state.name}: the Blade view or its script changed; rewrite the fixture (NEURA_KIT_UPDATE_FIXTURES=1) and bring React and Vue in line.`));
});

/** The view's x-data, called with a function that gives its config back. */
const configOf = (html: string) => {
    const host = document.createElement('template');
    host.innerHTML = html;
    const root = host.content.querySelector('[data-nk-network]') as HTMLElement;

    return { config: new Function('neuraNetworkMap', `return ${root.getAttribute('x-data')}`)((given: unknown) => given), data: JSON.parse(root.getAttribute('data-network')!) };
};
const en = JSON.parse(readFileSync(new URL('../../../packages/laravel/resources/lang/en.json', import.meta.url), 'utf8'));
const context = { config: {}, t: (key: string, _: unknown, otherwise?: string) => en[key] ?? otherwise ?? key };

test('networkSettings() and networkData() give the script what the view gives it, case by case', () => {
    assert.ok(cases.length > 7);
    for (const { name, props, html } of cases) {
        const { config, data: given } = configOf(html);
        assert.deepEqual(JSON.parse(JSON.stringify(networkSettings(props, context).engine)), config, `${name}: its config`);
        assert.deepEqual(JSON.parse(JSON.stringify(networkData(props))), given, `${name}: its data`);
    }
});
