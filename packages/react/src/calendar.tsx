import { forwardRef, useReducer, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react';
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
    type CalendarSettings,
    type CalendarSettingsProps,
    type CalendarValue,
} from '../../shared/src/calendar';
import { cx } from '../../shared/src/utils';
import { Button } from './button';
import { ChevronDownMicroIcon, ChevronMiniIcon } from './icons';
import { useNeuraKit } from './provider';
import { mergeRefs, useIsomorphicLayoutEffect } from './utils';

export type { CalendarPreset, CalendarRange, CalendarValue } from '../../shared/src/calendar';

const HIDDEN: CSSProperties = { display: 'none' };
const json = (value: unknown) => JSON.stringify(value);
const times = (count: number) => Array.from({ length: count }, (_, index) => index);

/** What a footer is given: what the view's footer slot reads in its Alpine scope. */
export interface CalendarView {
    value: CalendarValue;
    /** The events of the day picked (a range's start, the first of several). */
    selectedEvents: unknown[];
    eventsFor: (date: string) => unknown[];
}

/**
 * <neura::calendar> in React, drawn as its Blade view draws it and run as its inline Alpine
 * runs it (shared/src/calendar.ts): one day, several (`multiple`) or a range (`range`) picked
 * from one to four months, with presets, menus for the month and the year, Today and Reset,
 * and a field that takes a date in plain words (`natural`). Days are local YYYY-MM-DD strings.
 * The server draws the view's skeleton; the months come once mounted, on the browser's own
 * day and in its words, as Alpine draws them.
 */
export interface CalendarProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'onSelect' | 'defaultValue'>, CalendarSettingsProps {
    /** '2026-03-04'; { start, end } with `range`; ['2026-03-04', …] with `multiple` (x-model or wire:model). */
    value?: CalendarValue | null;
    /** The value to start with, without `value`. */
    defaultValue?: CalendarValue | null;
    /** A pick that changes the value. */
    onChange?: (value: CalendarValue) => void;
    /** Every pick, the same day again included: the view's `date-selected`, also sent from the root. */
    onSelect?: (value: CalendarValue, dates: string[]) => void;
    /** The time written in the plain words field (`naturalTime`): the view's `time-selected`, also sent from the root. */
    onTimeSelect?: (time: string) => void;
    /** Under the months; a function is given the value and its events. */
    footer?: ReactNode | ((calendar: CalendarView) => ReactNode);
    /** Beside the months, below them on a narrow screen. */
    aside?: ReactNode;
    asideClassName?: string;
}

export const Calendar = forwardRef<HTMLDivElement, CalendarProps>(function Calendar(
    {
        value, defaultValue, onChange, onSelect, onTimeSelect, footer, aside, asideClassName, className,
        name, minDate, maxDate, disabled, disabledDates, disabledDaysOfWeek, locale, firstDayOfWeek, multiple, range, months, captionLayout,
        showOutsideDays, showToday, showReset, fromYear, toYear, presets, dayLabels, events, natural, naturalPlaceholder, naturalTime,
        ...rest
    },
    ref,
) {
    const { config, t } = useNeuraKit();
    const redraw = useReducer((n: number) => n + 1, 0)[1];
    const beside = aside !== undefined && aside !== null;
    const settings = calendarSettings(
        {
            name, minDate, maxDate, disabled, disabledDates, disabledDaysOfWeek, locale, firstDayOfWeek, multiple, range, months, captionLayout,
            showOutsideDays, showToday, showReset, fromYear, toYear, presets, dayLabels, events, natural, naturalPlaceholder, naturalTime, aside: beside,
        },
        config,
        t,
    );
    const now = useRef(settings);
    now.current = settings;
    const handlers = useRef({ onChange, onSelect, onTimeSelect });
    handlers.current = { onChange, onSelect, onTimeSelect };
    const live = useRef(false);
    const [ready, setReady] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    const [engine] = useState<CalendarEngine>(() => {
        const send = (type: string, detail: unknown) => root.current?.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true, cancelable: true }));

        return createCalendar(
            {
                root: () => root.current,
                render: () => live.current && redraw(),
                selected(date, dates) {
                    send('date-selected', { date, dates });
                    handlers.current.onSelect?.(date, dates);
                },
                changed: (next) => handlers.current.onChange?.(next),
                timed(time) {
                    send('time-selected', { time });
                    handlers.current.onTimeSelect?.(time);
                },
            },
            () => now.current,
            value !== undefined ? value : defaultValue,
        );
    });

    useIsomorphicLayoutEffect(() => {
        live.current = true;
        engine.attach();
        setReady(true);

        return () => {
            live.current = false;
            engine.destroy();
        };
    }, []);

    // What waits for the months to be drawn. Not before they are: `ready` draws them.
    // Before the app's value below, whose months are drawn by the render it asks for.
    useIsomorphicLayoutEffect(() => {
        if (ready) engine.rendered();
    });

    // The app's value, when it changes: compared by what it holds, so a literal written in the
    // render is not a change.
    const given = useRef(json(value));
    useIsomorphicLayoutEffect(() => {
        const next = json(value);
        if (given.current === next) return;
        given.current = next;
        if (value !== undefined) engine.setValue(value);
    }, [value]);

    const held = engine.state.value;

    return (
        <div {...rest} ref={mergeRefs(ref, root)} className={cx(settings.root, className)}>
            {settings.name === null ? null : Array.isArray(held) ? (
                held.map((date) => <input key={date} type="hidden" name={`${settings.name}[]`} value={date} />)
            ) : typeof held === 'object' ? (
                <>
                    <input type="hidden" name={`${settings.name}[start]`} value={held.start ?? ''} />
                    <input type="hidden" name={`${settings.name}[end]`} value={held.end ?? ''} />
                </>
            ) : (
                <input type="hidden" name={settings.name} value={held} />
            )}

            {/* A grid with an aside: a stretched item has a definite height, so the aside fills the months' without adding its own */}
            <div className={settings.frame}>
                {settings.natural ? <NaturalField engine={engine} settings={settings} /> : null}

                {/* The calendar's frame, before its months are drawn */}
                <Skeleton settings={settings} ready={ready} />

                <div style={ready ? undefined : HIDDEN}>
                    <div className={CALENDAR_BODY_CLASS}>
                        {settings.presets ? (
                            <div className={CALENDAR_PRESETS_CLASS}>
                                {ready
                                    ? Object.entries(settings.presets).map(([label, preset]) => (
                                          <button
                                              key={label}
                                              type="button"
                                              className={cx(CALENDAR_PRESET_CLASS, engine.presetActive(preset) ? 'bg-active text-fg font-medium' : 'text-fg-secondary hover:bg-hover hover:text-fg')}
                                              disabled={settings.disabled}
                                              onClick={() => engine.applyPreset(preset)}
                                          >
                                              {label}
                                          </button>
                                      ))
                                    : null}
                            </div>
                        ) : null}

                        <div className="flex flex-col">
                            <div className={CALENDAR_MONTHS_CLASS} onKeyDown={(event) => engine.keydown(event.nativeEvent)} onMouseLeave={() => engine.unhover()}>
                                <div className="absolute left-0 top-0 z-10">
                                    <Button variant="ghost" size="sm" icon={<ChevronMiniIcon to="left" />} aria-label={settings.words.previousMonth} onClick={() => engine.previousMonth()} disabled={settings.disabled || (ready && !engine.canGoPrevious())} />
                                </div>
                                <div className="absolute right-0 top-0 z-10">
                                    <Button variant="ghost" size="sm" icon={<ChevronMiniIcon to="right" />} aria-label={settings.words.nextMonth} onClick={() => engine.nextMonth()} disabled={settings.disabled || (ready && !engine.canGoNext())} />
                                </div>

                                {ready ? <Months engine={engine} settings={settings} /> : null}
                            </div>

                            {footer !== undefined && footer !== null ? (
                                <div className={CALENDAR_FOOTER_CLASS}>
                                    {typeof footer === 'function' ? footer({ value: held, selectedEvents: engine.selectedEvents(), eventsFor: engine.eventsFor }) : footer}
                                </div>
                            ) : null}

                            {settings.showToday || settings.showReset ? (
                                <div className={CALENDAR_ACTIONS_CLASS}>
                                    {settings.showToday ? (
                                        <Button variant="outline" size="sm" className="flex-1" onClick={() => engine.goToToday()} disabled={settings.disabled}>
                                            {settings.words.today}
                                        </Button>
                                    ) : null}
                                    {settings.showReset ? (
                                        <Button variant="outline" size="sm" className="flex-1" onClick={() => engine.reset()} disabled={settings.disabled}>
                                            {settings.words.reset}
                                        </Button>
                                    ) : null}
                                </div>
                            ) : null}
                        </div>
                    </div>
                </div>

                {beside ? (
                    <div className={cx(CALENDAR_ASIDE_CLASS, asideClassName)} data-slot="calendar-aside">
                        {aside}
                    </div>
                ) : null}
            </div>
        </div>
    );
});

interface PartProps {
    engine: CalendarEngine;
    settings: CalendarSettings;
}

/** Each month its own element, by its year and month: its discs live and move with it. */
function Months({ engine, settings }: PartProps) {
    const focusable = engine.focusable();
    const weekDays = engine.weekDays();

    return (
        <>
            {engine.grids().map((grid) => (
                <div key={grid.key} className={CALENDAR_MONTH_CLASS}>
                    {settings.dropdown ? (
                        <Menus engine={engine} settings={settings} />
                    ) : (
                        <div className={CALENDAR_CAPTION_CLASS} aria-live="polite">
                            {grid.label}
                        </div>
                    )}

                    <div role="grid" aria-label={grid.label}>
                        <div className="flex" role="row">
                            {weekDays.map((weekDay, index) => (
                                <div key={index} className={settings.weekDay} role="columnheader">
                                    {weekDay}
                                </div>
                            ))}
                        </div>

                        <Days engine={engine} settings={settings} grid={grid} focusable={focusable} />
                    </div>
                </div>
            ))}
        </>
    );
}

/** The month and the year: what is shown, under a menu that takes the click. */
function Menus({ engine, settings }: PartProps) {
    const names = engine.monthNames();

    return (
        <div className={CALENDAR_MENUS_CLASS}>
            <div className={CALENDAR_MENU_CLASS}>
                <div className={CALENDAR_MENU_TEXT_CLASS}>
                    <span>{names[engine.state.month]}</span>
                    <ChevronDownMicroIcon className={CALENDAR_MENU_ICON_CLASS} data-slot="icon" />
                </div>
                <select className={CALENDAR_SELECT_CLASS} aria-label={settings.words.month} value={engine.state.month} onChange={(event) => engine.chooseMonth(Number(event.target.value))} disabled={settings.disabled}>
                    {names.map((name, month) => (
                        <option key={month} value={month} disabled={engine.monthDisabled(month)}>
                            {name}
                        </option>
                    ))}
                </select>
            </div>

            <div className={CALENDAR_MENU_CLASS}>
                <div className={CALENDAR_MENU_TEXT_CLASS}>
                    <span>{engine.state.year}</span>
                    <ChevronDownMicroIcon className={CALENDAR_MENU_ICON_CLASS} data-slot="icon" />
                </div>
                <select className={CALENDAR_SELECT_CLASS} aria-label={settings.words.year} value={engine.state.year} onChange={(event) => engine.chooseYear(Number(event.target.value))} disabled={settings.disabled}>
                    {engine.years().map((year) => (
                        <option key={year} value={year}>
                            {year}
                        </option>
                    ))}
                </select>
            </div>
        </div>
    );
}

/** The weeks, over the tint that follows the pointer and the disc the engine copies for each pick, last in here. */
function Days({ engine, settings, grid, focusable }: PartProps & { grid: CalendarGrid; focusable: string | null }) {
    const cell = (day: CalendarDay, index: number) => (
        <div key={day.dateStr} className={engine.cellClass(day, index)} role="gridcell" aria-selected={day.isSelected && day.inMonth ? 'true' : 'false'}>
            <button
                type="button"
                className={engine.dayClass(day)}
                disabled={settings.disabled || day.isDisabled}
                tabIndex={day.dateStr === focusable && day.inMonth ? 0 : -1}
                data-date={day.dateStr}
                data-outside={day.inMonth ? undefined : ''}
                aria-label={day.label}
                aria-current={day.isToday ? 'date' : undefined}
                onClick={() => engine.select(day)}
                onMouseEnter={() => engine.hover(day)}
            >
                <span>{day.date}</span>
                {settings.dayLabels ? <span className={CALENDAR_DAY_LABEL_CLASS}>{settings.dayLabels[day.dateStr] ?? ''}</span> : null}
                {settings.events ? (
                    <span
                        className={cx(CALENDAR_DOT_CLASS, day.isSelected && day.inMonth ? 'bg-current' : 'bg-primary-600 dark:bg-primary-400')}
                        style={engine.hasEvents(day.dateStr) && day.inMonth ? undefined : HIDDEN}
                    />
                ) : null}
            </button>
        </div>
    );

    return (
        <div
            className="nk-cal-days"
            onPointerMove={(event) => engine.pointerMove(event.nativeEvent, event.currentTarget)}
            onPointerLeave={(event) => engine.pointerLeave(event.currentTarget)}
            onPointerDown={(event) => engine.pointerDown(event.nativeEvent, event.currentTarget)}
            onFocus={(event) => engine.focusIn(event.nativeEvent, event.currentTarget)}
        >
            <span className="nk-cal-highlight" data-cal-highlight="" aria-hidden="true" />
            <span className={settings.disc} data-cal-proto="" aria-hidden="true" />
            {grid.weeks.map((week, index) => (
                <div key={index} className={CALENDAR_WEEK_CLASS} role="row">
                    {week.map(cell)}
                </div>
            ))}
        </div>
    );
}

/** A date typed in plain words: what was understood is outlined in the months, Enter applies it. */
function NaturalField({ engine, settings }: PartProps) {
    const { state, words } = engine;
    const understood = state.result !== null && !state.blocked;

    return (
        <div className={settings.naturalBox} data-slot="calendar-natural">
            <label className="relative flex items-center">
                <span className="sr-only">{settings.words.field}</span>
                <svg className="pointer-events-none absolute start-2.5 size-4 text-primary-500" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d={CALENDAR_SPARK_PATH} />
                </svg>
                <input
                    type="text"
                    value={state.text}
                    onChange={(event) => words.write(event.target.value)}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                            event.preventDefault();
                            words.apply();
                        } else if (event.key === 'Escape' && state.text) {
                            event.stopPropagation();
                            words.clear();
                        }
                    }}
                    disabled={settings.disabled}
                    placeholder={settings.placeholder}
                    autoComplete="off"
                    spellCheck={false}
                    className={cx(CALENDAR_NATURAL_FIELD_CLASS, understood ? 'border-primary-400 ring-3 ring-primary-500/15' : 'border-edge')}
                />
            </label>

            <div className="flex min-h-6 items-center gap-2 text-xs" aria-live="polite">
                {understood ? (
                    <div className="flex w-full min-w-0 items-center gap-2">
                        <svg className="size-3.5 shrink-0 text-primary-600 dark:text-primary-400" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d={CALENDAR_TICK_PATH} />
                        </svg>
                        <span className="min-w-0 flex-1 truncate font-medium text-fg">{words.label()}</span>
                        <button type="button" className={CALENDAR_NATURAL_APPLY_CLASS} onClick={() => words.apply()}>
                            {settings.words.apply}
                        </button>
                    </div>
                ) : state.result !== null ? (
                    <span className="text-fg-muted">{settings.words.unavailable}</span>
                ) : state.text.trim() ? (
                    <span className="text-fg-muted">{settings.words.unknown}</span>
                ) : null}
            </div>
        </div>
    );
}

/** The view's skeleton, shown until the months are drawn. */
function Skeleton({ settings, ready }: { settings: CalendarSettings; ready: boolean }) {
    const { skeleton } = settings;

    return (
        <div aria-hidden="true" className="pointer-events-none" style={ready ? HIDDEN : undefined}>
            <div className={CALENDAR_BODY_CLASS}>
                {skeleton.presets ? (
                    <div className={CALENDAR_SKELETON_PRESETS_CLASS}>
                        {times(skeleton.presets).map((index) => (
                            <div key={index} className="h-8 w-full animate-pulse rounded-md bg-surface-inset" />
                        ))}
                    </div>
                ) : null}

                <div className="flex flex-col">
                    <div className={CALENDAR_MONTHS_CLASS}>
                        {times(settings.months).map((month) => (
                            <div key={month} className={CALENDAR_MONTH_CLASS}>
                                <div className="flex h-8 items-center justify-center gap-2 px-9">
                                    <div className="h-5 w-20 animate-pulse rounded-md bg-surface-inset" />
                                    {settings.dropdown ? <div className="h-5 w-12 animate-pulse rounded-md bg-surface-inset" /> : null}
                                </div>
                                <div>
                                    <div className="flex">
                                        {times(7).map((day) => (
                                            <div key={day} className={skeleton.weekDay}>
                                                <div className="h-3 w-5 animate-pulse rounded bg-surface-inset" />
                                            </div>
                                        ))}
                                    </div>
                                    {times(6).map((week) => (
                                        <div key={week} className={CALENDAR_WEEK_CLASS}>
                                            {times(7).map((day) => (
                                                <div key={day} className={skeleton.cell}>
                                                    <div className={skeleton.day} />
                                                </div>
                                            ))}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>

                    {settings.showToday || settings.showReset ? (
                        <div className={CALENDAR_ACTIONS_CLASS}>
                            {settings.showToday ? <div className="h-8 flex-1 animate-pulse rounded-md bg-surface-inset" /> : null}
                            {settings.showReset ? <div className="h-8 flex-1 animate-pulse rounded-md bg-surface-inset" /> : null}
                        </div>
                    ) : null}
                </div>
            </div>
        </div>
    );
}
