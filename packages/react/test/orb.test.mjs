import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { act, cleanup, h, kit, render, teardown, wait } from './support/dom.mjs';
import { likeABrowser, orbFilm, stubCanvas, stubMedia, stubMotion, stubReadyState } from '../../shared/test/live.mjs';
import { checkOrbState, checkPreloaderBugsNotCopied, checkPreloaderState, checkPreloaderUnmount, checkReducedOrbFollowsInk, orbCase, orbStates, preloaderStates } from '../../shared/test/orbs.mjs';

/**
 * The orb and the preloader against their Blade views as Alpine runs them
 * (tests/fixtures/orb-states.json, from tests/js/parity/orb-states.test.ts): each state drawn
 * from its described case and played as the recorder plays it (shared/test/orbs.mjs). The
 * orbs render outside <StrictMode>, whose second start would paint a second first frame; a
 * test below checks it still runs one loop.
 */

const media = stubMedia(window);
const motion = stubMotion(window);
likeABrowser(window);
stubCanvas(window);
const page = stubReadyState(window);
const COMPONENTS = { orb: kit.Orb, preloader: kit.Preloader, button: kit.Button };
const INK = { style: { color: 'rgb(10, 20, 30)' } };

afterEach(async () => {
    await cleanup();
    motion.manual(false);
    media.reset();
});
after(teardown);

async function draw({ component, props, slot }, strict) {
    const element = (shown) => h('div', INK, shown ? h(COMPONENTS[component], props, slot ?? undefined) : null);
    const { host, rerender, root } = await render(element(true), { strict });
    return { host, root: host.firstElementChild, remove: () => rerender(element(false)), unmount: () => act(async () => root.unmount()) };
}

// Time passing in short steps, each inside act(): React draws as the page goes, as Alpine does
// (one act() round a long wait would hold every render to its end).
async function flow(ms) {
    const end = Date.now() + ms;
    do await wait(Math.max(0, Math.min(8, end - Date.now())));
    while (Date.now() < end);
}

const drive = {
    media,
    motion,
    page,
    mount: (entry) => draw(entry, false),
    wait: flow,
    settle: () => wait(0),
    call: (fn) => act(async () => fn()),
};
let mounted = null;
const preloaderDrive = {
    ...drive,
    mount: async (entry) => (mounted = await draw(entry, true)),
    unmount: () => mounted.unmount(),
};

for (const state of orbStates()) test(`orb: ${state.name}`, () => checkOrbState(state, drive));
for (const state of preloaderStates()) test(`preloader: ${state.name}`, () => checkPreloaderState(state, preloaderDrive));

test('preloader: the two Blade bugs are not copied', () => checkPreloaderBugsNotCopied(preloaderDrive));
test('preloader: taken off the page, it stops and gives the handle back', () => checkPreloaderUnmount(preloaderDrive));
test('orb: motion reduced, it follows its ink (Blade keeps the old one)', () => checkReducedOrbFollowsInk(drive));

test('orb: under <StrictMode>, one loop', async () => {
    const state = orbStates().find((s) => s.name === 'orb: working');
    motion.manual(true, null, { now: true });
    const { root } = await draw(orbCase(state.case), true);
    await motion.tick(3);
    const [film] = orbFilm(root);
    // Started, stopped and started again: two first frames, then one paint a frame.
    assert.deepEqual(film.paints, [state.film[0].paints[0], ...state.film[0].paints]);
    motion.manual(false);
});

test('orb: a new mode or speed starts it again, and its props reach the canvas', async () => {
    motion.manual(true, null, { now: true });
    const { host, rerender } = await render(h('div', INK, h(kit.Orb, { state: 'working', id: 'o', 'data-slot': 'mine', 'data-test': 'x', className: 'm-1', style: { opacity: 0.5 } })), { strict: false });
    const canvas = host.querySelector('canvas');
    assert.equal(canvas.id, 'o');
    assert.equal(canvas.dataset.test, 'x');
    assert.equal(canvas.dataset.slot, 'orb', 'the view writes its own after yours');
    assert.equal(canvas.className, 'inline-block align-middle text-fg m-1');
    assert.equal(canvas.getAttribute('style'), 'width: 64px; height: 64px; opacity: 0.5;');
    await motion.tick(1);
    await rerender(h('div', INK, h(kit.Orb, { state: 'shaping' })));
    const paints = orbFilm(host)[0].paints;
    assert.equal(paints.length, 3, 'a first frame for the new mode');
    assert.match(paints[2], /^58 /, 'shaping draws 58 dots');
    motion.manual(false);
});

test('orb: the CSS orb takes your attributes over its own, as Blade merges them', async () => {
    const { host } = await render(h(kit.Orb, { variant: 'S1', 'data-slot': 'mine', id: 'c', className: 'ml-2' }));
    const orb = host.firstElementChild;
    assert.equal(orb.dataset.slot, 'mine');
    assert.equal(orb.id, 'c');
    assert.equal(orb.className, 'nk-orb-css inline-flex text-fg ml-2');
});

test('orb and preloader: a new colour, size or label keeps them going (only a new mode, speed or timing starts them again)', async () => {
    motion.manual(true, null, { now: true });
    const orb = (props) => h('div', INK, h(kit.Orb, { state: 'working', ...props }));
    const { host, rerender } = await render(orb({ color: 'foreground' }), { strict: false });
    await motion.tick(2);
    await rerender(orb({ color: 'primary', size: 40 }));
    await motion.tick(1);
    const [film] = orbFilm(host);
    assert.equal(film.scale.length, 1, 'started once');
    assert.equal(film.paints.length, 4, 'its first frame, then one a frame');
    motion.manual(false);

    delete window.NeuraKitPreloader;
    const pre = (label) => h(kit.Preloader, { autoHide: false, label });
    const second = await render(pre('One'), { strict: false });
    const handle = window.NeuraKitPreloader;
    await second.rerender(pre('Two'));
    assert.equal(window.NeuraKitPreloader, handle, 'the same controller');
    assert.equal(second.host.querySelector('.nk-preloader-label').textContent, 'Two');
});
