import { componentDefault, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import type { CalendarValue } from './calendar';
import { listenOutside } from './phone-input';
import { hourCycleProp, minuteStepProp, resolveHourCycle, type TimeBounds } from './time-picker';
import { phpOn, phpTruthy } from './utils';

/**
 * <neura::date-picker> (packages/laravel/resources/views/neura/date-picker/index.blade.php): what the view works
 * out in PHP, and its inline Alpine, step for step, outside Alpine: a read-only field that says
 * the day, the several days or the range picked, in the locale's words, and opens the calendar
 * under it; with `time`, the hours and minutes beside the months, in one local
 * YYYY-MM-DDTHH:mm value.
 *
 * Departures from Blade, each a fault of the view:
 * - the form posts the value under the picker's `name` (without `time` the view leaves the
 *   calendar name it after its own x-model: `value`, whatever the name, and without one too);
 * - Enter and ArrowDown on the field open the calendar, as on the time picker's (the view hears
 *   clicks only: no key opens it);
 * - what shuts it from within, a day picked or Escape, puts the focus back on the field (the
 *   view hides what has it, and the focus falls to the page);
 * - a click on another picker's field, or in its calendar, shuts this one (the view stops the
 *   click there, and both stay open);
 * - a time picked first lands on the first day from today that can be picked (the view's today,
 *   a disabled day or not);
 * - the app's class reaches the picker (the view drops it);
 * - the app does not hear its own value back, written as days (Calendar's departure).
 */

type Translate = (key: string, params?: Readonly<Record<string, string | number>>, otherwise?: string) => string;

/** The view's @props, but its value. */
export interface DatePickerSettingsProps {
    /** The hidden inputs' name (none: no input). */
    name?: string | null;
    placeholder?: string | null;
    /** The first and last day that can be picked; with `time`, YYYY-MM-DDTHH:mm bounds that day's hours too. */
    minDate?: string | null;
    maxDate?: string | null;
    disabled?: boolean;
    disabledDates?: string[];
    locale?: string;
    /** 0 (Sunday) to 6. */
    firstDayOfWeek?: number | string;
    multiple?: boolean;
    range?: boolean;
    /** A time beside the months, for one day (`range` and `multiple` stay days only). */
    time?: boolean;
    /** 12 or 24; the locale's without it. */
    hourCycle?: number | string | null;
    /** 1, 5, 10, 15 or 30 (5 otherwise). */
    minuteStep?: number | string | null;
    /** HH:mm, the time of a day picked first; now, rounded up to the step, without it. */
    defaultTime?: string | null;
    /** A field that takes a date in plain words, over the months. */
    natural?: boolean | null;
    naturalPlaceholder?: string | null;
    /** What `$errors->has($name)` gives in Blade. */
    invalid?: boolean;
}

export const DATE_PICKER_ROOT_CLASS = 'w-full relative';
export const DATE_PICKER_PANEL_CLASS = 'nk-menu-motion z-50 w-max shadow-xl rounded-box';

/** The view's @php. */
export function datePickerSettings(props: DatePickerSettingsProps, config: NeuraKitStyleConfig = {}, t: Translate = (key, _params, otherwise) => otherwise ?? key) {
    const range = phpTruthy(props.range);
    const multiple = phpTruthy(props.multiple);
    const time = phpOn(props.time) && !range && !multiple;

    return {
        name: phpTruthy(props.name) ? String(props.name) : null,
        range,
        multiple,
        time,
        disabled: phpTruthy(props.disabled),
        invalid: Boolean(props.invalid),
        locale: props.locale ?? 'en',
        cycle: hourCycleProp(props.hourCycle),
        minuteStep: minuteStepProp(props.minuteStep ?? 5),
        defaultTime: props.defaultTime ?? null,
        minDate: props.minDate ?? null,
        maxDate: props.maxDate ?? null,
        disabledDates: props.disabledDates ?? [],
        // 'Select date' is the view's own English.
        placeholder: props.placeholder ?? (time ? t('datePickerSelectDateTime', undefined, 'Select date and time') : 'Select date'),
        /** Whether the calendar shows its plain words field, as it works it out. */
        natural: phpOn(props.natural ?? componentDefault('calendar', 'natural', config) ?? false),
        /** What the view hands its calendar as it was given. */
        calendar: {
            minDate: props.minDate,
            maxDate: props.maxDate,
            disabledDates: props.disabledDates,
            locale: props.locale,
            firstDayOfWeek: props.firstDayOfWeek,
            natural: props.natural,
            naturalPlaceholder: props.naturalPlaceholder,
        },
    };
}

export type DatePickerSettings = ReturnType<typeof datePickerSettings>;

/** '2026-03-04', or '2026-03-04T14:30' with `time`; { start, end } with `range`; ['2026-03-04', …] with `multiple`. */
export type DatePickerValue = CalendarValue | null;

/** The value the view starts from when none is given. */
export function datePickerEmpty(settings: DatePickerSettings): DatePickerValue {
    return settings.range ? { start: null, end: null } : settings.multiple ? [] : '';
}

/** dateTimeParts(): YYYY-MM-DD and HH:mm out of 2026-10-27, 2026-10-27T14:30 or 2026-10-27 14:30:00. */
export function dateTimeParts(value: unknown): { date: string; time: string } {
    const match = /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(String(value ?? ''));
    if (!match) return { date: '', time: '' };

    return { date: match[1], time: match[2] !== undefined ? match[2] + ':' + match[3] : '' };
}

const pad = (value: number) => String(value).padStart(2, '0');
const written = (date: Date) => date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
const DAY: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'short', day: 'numeric' };

/** formatDateLabel(): a day in the locale's words; a text that is not one, read as a date if it can be. */
export function dateLabel(value: unknown, locale: string): string {
    if (!value) return '';
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value));
    if (!match) {
        const read = new Date(value as string);

        return Number.isNaN(read.getTime()) ? String(value) : read.toLocaleDateString(locale, DAY);
    }

    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])).toLocaleDateString(locale, DAY);
}

/** formatDateTimeLabel(): the day and the time, on the clock shown; the day alone without a time. */
export function dateTimeLabel(date: string, time: string, locale: string, cycle: 12 | 24): string {
    const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
    const t = /^(\d{2}):(\d{2})$/.exec(time);
    if (!d || !t) return dateLabel(date, locale);

    return new Date(Number(d[1]), Number(d[2]) - 1, Number(d[3]), Number(t[1]), Number(t[2])).toLocaleString(locale, {
        ...DAY,
        hour: cycle === 12 ? 'numeric' : '2-digit',
        minute: '2-digit',
        hourCycle: cycle === 12 ? 'h12' : 'h23',
    });
}

export interface DatePickerHost {
    root(): HTMLElement | null;
    panel(): HTMLElement | null;
    /** The read-only field. */
    field(): HTMLElement | null;
    render(): void;
    /** Once everything is drawn, the calendar's own months and focus included. */
    later(task: () => void): void;
    /** What x-modelable sends: a pick that changes the value. */
    changed(value: DatePickerValue): void;
}

const json = (value: unknown) => JSON.stringify(value);
const copy = <T>(value: T): T => (value !== null && typeof value === 'object' ? JSON.parse(JSON.stringify(value)) : value);

/** The view's x-data. `settings` is read each time: new ones count at once. */
export function createDatePicker(host: DatePickerHost, settings: () => DatePickerSettings, value: DatePickerValue) {
    const state = {
        value: copy(value),
        open: false,
        /** With `time`, what the calendar and the columns hold: the value's day and its time. */
        date: '',
        time: '',
    };
    let stopOutside: (() => void) | null = null;
    let sent = json(value);
    let queued = false;
    /** In the page, where the language's clock is known. */
    let live = false;

    const split = (next: unknown) => void ({ date: state.date, time: state.time } = dateTimeParts(next));

    const tell = () => {
        queued = false;
        const next = json(state.value);
        if (next === sent) return;
        sent = next;
        host.changed(copy(state.value));
    };

    const compose = (date: string, time: string) => {
        const min = dateTimeParts(settings().minDate);
        const max = dateTimeParts(settings().maxDate);
        let next = date + 'T' + time;
        if (min.time && next < min.date + 'T' + min.time) next = min.date + 'T' + min.time;
        if (max.time && next > max.date + 'T' + max.time) next = max.date + 'T' + max.time;
        state.value = next;
        split(next);
    };

    /**
     * startDate(): the day of a time picked first: today, kept inside the bounds, then on to the
     * first day that can be picked, or back to it when none is left before the last.
     */
    const startDate = (): string => {
        const { minDate, maxDate, disabledDates } = settings();
        const min = dateTimeParts(minDate).date;
        const max = dateTimeParts(maxDate).date;
        let date = written(new Date());
        if (min && date < min) date = min;
        if (max && date > max) date = max;
        for (const step of [1, -1]) {
            const [year, month, day] = date.split('-').map(Number);
            for (let at = 0; at <= disabledDates.length; at++) {
                const next = written(new Date(year, month - 1, day + at * step));
                if ((min && next < min) || (max && next > max)) break;
                if (!disabledDates.includes(next)) return next;
            }
        }

        return date;
    };

    /** startTime(): the time of a day picked first: the default, else now rounded up to the step. */
    const startTime = (): string => {
        const { defaultTime, minuteStep: step } = settings();
        const preset = dateTimeParts('2000-01-01T' + (defaultTime ?? '')).time;
        if (preset) return preset;
        const now = new Date();
        const total = Math.min(Math.ceil((now.getHours() * 60 + now.getMinutes()) / step) * step, 24 * 60 - step);

        return pad(Math.floor(total / 60)) + ':' + pad(total % 60);
    };

    /** hide(), from inside: the focus, if it was in the panel, goes back to the field. */
    const leave = () => {
        if (!state.open) return;
        const panel = host.panel();
        const inside = panel?.contains(panel.ownerDocument.activeElement) ?? false;
        api.close();
        // After the calendar has drawn: a day of another month takes the focus back as it goes.
        if (inside) host.later(() => host.field()?.focus());
    };

    const api = {
        state,
        attach() {
            live = true;
            stopOutside = listenOutside(host.root, () => api.close());
            host.render();
        },
        destroy() {
            stopOutside?.();
            stopOutside = null;
        },
        /** The app's value, changed. */
        setValue(next: DatePickerValue) {
            state.value = copy(next);
            sent = json(next);
            split(next);
            host.render();
        },
        toggle() {
            state.open = !state.open;
            host.render();
        },
        close() {
            if (!state.open) return;
            state.open = false;
            host.render();
        },
        /** Escape, anywhere in the picker (the plain words field keeps it while it holds text). */
        escape: leave,
        /** Enter opens and shuts, as a click does; ArrowDown opens. */
        fieldKey(event: { key: string; preventDefault(): void }) {
            if (event.key !== 'Enter' && event.key !== 'ArrowDown') return;
            event.preventDefault();
            if (event.key === 'Enter' || !state.open) api.toggle();
        },
        /** The calendar's value, without `time`: its x-model. */
        hold(next: CalendarValue) {
            state.value = copy(next);
            tell();
            host.render();
        },
        /** `date-selected`: with `time`, the day of the value; otherwise one day picked shuts the panel. */
        picked(next: CalendarValue) {
            const { time, range, multiple, natural } = settings();
            if (!time) {
                if (!range && !multiple) leave();
                return;
            }
            if (!next) {
                state.value = '';
                split('');
            } else compose(next as string, state.time || startTime());
            // Words may give a time right after their day: the app is sent both at once.
            if (!natural) tell();
            else if (!queued) {
                queued = true;
                queueMicrotask(tell);
            }
            host.render();
        },
        /** `time-selected`: a time of the columns, or the words'. */
        timed(time: string) {
            compose(state.date || startDate(), time);
            if (!queued) tell();
            host.render();
        },
        /** A bound that carries a time also bounds the hours of its own day. */
        timeBounds(): TimeBounds {
            const min = dateTimeParts(settings().minDate);
            const max = dateTimeParts(settings().maxDate);

            return { min: min.time && min.date === state.date ? min.time : null, max: max.time && max.date === state.date ? max.time : null };
        },
        /** What the field says. */
        display(): string {
            const { range, multiple, time, locale } = settings();
            const held = state.value;
            if (!held) return '';
            if (range) {
                if (typeof held !== 'object' || Array.isArray(held)) return '';
                const [start, end] = [dateLabel(held.start, locale), dateLabel(held.end, locale)];

                return start && end ? start + ' - ' + end : start;
            }
            if (multiple) return Array.isArray(held) ? held.map((date) => dateLabel(date, locale)).join(', ') : '';
            if (time) return state.date ? dateTimeLabel(state.date, state.time, locale, live ? resolveHourCycle(locale, settings().cycle) : 24) : '';

            return dateLabel(held, locale);
        },
    };

    split(state.value);

    return api;
}

export type DatePickerEngine = ReturnType<typeof createDatePicker>;
