import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { byName } from './markup.mjs';
import { orbFilm, paintedFilm, preloaderFilm, preloaderSnap } from './live.mjs';

/**
 * The orb and the preloader against their Blade views as Alpine runs them
 * (tests/fixtures/orb-states.json, from tests/js/parity/orb-states.test.ts). A package draws
 * a state's case with `drive.mount(entry)`, which gives the box the orb is drawn in (its
 * colour rgb(10, 20, 30), as ORB_WRAP) and `remove()`, which takes the component away; then
 * each state is played here as the recorder plays it, and compared.
 */

const states = JSON.parse(readFileSync(new URL('../../../tests/fixtures/orb-states.json', import.meta.url), 'utf8'));

export const orbStates = () => states.orbs;
export const preloaderStates = () => states.preloaders;

/** A described case's component, props (with a state's own) and slot. */
export function orbCase(name, extra = {}) {
    const entry = byName[name];
    return { component: entry.component, props: { ...entry.props, ...extra }, slot: entry.slot };
}

/** An orb state: the frames run by hand, on a clock performance.now() reads too. */
export async function checkOrbState(state, drive) {
    drive.media.reset({ reduced: !!state.reduced });
    window.devicePixelRatio = state.dpr ?? 1;
    drive.motion.reset();
    drive.motion.manual(true, null, { now: true });
    try {
        const { root, remove } = await drive.mount(orbCase(state.case));
        const canvases = [...root.querySelectorAll('canvas')];
        let moving = false;
        for (const step of state.steps) {
            if (step.tick) moving = await drive.motion.tick(step.tick);
            if (step.ink) root.style.color = step.ink;
            if (step.remove) await remove();
        }
        const film = orbFilm({ querySelectorAll: () => canvases });
        assert.deepEqual({ film, moving }, { film: state.film, moving: state.moving }, state.name);
    } finally {
        drive.motion.manual(false);
        window.devicePixelRatio = 1;
    }
}

/**
 * A preloader state on a page with real timers: each `snap` and each change of its
 * transition classes and display, as Blade's. `drive.call(fn)` runs the page's call (inside
 * act() for React), `drive.wait(ms)` lets time pass.
 */
export async function checkPreloaderState(state, drive) {
    drive.media.reset({});
    drive.motion.reset();
    drive.page.loading(!!state.loading);
    delete window.NeuraKitPreloader;
    const film = preloaderFilm(document.body);
    try {
        await drive.mount(orbCase(state.case, state.props));
        const snaps = [];
        for (const step of state.steps) {
            if (step.wait) await drive.wait(step.wait);
            if (step.call) await drive.call(() => window.NeuraKitPreloader[step.call]());
            if (step.ready) await drive.call(() => drive.page.ready());
            if (step.snap) snaps.push(preloaderSnap(document.body, step.snap));
            await drive.settle();
        }
        film.take();
        assert.deepEqual(snaps, state.snaps, `${state.name}: what it is at each step`);
        assert.deepEqual(paintedFilm(film.film), paintedFilm(state.film), `${state.name}: its transition`);
    } finally {
        film.stop();
        drive.page.loading(false);
    }
}

/**
 * Two Blade bugs, reported and not copied (preloader.ts): the boot's last timer (maxWait,
 * 2.5s) hides the preloader again after the page has shown it; and a hide's removal, 350ms
 * on, takes the overlay off the page even when the page has shown it since.
 */
export async function checkPreloaderBugsNotCopied(drive) {
    drive.page.loading(false);
    delete window.NeuraKitPreloader;
    // Shown again by the page once the boot hid it: it stays, maxWait gone.
    await drive.mount(orbCase('preloader: default', { minDuration: 0 }));
    await drive.wait(200);
    assert.equal(document.querySelector('[data-slot=preloader]')?.style.display, 'none', 'hidden once the page is read');
    await drive.call(() => window.NeuraKitPreloader.show());
    await drive.wait(2600);
    const shown = document.querySelector('[data-slot=preloader]');
    assert.ok(shown, 'still on the page');
    assert.equal(shown.style.display, '', 'still shown once maxWait is gone (Blade hides it again)');
    await drive.unmount();

    // Hidden, then shown before its removal: it stays on the page.
    delete window.NeuraKitPreloader;
    await drive.mount(orbCase('preloader: logos, brand, z-index, no auto hide'));
    await drive.call(() => window.NeuraKitPreloader.hide());
    await drive.wait(150);
    await drive.call(() => window.NeuraKitPreloader.show());
    await drive.wait(600);
    const kept = document.querySelector('[data-slot=preloader]');
    assert.ok(kept, 'still on the page (Blade removes it)');
    assert.equal(kept.style.display, '', 'shown');
    await drive.unmount();
}

/** Taken off the page, a preloader stops its timers and gives the page's handle back. */
export async function checkPreloaderUnmount(drive) {
    drive.page.loading(false);
    delete window.NeuraKitPreloader;
    await drive.mount(orbCase('preloader: default', { minDuration: 50 }));
    assert.equal(typeof window.NeuraKitPreloader?.hide, 'function', 'the page has its handle');
    await drive.unmount();
    assert.equal(window.NeuraKitPreloader, undefined, 'the handle is gone with it');
    await drive.wait(100);
}

/**
 * Motion reduced: one still frame, painted again a frame after the page's classes change when
 * its ink changed with them (a Blade bug, reported and not copied: Blade's keeps the old ink,
 * so its dots stay dark on a page turned dark); taken off the page, it no longer looks.
 */
export async function checkReducedOrbFollowsInk(drive) {
    drive.media.reset({ reduced: true });
    drive.motion.reset();
    drive.motion.manual(true, null, { now: true });
    const html = document.documentElement;
    try {
        const { root, remove } = await drive.mount(orbCase('orb: default'));
        const canvas = root.querySelector('canvas');
        await drive.motion.tick(2);
        assert.equal(orbFilm(root)[0].paints.length, 1, 'one still frame');
        // The page turned dark: its classes, then the ink the orb inherits.
        html.classList.add('dark');
        root.style.color = 'rgb(200, 100, 50)';
        await drive.settle();
        await drive.motion.tick(1);
        assert.equal(orbFilm(root)[0].paints.length, 1, 'not yet: the browser draws the change first');
        await drive.motion.tick(1);
        const paints = orbFilm(root)[0].paints;
        assert.equal(paints.length, 2, 'painted again');
        assert.ok(paints[1].startsWith('270 rgb(200, 100, 50) '), 'in the new ink');
        // The same frame: its first dot where it was.
        const firstDot = (paint) => paint.slice(paint.lastIndexOf(' ') + 1);
        assert.equal(firstDot(paints[1]), firstDot(paints[0]));
        // A change that leaves the ink as it is paints nothing.
        html.classList.add('nk-other');
        await drive.settle();
        await drive.motion.tick(3);
        assert.equal(orbFilm(root)[0].paints.length, 2, 'the same ink: not painted again');
        assert.equal(await drive.motion.tick(1), false, 'and no frame asked for');
        await remove();
        html.classList.remove('dark');
        await drive.settle();
        await drive.motion.tick(3);
        assert.equal(orbFilm({ querySelectorAll: () => [canvas] })[0].paints.length, 2, 'off the page: it no longer looks');
    } finally {
        html.classList.remove('dark', 'nk-other');
        drive.motion.manual(false);
        drive.media.reset({});
    }
}
