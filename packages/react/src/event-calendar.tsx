import { forwardRef, useReducer, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react';
import {
    EVENT_CALENDAR_CLASSES as at,
    EVENT_CALENDAR_ICONS,
    EVENT_CALENDAR_ICON_PATH,
    createEventCalendar,
    eventCalendarSettings,
    type EventCalendarDrawing,
    type EventCalendarEngine,
    type EventCalendarEvent,
    type EventCalendarEvents,
    type EventCalendarLine,
    type EventCalendarSettings,
    type EventCalendarSettingsProps,
    type EventCalendarViewName,
} from '../../shared/src/event-calendar';
import { cx } from '../../shared/src/utils';
import { Button } from './button';
import { Calendar } from './calendar';
import { ChevronMiniIcon, OutlineIcon } from './icons';
import { Dropdown, DropdownItem } from './menus';
import { useNeuraKit } from './provider';
import { filled, mergeRefs, useIsomorphicLayoutEffect } from './utils';

const HIDDEN: CSSProperties = { display: 'none' };
/** x-show: the element stays, hidden. */
const show = (on: boolean) => (on ? undefined : HIDDEN);

export interface EventCalendarProps extends HTMLAttributes<HTMLDivElement>, EventCalendarSettingsProps {
    /** The app's events; the calendar draws them and never changes them. */
    events?: readonly EventCalendarEvent[];
    /** The day shown, or in the month or week shown: YYYY-MM-DD. */
    date?: string | Date | null;
    /** The day to start on, without `date`: today. */
    defaultDate?: string | Date | null;
    /** The arrows, Today, the small month or a day's heading: YYYY-MM-DD. */
    onDateChange?: (date: string) => void;
    view?: EventCalendarViewName;
    /** The view to start with, without `view`: month. */
    defaultView?: EventCalendarViewName;
    onViewChange?: (view: EventCalendarViewName) => void;
    /** An event clicked, the app's own object: the view's `event-clicked`, also sent from the root. */
    onEventClick?: (detail: EventCalendarEvents['event-clicked']) => void;
    /** A day of the month clicked: the view's `day-selected`. */
    onDaySelect?: (detail: EventCalendarEvents['day-selected']) => void;
    /** An hour of the week or the day clicked, 'YYYY-MM-DD HH:00': the view's `slot-selected`. */
    onSlotSelect?: (detail: EventCalendarEvents['slot-selected']) => void;
    /** The first and last day shown, once in the page and at each change: the view's `range-changed`. */
    onRangeChange?: (detail: EventCalendarEvents['range-changed']) => void;
    /** Under the small month (`showMiniCalendar`). */
    sidebar?: ReactNode;
    /** In the toolbar, before the views. */
    children?: ReactNode;
}

/**
 * <neura::event-calendar> in React, drawn as its Blade view draws it and run as its inline
 * Alpine runs it (shared/src/event-calendar.ts): a month, a week, a day or a list of events,
 * with a toolbar to move through them. The app owns the events: what is clicked comes back in
 * `onEventClick`, `onDaySelect` and `onSlotSelect`, and `onRangeChange` says which days to
 * load. `date` and `view` are the app's, or the calendar's own from `defaultDate` and
 * `defaultView`. The server draws the frame and the toolbar; the days come once mounted, on the
 * browser's own day and in its words, as Alpine draws them.
 */
export const EventCalendar = forwardRef<HTMLDivElement, EventCalendarProps>(function EventCalendar(
    {
        events, date, defaultDate, onDateChange, view, defaultView, onViewChange, onEventClick, onDaySelect, onSlotSelect, onRangeChange, sidebar,
        views, locale, firstDayOfWeek, hourStart, hourEnd, scrollTo, showMiniCalendar, height, rounded, shadow, size,
        className, style, children, ...rest
    },
    ref,
) {
    const { config, t } = useNeuraKit();
    const redraw = useReducer((n: number) => n + 1, 0)[1];
    const settings = eventCalendarSettings({ views, locale, firstDayOfWeek, hourStart, hourEnd, scrollTo, showMiniCalendar, height, rounded, shadow, size }, config, t);
    const now = useRef({ settings, events });
    now.current = { settings, events };
    const handlers = useRef({ onDateChange, onViewChange, onEventClick, onDaySelect, onSlotSelect, onRangeChange });
    handlers.current = { onDateChange, onViewChange, onEventClick, onDaySelect, onSlotSelect, onRangeChange };
    const live = useRef(false);
    const [ready, setReady] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    const stage = useRef<HTMLDivElement>(null);
    const scroller = useRef<HTMLDivElement>(null);
    const [engine] = useState<EventCalendarEngine>(() =>
        createEventCalendar(
            {
                root: () => root.current,
                stage: () => stage.current,
                scroller: () => scroller.current,
                events: () => now.current.events,
                render: () => live.current && redraw(),
                dated: (next) => handlers.current.onDateChange?.(next),
                viewed: (next) => handlers.current.onViewChange?.(next),
                sent(name, detail) {
                    const { onEventClick: event, onDaySelect: day, onSlotSelect: slot, onRangeChange: range } = handlers.current;
                    const told = { 'event-clicked': event, 'day-selected': day, 'slot-selected': slot, 'range-changed': range } as Record<string, ((detail: unknown) => void) | undefined>;
                    told[name]?.(detail);
                },
            },
            () => now.current.settings,
            { date: date !== undefined ? date : defaultDate, view: view ?? defaultView },
        ),
    );
    const [firstDate] = useState(engine.state.date);

    useIsomorphicLayoutEffect(() => {
        live.current = true;
        engine.attach();
        setReady(true);

        return () => {
            live.current = false;
            engine.destroy();
        };
    }, []);

    // What waits for the days to be drawn. Not before they are: `ready` draws them.
    useIsomorphicLayoutEffect(() => {
        if (ready) engine.rendered();
    });

    // The app's date and view, when they change.
    const asked = date instanceof Date ? date.getTime() : date;
    const given = useRef({ asked, view });
    useIsomorphicLayoutEffect(() => {
        const last = given.current;
        given.current = { asked, view };
        engine.given({ date: asked === last.asked ? undefined : date, view: view === last.view ? undefined : view });
    }, [asked, view]);

    const shown = engine.state.view;
    const drawing = ready ? engine.draw() : null;
    const { look, words, labels } = settings;

    return (
        <div {...rest} ref={mergeRefs(ref, root)} className={cx(look.root, className)} style={{ height: settings.height, ...style }}>
            <div className={look.toolbar}>
                <div className={at.nav}>
                    <Button variant="outline" size="sm" onClick={engine.today}>
                        {words.today}
                    </Button>
                    <div className={at.arrows}>
                        <Button variant="ghost" size="sm" icon={<ChevronMiniIcon to="left" />} aria-label={words.previous} onClick={engine.previous} />
                        <Button variant="ghost" size="sm" icon={<ChevronMiniIcon to="right" />} aria-label={words.next} onClick={engine.next} />
                    </div>
                </div>

                <h2 className={look.title} aria-live="polite">
                    {drawing?.title}
                </h2>

                <div className={at.tools}>
                    {filled(children) ? children : null}

                    {settings.views.length > 1 ? (
                        <>
                            <div className={at.tabs} role="tablist" aria-label={words.views}>
                                {settings.views.map((name) => (
                                    <button
                                        key={name}
                                        type="button"
                                        role="tab"
                                        onClick={() => engine.setView(name)}
                                        aria-selected={shown === name}
                                        className={cx('rounded-md px-2.5 py-1 text-sm font-medium transition-colors', shown === name ? 'bg-surface-raised text-fg shadow-sm' : 'text-fg-secondary hover:text-fg')}
                                    >
                                        {labels[name]}
                                    </button>
                                ))}
                            </div>

                            {/* Compact view switcher on mobile */}
                            <div className={at.compact}>
                                <Dropdown
                                    button={
                                        <Button variant="outline" size="sm" iconAfter={<MiniIcon name="chevronDown" />}>
                                            <span>{labels[shown]}</span>
                                        </Button>
                                    }
                                >
                                    {settings.views.map((name) => (
                                        <DropdownItem key={name} icon={<MiniIcon name={name} />} onClick={() => engine.setView(name)}>
                                            {labels[name]}
                                        </DropdownItem>
                                    ))}
                                </Dropdown>
                            </div>
                        </>
                    ) : null}
                </div>
            </div>

            <div className={at.body}>
                {settings.miniCalendar ? (
                    <div className={at.side}>
                        <div className={at.mini}>
                            <Calendar defaultValue={firstDate} locale={settings.locale} firstDayOfWeek={settings.firstDay} className={at.miniCalendar} onSelect={(picked) => engine.goToDate(picked as string)} />
                        </div>
                        {filled(sidebar) ? <div className={at.sidebar}>{sidebar}</div> : null}
                    </div>
                ) : null}

                <div className={at.stage} ref={stage}>
                    <div className={at.frame} style={show(shown === 'month')}>
                        <Month engine={engine} drawing={drawing} settings={settings} />
                    </div>
                    <div className={at.frame} style={show(shown === 'week' || shown === 'day')}>
                        <Grid engine={engine} drawing={drawing} settings={settings} scroller={scroller} />
                    </div>
                    <div className={at.agenda} style={show(shown === 'agenda')}>
                        <Agenda engine={engine} drawing={drawing} settings={settings} />
                    </div>
                    {drawing?.more ? <More engine={engine} more={drawing.more} settings={settings} /> : null}
                </div>
            </div>
        </div>
    );
});

/** The mini icons <neura::button> and <neura::dropdown.item> draw here. */
function MiniIcon({ name, ...props }: { name: keyof typeof EVENT_CALENDAR_ICONS }) {
    return (
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" {...props}>
            {EVENT_CALENDAR_ICONS[name].map(({ d, evenOdd }) => (
                <path key={d} {...(evenOdd ? { fillRule: 'evenodd' as const, clipRule: 'evenodd' as const } : {})} d={d} />
            ))}
        </svg>
    );
}

interface PartProps {
    engine: EventCalendarEngine;
    settings: EventCalendarSettings;
    /** None until the calendar is in the page. */
    drawing: EventCalendarDrawing | null;
}

/** A click on an event is not one on what it lies over. */
const open = (engine: EventCalendarEngine, event: EventCalendarEvent) => (click: { stopPropagation(): void }) => {
    click.stopPropagation();
    engine.openEvent(event);
};

function Month({ engine, drawing, settings: { look } }: PartProps) {
    const entry = (line: EventCalendarLine) => (
        <button key={line.key} type="button" data-event="" onClick={open(engine, line.event)} className={line.className}>
            {line.time === null ? null : (
                <>
                    <span className={cx(look.eventDot, line.dot)} />
                    <span className={look.eventTime}>{line.time}</span>
                </>
            )}
            <span className={line.titleClass}>{line.title}</span>
        </button>
    );

    return (
        <>
            <div className={at.weekdays}>
                {drawing?.weekDays.map((day, index) => (
                    <div key={index} className={look.weekday}>
                        <span className={at.weekdayShort}>{day.short}</span>
                        <span className={at.weekdayNarrow}>{day.narrow}</span>
                    </div>
                ))}
            </div>

            <div className={at.weeks}>
                {drawing?.weeks.map((week, index) => (
                    <div key={index} className={at.week}>
                        {week.map((cell) => (
                            <div key={cell.key} data-cell="" className={cell.className} onClick={(event) => engine.selectDay(cell.key, event.nativeEvent)}>
                                <div className={at.cellHead}>
                                    <span className={cell.numberClass}>{cell.date}</span>
                                </div>
                                <div className={at.cellEvents}>
                                    {cell.events.map(entry)}
                                    {cell.more === null ? null : (
                                        <button
                                            type="button"
                                            data-event=""
                                            onClick={(event) => {
                                                event.stopPropagation();
                                                engine.showMore(cell.key, event.currentTarget);
                                            }}
                                            className={look.overflow}
                                        >
                                            {cell.more}
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                ))}
            </div>
        </>
    );
}

/** The hours of a week or a day: headings, the events that last all day, and the grid that scrolls. */
function Grid({ engine, drawing, settings, scroller }: PartProps & { scroller: React.Ref<HTMLDivElement> }) {
    const { look, words } = settings;
    const { scrollbar } = engine.state;
    const columnsClass = cx('flex flex-1', drawing?.columnsClass);

    return (
        <>
            <div className={at.headings} style={scrollbar ? ({ '--nk-cal-scrollbar': `${scrollbar}px` } as CSSProperties) : undefined}>
                <div className={look.gutter} />
                <div className={columnsClass}>
                    {drawing?.columns.map((column, index) => (
                        <button key={index} type="button" onClick={() => engine.goToDate(column.key, 'day')} className={look.heading}>
                            <span className={at.headingWeekday}>{column.weekday}</span>
                            <span className={column.dayClass}>{column.day}</span>
                        </button>
                    ))}
                </div>
            </div>

            <div className={at.allDay} style={{ ...(scrollbar ? { paddingInlineEnd: `${scrollbar}px` } : {}), ...show(drawing?.hasAllDay ?? false) }}>
                <div className={look.allDayLabel}>{words.allDay}</div>
                <div className={columnsClass}>
                    {drawing?.columns.map((column, index) => (
                        <div key={index} className={at.allDayColumn}>
                            {column.allDay.map((line) => (
                                <button key={line.key} type="button" data-event="" onClick={open(engine, line.event)} className={line.barClass}>
                                    {line.title}
                                </button>
                            ))}
                        </div>
                    ))}
                </div>
            </div>

            <div ref={scroller} className={at.scroll}>
                <div className={at.grid} style={drawing ? { height: drawing.gridHeight } : undefined}>
                    <div className={look.gutter}>
                        {drawing?.hours.map(({ hour, label }, index) => (
                            <div key={hour} className={at.hour} style={{ height: drawing.hourHeight }}>
                                <span style={show(index > 0)} className={look.hourLabel}>
                                    {label}
                                </span>
                            </div>
                        ))}
                    </div>

                    <div className={cx('relative', columnsClass)}>
                        <div className={at.lines}>
                            {drawing?.hours.map(({ hour }) => (
                                <div key={hour} className={at.line} style={{ height: drawing.hourHeight }} />
                            ))}
                        </div>

                        {drawing?.columns.map((column, index) => (
                            <div key={index} className={column.className}>
                                {drawing.hours.map(({ hour }) => (
                                    <div key={hour} className={at.slot} style={{ height: drawing.hourHeight }} onClick={(event) => engine.selectSlot(column.date, hour, event.nativeEvent)} />
                                ))}

                                {column.blocks.map((block) => (
                                    <button key={block.key} type="button" data-event="" onClick={open(engine, block.event)} className={block.className} style={block.style}>
                                        <span className={at.blockTitle}>{block.title}</span>
                                        <span className={at.blockTime} style={show(block.showRange)}>
                                            {block.range}
                                        </span>
                                        <span className={at.blockPlace} style={show(block.showLocation)}>
                                            {block.location}
                                        </span>
                                    </button>
                                ))}

                                {column.now === null ? null : (
                                    <div className={at.now} style={{ top: column.now }}>
                                        <div className={at.nowLine}>
                                            <span className={at.nowDot} />
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </>
    );
}

/** The month's days that have events, one under the other. */
function Agenda({ engine, drawing, settings: { look, words } }: PartProps) {
    return (
        <>
            {drawing && drawing.agenda.length === 0 ? (
                <div className={at.empty}>
                    <svg data-slot="icon" className={at.emptyIcon} stroke="currentColor" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path d={EVENT_CALENDAR_ICON_PATH} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <p className={at.emptyText}>{words.empty}</p>
                </div>
            ) : null}

            <div className={at.groups}>
                {drawing?.agenda.map((group) => (
                    <div key={group.key} className={look.group}>
                        <div className={look.groupDate}>
                            <span className={at.groupWeekday}>{group.weekday}</span>
                            <span className={group.dayClass}>{group.day}</span>
                        </div>
                        <div className={at.groupEvents}>
                            {group.events.map((line) => (
                                <button key={line.key} type="button" data-event="" onClick={open(engine, line.event)} className={at.row}>
                                    <span className={cx(at.rowDot, line.dot)} />
                                    <div className={at.rowBody}>
                                        <p className={at.rowTitle}>{line.title}</p>
                                        <p className={at.rowText}>
                                            <span>{line.range}</span>{' '}
                                            {line.location ? (
                                                <span>
                                                    <span className="mx-1">·</span>
                                                    <span>{line.location}</span>
                                                </span>
                                            ) : null}
                                        </p>
                                    </div>
                                </button>
                            ))}
                        </div>
                    </div>
                ))}
            </div>
        </>
    );
}

/** All the events of one day, over its cell. */
function More({ engine, more, settings: { words } }: { engine: EventCalendarEngine; more: NonNullable<EventCalendarDrawing['more']>; settings: EventCalendarSettings }) {
    return (
        <div>
            <div className={at.moreVeil} onClick={engine.closeMore} />
            <div className={at.more} data-side="bottom" data-align="start" style={more.style}>
                <div className={at.moreHead}>
                    <span className={at.moreTitle}>{more.label}</span>
                    <button type="button" className={at.moreClose} onClick={engine.closeMore} aria-label={words.close}>
                        <OutlineIcon name="x-mark" className="size-4" data-slot="icon" />
                    </button>
                </div>
                <div className={at.moreEvents}>
                    {more.events.map((line) => (
                        <button key={line.key} type="button" onClick={open(engine, line.event)} className={at.moreRow}>
                            <span className={cx(at.moreDot, line.dot)} />
                            <span className={at.moreTime} style={show(line.time !== null)}>
                                {line.start}
                            </span>
                            <span className={at.moreText}>{line.title}</span>
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
}
