import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Vue, errors, cleanup, h, kit, render, settle, teardown } from './support/dom.mjs';
import { likeABrowser, play, stubMotion } from '../../shared/test/live.mjs';
import { byName } from '../../shared/test/markup.mjs';
import { checkGalleryState, galleryPage, galleryStates, listenGalleries } from '../../shared/test/galleries.mjs';
import * as behaviour from '../../shared/test/gallery-behaviour.mjs';

/**
 * The image gallery against the Blade view as Alpine runs it (tests/fixtures/gallery-states.json,
 * from tests/js/parity/gallery-states.test.ts): each state drawn from its described case, played,
 * then checked (shared/test/galleries.mjs).
 */

likeABrowser(window);
const motion = stubMotion(window);
const heard = listenGalleries(window);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const viewerOf = (host) => [...document.body.children].find((el) => el !== host && el.classList.contains('cursor-zoom-out')) ?? null;

afterEach(async () => {
    document.activeElement?.blur?.();
    await cleanup();
    motion.manual(false);
});
after(teardown);

for (const state of galleryStates()) {
    test(state.name, async () => {
        motion.reset();
        if (state.manual) motion.manual(true, null, { now: true });
        heard.length = 0;
        const { host } = await render(() => h(kit.ImageGallery, byName[state.case].props));
        const root = host.firstElementChild;
        await pause(20);
        await play(root, state.steps, { wait: pause });
        await pause(20);
        checkGalleryState(state, root, host, { page: galleryPage(root, viewerOf(host)), heard: [...heard] });
        motion.manual(false);
    });
}

const drive = {
    async mount(props) {
        const given = Vue.shallowRef(props);
        const { host, app } = await render(() => h(kit.ImageGallery, given.value));
        await pause(20);
        return {
            current: () => host.firstElementChild,
            viewer: () => viewerOf(host),
            update: async (next) => {
                given.value = next;
                await settle();
                await pause(10);
            },
            unmount: async () => app.unmount(),
        };
    },
    play: (el, steps) => play(el, steps, { wait: pause }),
    pause,
    now: async (fn) => {
        fn();
        await settle();
    },
};
const behave = (name, check) => test(name, () => check(drive));

behave('image gallery: its buttons, keys off', behaviour.checkGalleryButtonsKeysOff);
behave('image gallery: shut within its 15 ms', behaviour.checkGalleryQuickShut);
behave('image gallery: opened again within 300 ms', behaviour.checkGalleryQuickReopen);
behave('image gallery: the focus given back', behaviour.checkGalleryFocusBack);
behave('image gallery: new pictures and new keys', behaviour.checkGalleryNewProps);
behave('image gallery: taken away while open', behaviour.checkGalleryUnmount);

test('no errors or Vue warnings', () => assert.deepEqual(errors, []));
