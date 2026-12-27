import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { errors, act, cleanup, h, kit, render, teardown } from './support/dom.mjs';
import { noTransforms, play, stubMotion } from '../../shared/test/live.mjs';
import { layDays, reduceMotion } from '../../shared/test/calendars.mjs';
import { holdClock, layMonth } from '../../shared/test/event-calendars.mjs';
import { CHECKS, FRENCH, checkFrench } from '../../shared/test/event-calendar-behaviour.mjs';

/** What the event calendar does beside the Blade states: shared/test/event-calendar-behaviour.mjs. */

stubMotion(window);
noTransforms(window);
layDays(window);
layMonth(window);
holdClock(window);
reduceMotion(window, false);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

afterEach(cleanup);
after(teardown);

const drive = {
    async mount(props) {
        const { host, root, rerender } = await render(h(kit.EventCalendar, props));
        return {
            current: () => host.firstElementChild,
            update: (next) => rerender(h(kit.EventCalendar, next)),
            click: (selector) => act(async () => host.querySelector(selector).click()),
            play: (steps) => play(host.firstElementChild, steps, { wrap: (fn) => act(fn), wait: (ms) => act(() => pause(ms)) }),
            unmount: async () => act(async () => root.unmount()),
        };
    },
    act: (fn) => act(async () => fn()),
    pause: (ms) => act(() => pause(ms)),
};

for (const [name, check] of Object.entries(CHECKS)) test(`event calendar: ${name}`, () => check(drive, window));

test("event calendar: in the app's language", async () => {
    const { host } = await render(h(kit.NeuraKitProvider, { locale: 'fr', messages: FRENCH }, h(kit.EventCalendar, { locale: 'fr', firstDayOfWeek: 1, defaultDate: '2026-05-13' })));
    checkFrench(host.firstElementChild);
});

test('event calendar: the ref is its root, the class and the attributes are its own', async () => {
    const ref = { current: null };
    const { host } = await render(h(kit.EventCalendar, { ref, id: 'team', className: 'mt-4', 'data-test': 'x' }));
    assert.equal(ref.current, host.firstElementChild);
    assert.ok(ref.current.classList.contains('mt-4') && ref.current.id === 'team' && ref.current.dataset.test === 'x');
});

test('no errors or React warnings', () => assert.deepEqual(errors, []));
