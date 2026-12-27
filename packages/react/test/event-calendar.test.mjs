import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { useState } from 'react';
import { errors, act, cleanup, h, kit, render, teardown } from './support/dom.mjs';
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
        const { defaultDate, defaultView, ...props } = stateProps(state);
        let give;
        // The app's own date and view, once it gives them.
        const App = () => {
            const [given, set] = useState({});
            give = set;
            return h(kit.EventCalendar, { ...props, defaultDate, defaultView, ...given });
        };
        const heard = calendarNews(document.body);
        const gone = besideCalendar(state);
        const { host } = await render(h(App));
        const root = host.firstElementChild;
        for (const step of state.steps) {
            if (step.clock) await act(async () => passMinutes(...step.clock));
            else await play(root, [step], { wrap: (fn) => act(fn), wait: pause, sync: async (next) => give(next) });
        }
        // The menu shut in the toolbar is placed a moment after it is drawn.
        await act(() => pause(40));
        checkEventCalendarState(state, root, { heard, scroll: scrolledTo(root) });
        await cleanup();
        gone();
        assert.equal(minuteTimers(), 0, 'its timer goes with it');
    });
}

test('no errors or React warnings', () => assert.deepEqual(errors, []));
