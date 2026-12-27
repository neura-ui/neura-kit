import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { teardown } from '../support/alpine-dom.ts';
import { ratingCount, ratingLabels, ratingMax, ratingNumbers, ratingRules, serverFill, serverNote } from '../../../packages/shared/src/rating.ts';
import { otpBoxLabel, otpChars, otpCode, otpOpenBoxes, otpPattern, otpStep } from '../../../packages/shared/src/otp.ts';

/**
 * The rating's and the code's shared rules, where the component tests cannot reach them: the
 * share of a star as PHP rounds and writes it, the note and the max as PHP reads them, the
 * number in a locale Intl does not know, and the code's boxes. The PHP answers below come from
 * the view's own expressions, run in PHP.
 */

test('serverFill: the share of each star, as round($v, 2) and PHP write it', () => {
    const php: Array<[number, string[]]> = [
        [4.3, ['100%', '100%', '100%', '100%', '30%']],
        [3.33, ['100%', '100%', '100%', '33%', '0%']],
        [2.675, ['100%', '100%', '67.5%', '0%', '0%']],
        [0.01005, ['1.01%', '0%', '0%', '0%', '0%']],
        [1.115, ['100%', '11.5%', '0%', '0%', '0%']],
        [0.125, ['12.5%', '0%', '0%', '0%', '0%']],
        [2.0049999, ['100%', '100%', '0.5%', '0%', '0%']],
        [4.999999, ['100%', '100%', '100%', '100%', '100%']],
        [0.00001, ['0%', '0%', '0%', '0%', '0%']],
        [3.14159, ['100%', '100%', '100%', '14.16%', '0%']],
    ];
    for (const [value, fills] of php) assert.deepEqual([1, 2, 3, 4, 5].map((index) => serverFill(index, value)), fills, String(value));
});

test('serverNote and ratingMax: the note and the max as PHP reads them', () => {
    const notes: Array<[unknown, number]> = [[' 3', 3], ['0x1A', 0], ['1e1', 5], ['abc', 0], ['', 0], ['3 ', 3], ['-2', 0], [true, 0]];
    for (const [given, note] of notes) assert.equal(serverNote(given, 5), note, JSON.stringify(given));
    const maxes: Array<[unknown, number]> = [['abc', 1], [3.9, 3], ['7', 7], [0, 1], [12, 10], ['-4', 1]];
    for (const [given, max] of maxes) assert.equal(ratingMax(given), max, JSON.stringify(given));
});

test('ratingNumbers: a tie rounded to even, as NumberFormatter rounds it; an unknown locale writes the number bare', () => {
    // PHP: new NumberFormatter('en', NumberFormatter::DECIMAL), MAX_FRACTION_DIGITS 1.
    const php: Array<[number, string]> = [[4.05, '4'], [4.15, '4.2'], [4.25, '4.2'], [4.35, '4.4'], [4.45, '4.4'], [4.65, '4.6'], [4.85, '4.8'], [0.25, '0.2'], [1.75, '1.8'], [2.675, '2.7'], [3.33, '3.3']];
    for (const [value, text] of php) assert.equal(ratingNumbers('en').show(value), text, String(value));
    assert.equal(ratingNumbers('fr').show(4.25), '4,2');
    assert.equal(ratingNumbers('not a locale!').show(1234.5), '1234.5');
    assert.equal(ratingNumbers('fr').show(1234.5), '1 234,5');
});

test('ratingLabels and ratingCount: the words, and the count written whole', () => {
    const t = (key: string, params: Record<string, string> = {}) => `${key}${params.count ? `:${params.count}` : ''}`;
    assert.deepEqual(ratingLabels(true, t), ['ratingLabel1', 'ratingLabel2', 'ratingLabel3', 'ratingLabel4', 'ratingLabel5']);
    assert.deepEqual(ratingLabels('true', t).length, 5);
    assert.deepEqual(ratingLabels({ a: 'Low', b: 2 }, t), ['Low', '2']);
    assert.deepEqual(ratingLabels(false, t), []);
    assert.equal(ratingCount(null, 'en', t), null);
    assert.equal(ratingCount('', 'en', t), null);
    assert.equal(ratingCount('12.9', 'en', t), 'ratingReviews:12');
    assert.equal(ratingCount(0, 'en', t), 'ratingReviews:0');
});

test('ratingRules: the note kept to the step, the words, the keys', () => {
    const rules = ratingRules({ max: 5, half: true, clearable: true, disabled: false, labels: ['A', 'B', 'C'], showValue: false, locale: 'en', outOf: '{value} of {max}' });
    assert.deepEqual([2.2, 2.3, 2.75, -1, 9, 'x', null].map(rules.clean), [2, 2.5, 3, 0, 5, 0, 0]);
    assert.equal(rules.valueText(2.5), '2.5 of 5, C');
    assert.equal(rules.valueText(4), '4 of 5, C', 'past the words, the last one');
    assert.equal(rules.caption(0), '');
    assert.equal(rules.caption(0.5), 'A');
    assert.equal(rules.fill(3, 2.5), '50%');
    assert.deepEqual(['ArrowUp', 'ArrowDown', 'Home', 'End', '4', '6', 'x'].map((key) => rules.key(key, 2)), [2.5, 1.5, 0, 5, 4, undefined, undefined]);
    assert.equal(rules.picked(2, 2), 0);
    const kept = ratingRules({ max: 5, half: false, clearable: false, disabled: true, labels: [], showValue: true, locale: 'en', outOf: '{value}/{max}' });
    assert.equal(kept.picked(2, 2), 2);
    assert.equal(kept.key('End', 2), undefined, 'disabled');
    assert.equal(kept.caption(3), '3');
    assert.equal(kept.at(3, null as unknown as Element, 0), 3, 'whole stars: no layout read');
});

test('the code: its boxes, their names, the pattern, the arrows', () => {
    assert.deepEqual(otpOpenBoxes(['1', '2'], 4), [true, true, true, false]);
    assert.deepEqual(otpOpenBoxes(['1', '2', '3', '4'], 4), [true, true, true, true]);
    assert.deepEqual(otpChars(12345, 4), ['1', '2', '3', '4']);
    assert.deepEqual(otpChars(null, 4), []);
    assert.equal(otpCode(['1', '', '3']), '13');
    assert.equal(otpBoxLabel((key) => key, 1, 6), 'digit 2 of 6');
    const digits = otpPattern('[0-9]');
    assert.deepEqual([digits.typed('7'), digits.typed('77'), digits.typed('a'), digits.typed('')], [true, false, false, false]);
    assert.deepEqual(digits.pasted(' 1-2a3'), ['1', '2', '3']);
    const open = [true, false, true, true];
    assert.deepEqual([otpStep(open, 0, 1), otpStep(open, 3, 1), otpStep(open, 2, -1), otpStep(open, 0, -1)], [2, null, 0, null]);
});

after(teardown);
