import { computed, defineComponent, h, mergeProps, onBeforeUnmount, onMounted, onUpdated, ref, watch, type PropType, type VNodeChild } from 'vue';
import {
    CALENDAR_ACTIONS_CLASS,
    CALENDAR_ASIDE_CLASS,
    CALENDAR_BODY_CLASS,
    CALENDAR_CAPTION_CLASS,
    CALENDAR_DAY_LABEL_CLASS,
    CALENDAR_DOT_CLASS,
    CALENDAR_FOOTER_CLASS,
    CALENDAR_MENUS_CLASS,
    CALENDAR_MENU_CLASS,
    CALENDAR_MENU_ICON_CLASS,
    CALENDAR_MENU_TEXT_CLASS,
    CALENDAR_MONTHS_CLASS,
    CALENDAR_MONTH_CLASS,
    CALENDAR_NATURAL_APPLY_CLASS,
    CALENDAR_NATURAL_FIELD_CLASS,
    CALENDAR_PRESETS_CLASS,
    CALENDAR_PRESET_CLASS,
    CALENDAR_SELECT_CLASS,
    CALENDAR_SKELETON_PRESETS_CLASS,
    CALENDAR_SPARK_PATH,
    CALENDAR_TICK_PATH,
    CALENDAR_WEEK_CLASS,
    calendarSettings,
    createCalendar,
    type CalendarDay,
    type CalendarEngine,
    type CalendarGrid,
    type CalendarPreset,
    type CalendarSettings,
    type CalendarValue,
} from '../../shared/src/calendar';
import { cx } from '../../shared/src/utils';
import { Button } from './button';
import { ChevronDownMicroIcon, ChevronMiniIcon } from './icons';
import { useNeuraKit } from './provider';

const json = (value: unknown) => JSON.stringify(value);
const HIDDEN = { display: 'none' };
const times = <T>(count: number, draw: (index: number) => T): T[] => Array.from({ length: count }, (_, index) => draw(index));

/** The month and the year: what is shown, under a menu that takes the click. */
function menus(engine: CalendarEngine, settings: CalendarSettings) {
    const names = engine.monthNames();
    const { month, year } = engine.state;
    const menu = (label: string, shown: string | number, value: number, choose: (value: number) => void, options: VNodeChild[]) =>
        h('div', { class: CALENDAR_MENU_CLASS }, [
            h('div', { class: CALENDAR_MENU_TEXT_CLASS }, [h('span', String(shown)), h(ChevronDownMicroIcon, { class: CALENDAR_MENU_ICON_CLASS, 'data-slot': 'icon' })]),
            h(
                'select',
                { class: CALENDAR_SELECT_CLASS, 'aria-label': label, value, onChange: (event: Event) => choose(Number((event.target as HTMLSelectElement).value)), disabled: settings.disabled },
                options,
            ),
        ]);

    return h('div', { class: CALENDAR_MENUS_CLASS }, [
        menu(settings.words.month, names[month], month, engine.chooseMonth, names.map((name, index) => h('option', { key: index, value: index, disabled: engine.monthDisabled(index) }, name))),
        menu(settings.words.year, year, year, engine.chooseYear, engine.years().map((option) => h('option', { key: option, value: option }, String(option)))),
    ]);
}

/** The weeks, over the tint that follows the pointer and the disc the engine copies for each pick, last in here. */
function daysOf(engine: CalendarEngine, settings: CalendarSettings, grid: CalendarGrid, focusable: string | null) {
    const cell = (day: CalendarDay, index: number) =>
        h('div', { key: day.dateStr, class: engine.cellClass(day, index), role: 'gridcell', 'aria-selected': day.isSelected && day.inMonth ? 'true' : 'false' }, [
            h(
                'button',
                {
                    type: 'button',
                    class: engine.dayClass(day),
                    disabled: settings.disabled || day.isDisabled,
                    tabindex: day.dateStr === focusable && day.inMonth ? 0 : -1,
                    'data-date': day.dateStr,
                    'data-outside': day.inMonth ? undefined : '',
                    'aria-label': day.label,
                    'aria-current': day.isToday ? 'date' : undefined,
                    onClick: () => engine.select(day),
                    onMouseenter: () => engine.hover(day),
                },
                [
                    h('span', String(day.date)),
                    settings.dayLabels ? h('span', { class: CALENDAR_DAY_LABEL_CLASS }, String(settings.dayLabels[day.dateStr] ?? '')) : null,
                    settings.events
                        ? h('span', {
                              class: cx(CALENDAR_DOT_CLASS, day.isSelected && day.inMonth ? 'bg-current' : 'bg-primary-600 dark:bg-primary-400'),
                              style: engine.hasEvents(day.dateStr) && day.inMonth ? undefined : HIDDEN,
                          })
                        : null,
                ],
            ),
        ]);

    return h(
        'div',
        {
            class: 'nk-cal-days',
            onPointermove: (event: PointerEvent) => engine.pointerMove(event, event.currentTarget as HTMLElement),
            onPointerleave: (event: PointerEvent) => engine.pointerLeave(event.currentTarget as HTMLElement),
            onPointerdown: (event: PointerEvent) => engine.pointerDown(event, event.currentTarget as HTMLElement),
            onFocusin: (event: FocusEvent) => engine.focusIn(event, event.currentTarget as HTMLElement),
        },
        [
            h('span', { class: 'nk-cal-highlight', 'data-cal-highlight': '', 'aria-hidden': 'true' }),
            h('span', { class: settings.disc, 'data-cal-proto': '', 'aria-hidden': 'true' }),
            ...grid.weeks.map((week, index) => h('div', { key: index, class: CALENDAR_WEEK_CLASS, role: 'row' }, week.map(cell))),
        ],
    );
}

/** Each month its own element, by its year and month: its discs live and move with it. */
function monthsOf(engine: CalendarEngine, settings: CalendarSettings) {
    const focusable = engine.focusable();
    const weekDays = engine.weekDays();

    return engine.grids().map((grid) =>
        h('div', { key: grid.key, class: CALENDAR_MONTH_CLASS }, [
            settings.dropdown ? menus(engine, settings) : h('div', { class: CALENDAR_CAPTION_CLASS, 'aria-live': 'polite' }, grid.label),
            h('div', { role: 'grid', 'aria-label': grid.label }, [
                h('div', { class: 'flex', role: 'row' }, weekDays.map((weekDay, index) => h('div', { key: index, class: settings.weekDay, role: 'columnheader' }, weekDay))),
                daysOf(engine, settings, grid, focusable),
            ]),
        ]),
    );
}

/** A date typed in plain words: what was understood is outlined in the months, Enter applies it. */
function naturalField(engine: CalendarEngine, settings: CalendarSettings) {
    const { state, words } = engine;
    const understood = state.result !== null && !state.blocked;
    const line = { fill: 'none', stroke: 'currentColor', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' };
    let said: VNodeChild = null;
    if (understood) {
        said = h('div', { key: 'understood', class: 'flex w-full min-w-0 items-center gap-2' }, [
            h('svg', { class: 'size-3.5 shrink-0 text-primary-600 dark:text-primary-400', viewBox: '0 0 12 12', 'stroke-width': '2', ...line }, [h('path', { d: CALENDAR_TICK_PATH })]),
            h('span', { class: 'min-w-0 flex-1 truncate font-medium text-fg' }, words.label()),
            h('button', { type: 'button', class: CALENDAR_NATURAL_APPLY_CLASS, onClick: () => words.apply() }, settings.words.apply),
        ]);
    } else if (state.result !== null) said = h('span', { key: 'unavailable', class: 'text-fg-muted' }, settings.words.unavailable);
    else if (state.text.trim()) said = h('span', { key: 'unknown', class: 'text-fg-muted' }, settings.words.unknown);

    return h('div', { class: settings.naturalBox, 'data-slot': 'calendar-natural' }, [
        h('label', { class: 'relative flex items-center' }, [
            h('span', { class: 'sr-only' }, settings.words.field),
            h('svg', { class: 'pointer-events-none absolute start-2.5 size-4 text-primary-500', viewBox: '0 0 16 16', 'stroke-width': '1.6', ...line }, [h('path', { d: CALENDAR_SPARK_PATH })]),
            h('input', {
                type: 'text',
                value: state.text,
                onInput: (event: Event) => words.write((event.target as HTMLInputElement).value),
                onKeydown: (event: KeyboardEvent) => {
                    if (event.key === 'Enter') {
                        event.preventDefault();
                        words.apply();
                    } else if (event.key === 'Escape' && state.text) {
                        event.stopPropagation();
                        words.clear();
                    }
                },
                disabled: settings.disabled,
                placeholder: settings.placeholder,
                autocomplete: 'off',
                spellcheck: 'false',
                class: cx(CALENDAR_NATURAL_FIELD_CLASS, understood ? 'border-primary-400 ring-3 ring-primary-500/15' : 'border-edge'),
            }),
        ]),
        h('div', { class: 'flex min-h-6 items-center gap-2 text-xs', 'aria-live': 'polite' }, [said]),
    ]);
}

/** The view's skeleton, shown until the months are drawn. */
function skeletonOf(settings: CalendarSettings, ready: boolean) {
    const { skeleton } = settings;
    const bone = (look: string) => h('div', { class: look });

    return h('div', { 'aria-hidden': 'true', class: 'pointer-events-none', style: ready ? HIDDEN : undefined }, [
        h('div', { class: CALENDAR_BODY_CLASS }, [
            skeleton.presets ? h('div', { class: CALENDAR_SKELETON_PRESETS_CLASS }, times(skeleton.presets, () => bone('h-8 w-full animate-pulse rounded-md bg-surface-inset'))) : null,
            h('div', { class: 'flex flex-col' }, [
                h(
                    'div',
                    { class: CALENDAR_MONTHS_CLASS },
                    times(settings.months, () =>
                        h('div', { class: CALENDAR_MONTH_CLASS }, [
                            h('div', { class: 'flex h-8 items-center justify-center gap-2 px-9' }, [
                                bone('h-5 w-20 animate-pulse rounded-md bg-surface-inset'),
                                settings.dropdown ? bone('h-5 w-12 animate-pulse rounded-md bg-surface-inset') : null,
                            ]),
                            h('div', [
                                h('div', { class: 'flex' }, times(7, () => h('div', { class: skeleton.weekDay }, [bone('h-3 w-5 animate-pulse rounded bg-surface-inset')]))),
                                ...times(6, () => h('div', { class: CALENDAR_WEEK_CLASS }, times(7, () => h('div', { class: skeleton.cell }, [bone(skeleton.day)])))),
                            ]),
                        ]),
                    ),
                ),
                settings.showToday || settings.showReset
                    ? h('div', { class: CALENDAR_ACTIONS_CLASS }, [
                          settings.showToday ? bone('h-8 flex-1 animate-pulse rounded-md bg-surface-inset') : null,
                          settings.showReset ? bone('h-8 flex-1 animate-pulse rounded-md bg-surface-inset') : null,
                      ])
                    : null,
            ]),
        ]),
    ]);
}

/**
 * <neura::calendar> in Vue, drawn as its Blade view draws it and run as its inline Alpine runs
 * it (shared/src/calendar.ts): one day, several (`multiple`) or a range (`range`) picked from
 * one to four months, with presets, menus for the month and the year, Today and Reset, and a
 * field that takes a date in plain words (`natural`). Days are local YYYY-MM-DD strings;
 * `v-model` gives the value and hears each pick that changes it. The `footer` slot sits under
 * the months and is given the `value`, its `selectedEvents` and `eventsFor`; the `aside` slot
 * sits beside them. The server draws the view's skeleton; the months come once mounted, on
 * the browser's own day and in its words, as Alpine draws them.
 */
export const Calendar = defineComponent({
    name: 'NeuraCalendar',
    inheritAttrs: false,
    props: {
        /** '2026-03-04'; { start, end } with `range`; ['2026-03-04', …] with `multiple` (v-model). */
        modelValue: { type: [String, Object, Array] as PropType<CalendarValue | null>, default: undefined },
        /** The value to start with, without v-model. */
        defaultValue: { type: [String, Object, Array] as PropType<CalendarValue | null>, default: undefined },
        /** The hidden inputs' name (false or none: no input). */
        name: { type: [String, Boolean] as PropType<string | false | null>, default: undefined },
        /** The first and last day that can be picked. */
        minDate: { type: String as PropType<string | null>, default: undefined },
        maxDate: { type: String as PropType<string | null>, default: undefined },
        disabled: { type: Boolean, default: false },
        disabledDates: { type: Array as PropType<string[]>, default: undefined },
        /** 0 (Sunday) to 6. */
        disabledDaysOfWeek: { type: Array as PropType<Array<number | string>>, default: undefined },
        locale: { type: String, default: undefined },
        /** 0 (Sunday) to 6. */
        firstDayOfWeek: { type: [Number, String] as PropType<number | string>, default: undefined },
        multiple: { type: Boolean, default: false },
        range: { type: Boolean, default: false },
        /** How many months are drawn, 1 to 4. */
        months: { type: [Number, String] as PropType<number | string>, default: undefined },
        /** 'dropdown': the month and the year picked from menus (with one month). */
        captionLayout: { type: String, default: undefined },
        showOutsideDays: { type: Boolean, default: true },
        showToday: { type: Boolean, default: false },
        showReset: { type: Boolean, default: false },
        /** The year menu's first and last. */
        fromYear: { type: [Number, String] as PropType<number | string | null>, default: undefined },
        toYear: { type: [Number, String] as PropType<number | string | null>, default: undefined },
        /** What each label picks. */
        presets: { type: Object as PropType<Record<string, CalendarPreset>>, default: undefined },
        /** A line under a day (a price), by YYYY-MM-DD. */
        dayLabels: { type: Object as PropType<Record<string, string | number>>, default: undefined },
        /** The days with a dot, by YYYY-MM-DD: their events. */
        events: { type: Object as PropType<Record<string, unknown>>, default: undefined },
        /** A field that takes a date in plain words. */
        natural: { type: Boolean as PropType<boolean | null>, default: undefined },
        naturalPlaceholder: { type: String as PropType<string | null>, default: undefined },
        /** That field takes a time too, sent as `timeSelect`. */
        naturalTime: { type: Boolean, default: false },
        /** The aside's class. */
        asideClass: { type: String, default: undefined },
    },
    emits: {
        /** A pick that changes the value. */
        'update:modelValue': (_value: CalendarValue) => true,
        /** Every pick, the same day again included: the view's `date-selected`, also sent from the root. */
        select: (_value: CalendarValue, _dates: string[]) => true,
        /** The time written in the plain words field: the view's `time-selected`, also sent from the root. */
        timeSelect: (_time: string) => true,
    },
    setup(props, { attrs, emit, slots }) {
        const kit = useNeuraKit();
        const version = ref(0);
        const ready = ref(false);
        const root = ref<HTMLElement | null>(null);
        const beside = () => Boolean(slots.aside);
        const look = computed(() => {
            const { modelValue: _model, defaultValue: _default, asideClass: _class, ...rest } = props;
            return calendarSettings(rest, kit.value.config, kit.value.t);
        });
        let alive = false;
        const send = (type: string, detail: unknown) => root.value?.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true, cancelable: true }));
        const engine = createCalendar(
            {
                root: () => root.value,
                render: () => alive && version.value++,
                selected(date, dates) {
                    send('date-selected', { date, dates });
                    emit('select', date, dates);
                },
                changed: (value) => emit('update:modelValue', value),
                timed(time) {
                    send('time-selected', { time });
                    emit('timeSelect', time);
                },
            },
            () => look.value,
            props.modelValue !== undefined ? props.modelValue : props.defaultValue,
        );

        onMounted(() => {
            alive = true;
            engine.attach();
            ready.value = true;
        });
        // What waits for the months to be drawn.
        onUpdated(() => {
            if (ready.value) engine.rendered();
        });
        onBeforeUnmount(() => {
            alive = false;
            engine.destroy();
        });

        // The app's value, when it changes: as the view's $watch, by what it holds.
        watch(
            () => json(props.modelValue),
            () => {
                if (props.modelValue !== undefined) engine.setValue(props.modelValue);
            },
        );

        const hidden = (name: string) => {
            const held = engine.state.value;
            if (Array.isArray(held)) return held.map((date) => h('input', { key: date, type: 'hidden', name: `${name}[]`, value: date }));
            if (typeof held === 'object') {
                return [h('input', { key: 'start', type: 'hidden', name: `${name}[start]`, value: held.start ?? '' }), h('input', { key: 'end', type: 'hidden', name: `${name}[end]`, value: held.end ?? '' })];
            }

            return [h('input', { key: 'value', type: 'hidden', name, value: held })];
        };

        return () => {
            void version.value;
            const aside = beside();
            const settings = aside ? calendarSettings({ ...props, aside }, kit.value.config, kit.value.t) : look.value;
            const drawn = ready.value;
            const step = (to: 'left' | 'right', label: string, go: () => void, open: () => boolean) =>
                h(Button, { variant: 'ghost', size: 'sm', icon: h(ChevronMiniIcon, { to }), 'aria-label': label, onClick: go, disabled: settings.disabled || (drawn && !open()) });

            return h('div', mergeProps({ class: settings.root }, attrs, { ref: root }), [
                ...(settings.name === null ? [] : hidden(settings.name)),
                // A grid with an aside: a stretched item has a definite height, so the aside fills
                // the months' without adding its own.
                h('div', { key: 'frame', class: settings.frame }, [
                    settings.natural ? naturalField(engine, settings) : null,
                    // The calendar's frame, before its months are drawn.
                    skeletonOf(settings, drawn),
                    h('div', { style: drawn ? undefined : HIDDEN }, [
                        h('div', { class: CALENDAR_BODY_CLASS }, [
                            settings.presets
                                ? h(
                                      'div',
                                      { class: CALENDAR_PRESETS_CLASS },
                                      drawn
                                          ? Object.entries(settings.presets).map(([label, preset]) =>
                                                h(
                                                    'button',
                                                    {
                                                        key: label,
                                                        type: 'button',
                                                        class: cx(CALENDAR_PRESET_CLASS, engine.presetActive(preset) ? 'bg-active text-fg font-medium' : 'text-fg-secondary hover:bg-hover hover:text-fg'),
                                                        disabled: settings.disabled,
                                                        onClick: () => engine.applyPreset(preset),
                                                    },
                                                    label,
                                                ),
                                            )
                                          : [],
                                  )
                                : null,
                            h('div', { class: 'flex flex-col' }, [
                                h('div', { class: CALENDAR_MONTHS_CLASS, onKeydown: engine.keydown, onMouseleave: engine.unhover }, [
                                    h('div', { key: 'previous', class: 'absolute left-0 top-0 z-10' }, [step('left', settings.words.previousMonth, engine.previousMonth, engine.canGoPrevious)]),
                                    h('div', { key: 'next', class: 'absolute right-0 top-0 z-10' }, [step('right', settings.words.nextMonth, engine.nextMonth, engine.canGoNext)]),
                                    ...(drawn ? monthsOf(engine, settings) : []),
                                ]),
                                slots.footer ? h('div', { class: CALENDAR_FOOTER_CLASS }, slots.footer({ value: engine.state.value, selectedEvents: engine.selectedEvents(), eventsFor: engine.eventsFor })) : null,
                                settings.showToday || settings.showReset
                                    ? h('div', { class: CALENDAR_ACTIONS_CLASS }, [
                                          settings.showToday ? h(Button, { variant: 'outline', size: 'sm', class: 'flex-1', onClick: engine.goToToday, disabled: settings.disabled }, () => settings.words.today) : null,
                                          settings.showReset ? h(Button, { variant: 'outline', size: 'sm', class: 'flex-1', onClick: engine.reset, disabled: settings.disabled }, () => settings.words.reset) : null,
                                      ])
                                    : null,
                            ]),
                        ]),
                    ]),
                    aside ? h('div', { class: cx(CALENDAR_ASIDE_CLASS, props.asideClass), 'data-slot': 'calendar-aside' }, slots.aside!()) : null,
                ]),
            ]);
        };
    },
});
