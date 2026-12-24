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

// A Blade bug, reported and not copied (packages/shared/test/orbs.mjs checkReducedOrbFollowsInk):
// with motion reduced, the orb paints its one frame and never again, so a page turned dark
// leaves its dots in the old, dark ink.
test("Blade's orb, motion reduced, keeps its old ink when the page turns (reported)", async () => {
    media.reset({ reduced: true });
    motion.reset();
    motion.manual(true, null, { now: true });
    const root = await mount(ORB_WRAP(blade('orb: default')));
    await motion.tick(2);
    document.documentElement.classList.add('dark');
    root.style.color = 'rgb(200, 100, 50)';
    await settle();
    await motion.tick(3);
    const [film] = orbFilm(root);
    assert.equal(film.paints.length, 1, 'one paint, in the old ink');
    assert.ok(film.paints[0].startsWith('270 rgb(10, 20, 30) '));
    document.documentElement.classList.remove('dark');
    motion.manual(false);
    media.reset({});
    await cleanup();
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
