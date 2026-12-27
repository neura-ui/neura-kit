import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Vue, cleanup, errors, h, kit, render, settle, teardown } from './support/dom.mjs';
import { noTransforms, play, stubMotion } from '../../shared/test/live.mjs';
import { layDays, reduceMotion } from '../../shared/test/calendars.mjs';
import { besideCalendar, calendarNews, checkEventCalendarState, eventCalendarStates, holdClock, layMonth, minuteTimers, passMinutes, resetClock, scrolledTo, stateProps } from '../../shared/test/event-calendars.mjs';

/**
 * The event calendar against the Blade view as Alpine runs it
 * (tests/fixtures/event-calendar-states.json): each state drawn from its case, played, then
 * checked (shared/test/event-calendars.mjs).
 */

stubMotion(window);
noTransforms(window);
layDays(window);
layMonth(window);
holdClock(window);
reduceMotion(window, false);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

afterEach(cleanup);
after(teardown);

for (const state of eventCalendarStates()) {
    test(state.name, async () => {
        resetClock();
        const props = stateProps(state);
        // The app's own date and view, once it gives them.
        const given = Vue.shallowRef({});
        const heard = calendarNews(document.body);
        const gone = besideCalendar(state);
        const { host } = await render(() => h(kit.EventCalendar, { ...props, ...given.value }));
        const root = host.firstElementChild;
        for (const step of state.steps) {
            if (step.clock) {
                passMinutes(...step.clock);
                await settle();
            } else {
                await play(root, [step], {
                    wait: pause,
                    sync: async (next) => {
                        given.value = next;
                        await settle();
                    },
                });
            }
        }
        // The menu shut in the toolbar is placed a moment after it is drawn.
        await pause(40);
        checkEventCalendarState(state, root, { heard, scroll: scrolledTo(root) });
        await cleanup();
        gone();
        assert.equal(minuteTimers(), 0, 'its timer goes with it');
    });
}

test('no errors or Vue warnings', () => assert.deepEqual(errors, []));
