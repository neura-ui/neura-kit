import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bladeRoot, compare } from './markup.mjs';
import { freeze } from './live.mjs';
import { RECURRENCE_FIXES } from './described.mjs';
import { calendarDay, calendarFocus } from './calendars.mjs';

/**
 * The recurrence editor's states: tests/fixtures/recurrence-{rules,choices,words,app}.json, from
 * tests/js/parity/recurrence-{rules,choices,words,app}.test.ts (its cases in tests/fixtures/markup.json, run
 * by Alpine), played and checked here by packages/{react,vue}/test/recurrence-{rules,choices,words,app}.test.mjs.
 * Today is held on Wednesday 13 May 2026, at 10 (calendars.mjs freezeDay()).
 */

export const recurrenceStates = (part) => JSON.parse(readFileSync(new URL(`../../../tests/fixtures/recurrence-${part}.json`, import.meta.url), 'utf8'));

const ROWS = '.nk-recurrence-rows > .nk-recurrence-row';
/** The k-th choice (from 1) of "Repeat". */
export const repeat = (k) => `.nk-recurrence-segmented > button:nth-of-type(${k})`;
export const FEWER = `${ROWS}:nth-child(1) button:nth-of-type(1)`;
export const MORE = `${ROWS}:nth-child(1) button:nth-of-type(2)`;
export const weekday = (k) => `.nk-recurrence-day:nth-of-type(${k})`;
const LINE = (k) => `.nk-recurrence-options:not([role]) > .nk-recurrence-inline:nth-child(${k})`;
export const onTheDay = `${LINE(1)} > .nk-recurrence-pill`;
export const onTheNth = `${LINE(2)} > .nk-recurrence-pill`;
export const DAY_MENU = `${LINE(1)} > select`;
export const RANK_MENU = `${LINE(2)} > select:nth-of-type(1)`;
export const WEEKDAY_MENU = `${LINE(2)} > select:nth-of-type(2)`;
export const YEAR_DAY_MENU = '.nk-recurrence-row > .nk-recurrence-inline > select:nth-of-type(1)';
export const MONTH_MENU = '.nk-recurrence-row > .nk-recurrence-inline > select:nth-of-type(2)';
const ENDS = (k) => `.nk-recurrence-options[role=group] > .nk-recurrence-inline:nth-child(${k})`;
export const NEVER = `${ENDS(1)} > .nk-recurrence-pill`;
export const ON = `${ENDS(2)} > .nk-recurrence-pill`;
export const AFTER = `${ENDS(3)} > .nk-recurrence-pill`;
export const COUNT_LESS = `${ENDS(3)} .nk-recurrence-stepper > button:nth-of-type(1)`;
export const COUNT_MORE = `${ENDS(3)} .nk-recurrence-stepper > button:nth-of-type(2)`;
export const TIME_FIELD = '[data-slot=time-picker-row] input[data-control-id=input]';
export const timeHour = (k) => `[aria-label=Hour] > button:nth-of-type(${k})`;
export const UNTIL_FIELD = '.nk-recurrence-until input[data-control-id=input]';
export const untilDay = (date) => `.nk-recurrence-until ${calendarDay(date)}`;
export const WORDS = '.nk-recurrence-search input';
export const chip = (k) => `.nk-recurrence-chip:nth-of-type(${k})`;
export const APPLY = '.nk-recurrence-apply';

const click = (selector) => ({ click: selector });
const choose = (value, on) => ({ choose: value, on });
const write = (text) => [{ focus: WORDS }, { type: text, on: WORDS }];
const key = (name) => ({ key: name, on: WORDS });
const SHUT = { wait: 250 };
const DEFAULT = 'recurrence: default';
const RULE = 'recurrence: a name, a rule';
const NONE = 'recurrence: optional, none';
const OWN = 'recurrence: x-model';
const WIRE = 'recurrence: wire:model';
const MAYBE = 'recurrence: optional, x-model';
const WEDNESDAYS = 'FREQ=WEEKLY;BYDAY=WE';

/**
 * [name, case, steps, extra]: `model`, the app's value; `focusFix`, where the packages put the
 * focus when the end date's calendar shuts (its field); `setsFix` and `valueFix`, what the app
 * was sent and holds, where Blade writes the app's rule again in its own words.
 */
const RULES = [
    ...['default', 'a name, a rule', 'every month, French', 'every year, British', 'optional, none', 'some frequencies, a longest interval', 'no words, no time, no end', 'its own sentences, three dates', 'no sentences, nothing beside', 'no date left', 'disabled', 'its attributes'].map((name) => [`${name}: at rest`, `recurrence: ${name}`, []]),
    ['every day', DEFAULT, [click(repeat(1))]],
    ['every week, already', DEFAULT, [click(repeat(2))]],
    ['every month', DEFAULT, [click(repeat(3))]],
    ['every year', DEFAULT, [click(repeat(4))]],
    ['two days more', DEFAULT, [click(weekday(2)), click(weekday(7))]],
    ['its last day kept', DEFAULT, [click(weekday(4))]],
    ['a day less', RULE, [click(weekday(2))]],
    ['every three weeks', DEFAULT, [click(MORE), click(MORE)]],
    ['every three weeks, then two', DEFAULT, [click(MORE), click(MORE), click(FEWER)]],
    ['the longest interval', 'recurrence: some frequencies, a longest interval', [click(MORE), click(MORE), click(MORE)]],
];

const CHOICES = [
    ['on the nth weekday', DEFAULT, [click(repeat(3)), click(onTheNth)]],
    ['on another rank', DEFAULT, [click(repeat(3)), choose(-1, RANK_MENU)]],
    ['on another weekday', DEFAULT, [click(repeat(3)), choose(5, WEEKDAY_MENU)]],
    ['on the last day', DEFAULT, [click(repeat(3)), choose(-1, DAY_MENU)]],
    ['the nth weekday, then a day', 'recurrence: every month, French', [choose(15, DAY_MENU)]],
    ['the nth weekday, then the day held', 'recurrence: every month, French', [click(onTheDay)]],
    ['on another date', 'recurrence: every year, British', [choose(1, YEAR_DAY_MENU), choose(11, MONTH_MENU)]],
    ['none: a frequency', NONE, [click(repeat(3))]],
    ['none: a frequency, then none', NONE, [click(repeat(2)), click(repeat(1))]],
    ['none: again', NONE, [click(repeat(1))]],
    ['on: three months on', DEFAULT, [click(ON)]],
    ['on, then never, then on', RULE, [click(NEVER), click(ON)]],
    ['after ten times', DEFAULT, [click(AFTER)]],
    ['after eleven times', DEFAULT, [click(COUNT_MORE)]],
    ['after once, no fewer', 'recurrence: every month, French', [...Array.from({ length: 6 }, () => click(COUNT_LESS))]],
    ['its end date open', DEFAULT, [click(UNTIL_FIELD)]],
    ['an end date picked', DEFAULT, [click(UNTIL_FIELD), { focus: untilDay('2026-05-27') }, click(untilDay('2026-05-27')), SHUT], { focusFix: 'field' }],
    ['a count, then an end date', 'recurrence: every month, French', [click(UNTIL_FIELD), click(untilDay('2026-05-29')), SHUT]],
    ['a time', DEFAULT, [click(TIME_FIELD), click(timeHour(10))]],
    ['another time, shut', RULE, [click(TIME_FIELD), click(timeHour(8)), { outside: true }, SHUT]],
];

const TWICE = 'FREQ=WEEKLY;BYDAY=MO,TH;BYHOUR=9;BYMINUTE=0';
const given = (text) => ({ model: text, setsFix: [], valueFix: text });
const WORDED = [
    ['words understood', DEFAULT, write('every 2 weeks on tuesday at 9am')],
    ['words understood, Enter', DEFAULT, [...write('every 2 weeks on tuesday at 9am'), key('Enter')]],
    ['words understood, Apply', DEFAULT, [...write('the last friday of the month until december 31'), click(APPLY)]],
    ['words not understood', DEFAULT, write('blue cheese')],
    ['words not understood, Enter', DEFAULT, [...write('blue cheese'), key('Enter')]],
    ['words, Escape', DEFAULT, [...write('every day'), key('Escape')]],
    ['only a time', RULE, [...write('at 2:15 pm'), key('Enter')]],
    ['blank words', DEFAULT, write('   ')],
    ['words in French', 'recurrence: every month, French', [...write('tous les lundis et jeudis à 9h'), key('Enter')]],
    ['none: words', NONE, [...write('every year on december 25'), key('Enter')]],
    ['a sentence', DEFAULT, [click(chip(1))]],
    ['another sentence', DEFAULT, [click(chip(4))]],
    ['none: a sentence', NONE, [click(chip(3))]],
    ['its own sentence', 'recurrence: its own sentences, three dates', [click(chip(1))]],
    ['its own sentence, not a repetition', 'recurrence: its own sentences, three dates', [click(chip(2))]],
];

const APP = [
    ['x-model: nothing', OWN, [], { model: '' }],
    ['x-model: null', OWN, [], { model: null }],
    ['x-model: a rule', OWN, [], { model: TWICE }],
    ['x-model: a rule, a day less', OWN, [click(weekday(2))], { model: TWICE }],
    ['x-model: a rule with its prefix', OWN, [], given(`RRULE:${TWICE}`)],
    ['x-model: a rule with its prefix, a day less', OWN, [click(weekday(2))], { model: `RRULE:${TWICE}`, setsFix: ['FREQ=WEEKLY;BYDAY=TH;BYHOUR=9;BYMINUTE=0'] }],
    ['x-model: a whole event', OWN, [], given('DTSTART:20260504T090000\nRRULE:FREQ=WEEKLY;INTERVAL=1;BYDAY=TH,MO;WKST=MO')],
    ['x-model: not a rule', OWN, [], { model: 'someday' }],
    ['x-model: the app changes it', OWN, [{ sync: { value: 'FREQ=DAILY;COUNT=3' } }], { model: TWICE }],
    ['x-model: the app changes it, written otherwise', OWN, [{ sync: { value: 'FREQ=WEEKLY;INTERVAL=1;BYDAY=FR,MO' } }], { model: TWICE, setsFix: [], valueFix: 'FREQ=WEEKLY;INTERVAL=1;BYDAY=FR,MO' }],
    ['x-model: the app empties it', OWN, [{ sync: { value: '' } }], { model: TWICE }],
    ['x-model optional: nothing', MAYBE, [], { model: '' }],
    ['x-model optional: null, then none', MAYBE, [click(repeat(1))], { model: null }],
    ['x-model optional: a frequency', MAYBE, [click(repeat(2))], { model: '' }],
    ['x-model optional: the app empties it', MAYBE, [{ sync: { value: null } }], { model: TWICE, setsFix: [], valueFix: null }],
    ['wire: nothing', WIRE, [], { model: '' }],
    ['wire: a sentence', WIRE, [click(chip(2))], { model: WEDNESDAYS }],
    ['wire: the app changes it', WIRE, [{ sync: { value: 'FREQ=YEARLY;BYMONTH=7;BYMONTHDAY=14' } }], { model: WEDNESDAYS }],
];

const states = (list) => list.map(([name, kase, steps, extra = {}]) => ({ name: `recurrence: ${name}`, case: kase, steps, ...extra }));
/** At rest, how often and which weekdays; the day of the month or the year, its time and its end; the rule in words; the app's. */
export const RECURRENCES = { rules: states(RULES), choices: states(CHOICES), words: states(WORDED), app: states(APP) };

export const RECURRENCE_TAGS = {
    [OWN]: { start: '2026-05-13' },
    [WIRE]: { start: '2026-05-13' },
    [MAYBE]: { start: '2026-05-13', optional: true },
};

/** Where the focus is: the words, a picker's field, a day of its calendar, or the button's name. */
export function recurrenceFocus(root) {
    const active = root.ownerDocument.activeElement;
    if (!active || active === root.ownerDocument.body || !root.contains(active)) return null;
    if (active.matches(WORDS)) return 'words';
    if (active.matches('input[data-control-id=input]')) return 'field';

    return calendarFocus(root) ?? active.textContent.trim();
}

/** What is told to the page: the view's own event (onChange, in the packages) and its pickers'. */
export function recurrenceEvents(host) {
    const heard = [];
    for (const type of ['recurrence-change', 'date-selected', 'time-selected']) host.addEventListener(type, (event) => heard.push({ type, detail: JSON.parse(JSON.stringify(event.detail)) }));

    return heard;
}

/** One state of the recurrence editor, against Blade's. */
export function checkRecurrenceState(state, mine, caught) {
    const blade = bladeRoot(state.html);
    const own = freeze(mine);
    // A menu's choice is a property in the packages, and Alpine's selected="selected" in Blade.
    const live = [...mine.querySelectorAll('select')].map((menu) => menu.value);
    assert.deepEqual(live, state.menus, "the menus' choices");
    for (const root of [blade, own]) {
        for (const option of root.querySelectorAll('option')) option.removeAttribute('selected');
        for (const menu of root.querySelectorAll('select')) menu.removeAttribute('value');
    }
    compare(blade, own, { live: true, ...RECURRENCE_FIXES });
    assert.equal(caught.focus, state.focusFix ?? state.focus, 'the focus');
    const told = state.events.filter((event) => event.type === 'recurrence-change').map((event) => event.detail.value);
    assert.deepEqual(caught.events, state.events.filter((event) => event.type !== 'recurrence-change'), "the pickers' events");
    // With x-model the view tells the default rule before it reads the app's: what was sent counts.
    assert.deepEqual(caught.sets, state.setsFix ?? state.sets ?? told, 'what the app was sent');
    if ('value' in state) assert.deepEqual(caught.value, 'valueFix' in state ? state.valueFix : state.value, "the app's value");
}
