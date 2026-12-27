import { test } from 'node:test';
import assert from 'node:assert/strict';

// Runs against the built package, the way an npm consumer would import it.
import * as core from '../dist/index.js';
import en from '../dist/lang/en.js';
import fr from '../dist/lang/fr.js';
import { readFileSync } from 'node:fs';

test('every shared module is exposed as a namespace', () => {
    for (const name of ['slider', 'timeGrid', 'recurrence', 'recurrenceLanguage', 'naturalDate', 'breadcrumbs', 'toast', 'i18n']) {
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

test('the slider controller runs without a page', () => {
    const range = core.slider.createSlider({ value: [20, 80], min: 0, max: 100, step: 10, range: true, minGap: 10, locale: 'en' });
    let ends = range.read([20, 80]);

    ends = range.move(ends, 0, 95);
    assert.deepEqual(ends, [70, 80], 'held back by the gap');
    assert.equal(range.valueText(ends), '70 – 80');
    assert.equal(range.thumbFor(ends, 40), 0);
    assert.equal(range.thumbFor(ends, 90), 1);
    assert.deepEqual(range.output(ends), [70, 80]);

    const writer = core.slider.createWriter();
    writer.seen([20, 80]);
    assert.equal(writer.take([20, 80]), false);
    assert.equal(writer.take([70, 80]), true);
    assert.equal(writer.take([70, 80]), false);
});

test('the toast stack runs without a page', () => {
    let time = 0;
    const stack = core.toast.createToastStack({ now: () => time });
    stack.add({ content: 'Saved', type: 'success', duration: 100 });

    stack.tick();
    time = 150;
    assert.deepEqual(stack.tick().map((toast) => toast.content), ['Saved']);
    assert.equal(core.toast.swipeOutcome(90, 400), 'dismiss');
    assert.deepEqual(core.toast.layout([40, 40], { expanded: false, fromBottom: true }).cards.map((c) => c.y), [0, -14]);
});

test('the strings ship per locale and translate without a server', () => {
    const source = JSON.parse(readFileSync(new URL('../../laravel/resources/lang/fr.json', import.meta.url), 'utf8'));
    assert.deepEqual(fr, source, 'bundled from packages/laravel/resources/lang, not copied');
    assert.equal(Object.keys(en).length, Object.keys(source).length);

    const { t } = core.i18n.createTranslator({ locale: 'fr', messages: fr, fallback: en });
    assert.equal(t('closeNotification', { type: 'info' }), 'Fermer la notification info');
});
