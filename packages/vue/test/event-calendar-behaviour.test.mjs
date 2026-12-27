import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Vue, cleanup, errors, h, kit, render, settle, teardown } from './support/dom.mjs';
import { noTransforms, play, stubMotion } from '../../shared/test/live.mjs';
import { layDays, reduceMotion } from '../../shared/test/calendars.mjs';
import { EVENTS, holdClock, layMonth } from '../../shared/test/event-calendars.mjs';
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

/** The checks' props, as Vue takes them: the date and the view as v-model, what the app puts in as slots. */
const vue = ({ onDateChange, onViewChange, children, sidebar, ...rest }) => [
    { ...rest, ...(onDateChange ? { 'onUpdate:date': onDateChange } : {}), ...(onViewChange ? { 'onUpdate:view': onViewChange } : {}) },
    { ...(children ? { default: () => children } : {}), ...(sidebar ? { sidebar: () => sidebar } : {}) },
];
const drive = {
    async mount(props) {
        const given = Vue.shallowRef(props);
        const { host, app } = await render(() => h(kit.EventCalendar, ...vue(given.value)));
        return {
            current: () => host.firstElementChild,
            update: async (next) => {
                given.value = next;
                await settle();
            },
            click: async (selector) => {
                host.querySelector(selector).click();
                await settle();
            },
            play: (steps) => play(host.firstElementChild, steps, { wait: pause }),
            unmount: async () => app.unmount(),
        };
    },
    act: async (fn) => {
        fn();
        await settle();
    },
    pause,
};

for (const [name, check] of Object.entries(CHECKS)) test(`event calendar: ${name}`, () => check(drive, window));

test("event calendar: in the app's language", async () => {
    const { host } = await render(() => h(kit.NeuraKitProvider, { locale: 'fr', messages: FRENCH }, () => h(kit.EventCalendar, { locale: 'fr', firstDayOfWeek: 1, defaultDate: '2026-05-13' })));
    checkFrench(host.firstElementChild);
});

test('event calendar: an event pushed to a reactive list is drawn, one moved in it follows', async () => {
    const events = Vue.reactive(EVENTS.slice(0, 1).map((event) => ({ ...event })));
    const { host } = await render(() => h(kit.EventCalendar, { events, defaultDate: '2026-05-13' }));
    const drawn = () => [...host.querySelectorAll('.nk-ec-bar')].filter((el) => el.style.getPropertyValue('--at') === '3').length;
    assert.equal(drawn(), 1);
    events.push({ id: 'pushed', title: 'Pushed', start: '2026-05-13 15:00' });
    await settle();
    assert.equal(drawn(), 2);
    events[0].start = '2026-05-14 09:00';
    events[0].end = '2026-05-14 09:30';
    await settle();
    assert.equal(drawn(), 1);
});

test('no errors or Vue warnings', () => assert.deepEqual(errors, []));
