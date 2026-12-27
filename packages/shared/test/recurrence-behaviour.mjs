import assert from 'node:assert/strict';
import { MORE, NEVER, ON, TIME_FIELD, UNTIL_FIELD, WORDS, repeat, timeHour, untilDay, weekday } from './recurrences.mjs';

/**
 * What the recurrence editor does beside its Blade states, the same for React and Vue: each
 * departure from the view, what the app is told and when, its props followed, and the end of it
 * all. `drive` mounts a component by name with its props (an app holding them), updates them,
 * plays steps on it and unmounts it. Today is held on Wednesday 13 May 2026, at 10.
 * tests/js/parity/recurrence-app.test.ts keeps what the view does instead.
 */

const START = { start: '2026-05-13' };
const said = (root) => root.querySelector('.nk-recurrence-summary').textContent.trim();
const dates = (root) => [...root.querySelectorAll('.nk-recurrence-date')].map((el) => el.textContent);
const pressed = (root, selector) => root.querySelector(selector).getAttribute('aria-pressed') === 'true';
const hidden = (root) => [...root.querySelectorAll('input[type=hidden]')].map((input) => [input.name, input.value]);
const days = (root) => [...root.querySelectorAll('.nk-recurrence-day')].map((el) => el.getAttribute('aria-label'));

/** An empty value takes the default rule, told once; a rule given is not told, nor a click that changes nothing. */
async function defaultTold(drive) {
    const sent = [];
    const onChange = (value) => sent.push(value);
    const empty = await drive.mount('Recurrence', { onChange });
    assert.deepEqual(sent, ['FREQ=WEEKLY;BYDAY=WE'], "today's weekday, without a start");
    await empty.unmount();
    sent.length = 0;
    const given = await drive.mount('Recurrence', { ...START, defaultValue: 'FREQ=DAILY', onChange });
    await drive.play(given.current(), [{ click: repeat(1) }, { click: NEVER }]);
    assert.deepEqual(sent, [], 'nothing changed');
    await drive.play(given.current(), [{ click: MORE }]);
    assert.deepEqual(sent, ['FREQ=DAILY;INTERVAL=2']);
    await given.unmount();
}

/** The app's rule is read, and stays as the app wrote it until the user changes it. */
async function valueHeld(drive) {
    const sent = [];
    const props = { ...START, name: 'repeat', onChange: (value) => sent.push(value) };
    const whole = 'DTSTART:20260504T090000\nRRULE:FREQ=WEEKLY;INTERVAL=1;BYDAY=TH,MO';
    const editor = await drive.mount('Recurrence', { ...props, value: whole });
    assert.equal(said(editor.current()), 'Every Monday and Thursday');
    assert.deepEqual(hidden(editor.current()), [['repeat', whole]], 'posted as given');
    await editor.update({ ...props, value: 'RRULE:FREQ=DAILY;COUNT=3' });
    assert.equal(said(editor.current()), 'Every day, 3 times');
    assert.deepEqual(sent, []);
    await drive.play(editor.current(), [{ click: MORE }]);
    assert.deepEqual(sent, ['FREQ=DAILY;INTERVAL=2;COUNT=3']);
    // `value` is read when it changes, as in the other date fields: a change the app does not take stays on screen.
    assert.equal(said(editor.current()), 'Every 2 days, 3 times');
    assert.deepEqual(hidden(editor.current()), [['repeat', 'FREQ=DAILY;INTERVAL=2;COUNT=3']]);
    await editor.unmount();
}

/** Only its own field is posted, and none without a name. */
async function named(drive) {
    const editor = await drive.mount('Recurrence', { ...START, name: 'repeat', defaultValue: 'FREQ=DAILY;UNTIL=20260930T235959' });
    assert.deepEqual(hidden(editor.current()), [['repeat', 'FREQ=DAILY;UNTIL=20260930T235959']]);
    await editor.update(START);
    assert.deepEqual(hidden(editor.current()), []);
    await editor.unmount();
}

/** A date picked is the end, the one already held too. */
async function sameEndChosen(drive) {
    const sent = [];
    const editor = await drive.mount('Recurrence', { ...START, defaultValue: 'FREQ=DAILY;UNTIL=20260930T235959', onChange: (value) => sent.push(value) });
    await drive.play(editor.current(), [{ click: NEVER }, { click: UNTIL_FIELD }, { click: untilDay('2026-09-30') }]);
    assert.deepEqual(sent, ['FREQ=DAILY', 'FREQ=DAILY;UNTIL=20260930T235959']);
    assert.ok(pressed(editor.current(), ON));
    await drive.play(editor.current(), [{ wait: 250 }, { click: UNTIL_FIELD }, { click: untilDay('2026-09-29') }]);
    assert.deepEqual(sent.slice(2), ['FREQ=DAILY;UNTIL=20260929T235959'], 'another one told once');
    await editor.unmount();
}

/** Escape in the words' field empties it, and stays in: what is around does not shut. */
async function escapeKept(drive, window) {
    const heard = [];
    const listen = (event) => heard.push(event.key);
    window.document.addEventListener('keydown', listen);
    const editor = await drive.mount('Recurrence', START);
    await drive.play(editor.current(), [{ type: 'every day', on: WORDS }, { key: 'Escape', on: WORDS }]);
    assert.equal(editor.current().querySelector(WORDS).value, '');
    await drive.play(editor.current(), [{ key: 'Escape', on: WORDS }, { key: 'a', on: WORDS }]);
    assert.deepEqual(heard, ['a']);
    window.document.removeEventListener('keydown', listen);
    await editor.unmount();
}

/** What the app gives later is followed. */
async function propsFollowed(drive) {
    const sent = [];
    const props = { ...START, defaultValue: 'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO;BYHOUR=9;BYMINUTE=0', onChange: (value) => sent.push(value) };
    const editor = await drive.mount('Recurrence', props);
    const root = () => editor.current();
    assert.deepEqual(dates(root()).slice(0, 2), ['May 25, 2026', 'June 8, 2026'], 'every other Monday from the week of the start');
    assert.equal(root().querySelector('.nk-recurrence-dates').firstElementChild.localName, 'li', 'the first date is the first child: no line above it');
    await editor.update({ ...props, start: '2026-05-20', preview: 2 });
    assert.deepEqual(dates(root()), ['June 1, 2026', 'June 15, 2026'], 'another start');
    await editor.update({ ...props, locale: 'fr', frequencies: ['weekly'], summary: true, optional: true });
    assert.equal(said(root()), 'Toutes les 2 semaines, le lundi à 9h');
    assert.deepEqual(days(root())[0], 'lundi', 'the week from Monday');
    assert.equal(root().querySelectorAll('.nk-recurrence-segmented > button').length, 2, 'none, and every week');
    await editor.update({ ...props, disabled: true, invalid: true });
    assert.ok(root().hasAttribute('data-disabled') && root().hasAttribute('data-invalid'));
    assert.ok(root().firstElementChild.hasAttribute('inert'), 'out of reach');
    await editor.update({ ...props, time: false });
    assert.ok(!root().firstElementChild.hasAttribute('inert') && !root().hasAttribute('data-disabled'));
    assert.equal(root().querySelector(TIME_FIELD), null);
    assert.deepEqual(sent, [], 'nothing sent for all that');
    await drive.play(root(), [{ click: weekday(3) }]);
    assert.deepEqual(sent, ['FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TU'], 'without its time, from the next change');
    await editor.unmount();
}

/** The week starts where ICU says, as in Blade. */
async function weekStarts(drive) {
    for (const [locale, first] of [['en', 'Sunday'], ['en-GB', 'Monday'], ['en_GB', 'Monday'], ['pt-BR', 'domingo'], ['de', 'Montag'], ['ar-EG', 'السبت']]) {
        const editor = await drive.mount('Recurrence', { ...START, locale });
        assert.equal(days(editor.current())[0], first, locale);
        await editor.unmount();
    }
}

/** Taken away with a picker open, nothing of it is left on the page, and nothing is told. */
async function unmounted(drive, window) {
    const { document } = window;
    const listening = [];
    const { addEventListener: add, removeEventListener: remove } = document;
    document.addEventListener = function (type, listener, ...rest) {
        listening.push([type, listener]);
        return add.call(this, type, listener, ...rest);
    };
    document.removeEventListener = function (type, listener, ...rest) {
        const index = listening.findIndex((held) => held[0] === type && held[1] === listener);
        if (index >= 0) listening.splice(index, 1);
        return remove.call(this, type, listener, ...rest);
    };
    try {
        const first = await drive.mount('Recurrence', START);
        await first.unmount();
        const before = listening.filter(([type]) => type === 'click').length;
        const sent = [];
        const editor = await drive.mount('Recurrence', { ...START, onChange: (value) => sent.push(value) });
        assert.ok(listening.filter(([type]) => type === 'click').length > before, 'its pickers listened to the page');
        await drive.play(editor.current(), [{ click: TIME_FIELD }, { click: timeHour(3) }]);
        const told = sent.length;
        await editor.unmount();
        await drive.pause(300);
        assert.equal(listening.filter(([type]) => type === 'click').length, before, 'their listeners gone');
        assert.equal(sent.length, told);
    } finally {
        Object.assign(document, { addEventListener: add, removeEventListener: remove });
    }
}

export const CHECKS = {
    'the default rule told, and changes only': defaultTold,
    "the app's rule kept as written": valueHeld,
    'the form given its field only': named,
    'the end date held, picked again': sameEndChosen,
    "Escape kept in the words' field": escapeKept,
    'its props followed': propsFollowed,
    'the week from the locale’s first day': weekStarts,
    'taken away, its listeners with it': unmounted,
};

/** In French: its words, its week, its sentence, the provider's locale without `locale`. */
export const FRENCH_RULE = { ...START, defaultValue: 'FREQ=MONTHLY;BYDAY=-1FR;BYHOUR=9;BYMINUTE=30', showRule: true };
export function checkFrenchRecurrence(host, fr) {
    const root = host.querySelector('.nk-recurrence');
    assert.equal(said(root), 'Tous les mois, le dernier vendredi à 9h30');
    assert.deepEqual([...root.querySelectorAll('.nk-recurrence-segmented > button')].map((el) => el.textContent), [fr.recurrenceDaily, fr.recurrenceWeekly, fr.recurrenceMonthly, fr.recurrenceYearly]);
    assert.equal(root.querySelector(WORDS).placeholder, fr.recurrenceNaturalPlaceholder);
    assert.equal(root.querySelector('.nk-recurrence-chip').textContent, fr.recurrenceSuggestion1);
    assert.equal(root.querySelector(UNTIL_FIELD).placeholder, fr.recurrenceUntilPlaceholder);
    assert.deepEqual(days(root)[0], 'lundi');
    assert.equal(root.querySelector('.nk-recurrence-code').textContent, FRENCH_RULE.defaultValue);
}
