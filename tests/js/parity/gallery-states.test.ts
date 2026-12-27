import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { freeze, likeABrowser, play, stubMotion } from '../../../packages/shared/test/live.mjs';
import { GALLERIES, galleryPage, listenGalleries } from '../../../packages/shared/test/galleries.mjs';

/**
 * The image gallery (<neura::image-gallery>, its inline Alpine, its viewer teleported to the
 * body, trapped by x-trap.inert from @alpinejs/focus, the page held by x-hold-page) as Alpine runs it: each state
 * of GALLERIES drawn from its described case in tests/fixtures/markup.json, then played (a
 * picture clicked, the viewer's buttons, the arrows, the page's events, Escape, a click on it).
 * Recorded with the gallery and its viewer as drawn, the page (its scroll, what is hidden from
 * screen readers, the focus) and what the page heard. Frozen in tests/fixtures/gallery-states.json
 * (rewritten with NEURA_KIT_UPDATE_FIXTURES=1); packages/{react,vue}/test/image-gallery.test.mjs
 * replay each state.
 */

const FIXTURE = new URL('../../fixtures/gallery-states.json', import.meta.url);
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;
const en = JSON.parse(readFileSync(new URL('../../../packages/laravel/resources/lang/en.json', import.meta.url), 'utf8'));

likeABrowser(window);
const motion = stubMotion(window);
const heard = listenGalleries(window);
// window.t, with the kit's English strings handed over as the plain HTML bundle does.
(window as any).NeuraKitPreloadedTranslations = { messages: en, locale: 'en' };
await import('../../../packages/laravel/resources/js/features/system/translations.ts');
await import('../../../packages/laravel/resources/js/features/overlays/hold-page.ts');
const focusModule: any = await import('@alpinejs/focus');
Alpine.plugin(typeof focusModule.default === 'function' ? focusModule.default : focusModule.default.default);
start();
after(teardown);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const viewerOf = () => document.body.querySelector(':scope > [data-teleport-target]') as HTMLElement | null;
const steps = {
    wait: async (ms: number) => {
        await wait(ms);
        await settle();
    },
};

async function galleryStates() {
    const states: Array<Record<string, unknown>> = [];
    for (const state of GALLERIES as any[]) {
        motion.reset();
        if (state.manual) motion.manual(true, null, { now: true });
        heard.length = 0;
        const root = await mount(blade(state.case));
        await wait(20);
        await settle();
        await play(root, state.steps, steps).catch((error) => {
            throw new Error(`${state.name}: ${error.message}`);
        });
        await wait(20);
        await settle();
        const viewer = viewerOf()!;
        const copy = freeze(viewer);
        copy.removeAttribute('data-teleport-target');
        states.push({
            ...state,
            html: freeze(root).outerHTML,
            viewer: copy.outerHTML,
            page: galleryPage(root, viewer),
            heard: [...heard],
        });
        if (state.manual) motion.manual(false);
        // Shut as a visitor would, so that its trap lets the page go before the next state.
        if ((Alpine as any).$data(root).imageGalleryOpened) {
            (Alpine as any).$data(root).imageGalleryClose();
            await wait(400);
            await settle();
        }
        (document.activeElement as HTMLElement | null)?.blur?.();
        await cleanup();
        await wait(10);
    }
    return states;
}

test('the Blade image gallery, as Alpine runs it, is frozen in gallery-states.json', async () => {
    const states = await galleryStates();
    assert.deepEqual(errors, []);

    const json = `${JSON.stringify(states, null, 4)}\n`;
    if (process.env.NEURA_KIT_UPDATE_FIXTURES) {
        writeFileSync(FIXTURE, json);
        return;
    }

    const known = JSON.parse(readFileSync(FIXTURE, 'utf8'));
    assert.deepEqual(states.map((s) => s.name), known.map((s: any) => s.name), 'The states changed: rewrite the fixture.');
    states.forEach((state, i) => assert.deepEqual(state, known[i], `${state.name}: the Blade view or its Alpine code changed; rewrite the fixture (NEURA_KIT_UPDATE_FIXTURES=1) and bring React and Vue in line.`));
});

const src = () => viewerOf()!.querySelector('img')!.getAttribute('src');
const opened = (root: Element) => (Alpine as any).$data(root).imageGalleryOpened;
const ESCAPE = { key: 'Escape', on: 'focused' };
/** Shut, its trap off, and taken away. */
async function away(root: Element) {
    if (opened(root)) (Alpine as any).$data(root).imageGalleryClose();
    await wait(400);
    await settle();
    await cleanup();
    assert.deepEqual(errors, []);
}

test("the viewer's buttons move it with the keys off too; the arrows and the page's events do not", async () => {
    const root = await mount(blade('image gallery: no keys, its class'));
    await wait(20);
    heard.length = 0;
    await play(root, [{ click: 'img[data-index="2"]' }, { wait: 400 }, { click: 'button[aria-label="Next image"]' }], steps);
    assert.equal(src(), 'http://localhost/img/c.jpg');
    await play(root, [{ click: 'button[aria-label="Previous image"]' }, { click: 'button[aria-label="Previous image"]' }], steps);
    assert.equal(src(), 'http://localhost/img/a.jpg');
    assert.deepEqual(heard, ['image-gallery-next', 'image-gallery-prev', 'image-gallery-prev'], 'the page is still told');
    await play(root, [{ keyup: 'ArrowRight' }, { emit: 'image-gallery-next' }], steps);
    assert.equal(src(), 'http://localhost/img/a.jpg');
    await away(root);
});

test('a viewer shut before its trap comes on (15 ms) lets the page go', async () => {
    const root = await mount(blade('image gallery: pictures'));
    const outside = document.body.appendChild(document.createElement('button'));
    await wait(20);
    outside.focus();
    for (const after of [0, 5, 14, 20, 40]) {
        (root.querySelector('img[data-index="2"]') as HTMLElement).click();
        await wait(after);
        (Alpine as any).$data(root).imageGalleryClose();
        await wait(200);
        await settle();
        assert.equal(opened(root), false);
        assert.equal(root.parentElement!.hasAttribute('aria-hidden'), false, `${after} ms: the page not hidden`);
        assert.equal(document.documentElement.style.overflow, '', `${after} ms: its scroll given back`);
        const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
        document.body.dispatchEvent(tab);
        assert.equal(tab.defaultPrevented, false, `${after} ms: Tab free`);
        assert.ok(document.activeElement === outside, `${after} ms: the focus back where it was`);
    }
    // Opened again within those 15 ms: held, as any viewer open.
    (root.querySelector('img[data-index="2"]') as HTMLElement).click();
    (Alpine as any).$data(root).imageGalleryClose();
    (root.querySelector('img[data-index="1"]') as HTMLElement).click();
    await wait(400);
    await settle();
    assert.deepEqual([opened(root), root.parentElement!.getAttribute('aria-hidden'), document.documentElement.style.overflow, src()], [true, 'true', 'hidden', 'http://localhost/img/a.jpg']);
    outside.remove();
    await away(root);
});

test('a picture opened within 300 ms of a shut, or of an Escape elsewhere, is kept', async () => {
    const root = await mount(blade('image gallery: pictures'));
    await wait(20);
    // The viewer shut: an Escape for something else on the page.
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await play(root, [{ wait: 50 }, { click: 'img[data-index="3"]' }, { wait: 400 }], steps);
    assert.deepEqual([opened(root), src()], [true, 'http://localhost/img/c.jpg']);
    await play(root, [ESCAPE, { wait: 100 }, { click: 'img[data-index="1"]' }, { wait: 400 }], steps);
    assert.deepEqual([opened(root), src()], [true, 'http://localhost/img/a.jpg']);
    await play(root, [ESCAPE, { wait: 400 }], steps);
    assert.deepEqual([opened(root), src()], [false, null], 'dropped once shut for good');
    await away(root);
});

test('the viewer gives the focus back where it was', async () => {
    const outside = document.createElement('button');
    outside.textContent = 'Before';
    document.body.appendChild(outside);
    const root = await mount(blade('image gallery: pictures'));
    await wait(20);
    outside.focus();
    await play(root, [{ click: 'img[data-index="2"]' }, { wait: 400 }], steps);
    assert.equal(document.activeElement?.getAttribute('aria-label'), 'Previous image', 'in the viewer');
    await play(root, [ESCAPE, { wait: 400 }], steps);
    assert.equal(document.activeElement, outside, 'back on the button');
    outside.remove();
    await away(root);
});
