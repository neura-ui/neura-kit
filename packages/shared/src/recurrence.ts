import { componentDefault, input as inputPack, radiusValue, recurrenceSize, roundedClass, selectionClasses, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { describeRule, monthNames, parseNaturalRule, weekdayNames } from '../../laravel/resources/js/features/forms/recurrence/language';
import { defaultRule, fromIso, iso, occurrences, parseRRule, startOfDay, toRRule, type End, type Freq, type Rule } from '../../laravel/resources/js/features/forms/recurrence/model';
import { cx, phpInt, phpOn, phpTruthy } from './utils';
import { localeFirstDay } from './week';

/**
 * <neura::recurrence>, for the component packages: what the view
 * (packages/laravel/resources/views/neura/recurrence/index.blade.php) works out in PHP, and its Alpine script
 * (packages/laravel/resources/js/features/forms/recurrence/index.ts), step for step, outside Alpine. The rule
 * itself (its RRULE, its dates, its sentence and the plain words it reads) is the script's own
 * model, shared as it is.
 *
 * A repetition is one RRULE string (RFC 5545) without DTSTART: the series starts on `start`,
 * today by default. An empty value takes the default rule, weekly on the start's weekday, and
 * the app is told; with `optional` it means no repetition.
 *
 * Departures from the view, each a fault of it:
 * - a value the app gives is read and not sent back: a rule written otherwise than the editor
 *   writes it (an `RRULE:` prefix, `INTERVAL=1`, BYDAY in another order) stays the app's until
 *   the user changes something (the view rewrites it at once, dropping what it does not show,
 *   though its script means not to: its `reading` flag is down before Alpine's watchers run);
 * - the default rule is told only when the value is empty or no rule at all (the view tells it
 *   at each load, before it reads the x-model);
 * - its end date's picker posts nothing (the view's posts a field named `value`);
 * - the end date held, picked again under another end, is chosen again (the view, which hears
 *   changes only, leaves the end as it was);
 * - new props are followed (the view is keyed by them and rebuilt).
 */

type Translate = (key: string, params?: Readonly<Record<string, string | number>>, otherwise?: string) => string;

/** The view's @props, but its value. */
export interface RecurrenceSettingsProps {
    /** The hidden input's name (none: no input). */
    name?: string | null;
    /** The day the series starts on: YYYY-MM-DD; today without it. */
    start?: string | null;
    /** Those offered, among 'daily', 'weekly', 'monthly' and 'yearly' (all of them). */
    frequencies?: string[] | null;
    /** The field that takes a repetition in plain words. */
    natural?: boolean | null;
    /** The ready-made sentences under it: false for none, or your own. */
    suggestions?: false | string[] | null;
    /** The time of day. */
    time?: boolean | null;
    /** The end: never, on a date, after a number of times. */
    ends?: boolean | null;
    /** Adds "None": an empty value then means no repetition. */
    optional?: boolean | null;
    /** How many next dates are listed: 0 to 20. */
    preview?: number | string | null;
    /** The rule in one sentence. */
    summary?: boolean | null;
    /** The RRULE, as sent. */
    showRule?: boolean | null;
    /** The longest "every n". */
    maxInterval?: number | string | null;
    /** 12 or 24, for the time picker; the locale's without it. */
    hourCycle?: number | string | null;
    /** The words' and dates' language; the provider's without it. */
    locale?: string | null;
    disabled?: boolean | null;
    size?: string | null;
    rounded?: string | null;
    /** What `$errors->has($name)` gives in Blade. */
    invalid?: boolean;
}

const FREQUENCIES: Freq[] = ['daily', 'weekly', 'monthly', 'yearly'];
const SUGGESTIONS = ['every Monday and Thursday at 9am', 'every 2 weeks on Tuesday', 'the first Monday of the month at 10am', 'weekdays at 8:30am until December 31'];

/** The view's words, in the app's language. */
function recurrenceWords(t: Translate) {
    const word = (key: string, otherwise: string) => t(key, undefined, otherwise);

    return {
        naturalLabel: word('recurrenceNaturalLabel', 'Describe the repetition'),
        naturalPlaceholder: word('recurrenceNaturalPlaceholder', 'e.g. every Monday and Thursday at 9am'),
        apply: word('recurrenceApply', 'Apply'),
        unknown: word('recurrenceUnknown', 'Not understood. Try “every 2 weeks on Tuesday”.'),
        repeat: word('recurrenceRepeat', 'Repeat'),
        none: word('recurrenceNone', 'None'),
        noRepeat: word('recurrenceNoRepeat', 'Does not repeat'),
        frequencies: {
            daily: word('recurrenceDaily', 'Day'),
            weekly: word('recurrenceWeekly', 'Week'),
            monthly: word('recurrenceMonthly', 'Month'),
            yearly: word('recurrenceYearly', 'Year'),
        } as Record<Freq, string>,
        every: {
            daily: word('recurrenceEveryDaily', 'Every'),
            weekly: word('recurrenceEveryWeekly', 'Every'),
            monthly: word('recurrenceEveryMonthly', 'Every'),
            yearly: word('recurrenceEveryYearly', 'Every'),
        } as Record<Freq, string>,
        units: {
            daily: [word('recurrenceUnitDay', 'day'), word('recurrenceUnitDays', 'days')],
            weekly: [word('recurrenceUnitWeek', 'week'), word('recurrenceUnitWeeks', 'weeks')],
            monthly: [word('recurrenceUnitMonth', 'month'), word('recurrenceUnitMonths', 'months')],
            yearly: [word('recurrenceUnitYear', 'year'), word('recurrenceUnitYears', 'years')],
        } as Record<Freq, [string, string]>,
        fewer: word('recurrenceFewer', 'Fewer'),
        more: word('recurrenceMore', 'More'),
        days: word('recurrenceDays', 'On'),
        monthDay: word('recurrenceMonthDay', 'Day of the month'),
        onThe: word('recurrenceOnThe', 'On the'),
        lastDay: word('recurrenceLastDay', 'last day'),
        rank: word('recurrenceRank', 'Week of the month'),
        weekday: word('recurrenceWeekday', 'Weekday'),
        /** The view's $nthLabels, in its order. */
        ranks: [
            [1, word('recurrenceNth1', 'first')],
            [2, word('recurrenceNth2', 'second')],
            [3, word('recurrenceNth3', 'third')],
            [4, word('recurrenceNth4', 'fourth')],
            [-1, word('recurrenceNthLast', 'last')],
        ] as Array<[number, string]>,
        date: word('recurrenceDate', 'Date'),
        day: word('recurrenceDay', 'Day'),
        month: word('recurrenceMonth', 'Month'),
        time: word('recurrenceTime', 'Time'),
        ends: word('recurrenceEnds', 'Ends'),
        never: word('recurrenceNever', 'Never'),
        on: word('recurrenceOn', 'On'),
        after: word('recurrenceAfter', 'After'),
        times: word('recurrenceTimes', 'times'),
        untilPlaceholder: word('recurrenceUntilPlaceholder', 'Pick a date'),
        summary: word('recurrenceSummary', 'Summary'),
        next: word('recurrenceNext', 'Next dates'),
        noDates: word('recurrenceNoDates', 'No upcoming date with this rule.'),
        rule: word('recurrenceRule', 'Rule'),
    };
}

/** The view's @php. `language`: the provider's locale, which app()->getLocale() is to Blade. */
export function recurrenceSettings(props: RecurrenceSettingsProps, config: NeuraKitStyleConfig = {}, t: Translate = (key, _params, otherwise) => otherwise ?? key, language = 'en') {
    const locale = (phpTruthy(props.locale) ? String(props.locale) : language).replace(/_/g, '-');
    // `time`, `ends` and `summary` are on by default: a null turns them off, as in the view.
    const on = (value: unknown) => value === undefined || phpOn(value);
    const time = on(props.time);
    const summary = on(props.summary);
    const showRule = phpOn(props.showRule);
    const disabled = phpOn(props.disabled);
    const preview = Math.max(0, Math.min(20, phpInt(props.preview ?? componentDefault('recurrence', 'preview', config) ?? 5)));
    const sizes = recurrenceSize(props.size ?? (componentDefault('recurrence', 'size', config) as string | null), config);
    const rounded = props.rounded ?? (componentDefault('recurrence', 'rounded', config) as string | null);
    const corners = roundedClass(rounded, config);
    const selected = selectionClasses().join(' ');
    const field = inputPack.color.select;
    const words = recurrenceWords(t);
    const weekStart = localeFirstDay(locale);
    const names = weekdayNames(locale);
    const wanted = Array.isArray(props.frequencies) && props.frequencies.length > 0 ? props.frequencies : null;
    const control = sizes.control;
    const hasAside = summary || preview > 0 || showRule;

    return {
        name: phpTruthy(props.name) ? String(props.name) : null,
        start: props.start ?? null,
        locale,
        weekStart,
        frequencies: wanted ? FREQUENCIES.filter((frequency) => wanted.includes(frequency)) : FREQUENCIES,
        natural: phpTruthy(props.natural ?? componentDefault('recurrence', 'natural', config)),
        suggestions: props.suggestions === false ? [] : Array.isArray(props.suggestions) ? props.suggestions : SUGGESTIONS.map((text, index) => t(`recurrenceSuggestion${index + 1}`, undefined, text)),
        time,
        ends: on(props.ends),
        optional: phpOn(props.optional),
        preview,
        summary,
        showRule,
        hasAside,
        maxInterval: Math.max(1, phpInt(props.maxInterval ?? (props.maxInterval === undefined ? 99 : 0))),
        hourCycle: props.hourCycle,
        disabled,
        invalid: Boolean(props.invalid),
        words,
        /** The weekdays from the locale's first, each with its name and its letter. */
        weekdays: Array.from({ length: 7 }, (_, index) => {
            const day = (weekStart + index) % 7;

            return { day, long: names[day], short: (Array.from(names[day])[0] ?? '').toUpperCase() };
        }),
        months: monthNames(locale),
        /** Of the time picker: the size of the editor, and its corners as they were given. */
        picker: { size: sizes.picker as string, rounded: props.rounded },
        radius: `${radiusValue(rounded, config)}`,
        classes: {
            root: cx('nk-recurrence', sizes.text),
            body: cx('nk-recurrence-body', corners, hasAside && 'has-aside'),
            search: cx('nk-recurrence-search', control, corners, field.border),
            chip: cx('nk-recurrence-chip', corners),
            apply: cx('nk-recurrence-apply', corners, selected),
            segmented: cx('nk-recurrence-segmented', corners),
            control,
            stepper: cx('nk-recurrence-stepper', control, corners, field.border),
            day: cx('nk-recurrence-day', sizes.day, corners),
            pill: cx('nk-recurrence-pill', control, corners),
            select: `nk-recurrence-select ${control} ${corners} ${field.border} ${field.focus}`,
            selected,
        },
    };
}

export type RecurrenceSettings = ReturnType<typeof recurrenceSettings>;

/** The $id('nk-recurrence', …) of the view. */
export const recurrenceIds = (id: string) => {
    const base = 'nk-recurrence-' + id.replace(/[^a-zA-Z0-9_]/g, '');

    return { hint: `${base}-hint`, repeat: `${base}-repeat`, days: `${base}-days`, ends: `${base}-ends` };
};

export interface RecurrenceDate {
    key: string;
    weekday: string;
    date: string;
    time: string;
}

export interface RecurrenceHost {
    render(): void;
    /** What x-modelable sends, and the view's `recurrence-change`: the RRULE, '' for none. */
    changed(value: string): void;
}

const trimmed = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

/** neuraRecurrence(). `settings` is read each time: new ones count at once. */
export function createRecurrence(host: RecurrenceHost, settings: () => RecurrenceSettings, value: string | null) {
    const state = {
        value,
        rule: null as unknown as Rule,
        active: true,
        /** What the plain words field holds. */
        text: '',
    };
    let today = startOfDay(new Date());
    /** What was read or sent last: the app's own value given back is no change. */
    let known: string | null = null;

    const start = () => fromIso(settings().start) ?? today;
    const from = () => (start() > today ? start() : today);

    const read = (next: string | null) => {
        const text = trimmed(next);
        state.value = next;
        state.rule = parseRRule(text, start());
        state.active = text !== '' || !settings().optional;
        known = text;
    };

    const commit = () => {
        const next = state.active ? toRRule(state.rule, { time: settings().time }) : '';
        if (next === known && state.value === next) return;
        known = next;
        state.value = next;
        host.changed(next);
    };

    /** An empty value without `optional`, or a text that is no rule, takes the rule on screen. */
    const fill = () => {
        if (state.active && !/(^|[:;])FREQ=(DAILY|WEEKLY|MONTHLY|YEARLY)\b/im.test(trimmed(state.value))) commit();
    };

    /** A change made on the rule: sent once, when it is one. */
    const change = (edit: (rule: Rule) => void) => {
        const before = JSON.stringify(state.rule);
        const rule = { ...state.rule, days: state.rule.days.slice() };
        edit(rule);
        if (JSON.stringify(rule) === before) return;
        state.rule = rule;
        commit();
        host.render();
    };

    const format = (options: Intl.DateTimeFormatOptions) => {
        try {
            return new Intl.DateTimeFormat(settings().locale, options);
        } catch {
            return new Intl.DateTimeFormat('en', options);
        }
    };

    const describe = (rule: Rule) => {
        const { locale, time, weekStart } = settings();

        return describeRule(rule, locale, { time, weekStart });
    };

    const parsed = () => (state.text.trim() ? parseNaturalRule(state.text, state.rule, today) : null);

    const take = (rule: Rule | null): boolean => {
        if (!rule) return false;
        state.rule = rule;
        state.active = true;
        commit();

        return true;
    };

    const api = {
        state,
        /** In the page: the day is the browser's. */
        attach() {
            today = startOfDay(new Date());
            read(state.value);
            fill();
            host.render();
        },
        /** The app's value, changed: read, and not sent back. */
        setValue(next: string | null) {
            if (trimmed(next) === known) return;
            read(next);
            fill();
            host.render();
        },
        /** Another start: the rule read again over its days. */
        restart() {
            read(state.value);
            fill();
            host.render();
        },
        write(text: string) {
            state.text = text;
            host.render();
        },
        /** Enter, or Apply: the words' rule, if they say one. */
        applyWords() {
            if (!take(parsed())) return;
            state.text = '';
            host.render();
        },
        suggest(text: string) {
            if (take(parseNaturalRule(text, state.rule, today))) host.render();
        },
        setFrequency(freq: Freq) {
            const begun = !state.active;
            state.active = true;
            change((rule) => {
                if (freq === 'weekly' && !rule.days.length) rule.days = [start().getDay()];
                rule.freq = freq;
            });
            if (!begun) return;
            commit();
            host.render();
        },
        setNone() {
            state.active = false;
            commit();
            host.render();
        },
        stepInterval: (delta: number) => change((rule) => void (rule.interval = Math.min(settings().maxInterval, Math.max(1, rule.interval + delta)))),
        toggleDay: (day: number) =>
            change((rule) => {
                const at = rule.days.indexOf(day);
                if (at < 0) rule.days.push(day);
                // A weekly rule keeps at least one day.
                else if (rule.days.length > 1) rule.days.splice(at, 1);
            }),
        setMonthMode: (mode: 'day' | 'nth') => change((rule) => void (rule.monthMode = mode)),
        /** A choice in the day's, the rank's or the weekday's menu chooses its line too. */
        setMonthDay: (day: number) => change((rule) => void Object.assign(rule, { monthDay: day, monthMode: 'day' })),
        setNth: (nth: number) => change((rule) => void Object.assign(rule, { nth, monthMode: 'nth' })),
        setNthDay: (nthDay: number) => change((rule) => void Object.assign(rule, { nthDay, monthMode: 'nth' })),
        setYearDay: (yearDay: number) => change((rule) => void (rule.yearDay = yearDay)),
        setMonth: (month: number) => change((rule) => void (rule.month = month)),
        setTime: (time: string | null) => change((rule) => void (rule.time = time)),
        /** Picking an end date chooses the end by date. */
        setUntil: (until: string | null) =>
            change((rule) => {
                rule.until = until;
                if (until) rule.end = 'until';
            }),
        setEnd: (end: End) =>
            change((rule) => {
                if (end === 'until' && !rule.until) {
                    const day = from();
                    rule.until = iso(new Date(day.getFullYear(), day.getMonth() + 3, day.getDate()));
                }
                rule.end = end;
            }),
        stepCount: (delta: number) =>
            change((rule) => {
                rule.count = Math.min(999, Math.max(1, rule.count + delta));
                rule.end = 'count';
            }),
        /** The first day that can end it. */
        startDate: () => iso(start()),
        /** What the view's getters say. */
        view() {
            const { rule, active } = state;
            const { words, preview, time } = settings();
            const said = parsed();
            const [weekday, date, hour] = [format({ weekday: 'short' }), format({ day: 'numeric', month: 'long', year: 'numeric' }), format({ hour: 'numeric', minute: '2-digit' })];
            const at = time && rule.time ? rule.time.split(':').map(Number) : null;
            const upcoming: RecurrenceDate[] =
                active && preview > 0
                    ? occurrences(rule, start(), preview, from()).map((day) => ({
                          key: iso(day),
                          weekday: weekday.format(day).replace(/\.$/, ''),
                          date: date.format(day),
                          time: at ? hour.format(new Date(2026, 0, 1, at[0], at[1])).replace(/\u202f/g, ' ') : '',
                      }))
                    : [];

            return {
                rule,
                active,
                typed: state.text.trim() !== '',
                understood: said !== null,
                words: said ? describe(said) : '',
                every: words.every[rule.freq],
                unit: words.units[rule.freq][rule.interval === 1 ? 0 : 1],
                summary: active ? describe(rule) : words.noRepeat,
                rrule: active ? toRRule(rule, { time }) : '',
                upcoming,
            };
        },
    };

    read(value);

    return api;
}

export type RecurrenceEngine = ReturnType<typeof createRecurrence>;
export type RecurrenceView = ReturnType<RecurrenceEngine['view']>;
