import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { cleanup, data, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { likeABrowser, stubMedia } from '../../../packages/shared/test/live.mjs';
import { stubContext2d, stubFrames, stubGeo, stubMapFrame, stubResize } from '../../../packages/shared/test/graph-page.mjs';
import { mapData, mapSettings } from '../../../packages/shared/src/map.ts';
import { MAPS, endMapPage, playMap, setMapPage, withKeys } from '../../../packages/shared/test/maps.mjs';

/**
 * The map (<neura::map>, its script packages/laravel/resources/js/features/data/map) as Alpine runs it: each state
 * of MAPS drawn from its Blade case in tests/fixtures/markup.json, then played, the network
 * answered from the state's own files. Frozen in tests/fixtures/map-states.json (rewritten with
 * NEURA_KIT_UPDATE_FIXTURES=1); packages/{react,vue}/test/map.test.mjs replay each state.
 */

const FIXTURE = new URL('../../fixtures/map-states.json', import.meta.url);
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const cases = markup.filter((entry: any) => entry.component === 'map');
const blade = (name: string) => cases.find((entry: any) => entry.name === name).html as string;

const media = stubMedia(window);
likeABrowser(window);
const page = stubMapFrame(window);
stubContext2d(window);
const frames = stubFrames(window);
const resize = stubResize(window);
const geo = stubGeo(window);
await import('../../../packages/laravel/resources/js/features/data/map/index.ts');
// x-show shows on the next animation frame, which this page runs by hand for the map alone; on a page
// out of sight, in a task.
Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
start();
after(teardown);

const world = { page, frames, media, resize, geo };

async function mapStates() {
    const states: Array<Record<string, unknown>> = [];
    for (const state of MAPS as any[]) {
        const warn = console.warn;
        const warned: string[] = [];
        console.warn = (error: unknown) => void warned.push(String(error));
        setMapPage(state, world);
        const root = await mount(blade(state.case));
        const drive = {
            ...world,
            settle: async () => {
                await settle();
                await new Promise((resolve) => setTimeout(resolve));
                await settle();
            },
            run: async (fn: () => unknown) => void (await fn()),
            component: () => data(root),
            // What Livewire does: the attribute rewritten with all the data.
            give: async (given: any) => root.setAttribute('data-map', JSON.stringify({ ...JSON.parse(root.getAttribute('data-map')!), ...given })),
        };
        const played = await playMap(root, withKeys(state), drive).catch((error: Error) => {
            throw new Error(`${state.name}: ${error.message}`);
        });
        console.warn = warn;
        assert.equal(warned.length > 0, !!state.warns, `${state.name}: ${warned}`);
        states.push({ name: state.name, ...played, warned });
        await cleanup();
        endMapPage(world);
    }
    return states;
}

test('the Blade map, as Alpine runs it, is frozen in map-states.json', async () => {
    const states = await mapStates();
    assert.deepEqual(errors, []);

    const json = `${JSON.stringify(states)}\n`;
    if (process.env.NEURA_KIT_UPDATE_FIXTURES) {
        writeFileSync(FIXTURE, json);
        return;
    }

    const known = JSON.parse(readFileSync(FIXTURE, 'utf8'));
    assert.deepEqual(states.map((s) => s.name), known.map((s: any) => s.name), 'The states changed: rewrite the fixture.');
    states.forEach((state, i) => assert.deepEqual(JSON.parse(JSON.stringify(state)), known[i], `${state.name}: the Blade view or its script changed; rewrite the fixture (NEURA_KIT_UPDATE_FIXTURES=1) and bring React and Vue in line.`));
});

/** The view's x-data, called with a function that gives its config back. */
const configOf = (html: string) => {
    const host = document.createElement('template');
    host.innerHTML = html;
    const root = (host.content.querySelector('[data-nk-map]') as HTMLElement);
    return { config: new Function('neuraMap', `return ${root.getAttribute('x-data')}`)((given: unknown) => given), data: JSON.parse(root.getAttribute('data-map')!) };
};
const en = JSON.parse(readFileSync(new URL('../../../packages/laravel/resources/lang/en.json', import.meta.url), 'utf8'));
const context = { config: {}, locale: 'en', t: (key: string, _: unknown, otherwise?: string) => en[key] ?? otherwise ?? key };

test('mapSettings() and mapData() give the script what the view gives it, case by case', () => {
    assert.ok(cases.length > 20);
    for (const { name, props, html } of cases) {
        const { config, data: given } = configOf(html);
        // route() writes the whole address, the packages the path.
        const plain = JSON.parse(JSON.stringify(config).replaceAll('http://localhost/', '/'));
        assert.deepEqual(JSON.parse(JSON.stringify(mapSettings(props, context).engine)), plain, `${name}: its config`);
        assert.deepEqual(JSON.parse(JSON.stringify(mapData(props))), given, `${name}: its data`);
    }
    assert.deepEqual(mapSettings({}, { ...context, locale: 'pt_BR' }).engine.nameKeys, ['NAME_PT', 'NAME', 'name', 'ADMIN']);
    assert.equal(mapSettings({}, { ...context, locale: 'pt_BR' }).engine.locale, 'pt-BR');
});

// Faults of the Blade side the packages do not copy (packages/shared/src/map.ts): each is pinned
// here, so that the day one is mended says so.
async function shown(name: string, act: (root: HTMLElement) => unknown) {
    setMapPage({}, world);
    const root = await mount(blade(name));
    await frames.tick(4);
    await settle();
    await act(root);
    await cleanup();
    endMapPage(world);
}
const give = async (root: HTMLElement, given: object) => {
    root.setAttribute('data-map', JSON.stringify({ ...JSON.parse(root.getAttribute('data-map')!), ...given }));
    await settle();
};

test("Blade: the app's style drops the map's height", () => {
    const html = blade('map: its style');
    assert.equal(html.match(/\sstyle="/g)!.length >= 2, true, 'two attributes, the first one read');
    const host = document.createElement('template');
    host.innerHTML = html;
    assert.ok(/^<div[^>]*?style="margin: 4px;?"[^>]*?style="height: 320px;/s.test(html));
});

test('Blade: Enter on a marker or a city does nothing', () => shown('map: values, markers', async (root) => {
    const heard: string[] = [];
    root.addEventListener('map-marker-click', () => heard.push('marker'));
    const marker = root.querySelector('.nk-map-marker') as HTMLElement;
    assert.equal(marker.tagName, 'BUTTON');
    marker.dispatchEvent(new window.MouseEvent('click', { bubbles: true, detail: 0 }));
    assert.deepEqual(heard, []);
    assert.equal((root.querySelector('.nk-map-popup') as HTMLElement).hidden, true);
}));

test('Blade: new values close the open popup and make every marker anew', () => shown('map: values, markers', async (root) => {
    const marker = root.querySelector('.nk-map-marker') as HTMLElement;
    for (const type of ['pointerdown', 'pointerup']) marker.dispatchEvent(new window.PointerEvent(type, { bubbles: true, button: 0, pointerId: 1, pointerType: 'mouse' }));
    const popup = root.querySelector('.nk-map-popup') as HTMLElement;
    assert.equal(popup.hidden, false);
    await give(root, { values: { AA: 1 } });
    assert.equal(popup.hidden, true);
    assert.equal(marker.isConnected, false);
}));

test('Blade: a null is a value of 0, a marker at 0, 0, and stops the script as a colour or a detail', () => shown('map: its own world', async (root) => {
    const [first] = root.querySelectorAll('.nk-map-land') as unknown as HTMLElement[];
    await give(root, { values: { AA: null }, markers: [{ lat: null, lng: null }] });
    assert.ok(first.classList.contains('has-value'));
    assert.equal(root.querySelectorAll('.nk-map-marker').length, 1);
    const before = errors.length;
    await give(root, { details: { AA: null } });
    first.dispatchEvent(new window.PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse', clientX: 100, clientY: 100 }));
    await settle();
    assert.match(String(errors.splice(before)[0]), /lines/);
    const { NativeMap } = await import('../../../packages/laravel/resources/js/features/data/map/NativeMap.ts');
    assert.throws(() => (NativeMap.prototype as any).cssColor(null), /trim/, 'a colour');
}));

test('Blade: a map taken away still draws, and asks for frames, when its data comes in', async () => {
    setMapPage({ hold: true }, world);
    const root = await mount(component('/late/land.json'));
    await frames.tick(1);
    assert.deepEqual(geo.asked, ['/late/land.json']);
    await cleanup();
    assert.equal(frames.asked(), 0);
    geo.release();
    await new Promise((resolve) => setTimeout(resolve, 5));
    assert.equal(frames.asked(), 1);
    assert.equal(root.isConnected, false);
    endMapPage(world);
});
const component = (land: string) => {
    const { config } = configOf(blade('map: its own world'));
    config.land = [{ source: land, from: 0 }];
    return `<div data-nk-map data-map="{}" x-data='neuraMap(${JSON.stringify(config)})' style="height: 200px"><div x-ref="viewport" class="nk-map-viewport"></div></div>`;
};
