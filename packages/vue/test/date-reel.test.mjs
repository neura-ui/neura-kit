import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanup, errors, h, kit, render, settle, teardown, Vue } from './support/dom.mjs';
import { likeABrowser, play, stubIntersection, stubMedia, stubMotion } from '../../shared/test/live.mjs';
import { checkReelState, listenReels, reelCase, reelStates } from '../../shared/test/reels.mjs';
import * as behaviour from '../../shared/test/reel-behaviour.mjs';

/**
 * The date reel against the Blade view as Alpine runs it (tests/fixtures/reel-states.json, from
 * tests/js/parity/reel-states.test.ts): each state drawn from its described case, played, then
 * checked (shared/test/reels.mjs); then what the states cannot show (shared/test/reel-behaviour.mjs).
 */

const media = stubMedia(window);
const motion = stubMotion(window);
const view = stubIntersection(window);
likeABrowser(window);
const heard = listenReels(window);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

afterEach(async () => {
    document.activeElement?.blur?.();
    await cleanup();
    motion.reset();
    view.reset();
    media.reset();
});
after(teardown);

for (const state of reelStates()) {
    test(`date reel: ${state.name}`, async () => {
        media.reset({ reduced: !!state.reduced });
        heard.length = 0;
        const { props } = reelCase(state.case);
        const { host } = await render(() => h(kit.DateReel, props));
        await pause(20);
        await play(host.firstElementChild, state.steps, { wait: pause });
        await pause(10);
        checkReelState(state, host.firstElementChild, [...heard]);
    });
}

const drive = {
    async mount(name, props) {
        const given = Vue.shallowRef(props);
        const { host, app } = await render(() => h(kit[name], given.value));
        await pause(20);
        return {
            current: () => host.firstElementChild,
            update: async (next) => {
                given.value = next;
                await settle();
                await pause(10);
            },
            unmount: async () => app.unmount(),
        };
    },
    key: async (el, key) => {
        el.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
        await settle();
    },
    click: async (el) => {
        el.click();
        await settle();
    },
    hide: async (hidden) => {
        motion.hide(hidden);
        await settle();
    },
    pause,
    view: async (inView) => {
        view.set(inView);
        await settle();
    },
    moving: () => motion.moving(),
    /** Until the springs rest. */
    still: () => play(document.body, [{ still: true }], { wait: pause }),
    /** A pointer event at `y`, on a box 180px high. */
    pointer: async (el, type, y) => {
        const event = new window.PointerEvent(type, { bubbles: true, cancelable: true, clientY: y, pointerType: 'mouse', button: 0 });
        if (event.clientY !== y) Object.defineProperty(event, 'clientY', { value: y });
        el.dispatchEvent(event);
        await settle();
    },
    /** The value as the app gives it (v-model). */
    model: (value, heard) => ({ modelValue: value, 'onUpdate:modelValue': heard }),
};
const behave = (name, check) => test(name, () => check(drive));

behave("date reel: the app's value turns it, never heard back", behaviour.checkReelFromApp);
behave("date reel: today is the browser's", behaviour.checkReelToday);
behave('date reel: new settings reach it, its value kept', behaviour.checkReelNewProps);
behave('date reel: the entrance plays once', behaviour.checkReelIntroOnce);
behave('date reel: quick picks alike each drawn', behaviour.checkReelLikePresets);
behave('date reel: entries past an end come back', behaviour.checkReelEntriesBack);
behave('date reel: a spin the tab hides is its value', behaviour.checkReelHiddenSpin);
behave('date reel: confirm, then taken away', behaviour.checkReelConfirm);
behave('date reel: taken away mid-spin', behaviour.checkReelUnmount);
behave('date reel: a date from long ago, or far ahead', behaviour.checkReelFarValues);
behave('date reel: a value it cannot hold, not sent back', behaviour.checkReelQuietMount);
behave('date reel: new words leave the reels as they are', behaviour.checkReelWords);

test('no errors or Vue warnings', () => {
    assert.deepEqual(errors, []);
});
