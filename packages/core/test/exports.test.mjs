import { test } from 'node:test';
import assert from 'node:assert/strict';

// Runs against the built package, the way an npm consumer would import it.
import * as core from '../dist/index.js';

test('every shared module is exposed as a namespace', () => {
    for (const name of ['slider', 'timeGrid', 'recurrence', 'recurrenceLanguage', 'naturalDate', 'breadcrumbs']) {
        assert.equal(typeof core[name], 'object', name);
    }
});

test('the built slider model behaves like the source', () => {
    const scale = { min: 0, max: 1000, step: 10, steps: null };

    assert.equal(core.slider.snap(123, scale), 120);
    assert.equal(core.slider.toPosition(500, scale), 0.5);
});

test('the built recurrence model reads and writes an RRULE', () => {
    // Friday 6 November 2026, the start used by the source tests.
    const start = new Date(2026, 10, 6);
    const rule = core.recurrence.parseRRule('FREQ=MONTHLY;BYDAY=TH;BYSETPOS=2', start);

    assert.equal(core.recurrence.toRRule(rule), 'FREQ=MONTHLY;BYDAY=2TH');
});
