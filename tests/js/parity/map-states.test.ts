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

// What a state cannot show.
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

const popupOf = (root: HTMLElement) => root.querySelector('.nk-map-popup') as HTMLElement;
/** What Enter and Space make of a button: a click no pointer went before. */
const press = (el: Element, detail = 0) => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, detail }));

test('Enter and Space work on a marker and on a city, once', async () => {
    await shown('map: values, markers', async (root) => {
        const heard: string[] = [];
        root.addEventListener('map-marker-click', (event) => heard.push((event as CustomEvent).detail.label));
        const [office, , depot] = root.querySelectorAll('.nk-map-marker');
        press(office);
        assert.equal(popupOf(root).hidden, false);
        assert.equal(popupOf(root).textContent, 'Head <b>office</b>');
        // The pointer's own click comes after its pointerup, which was heard: not twice.
        press(depot, 1);
        assert.deepEqual(heard, ['Office']);
    });
    await shown('map: a country, its cities', async (root) => {
        const heard: string[] = [];
        root.addEventListener('map-city-click', (event) => heard.push((event as CustomEvent).detail.name));
        press(root.querySelectorAll('.nk-map-city')[1]);
        assert.deepEqual(heard, ['Élan']);
    });
    assert.deepEqual(errors, []);
});

test('new values leave the open popup and the markers as they are, new markers replace them', () => shown('map: values, markers', async (root) => {
    const marker = root.querySelector('.nk-map-marker') as HTMLElement;
    marker.focus();
    press(marker);
    await give(root, { values: { AA: 1 }, selected: ['BB'] });
    assert.equal(popupOf(root).hidden, false);
    assert.equal(document.activeElement, marker);
    assert.ok(root.querySelector('.nk-map-land.is-selected'), 'painted');
    await give(root, { markers: [{ lat: 1, lng: 2 }] });
    assert.equal(popupOf(root).hidden, true);
    assert.equal(marker.isConnected, false);
}));

test('null is nothing: no value, no colour, no detail, no marker without its place', () => shown('map: its own world', async (root) => {
    await give(root, {
        values: { AA: null, CC: 4 },
        colors: { AA: null },
        details: { AA: null },
        cityValues: { Bravo: null },
        markers: [{ lat: null, lng: null, label: 'Nowhere' }, null, { lat: 1, lng: 2 }],
    });
    const [first] = root.querySelectorAll('.nk-map-land');
    assert.deepEqual([...root.querySelectorAll('.nk-map-land')].map((el) => el.classList.contains('has-value')), [false, false, true]);
    assert.deepEqual([...root.querySelectorAll('.nk-map-marker')].map((el) => el.getAttribute('aria-label')), ['1, 2']);
    first.dispatchEvent(new window.PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse', clientX: 100, clientY: 100 }));
    await settle();
    assert.equal(root.querySelector('.nk-map-tooltip')!.textContent, 'Alphaland · No data');
    first.dispatchEvent(new window.PointerEvent('pointerout', { bubbles: true, pointerType: 'mouse' }));
    await give(root, { details: { AA: { title: 'A title alone' } } });
    first.dispatchEvent(new window.PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse', clientX: 101, clientY: 101 }));
    await settle();
    assert.match(root.querySelector('.nk-map-tooltip')!.textContent!, /A title alone/);
    assert.deepEqual(errors, []);
}));

test('a map taken away while its data is on its way draws, asks for and says nothing more', async () => {
    setMapPage({ hold: true }, world);
    const heard: string[] = [];
    const hear = (event: Event) => heard.push(event.type);
    for (const name of ['map-busy', 'map-error']) document.addEventListener(name, hear);
    const root = await mount(component('/late/land.json'));
    const viewport = root.querySelector('.nk-map-viewport')!;
    await frames.tick(1);
    assert.deepEqual(geo.asked, ['/late/land.json']);
    assert.deepEqual(heard, ['map-busy']);
    await cleanup();
    geo.release();
    await new Promise((resolve) => setTimeout(resolve, 5));
    assert.equal(frames.asked(), 0);
    assert.deepEqual(heard, ['map-busy']);
    assert.equal(viewport.childNodes.length, 0);
    for (const name of ['map-busy', 'map-error']) document.removeEventListener(name, hear);
    endMapPage(world);
});
const component = (land: unknown, more: object = {}) => {
    const { config } = configOf(blade('map: its own world'));
    Object.assign(config, { land: typeof land === 'string' ? [{ source: land, from: 0 }] : land, ...more });
    return `<div data-nk-map data-map="{}" x-data='neuraMap(${JSON.stringify(config)})' style="height: 200px"><div x-ref="viewport" class="nk-map-viewport"></div></div>`;
};

/** A country in parts, each `[west, south, east, north]`. */
const pieces = (code: string, ...boxes: number[][]) => ({
    type: 'FeatureCollection',
    features: [{
        type: 'Feature',
        properties: { ISO_A2_EH: code, NAME: code },
        geometry: { type: 'MultiPolygon', coordinates: boxes.map(([w, s, e, n]) => [[[w, s], [e, s], [e, n], [w, n], [w, s]]]) },
    }],
});
/** Where the map of a country puts each of these parts once it is at rest, after `act`. */
async function opened(code: string, land: unknown, parts: number[][], { more = {}, files = {}, act }: { more?: object; files?: object; act?: (viewport: Element) => unknown } = {}) {
    setMapPage({ files }, world);
    const root = await mount(component(Array.isArray(land) ? land : [{ source: land, from: 0 }], { country: code, ...more }).replace('200px', '600px'));
    const viewport = root.querySelector('.nk-map-viewport')!;
    // A marker on the south-west and on the north-east of each: they do not count for the frame.
    await give(root, { markers: parts.flatMap(([west, south, east, north]) => [{ lat: south, lng: west }, { lat: north, lng: east }]) });
    await act?.(viewport);
    for (let turn = 0; turn < 5; turn++) {
        await frames.tick(2);
        await settle();
        await new Promise((resolve) => setTimeout(resolve));
    }
    const { width, height } = viewport.getBoundingClientRect();
    const at = [...root.querySelectorAll<HTMLElement>('.nk-map-marker')].map((el) => el.style.translate.split(' ').map(parseFloat));
    const places = parts.map((_, index) => [...at[index * 2], ...at[index * 2 + 1]].map((value) => Math.round(value * 100) / 100));
    const cities = [...root.querySelectorAll('.nk-map-city')].map((el) => el.getAttribute('aria-label'));
    const shown = root.querySelectorAll('.nk-map-land:not(.is-hidden)').length;
    const turning = (root.querySelector('.nk-map-status') as HTMLElement | null)?.style.display !== 'none' && data(root).loading === true;
    const found = { places, cities, shown, turning, whole: places.map(([left, bottom, right, top]) => left >= 0 && top >= 0 && right <= width && bottom <= height), asked: [...geo.asked], waiting: frames.asked() };
    await cleanup();
    endMapPage(world);

    return found;
}
const right = (viewport: Element) => viewport.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));

test('a country is framed with the islands close to it, not with its far territories', async () => {
    const france = [[-4.8, 42.3, 8.1, 51.1], [8.5, 41.4, 9.6, 43]];
    const guiana = [-54.6, 2.1, -51.7, 5.8];
    const [states, alaska, hawaii] = [[-124.7, 25.1, -67, 49.4], [-168, 54.7, -130, 71.4], [-160.2, 18.9, -154.8, 22.2]];
    const mainland = await opened('FR', pieces('FR', france[0]), france);
    const whole = await opened('FR', pieces('FR', ...france), france);
    assert.deepEqual(mainland.whole, [true, false], 'framed on the mainland alone, Corsica is cut');
    assert.deepEqual(whole.whole, [true, true]);
    assert.deepEqual(await opened('FR', pieces('FR', france[0], guiana, france[1]), france), whole);
    assert.deepEqual(await opened('US', pieces('US', states, alaska, hawaii), [states]), await opened('US', pieces('US', states), [states]), 'Alaska is close and large, and a territory all the same');
    // The app's own list counts for the kit's.
    const territories = { near: false, list: [{ name: 'Corsica', box: [8, 41, 10, 43.5] }] };
    assert.deepEqual(await opened('FR', pieces('FR', ...france), france, { more: { territories } }), mainland);
    assert.deepEqual(errors, []);
});

test('a finer outline with one more island is framed again, unless the visitor has moved the map', async () => {
    const parts = [[0, 43, 6, 50], [6.8, 41.3, 7.8, 42.3]];
    const levels = (name: string) => [{ source: `/frame/${name}-coarse.json`, from: 0 }, { source: `/frame/${name}-fine.json`, from: 4 }];
    const files = (name: string, all: number[][]) => ({ [`/frame/${name}-coarse.json`]: pieces('XX', all[0]), [`/frame/${name}-fine.json`]: pieces('XX', ...all) });

    const left = await opened('XX', levels('left'), parts, { files: files('left', parts) });
    assert.deepEqual(left.asked, ['/frame/left-coarse.json', '/frame/left-fine.json']);
    assert.deepEqual(left.whole, [true, true]);
    assert.deepEqual(left.places, (await opened('XX', pieces('XX', ...parts), parts)).places);

    const moved = await opened('XX', levels('moved'), parts, {
        files: files('moved', parts),
        act: async (viewport) => {
            await frames.tick(1);
            await new Promise((resolve) => setTimeout(resolve, 5));
            geo.hold = true;
            await frames.tick(2);
            assert.equal(geo.asked.length, 2, 'the finer outline is on its way');
            right(viewport);
            await frames.tick(2);
            geo.release();
        },
    });
    const alone = await opened('XX', pieces('XX', parts[0]), parts, { act: async (viewport) => (await frames.tick(2), right(viewport)) });
    assert.deepEqual(moved.places, alone.places, 'where the visitor left it');

    // Framed wider, the map is back under the zoom of the finer outline: it settles there.
    const wide = [[0, 30, 48, 60], [52, 30, 54, 32]];
    const edge = await opened('XX', levels('edge'), wide, { files: files('edge', wide) });
    assert.deepEqual(edge.whole, [true, true]);
    assert.deepEqual(edge.places, (await opened('XX', pieces('XX', ...wide), wide)).places);
    assert.deepEqual([edge.asked.length, edge.waiting], [2, 0], 'asked once each, and nothing left to draw');
    assert.deepEqual(errors, []);
});

test('the islands of a country take its view further out, not the detail of its cities', async () => {
    const [main, island, far] = [[0, 43, 6, 48], [1, 39, 5, 40], [-54, 3, -52, 5]];
    const town = (name: string, lng: number, lat: number) => ({ type: 'Feature', properties: { name, iso_a2: 'XX', pop_max: 1000 }, geometry: { type: 'Point', coordinates: [lng, lat] } });
    const [few, many] = [[town('Port', 3, 45)], [town('Port', 3, 45), town('Hill', 2, 46), town('Quay', 3, 39.5)]];
    let turn = 0;
    /** The names a map of the country opens with, its finer cities drawn from zoom 6. */
    const towns = async (parts: number[][], { more = {}, act }: { more?: object; act?: (viewport: Element) => unknown } = {}) => {
        turn++;
        const [first, finer] = [`/towns/${turn}-few.json`, `/towns/${turn}-many.json`];
        const files = { [first]: { type: 'FeatureCollection', features: few }, [finer]: { type: 'FeatureCollection', features: many } };
        const cities = [{ source: first, from: 0 }, { source: finer, from: 6 }];
        const { cities: names, asked } = await opened('XX', pieces('XX', ...parts), [main], { more: { cities, ...more }, files, act });
        return [names.length, asked.length];
    };
    const key = (name: string) => async (viewport: Element) => {
        await frames.tick(4);
        await new Promise((resolve) => setTimeout(resolve, 5));
        viewport.dispatchEvent(new window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
        await frames.tick(30);
    };

    assert.deepEqual(await towns([main]), [3, 2], 'small enough for all its cities');
    // At the closest zoom there is, 6, a rounding under it would lose them.
    for (const north of [46.2, 46.55, 47.4, 48.5, 48.9]) assert.deepEqual(await towns([[0, 43, 4, north]]), [3, 2], String(north));
    assert.deepEqual(await towns([main, island]), [3, 2], 'framed further out, with as many');
    assert.deepEqual(await towns([[0, 43, 12, 53]]), [1, 1], 'a larger country keeps to the first ones');
    assert.deepEqual(await towns([[0, 43, 12, 53], [1, 39, 5, 40]]), [1, 1]);
    assert.deepEqual(await towns([main, island], { act: key('-') }), [1, 2], 'further out, the visitor sees fewer');
    // Frames beside the country are what they were.
    const territories = (near: boolean) => ({ more: { territories: { near, list: [{ name: 'Far', box: [-55, 2, -51, 6] }] } } });
    assert.deepEqual(await towns([main, island, far], territories(true)), [1, 1]);
    assert.deepEqual(await towns([main, island, far], territories(false)), [3, 2]);
    assert.deepEqual(errors, []);
});

test('a country the first outline leaves out is found in the next one, and drawn closer', async () => {
    const [large, dot] = [[0, 43, 6, 50], [14.2, 35.8, 14.6, 36.1]];
    const outlines = (name: string) => [{ source: `/tiny/${name}-coarse.json`, from: 0 }, { source: `/tiny/${name}-fine.json`, from: 4 }];
    const files = (name: string) => ({
        [`/tiny/${name}-coarse.json`]: pieces('XX', large),
        [`/tiny/${name}-fine.json`]: { type: 'FeatureCollection', features: [pieces('XX', large), pieces('MT', dot)].flatMap((one) => one.features) },
    });
    const drawn = (name: string, code: string, part: number[], given: object = {}) => opened(code, outlines(name), [part], { files: files(name), ...given });
    const widthOf = ({ places: [[left, , right]] }: { places: number[][] }) => Math.round(right - left);

    const found = await drawn('found', 'MT', dot);
    assert.deepEqual([found.asked, found.shown, found.whole, found.turning, found.waiting], [['/tiny/found-coarse.json', '/tiny/found-fine.json'], 1, [true], false, 0]);
    assert.ok(widthOf(found) > 300, `${widthOf(found)} pixels wide`);

    // Further out than the finer outline is asked for, the first one is still of no use.
    const out = await drawn('out', 'MT', dot, {
        act: async (viewport: Element) => {
            for (let turn = 0; turn < 12; turn++) {
                await frames.tick(30);
                await new Promise((resolve) => setTimeout(resolve, 2));
                viewport.dispatchEvent(new window.KeyboardEvent('keydown', { key: '-', bubbles: true, cancelable: true }));
            }
            await frames.tick(30);
        },
    });
    assert.ok(widthOf(out) < 5, `${widthOf(out)} pixels wide`);
    assert.deepEqual([out.shown, out.asked.length, out.waiting], [1, 2, 0]);

    const none = await drawn('none', 'ZZ', dot);
    assert.deepEqual([none.shown, none.asked.length, none.turning, none.waiting], [0, 2, false, 0], 'in no outline: each asked for once');

    assert.equal(widthOf(await drawn('held', 'MT', dot, { more: { maxZoom: 7, zoomLimit: true } })), 36, "the app's own closest zoom");

    // Without any land the country is never known: its cities are no reason to go closer.
    const closest = async (land: unknown) => {
        const { places: [[left, , right]] } = await opened('MT', land, [large], {
            more: { land, zoom: 7, maxZoom: 7 },
            act: async (viewport: Element) => {
                for (let turn = 0; turn < 3; turn++) {
                    await frames.tick(30);
                    viewport.dispatchEvent(new window.KeyboardEvent('keydown', { key: '+', bubbles: true, cancelable: true }));
                }
                await frames.tick(30);
            },
        });

        return Math.round((right - left) / 6 / (256 / 360));
    };
    assert.equal(await closest(null), 2 ** 7);
    assert.deepEqual(errors, []);
});

test('a country fills its map, whatever its size and its room', async () => {
    const [dot, small, medium, large] = [[7, 43, 7.05, 43.02], [2, 49, 6.8, 50], [2, 49, 12, 51], [0, 43, 30, 50]];
    /** How wide its largest part is, and whether each part is whole in the map, 640 pixels wide. */
    const drawn = async (parts: number[][], more: object = {}, act?: (viewport: Element) => unknown) => {
        const { places: [[left, , right]], whole } = await opened('XX', pieces('XX', ...parts), parts, { more, act });

        return [Math.round(right - left), ...whole];
    };
    /** As wide as it is at a zoom, where the world is 256 pixels at zoom 0. */
    const at = ([west, , east]: number[], zoom: number) => Math.round((east - west) * (256 / 360) * 2 ** zoom);
    const FULL = 640 - 2 * 32;

    // 7 is where a map stops by itself.
    for (const part of [small, medium, large]) assert.deepEqual(await drawn([part], { maxZoom: 7 }), [FULL, true]);
    assert.deepEqual(await drawn([dot]), [at(dot, 12), true], 'no closer than 12');
    assert.deepEqual(await drawn([small], { maxZoom: 6, zoomLimit: true }), [at(small, 6), true], "the app's own closest zoom");

    // The visitor goes one step closer, or to 7.
    const closer = async (viewport: Element) => {
        for (let turn = 0; turn < 4; turn++) {
            await frames.tick(30);
            viewport.dispatchEvent(new window.KeyboardEvent('keydown', { key: '+', bubbles: true, cancelable: true }));
        }
        await frames.tick(30);
    };
    assert.equal((await drawn([small], { maxZoom: 7 }, closer))[0], FULL * 2);
    assert.equal((await drawn([large], { maxZoom: 7 }, closer))[0], at(large, 7));

    // Another room, such as a phone turned: framed again, unless the visitor has moved the map.
    const narrower = async () => {
        await frames.tick(2);
        page.width = 320;
        resize.report();
        await frames.tick(2);
    };
    assert.deepEqual(await drawn([small], {}, narrower), [320 - 2 * 32, true]);
    assert.equal((await drawn([small], {}, async (viewport) => (await frames.tick(2), right(viewport), await narrower())))[0], FULL);

    // Beside its territories it takes the room they leave; at their own place, all of it.
    const [far, list] = [[30, 49, 30.4, 50], [{ name: 'East', box: [29, 48, 31, 51] }]];
    const [beside, ...whole] = await drawn([small, far], { territories: { near: true, list } });
    assert.ok(beside > at(small, 6) * 1.5 && beside < FULL, `${beside} pixels wide`);
    assert.deepEqual(whole, [true, true]);
    assert.deepEqual(await drawn([small, far], { territories: { near: false, list } }), [FULL, true, false]);
    // They are placed for the size it is drawn at, not for its size at 6.
    const [placed] = await drawn([[2, 49, 6.8, 52], far], { territories: { near: true, list } });
    assert.equal(placed, 401);

    // Fiji: a part of it across the antimeridian is an island like any other, close to it.
    assert.deepEqual((await drawn([[177, -18.5, 179, -17.5], [-179.6, -18, -179, -17]])).slice(1), [true, true]);
    assert.deepEqual(errors, []);
});

test('the zones of the cities reach across the antimeridian', async () => {
    const town = (name: string, lng: number, lat: number) => ({ type: 'Feature', properties: { name, iso_a2: 'XX', pop_max: 1000 }, geometry: { type: 'Point', coordinates: [lng, lat] } });
    let turn = 0;
    /** The city, or the cities, whose zone holds the middle of each part, in each copy of the world drawn. */
    const owners = async (parts: number[][], towns: object[], { more = {}, first = 'land', out = 0 }: { more?: object; first?: string; out?: number } = {}) => {
        turn++;
        const [land, cities] = [`/zones/${turn}-land.json`, `/zones/${turn}-cities.json`];
        const late = first === 'land' ? cities : land;
        setMapPage({ files: { [land]: pieces('XX', ...parts), [cities]: { type: 'FeatureCollection', features: towns } } }, world);
        const levels = (source: string) => [{ source, from: 0 }];
        const fetched = window.fetch;
        let answer: (() => void) | null = null;
        (window as any).fetch = globalThis.fetch = async (url: any, ...rest: any[]) => {
            if (String(url).endsWith(late)) await new Promise<void>((resolve) => (answer = resolve));
            return fetched(url, ...rest);
        };
        const root = await mount(component(levels(land), { country: 'XX', cities: levels(cities), zones: true, ...more }).replace('200px', '600px'));
        const viewport = root.querySelector('.nk-map-viewport')!;
        const rest = async () => { for (let i = 0; i < 5; i++) { await frames.tick(8); await settle(); await new Promise((resolve) => setTimeout(resolve)); } };
        await rest();
        assert.ok(answer, `${late} is on its way`);
        (answer as () => void)();
        await rest();
        (window as any).fetch = globalThis.fetch = fetched;
        for (let i = 0; i < out; i++) {
            viewport.dispatchEvent(new window.KeyboardEvent('keydown', { key: '-', bubbles: true, cancelable: true }));
            await frames.tick(30);
        }
        const shapes = (d: string) => d.split('Z').filter(Boolean).map((one) => one.slice(1).split('L').map((point) => point.split(' ').map(Number)));
        const inside = ([x, y]: number[], ring: number[][]) => ring.reduce((is, [ax, ay], i) => {
            const [bx, by] = ring[(i + 1) % ring.length];
            return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !is : is;
        }, false);
        const names = [...root.querySelectorAll('.nk-map-city')].map((el) => el.getAttribute('aria-label'));
        const drawn = [...root.querySelectorAll<SVGElement>('.nk-map-zone:not(.is-empty)')];
        assert.ok(drawn.every((el) => (el.getAttribute('style') ?? '').includes('fill')), 'each in its colour');
        const zones = drawn.map((el) => shapes(el.getAttribute('d') ?? ''));
        const found = shapes(root.querySelector('.nk-map-outline')!.getAttribute('d')!).map((ring) => {
            const middle = [0, 1].map((axis) => (Math.min(...ring.map((point) => point[axis])) + Math.max(...ring.map((point) => point[axis]))) / 2);
            return names.filter((_, index) => zones[index].some((zone) => inside(middle, zone))).join('+');
        });
        await cleanup();
        endMapPage(world);

        return found;
    };
    const times = (count: number, names: string[]) => Array.from({ length: count }, () => names).flat();

    // Fiji: its largest part west of it, islands on both sides.
    const fiji = [[177, -18.5, 178.8, -17.5], [178.9, -16.8, 179.9, -16.2], [-179.7, -16.9, -179, -16.4], [-179, -19.2, -178.4, -18.6]];
    const towns = [town('Nandi', 177.4, -17.8), town('Suva', 178.4, -18.1), town('Labasa', 179.4, -16.5)];
    const near = ['Suva', 'Labasa', 'Labasa', 'Suva'];
    assert.deepEqual(await owners(fiji, towns), times(2, near));
    assert.deepEqual(await owners(fiji, towns, { first: 'cities' }), times(2, near), 'whichever comes first');
    assert.deepEqual(await owners(fiji, towns, { out: 6 }), times(3, near), 'each copy of the world');
    assert.deepEqual(await owners(fiji, [...towns, town('Lakeba', -178.8, -18.9)]), times(2, ['Suva', 'Labasa', 'Labasa', 'Lakeba']), 'a city across it');

    // The other way round: its largest part east of it.
    const east = [[-179.5, -18, -176, -15], [178.6, -17, 179.6, -16]];
    const two = [town('West', -179, -16.5), town('East', -177, -16.5)];
    assert.deepEqual(await owners(east, two), times(2, ['East', 'West']));
    assert.deepEqual(await owners(east, two, { out: 6 }), times(3, ['East', 'West']));

    // Chatham, far from New Zealand and across: the closest city. Brought near, its own is
    // drawn over it.
    const zealand = [[172, -43, 178, -38], [-177, -44.4, -176, -43.6]];
    const three = [town('Nelson', 173, -41.3), town('Napier', 177, -39.5)];
    const list = [{ name: 'Chatham', box: [-177.2, -44.6, -175.6, -43.4] }];
    assert.deepEqual(await owners(zealand, three), times(2, ['Nelson', 'Napier']));
    assert.deepEqual(await owners(zealand, [...three, town('Waitangi', -176.5, -43.9)], { more: { territories: { near: true, list } } }), times(2, ['Nelson', 'Napier+Waitangi']));
    assert.deepEqual(errors, []);
});

test('a country cut in two at the antimeridian is outlined as one, and filled on both sides', async () => {
    const halves = [[178, -17, 180, -16], [-180, -17, -179, -16]];
    const paths: string[] = [];
    await opened('XX', pieces('XX', ...halves), halves, {
        act: async (viewport) => {
            await frames.tick(4);
            for (const drawn of ['.nk-map-land:not(.is-hidden)', 'clipPath path']) paths.push(viewport.querySelector(drawn)!.getAttribute('d')!);
        },
    });
    const [land, clip] = paths;
    assert.equal(clip, land);
    const lines = land.split('M').slice(1).map((line) => line.split('L').map((point) => point.split(' ').map(Number)));
    assert.equal(lines.length, 4, 'both halves, in two copies of the world');
    // Each is open: from the cut, round its three other sides, back to the cut.
    for (const line of lines) {
        assert.equal(line.length, 4);
        assert.equal(line[0][0], line[3][0]);
        assert.notEqual(line[0][1], line[3][1]);
    }
    assert.ok(!land.includes('Z'));
    assert.deepEqual(errors, []);
});

test('a wide map draws every copy of the world it shows, and no more', async () => {
    const russia = pieces('XX', [170, 60, 180, 70], [-180, 60, -170, 70]);
    /** The copies drawn, 0 being the world itself, at a zoom where one of them is `world` pixels wide. */
    const copies = async (width: number, zoom: number, lng: number) => {
        setMapPage({ files: {}, width }, world);
        const root = await mount(component([{ source: russia, from: 0 }], { center: [40, lng], zoom, minZoom: 0 }));
        for (let turn = 0; turn < 4; turn++) {
            await frames.tick(2);
            await settle();
        }
        const size = 256 * 2 ** Math.round(zoom);
        const lefts = root.querySelector('.nk-map-land')!.getAttribute('d')!.split('M').slice(1).map((line) => Math.min(...line.split('L').map((point) => parseFloat(point))));
        await cleanup();
        endMapPage(world);

        return [...new Set(lefts.map((left) => Math.floor(left / size)))];
    };

    assert.deepEqual(await copies(640, 4, 0), [0]);
    assert.deepEqual(await copies(640, 4, 100), [0, 1], 'close to its east end');
    assert.deepEqual(await copies(2600, 4, 85), [0, 1], 'wide enough to show what follows');
    assert.deepEqual(await copies(2600, 4, -85), [-1, 0]);
    assert.deepEqual(await copies(4400, 4, 0), [-1, 0, 1], 'and on both sides');
    assert.deepEqual(await copies(640, 2, 0), [-1, 0, 1], 'at low zoom, always both');
    assert.deepEqual(await copies(2000, 1, 0), [-2, -1, 0, 1, 2]);
    assert.deepEqual(errors, []);
});
