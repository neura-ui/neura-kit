import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dateReelParts, dateReelSettings, dateReelPhrases } from '../../../packages/shared/src/date-reel.ts';

/**
 * The components read a date as the view's $parts() does with PHP's date_create(), for what
 * they take (YYYY-MM-DD with H:mm or not): what date_create() answers, from PHP 8.
 */
const PHP: Record<string, string | false> = {
    '2024-02-29': '2024-02-29 00:00',
    '2024-02-00': '2024-01-31 00:00',
    '2024-00-10': '2023-12-10 00:00',
    '2024-02-30': '2024-03-01 00:00',
    '2024-02-32': false,
    '2024-13-01': false,
    '2026-12-24 24:00': '2026-12-25 00:00',
    '2026-12-24 24:30': '2026-12-25 00:30',
    '2026-12-24T18:30:59': '2026-12-24 18:30',
    '2026-12-24T18:30:60': '2026-12-24 18:31',
    '2026-12-24 25:00': false,
    '2026-12-24T18:60': false,
    '0999-01-02': '0999-01-02 00:00',
    '2026-1-2': '2026-01-02 00:00',
    '2026-12-24T7:05': '2026-12-24 07:05',
    '2026-12-24 18:30:05.123': '2026-12-24 18:30',
    '2026-12-24T18:30Z': '2026-12-24 18:30',
    '2026-12-24T18:30+02:00': '2026-12-24 18:30',
    ' 2026-12-24 ': '2026-12-24 00:00',
};
const pad = (n: number, width = 2) => String(n).padStart(width, '0');

test('a date read as date_create() reads it, its wall clock kept', () => {
    for (const [given, php] of Object.entries(PHP)) {
        const parts = dateReelParts(given);
        const read = parts ? `${pad(parts.y, 4)}-${pad(parts.m + 1)}-${pad(parts.d)} ${pad(parts.h)}:${pad(parts.min)}` : false;
        assert.equal(read, php, given);
    }
    for (const none of [null, undefined, '', 'tomorrow', '24/12/2026', 20261224]) assert.equal(dateReelParts(none), null, String(none));
});

test("a time alone is today's, as date_create() reads it: the browser's day, where PHP takes the server's", () => {
    const now = new Date();
    const day = { y: now.getFullYear(), m: now.getMonth(), d: now.getDate() };
    assert.deepEqual(dateReelParts('18:30'), { ...day, h: 18, min: 30 });
    assert.deepEqual(dateReelParts('7:05'), { ...day, h: 7, min: 5 });
    assert.deepEqual(dateReelParts('18:30:59'), { ...day, h: 18, min: 30 });
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    assert.deepEqual(dateReelParts('24:00'), { y: next.getFullYear(), m: next.getMonth(), d: next.getDate(), h: 0, min: 0 }, 'the next day');
    for (const none of ['25:00', '18:60', '18']) assert.equal(dateReelParts(none), null, none);
});

test("the quick picks kept as the view keeps them: a date and a label each, the year in four digits", () => {
    const phrases = dateReelPhrases((key) => key);
    const presets = [
        { label: 'Launch', value: '2026-12-31 23:30' },
        { label: '', value: '2026-12-22' },
        { label: '0', value: '2026-12-22' },
        { label: 'Never', value: 'not a date' },
        { label: 'Old', value: '0999-01-02' },
        { label: 7, value: '2026-12-21T8:05' },
    ];
    const { engine } = dateReelSettings({ presets }, phrases, 'en');
    assert.deepEqual(engine.presets, [
        { label: 'Launch', value: '2026-12-31T23:30' },
        { label: 'Old', value: '0999-01-02T00:00' },
        { label: '7', value: '2026-12-21T08:05' },
    ]);
    assert.equal(dateReelSettings({ presets: false }, phrases, 'en').engine.presets, false);
    assert.equal(dateReelSettings({}, phrases, 'en').engine.presets, null, 'none given: the script makes its own');
});

test('settings read as PHP reads them', () => {
    const phrases = dateReelPhrases((key) => key);
    const read = (props: Record<string, unknown>) => dateReelSettings(props, phrases, 'fr_FR').engine;
    assert.equal(read({ mode: 'week' }).mode, 'datetime');
    assert.equal(read({ hourCycle: '24' }).hourCycle, 24);
    assert.equal(read({ hourCycle: '24.9' }).hourCycle, 24);
    assert.equal(read({ minuteStep: '15' }).minuteStep, 15);
    assert.equal(read({ minuteStep: 7 }).minuteStep, 5);
    assert.equal(read({ intro: 'false' }).intro, false, "filter_var('false')");
    assert.equal(read({ intro: 'no' }).intro, false);
    assert.equal(read({ intro: 'on' }).intro, true);
    assert.equal(read({}).intro, true);
    assert.equal(read({ confirm: '0' }).confirm, false, "(bool) '0'");
    assert.equal(read({ paused: 'yes' }).paused, true);
    assert.equal(read({ speed: '2.5' }).speed, 2.5);
    assert.equal(read({ title: 0 }).title, '');
    assert.equal(read({ label: '' }).label, 'dateReelLabel');
    assert.equal(read({}).locale, 'fr-FR');
});
