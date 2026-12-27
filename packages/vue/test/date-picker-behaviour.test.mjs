import { test } from 'node:test';
import assert from 'node:assert/strict';
import fr from '@neura-kit/core/lang/fr';
import { drive, errors, h, kit, pause, render } from './support/dates.mjs';
import { CHECKS, FRENCH_PICKER, checkFrenchPicker } from '../../shared/test/date-picker-behaviour.mjs';

/** What the date picker does beside the Blade states: shared/test/date-picker-behaviour.mjs. */

for (const [name, check] of Object.entries(CHECKS)) test(`date picker: ${name}`, () => check(drive, window));

test("date picker: in the app's language", async () => {
    const { host } = await render(() => h(kit.NeuraKitProvider, { locale: 'fr', messages: fr }, () => [h(kit.DatePicker, FRENCH_PICKER), h(kit.DatePicker, { ...FRENCH_PICKER, defaultValue: '' })]));
    await pause(20);
    checkFrenchPicker(host);
});

test('no errors or Vue warnings', () => assert.deepEqual(errors, []));
