import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanup, h, kit, render, settle, teardown, Vue, wait } from './support/dom.mjs';
import { likeABrowser, orbFilm, stubCanvas, stubMedia, stubMotion, stubReadyState } from '../../shared/test/live.mjs';
import { checkOrbState, checkPreloaderBugsNotCopied, checkPreloaderState, checkPreloaderUnmount, checkReducedOrbFollowsInk, orbStates, preloaderStates } from '../../shared/test/orbs.mjs';

/**
 * The orb and the preloader against their Blade views as Alpine runs them
 * (tests/fixtures/orb-states.json, from tests/js/parity/orb-states.test.ts): each state drawn
 * from its described case and played as the recorder plays it (shared/test/orbs.mjs).
 */

const media = stubMedia(window);
const motion = stubMotion(window);
likeABrowser(window);
stubCanvas(window);
const page = stubReadyState(window);
const COMPONENTS = { orb: kit.Orb, preloader: kit.Preloader, button: kit.Button };
const INK = { style: 'color: rgb(10, 20, 30)' };

afterEach(async () => {
    await cleanup();
    motion.manual(false);
    media.reset();
});
after(teardown);

let mounted = null;
async function draw({ component, props, slot }) {
    const shown = Vue.ref(true);
    const { host, app } = await render(() => h('div', INK, shown.value ? h(COMPONENTS[component], props, slot == null ? undefined : () => slot) : null));
    mounted = {
        host,
        root: host.firstElementChild,
        remove: async () => {
            shown.value = false;
            await settle();
        },
        unmount: async () => {
            app.unmount();
            await settle();
        },
    };
    return mounted;
}

const drive = {
    media,
    motion,
    page,
    mount: draw,
    unmount: () => mounted.unmount(),
    wait,
    settle,
    call: async (fn) => {
        fn();
        await settle();
    },
};

for (const state of orbStates()) test(`orb: ${state.name}`, () => checkOrbState(state, drive));
for (const state of preloaderStates()) test(`preloader: ${state.name}`, () => checkPreloaderState(state, drive));

test('preloader: the two Blade bugs are not copied', () => checkPreloaderBugsNotCopied(drive));
test('preloader: taken off the page, it stops and gives the handle back', () => checkPreloaderUnmount(drive));
test('orb: motion reduced, it follows its ink (Blade keeps the old one)', () => checkReducedOrbFollowsInk(drive));

test('orb: a new mode or speed starts it again, and its props reach the canvas', async () => {
    motion.manual(true, null, { now: true });
    const state = Vue.ref('working');
    const { host } = await render(() => h('div', INK, h(kit.Orb, { state: state.value, id: 'o', 'data-slot': 'mine', 'data-test': 'x', class: 'm-1', style: 'opacity: 0.5' })));
    const canvas = host.querySelector('canvas');
    assert.equal(canvas.id, 'o');
    assert.equal(canvas.dataset.test, 'x');
    assert.equal(canvas.dataset.slot, 'orb', 'the view writes its own after yours');
    assert.equal(canvas.className, 'inline-block align-middle text-fg m-1');
    assert.equal(canvas.getAttribute('style'), 'width: 64px; height: 64px; opacity: 0.5;');
    await motion.tick(1);
    state.value = 'shaping';
    await settle();
    const paints = orbFilm(host)[0].paints;
    assert.equal(paints.length, 3, 'a first frame for the new mode');
    assert.match(paints[2], /^58 /, 'shaping draws 58 dots');
    motion.manual(false);
});

test('orb: the CSS orb takes your attributes over its own, as Blade merges them', async () => {
    const { host } = await render(() => h(kit.Orb, { variant: 'S1', 'data-slot': 'mine', id: 'c', class: 'ml-2' }));
    const orb = host.firstElementChild;
    assert.equal(orb.dataset.slot, 'mine');
    assert.equal(orb.id, 'c');
    assert.equal(orb.className, 'nk-orb-css inline-flex text-fg ml-2');
});

test('orb and preloader: a new colour, size or label keeps them going (only a new mode, speed or timing starts them again)', async () => {
    motion.manual(true, null, { now: true });
    const props = Vue.reactive({ state: 'working', color: 'foreground' });
    const { host } = await render(() => h('div', INK, h(kit.Orb, { ...props })));
    await motion.tick(2);
    props.color = 'primary';
    props.size = 40;
    await settle();
    await motion.tick(1);
    const [film] = orbFilm(host);
    assert.equal(film.scale.length, 1, 'started once');
    assert.equal(film.paints.length, 4, 'its first frame, then one a frame');
    motion.manual(false);

    delete window.NeuraKitPreloader;
    const label = Vue.ref('One');
    const second = await render(() => h(kit.Preloader, { autoHide: false, label: label.value }));
    const handle = window.NeuraKitPreloader;
    label.value = 'Two';
    await settle();
    assert.equal(window.NeuraKitPreloader, handle, 'the same controller');
    assert.equal(second.host.querySelector('.nk-preloader-label').textContent, 'Two');
});
