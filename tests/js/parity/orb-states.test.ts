import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { ORBS, ORB_WRAP, PRELOADERS, likeABrowser, orbFilm, preloaderFilm, preloaderSnap, preloaderTiming, stubCanvas, stubMedia, stubMotion, stubReadyState } from '../../../packages/shared/test/live.mjs';

/**
 * The orb (<neura::orb>, its script packages/laravel/resources/js/features/media/orb.ts) and the preloader
 * (<neura::preloader>, preloader.ts) as Alpine runs them. Each orb state is drawn from its
 * Blade case in tests/fixtures/markup.json, in a box whose colour it takes, its frames run by
 * hand on a clock performance.now() reads too: recorded with what each canvas painted (each
 * frame's dots, digested) and how it was sized. Each preloader state is played on a page with
 * real timers: recorded with what it was at each `snap` and each change of its transition
 * classes and display. Frozen in tests/fixtures/orb-states.json (rewritten with
 * NEURA_KIT_UPDATE_FIXTURES=1); packages/{react,vue}/test/orb.test.mjs replay each state.
 */

const FIXTURE = new URL('../../fixtures/orb-states.json', import.meta.url);
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;

const media = stubMedia(window);
likeABrowser(window);
const motion = stubMotion(window);
stubCanvas(window);
const page = stubReadyState(window);
await import('../../../packages/laravel/resources/js/features/media/orb.ts');
await import('../../../packages/laravel/resources/js/features/system/preloader.ts');
start();
after(teardown);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function orbStates() {
    const states: Array<Record<string, unknown>> = [];
    for (const state of ORBS as any[]) {
        media.reset({ reduced: !!state.reduced });
        (window as any).devicePixelRatio = state.dpr ?? 1;
        motion.reset();
        motion.manual(true, null, { now: true });
        const root = await mount(ORB_WRAP(blade(state.case)));
        const canvases = [...root.querySelectorAll('canvas')];
        let moving = false;
        for (const step of state.steps) {
            if (step.tick) moving = await motion.tick(step.tick);
            if (step.ink) root.style.color = step.ink;
            if (step.remove) {
                root.querySelector('[data-slot=orb]')!.remove();
                await settle();
            }
        }
        const film = orbFilm({ querySelectorAll: () => canvases } as any);
        states.push({ ...state, film, moving });
        motion.manual(false);
        await cleanup();
        await wait(5);
    }
    (window as any).devicePixelRatio = 1;
    return states;
}

async function preloaderStates() {
    const states: Array<Record<string, unknown>> = [];
    for (const state of PRELOADERS as any[]) {
        media.reset({});
        motion.reset();
        page.loading(!!state.loading);
        delete (window as any).NeuraKitPreloader;
        const host = document.createElement('div');
        document.body.appendChild(host);
        const film = preloaderFilm(host);
        // Alpine picks the markup up on a microtask, as on a page.
        host.innerHTML = preloaderTiming(blade(state.case), state.props);
        await settle();
        const snaps: unknown[] = [];
        for (const step of state.steps) {
            if (step.wait) await wait(step.wait);
            if (step.call) (window as any).NeuraKitPreloader[step.call]();
            if (step.ready) page.ready();
            if (step.snap) snaps.push(preloaderSnap(host, step.snap));
            await settle();
        }
        film.stop();
        states.push({ ...state, snaps, film: film.film });
        page.loading(false);
        host.remove();
        await settle();
        await wait(400);
    }
    return states;
}

test('the Blade orb and preloader, as Alpine runs them, are frozen in orb-states.json', async () => {
    const states = { orbs: await orbStates(), preloaders: await preloaderStates() };
    assert.deepEqual(errors, []);

    const json = `${JSON.stringify(states, null, 4)}\n`;
    if (process.env.NEURA_KIT_UPDATE_FIXTURES) {
        writeFileSync(FIXTURE, json);
        return;
    }

    const known = JSON.parse(readFileSync(FIXTURE, 'utf8'));
    for (const kind of ['orbs', 'preloaders'] as const) {
        assert.deepEqual(states[kind].map((s) => s.name), known[kind].map((s: any) => s.name), 'The states changed: rewrite the fixture.');
        states[kind].forEach((state, i) => assert.deepEqual(state, known[kind][i], `${state.name}: the Blade views or their Alpine code changed; rewrite the fixture (NEURA_KIT_UPDATE_FIXTURES=1) and bring React and Vue in line.`));
    }
});

// What a state cannot show.
test('motion reduced, the orb paints its frame again when the page turns, and only then', async () => {
    media.reset({ reduced: true });
    motion.reset();
    motion.manual(true, null, { now: true });
    const html = document.documentElement;
    try {
        const root = await mount(ORB_WRAP(blade('orb: default')));
        const canvas = root.querySelector('canvas')!;
        const paints = () => orbFilm({ querySelectorAll: () => [canvas] } as any)[0].paints as string[];
        await motion.tick(3);
        assert.equal(paints().length, 1, 'one still frame');
        html.classList.add('dark');
        root.style.color = 'rgb(200, 100, 50)';
        await settle();
        // Two frames on, once the browser has drawn the change.
        await motion.tick(1);
        assert.equal(paints().length, 1);
        await motion.tick(1);
        assert.equal(paints().length, 2);
        assert.ok(paints()[1].startsWith('270 rgb(200, 100, 50) '), 'in the new ink');
        html.classList.add('nk-other');
        await settle();
        await motion.tick(3);
        assert.equal(paints().length, 2, 'the same ink: not painted again');
        assert.equal(await motion.tick(1), false, 'and no frame asked for');
        await cleanup();
        root.style.color = 'rgb(1, 2, 3)';
        html.classList.remove('dark');
        await settle();
        assert.equal(await motion.tick(3), false, 'off the page: it no longer looks');
        assert.equal(paints().length, 2);
    } finally {
        html.classList.remove('dark', 'nk-other');
        motion.manual(false);
        media.reset({});
        await cleanup();
    }
});

/** A preloader on a page already read, its x-data with the timing given. */
async function preloader(name: string, props = {}) {
    page.loading(false);
    delete (window as any).NeuraKitPreloader;
    await mount(preloaderTiming(blade(name), props));
    return () => document.querySelector('[data-slot=preloader]') as HTMLElement | null;
}

test('a preloader the page shows again stays: the boot does not hide it a second time', async () => {
    const shown = await preloader('preloader: default', { minDuration: 0 });
    await wait(200);
    assert.equal(shown()?.style.display, 'none', 'hidden once the page is read');
    (window as any).NeuraKitPreloader.show();
    await wait(2600);
    assert.ok(shown(), 'still on the page');
    assert.equal(shown()!.style.display, '', 'still shown once maxWait is gone');
    await cleanup();
    assert.deepEqual(errors, []);
});

test('a preloader shown again right after it was hidden is not taken off the page', async () => {
    const shown = await preloader('preloader: logos, brand, z-index, no auto hide');
    const handle = (window as any).NeuraKitPreloader;
    handle.hide();
    await wait(150);
    handle.show();
    await wait(600);
    assert.ok(shown(), 'still on the page');
    assert.equal(shown()!.style.display, '');
    handle.hide();
    await wait(600);
    assert.equal(shown(), null, 'hidden for good, it leaves');
    handle.hide();
    await cleanup();
    assert.deepEqual(errors, []);
});

// What the view hands its script (x-data: autoHide, minDuration, remove), which the walker
// leaves out and the states rewrite: the packages' settings, case by case.
test("the preloader's script settings are the view's, for every described case", async () => {
    const { preloaderSettings } = await import('../../../packages/shared/src/preloader.ts');
    const cases = markup.filter((entry: any) => entry.component === 'preloader');
    assert.ok(cases.length >= 7);
    for (const entry of cases) {
        const data = /x-data="neuraPreloader\(\{\s*autoHide: (true|false),\s*minDuration: (-?\d+),\s*remove: (true|false),\s*\}\)"/.exec(entry.html);
        assert.ok(data, `${entry.name}: the view's x-data`);
        const settings = preloaderSettings(entry.props, {}, 'Loading…');
        assert.deepEqual(
            { autoHide: settings.autoHide, minDuration: settings.minDuration, remove: settings.overlay },
            { autoHide: data[1] === 'true', minDuration: Number(data[2]), remove: data[3] === 'true' },
            entry.name,
        );
    }
});
