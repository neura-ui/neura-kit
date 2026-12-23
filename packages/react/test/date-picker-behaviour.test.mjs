import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StrictMode } from 'react';
import fr from '@neura-kit/core/lang/fr';
import { drive, errors, h, kit, pause, render } from './support/dates.mjs';
import { CHECKS, FRENCH_PICKER, checkFrenchPicker } from '../../shared/test/date-picker-behaviour.mjs';
import { DATE_FIELD } from '../../shared/test/date-pickers.mjs';
import { calendarDay } from '../../shared/test/calendars.mjs';

/** What the date picker does beside the Blade states: shared/test/date-picker-behaviour.mjs. */

for (const [name, check] of Object.entries(CHECKS)) test(`date picker: ${name}`, () => check(drive, window));

test("date picker: in the app's language", async () => {
    const { host } = await render(h(kit.NeuraKitProvider, { locale: 'fr', messages: fr }, h(kit.DatePicker, FRENCH_PICKER), h(kit.DatePicker, { ...FRENCH_PICKER, defaultValue: '' })));
    await pause(20);
    checkFrenchPicker(host);
});

test('date picker: under StrictMode, each pick told once, its listener too', async () => {
    const sent = [];
    const { host } = await render(h(StrictMode, null, h(kit.DatePicker, { name: 'due', onChange: (value) => sent.push(value) })));
    await pause(20);
    await drive.play(host.firstElementChild, [{ click: DATE_FIELD }, { click: calendarDay('2026-05-20') }]);
    assert.deepEqual(sent, ['2026-05-20']);
    assert.equal(host.querySelector(DATE_FIELD).value, 'May 20, 2026');
    await drive.play(host.firstElementChild, [{ click: DATE_FIELD }, { outside: true }, { wait: 250 }]);
    assert.equal(host.querySelector('.nk-menu-motion').style.display, 'none');
});

test('no errors or React warnings', () => assert.deepEqual(errors, []));
