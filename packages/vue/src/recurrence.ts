import { computed, defineComponent, h, mergeProps, onBeforeUnmount, onMounted, ref, useId, watch, type PropType, type StyleValue, type VNodeChild } from 'vue';
import { createRecurrence, recurrenceIds, recurrenceSettings } from '../../shared/src/recurrence';
import { cx } from '../../shared/src/utils';
import { DatePicker } from './date-picker';
import { useNeuraKit } from './provider';
import { TimePicker } from './time-picker';

/** What x-show writes. */
const shown = (on: boolean) => (on ? undefined : { display: 'none' });

/** A button that says whether it is pressed; `selected`, the classes it then takes. */
const press = (className: string, pressed: boolean, onClick: () => void, children: VNodeChild, more: { selected?: string; label?: string; key?: string | number } = {}) =>
    h('button', { key: more.key, type: 'button', class: cx(className, pressed && more.selected), 'aria-label': more.label, 'aria-pressed': pressed, onClick }, [children]);

const stepper = (className: string, words: { fewer: string; more: string }, value: number | string, least: boolean, step: (delta: number) => void) =>
    h('div', { class: className }, [
        h('button', { type: 'button', 'aria-label': words.fewer, onClick: () => step(-1), disabled: least }, '−'),
        h('span', { 'aria-live': 'polite' }, String(value)),
        h('button', { type: 'button', 'aria-label': words.more, onClick: () => step(1) }, '+'),
    ]);

const menu = (className: string, label: string, value: number | undefined, onPick: (value: number) => void, options: Array<[number, string]>) =>
    h(
        'select',
        { class: className, 'aria-label': label, value, onChange: (event: Event) => onPick(Number((event.target as HTMLSelectElement).value)) },
        options.map(([option, text]) => h('option', { key: option, value: option }, text)),
    );

const DAYS = Array.from({ length: 31 }, (_, index) => [index + 1, String(index + 1)] as [number, string]);

/**
 * <neura::recurrence> in Vue, drawn as its Blade view draws it and run as its Alpine script runs
 * it (shared/src/recurrence.ts): a repetition, daily to yearly, with its days, its time and its
 * end, set with buttons and menus or written in plain words, its sentence and its next dates
 * beside it. The value is one RRULE string without DTSTART ("FREQ=WEEKLY;BYDAY=MO,TH;BYHOUR=9;
 * BYMINUTE=0"), '' for none with `optional`; `v-model` gives it and hears each change, the
 * default rule an empty value takes included. The dates and sentences are drawn once mounted, in
 * the browser's own day and words, as Alpine draws them.
 */
export const Recurrence = defineComponent({
    name: 'NeuraRecurrence',
    inheritAttrs: false,
    props: {
        /** An RRULE, with or without its `RRULE:` prefix (v-model). */
        modelValue: { type: String as PropType<string | null>, default: undefined },
        /** The value to start with, without v-model. */
        defaultValue: { type: String as PropType<string | null>, default: undefined },
        /** The hidden input's name (none: no input). */
        name: { type: String as PropType<string | null>, default: undefined },
        /** The day the series starts on: YYYY-MM-DD; today without it. */
        start: { type: String as PropType<string | null>, default: undefined },
        /** Those offered, among 'daily', 'weekly', 'monthly' and 'yearly' (all of them). */
        frequencies: { type: Array as PropType<string[] | null>, default: undefined },
        /** The field that takes a repetition in plain words. */
        natural: { type: Boolean as PropType<boolean | null>, default: undefined },
        /** The ready-made sentences under it: false for none, or your own. */
        suggestions: { type: [Boolean, Array] as PropType<false | string[] | null>, default: undefined },
        /** The time of day. */
        time: { type: Boolean as PropType<boolean | null>, default: true },
        /** The end: never, on a date, after a number of times. */
        ends: { type: Boolean as PropType<boolean | null>, default: true },
        /** Adds "None": an empty value then means no repetition. */
        optional: { type: Boolean as PropType<boolean | null>, default: false },
        /** How many next dates are listed: 0 to 20. */
        preview: { type: [Number, String] as PropType<number | string | null>, default: undefined },
        /** The rule in one sentence. */
        summary: { type: Boolean as PropType<boolean | null>, default: true },
        /** The RRULE, as sent. */
        showRule: { type: Boolean as PropType<boolean | null>, default: false },
        /** The longest "every n". */
        maxInterval: { type: [Number, String] as PropType<number | string | null>, default: undefined },
        /** 12 or 24, for the time picker; the locale's without it. */
        hourCycle: { type: [Number, String] as PropType<number | string | null>, default: undefined },
        /** The words' and dates' language; the provider's without it. */
        locale: { type: String as PropType<string | null>, default: undefined },
        disabled: { type: Boolean as PropType<boolean | null>, default: false },
        size: { type: String as PropType<string | null>, default: undefined },
        rounded: { type: String as PropType<string | null>, default: undefined },
        /** What a validation error on `name` gives in Blade. */
        invalid: { type: Boolean, default: false },
    },
    emits: {
        /** The rule, each time the editor changes it. */
        'update:modelValue': (_value: string) => true,
    },
    setup(props, { attrs, emit }) {
        const kit = useNeuraKit();
        const version = ref(0);
        const ready = ref(false);
        const ids = recurrenceIds(useId() ?? '');
        const settings = computed(() => {
            const { modelValue: _model, defaultValue: _default, ...rest } = props;

            return recurrenceSettings(rest, kit.value.config, kit.value.t, kit.value.locale);
        });
        let alive = false;
        const engine = createRecurrence(
            {
                render: () => alive && version.value++,
                changed: (value) => emit('update:modelValue', value),
            },
            () => settings.value,
            props.modelValue !== undefined ? props.modelValue : (props.defaultValue ?? ''),
        );

        onMounted(() => {
            alive = true;
            engine.attach();
            ready.value = true;
        });
        onBeforeUnmount(() => (alive = false));

        // The app's value, when it changes; another start, over which the rule is read again.
        watch(
            () => settings.value.start,
            () => engine.restart(),
        );
        watch(
            () => props.modelValue,
            (value) => value !== undefined && engine.setValue(value),
        );

        return () => {
            void version.value;
            const look = settings.value;
            const { words, classes } = look;
            const view = engine.view();
            const { rule, active } = view;
            const on = ready.value;
            /** Its text once mounted: the server's day and words may not be the browser's. */
            const said = (text: string) => (on ? text : '');
            const pick = (chosen: number) => (on ? chosen : undefined);
            const row = (more: Record<string, unknown>, children: VNodeChild[]) => h('div', { class: 'nk-recurrence-row', ...more }, children);
            const label = (text: string, id?: string) => h('span', { class: 'nk-recurrence-label', id }, text);
            const inline = (children: VNodeChild[], idle?: boolean) => h('div', { class: 'nk-recurrence-inline', 'data-idle': idle ? 'true' : undefined }, children);
            const pill = (pressed: boolean, onClick: () => void, text: string) => press(classes.pill, on && pressed, onClick, text, { selected: classes.selected });

            const natural = () =>
                h('div', { class: 'nk-recurrence-natural' }, [
                    h('label', { class: classes.search }, [
                        h(
                            'svg',
                            { class: 'nk-recurrence-search-icon', viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.6', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' },
                            [h('path', { d: 'M13.5 6.5A5.5 5.5 0 1 0 12 11M13.5 3v3.5H10' })],
                        ),
                        h('span', { class: 'sr-only' }, words.naturalLabel),
                        h('input', {
                            type: 'text',
                            autocomplete: 'off',
                            spellcheck: 'false',
                            value: engine.state.text,
                            onInput: (event: Event) => engine.write((event.target as HTMLInputElement).value),
                            onKeydown: (event: KeyboardEvent) => {
                                if (event.key === 'Enter') {
                                    event.preventDefault();
                                    engine.applyWords();
                                } else if (event.key === 'Escape') {
                                    event.stopPropagation();
                                    engine.write('');
                                }
                            },
                            placeholder: words.naturalPlaceholder,
                            'aria-describedby': ids.hint,
                        }),
                    ]),
                    h('div', { class: 'nk-recurrence-hint', id: ids.hint, 'aria-live': 'polite' }, [
                        look.suggestions.length > 0
                            ? h(
                                  'div',
                                  { class: 'nk-recurrence-suggestions', style: shown(!view.typed) },
                                  look.suggestions.map((suggestion, index) => h('button', { key: index, type: 'button', class: classes.chip, onClick: () => engine.suggest(suggestion) }, suggestion)),
                              )
                            : null,
                        h('div', { class: 'nk-recurrence-understood', style: shown(view.typed && view.understood) }, [
                            h('button', { type: 'button', class: classes.apply, onClick: engine.applyWords }, words.apply),
                            h('span', view.words),
                        ]),
                        h('p', { class: 'nk-recurrence-unknown', style: shown(view.typed && !view.understood) }, words.unknown),
                    ]),
                ]);

            const weekly = () =>
                row({ style: shown(rule.freq === 'weekly') }, [
                    label(words.days, ids.days),
                    h(
                        'div',
                        { class: 'nk-recurrence-days', role: 'group', 'aria-labelledby': ids.days },
                        look.weekdays.map(({ day, long, short }) => press(classes.day, on && rule.days.includes(day), () => engine.toggleDay(day), short, { selected: classes.selected, label: long, key: day })),
                    ),
                ]);

            const monthly = () =>
                row({ style: shown(rule.freq === 'monthly') }, [
                    label(words.monthDay),
                    h('div', { class: 'nk-recurrence-options' }, [
                        inline([
                            pill(rule.monthMode === 'day', () => engine.setMonthMode('day'), words.onThe),
                            menu(classes.select, words.monthDay, pick(rule.monthDay), engine.setMonthDay, [...DAYS, [-1, words.lastDay]]),
                        ]),
                        inline([
                            pill(rule.monthMode === 'nth', () => engine.setMonthMode('nth'), words.onThe),
                            menu(classes.select, words.rank, pick(rule.nth), engine.setNth, words.ranks),
                            menu(classes.select, words.weekday, pick(rule.nthDay), engine.setNthDay, look.weekdays.map(({ day, long }) => [day, long])),
                        ]),
                    ]),
                ]);

            const yearly = () =>
                row({ style: shown(rule.freq === 'yearly') }, [
                    label(words.date),
                    inline([
                        menu(classes.select, words.day, pick(rule.yearDay), engine.setYearDay, DAYS),
                        menu(classes.select, words.month, pick(rule.month), engine.setMonth, look.months.map((month, index) => [index + 1, month])),
                    ]),
                ]);

            const time = () =>
                row({}, [
                    label(words.time),
                    h('div', { class: 'nk-recurrence-picker' }, [
                        h(TimePicker, {
                            modelValue: rule.time,
                            'onUpdate:modelValue': (next: unknown) => engine.setTime(next as string | null),
                            locale: look.locale,
                            hourCycle: look.hourCycle,
                            size: look.picker.size as never,
                            rounded: look.picker.rounded as never,
                        }),
                    ]),
                ]);

            const ends = () =>
                row({}, [
                    label(words.ends, ids.ends),
                    h('div', { class: 'nk-recurrence-options', role: 'group', 'aria-labelledby': ids.ends }, [
                        inline([pill(rule.end === 'never', () => engine.setEnd('never'), words.never)]),
                        inline(
                            [
                                pill(rule.end === 'until', () => engine.setEnd('until'), words.on),
                                // The end date held, picked again: no change to the picker, but it chooses the end all the same.
                                h('div', { class: 'nk-recurrence-picker nk-recurrence-until', 'onDate-selected': (event: CustomEvent<{ date: string }>) => engine.setUntil(event.detail.date) }, [
                                    h(DatePicker, {
                                        modelValue: rule.until,
                                        'onUpdate:modelValue': (next: unknown) => engine.setUntil(next as string | null),
                                        locale: look.locale,
                                        firstDayOfWeek: look.weekStart,
                                        minDate: engine.startDate(),
                                        placeholder: words.untilPlaceholder,
                                    }),
                                ]),
                            ],
                            on && rule.end !== 'until',
                        ),
                        inline(
                            [
                                pill(rule.end === 'count', () => engine.setEnd('count'), words.after),
                                stepper(classes.stepper, words, pick(rule.count) ?? '', on && rule.count <= 1, engine.stepCount),
                                h('span', { class: 'nk-recurrence-muted' }, words.times),
                            ],
                            on && rule.end !== 'count',
                        ),
                    ]),
                ]);

            const aside = () =>
                h('div', { class: 'nk-recurrence-aside' }, [
                    look.summary
                        ? h('div', { class: 'nk-recurrence-block' }, [
                              h('span', { class: 'nk-recurrence-caption' }, words.summary),
                              h('p', { class: 'nk-recurrence-summary', 'aria-live': 'polite' }, said(view.summary)),
                          ])
                        : null,
                    look.preview > 0
                        ? h('div', { class: 'nk-recurrence-block', style: shown(active) }, [
                              h('span', { class: 'nk-recurrence-caption' }, words.next),
                              h(
                                  'ol',
                                  { class: 'nk-recurrence-dates' },
                                  (on ? view.upcoming : []).map((item) =>
                                      h('li', { key: item.key }, [
                                          h('span', { class: 'nk-recurrence-weekday' }, item.weekday),
                                          h('span', { class: 'nk-recurrence-date' }, item.date),
                                          h('span', { class: 'nk-recurrence-time' }, item.time),
                                      ]),
                                  ),
                              ),
                              h('p', { class: 'nk-recurrence-muted', style: shown(on && view.upcoming.length === 0) }, words.noDates),
                          ])
                        : null,
                    look.showRule
                        ? h('div', { class: 'nk-recurrence-block', style: shown(active) }, [h('span', { class: 'nk-recurrence-caption' }, words.rule), h('code', { class: 'nk-recurrence-code' }, said(view.rrule))])
                        : null,
                ]);

            return h(
                'div',
                mergeProps({ class: classes.root, style: { '--nk-recurrence-radius': look.radius } as StyleValue }, attrs, {
                    'data-slot': 'recurrence',
                    'data-disabled': look.disabled ? '' : undefined,
                    'data-invalid': look.invalid ? '' : undefined,
                }),
                [
                    h('div', { class: classes.body, inert: look.disabled ? true : undefined }, [
                        h('div', { class: 'nk-recurrence-editor' }, [
                            look.natural ? natural() : null,
                            row({}, [
                                label(words.repeat, ids.repeat),
                                h('div', { class: classes.segmented, role: 'group', 'aria-labelledby': ids.repeat }, [
                                    look.optional ? press(classes.control, on && !active, engine.setNone, words.none, { key: 'none' }) : null,
                                    ...look.frequencies.map((frequency) =>
                                        press(classes.control, on && active && rule.freq === frequency, () => engine.setFrequency(frequency), words.frequencies[frequency], { key: frequency }),
                                    ),
                                ]),
                            ]),
                            h('div', { class: 'nk-recurrence-rows', style: shown(active) }, [
                                row({}, [
                                    label(said(view.every)),
                                    inline([
                                        stepper(classes.stepper, words, pick(rule.interval) ?? '', on && rule.interval <= 1, engine.stepInterval),
                                        h('span', { class: 'nk-recurrence-muted' }, said(view.unit)),
                                    ]),
                                ]),
                                look.frequencies.includes('weekly') ? weekly() : null,
                                look.frequencies.includes('monthly') ? monthly() : null,
                                look.frequencies.includes('yearly') ? yearly() : null,
                                look.time ? time() : null,
                                look.ends ? ends() : null,
                            ]),
                        ]),
                        look.hasAside ? aside() : null,
                        look.name !== null ? h('input', { type: 'hidden', name: look.name, value: engine.state.value ?? '' }) : null,
                    ]),
                ],
            );
        };
    },
});
