import { test } from 'node:test';
import assert from 'node:assert/strict';
import fr from '@neura-kit/core/lang/fr';
import { drive, errors, h, kit, pause, render } from './support/dates.mjs';
import { CHECKS, FRENCH_RULE, checkFrenchRecurrence } from '../../shared/test/recurrence-behaviour.mjs';

/** What the recurrence editor does beside the Blade states: shared/test/recurrence-behaviour.mjs. */

for (const [name, check] of Object.entries(CHECKS)) test(`recurrence: ${name}`, () => check(drive, window));

test("recurrence: in the app's language", async () => {
    const { host } = await render(() => h(kit.NeuraKitProvider, { locale: 'fr', messages: fr }, () => h(kit.Recurrence, FRENCH_RULE)));
    await pause(20);
    checkFrenchRecurrence(host, fr);
});

test('no errors or Vue warnings', () => assert.deepEqual(errors, []));
