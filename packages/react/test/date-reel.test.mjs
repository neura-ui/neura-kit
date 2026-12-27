import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { act, cleanup, errors, h, kit, render, teardown } from './support/dom.mjs';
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
const react = ({ class: className, ...props }) => (className === undefined ? props : { ...props, className });
// Time passes outside act(): the springs' frames draw as they come, as the view's do.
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
        const { host } = await render(h(kit.DateReel, react(props)));
        await pause(20);
        await play(host.firstElementChild, state.steps, { wrap: (fn) => act(fn), wait: pause });
        await pause(10);
        checkReelState(state, host.firstElementChild, [...heard]);
    });
}

const drive = {
    async mount(name, props) {
        const draw = (given) => h(kit[name], given);
        const { host, root, rerender } = await render(draw(props));
        await pause(20);
        return {
            current: () => host.firstElementChild,
            update: async (next) => {
                await rerender(draw(next));
                await pause(10);
            },
            unmount: () => act(async () => root.unmount()),
        };
    },
    key: (el, key) => act(async () => el.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))),
    click: (el) => act(async () => el.click()),
    hide: (hidden) => act(async () => motion.hide(hidden)),
    pause,
    view: (inView) => act(async () => view.set(inView)),
    moving: () => motion.moving(),
    /** Until the springs rest. */
    still: () => play(document.body, [{ still: true }], { wait: pause }),
    /** A pointer event at `y`, on a box 180px high. */
    pointer: (el, type, y) =>
        act(async () => {
            const event = new window.PointerEvent(type, { bubbles: true, cancelable: true, clientY: y, pointerType: 'mouse', button: 0 });
            if (event.clientY !== y) Object.defineProperty(event, 'clientY', { value: y });
            el.dispatchEvent(event);
        }),
    /** The value as the app gives it. */
    model: (value, heard) => ({ value, onChange: heard }),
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

test('no errors or React warnings', () => {
    assert.deepEqual(errors, []);
});
