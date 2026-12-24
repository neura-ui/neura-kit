import { afterEach, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { errors, act, cleanup, h, kit, render, teardown } from './support/dom.mjs';
import { likeABrowser, noTransforms, play, stubMotion } from '../../shared/test/live.mjs';
import { freezeDay, layDays } from '../../shared/test/calendars.mjs';
import fr from '@neura-kit/core/lang/fr';
import { CHECKS, FRENCH } from '../../shared/test/calendar-behaviour.mjs';

/** What the calendar does beside the Blade states: shared/test/calendar-behaviour.mjs. */

likeABrowser(window);
stubMotion(window);
noTransforms(window);
layDays(window);
freezeDay(globalThis);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

afterEach(async () => {
    document.activeElement?.blur?.();
    await cleanup();
});
after(teardown);

const drive = {
    async mount(props) {
        const { host, root, rerender } = await render(h(kit.Calendar, props));
        await pause(20);
        return {
            current: () => host.firstElementChild,
            update: async (next) => {
                await rerender(h(kit.Calendar, next));
                await pause(10);
            },
            unmount: async () => act(async () => root.unmount()),
        };
    },
    async play(el, steps) {
        for (const step of steps) {
            await play(el, [step], { wrap: (fn) => act(fn), wait: pause });
            await pause(5);
        }
    },
    click: (find) => act(async () => find().click()),
    pause,
};

for (const [name, check] of Object.entries(CHECKS)) test(`calendar: ${name}`, () => check(drive, window));

test("calendar: its arrows and menus named in the app's language", async () => {
    const { host } = await render(h(kit.NeuraKitProvider, { locale: 'fr', messages: fr }, h(kit.Calendar, { captionLayout: 'dropdown' })));
    await pause(20);
    for (const name of FRENCH) assert.ok(host.querySelector(`[aria-label="${name}"]`), name);
});

test('no errors or React warnings', () => assert.deepEqual(errors, []));
