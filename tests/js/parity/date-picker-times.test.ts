import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkBladeStates, wait } from '../support/date-states.ts';
import { Alpine, settle } from '../support/alpine-dom.ts';
import { calendarEvents } from '../../../packages/shared/test/calendars.mjs';
import { DATE_PICKERS, datePickerFocus, datePickerStates, timeColumnsShown } from '../../../packages/shared/test/date-pickers.mjs';

/** What the columns show; then the same columns, told their time once more, drawn as they should be. */
async function redraw(root: Element) {
    const shown = timeColumnsShown(root);
    const picker = (Alpine as any).$data(root);
    const columns = (Alpine as any).$data(root.querySelector('[data-slot=time-columns]'));
    assert.equal(columns.time, picker.value.slice(11), 'the columns hold the time: it is their drawing that is behind');
    columns.time = '';
    await settle();
    picker.split(picker.value);
    await settle();
    columns.bounds = picker.timeBounds();
    await wait(5);
    await settle();

    return shown;
}

// The date picker with `time`: a day and its time in one value, the hours and minutes beside the months.
checkBladeStates('the Blade date picker with a time', 'date-picker-times.json', DATE_PICKERS.times, datePickerFocus, calendarEvents, redraw);

// Blade's fault, kept here and not in the packages: once a bound carries a time, the columns'
// bounds follow the day picked, and their own effect draws the hours before the new time reaches
// them. Alpine keeps one place per effect in its queue: the hours (and the time over them,
// when an hour out of the bound was picked) are not drawn again.
test('under a bound that carries a time, the view leaves the hours as they were (a fault: the packages show the time held)', () => {
    const stale = Object.fromEntries(datePickerStates('times').filter((state: any) => state.stale).map((state: any) => [state.name.replace('date picker: bounds, a default: ', ''), state.stale]));
    assert.deepEqual(stale, {
        'a day': { shown: '09:00', hour: null, minute: '00' },
        'the first day': { shown: '10:30', hour: null, minute: '30' },
        'the last day, its last hour': { shown: '18:00', hour: '22', minute: '00' },
        'an hour first': { shown: '08:00', hour: '08', minute: '00' },
    });
});
