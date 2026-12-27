import { forwardRef, useReducer, useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type PointerEvent, type ReactNode, type Ref } from 'react';
import {
    EVENT_CALENDAR_CLASSES as at,
    EVENT_CALENDAR_ICONS,
    EVENT_CALENDAR_OUTLINE,
    createEventCalendar,
    eventCalendarSettings,
    type EventCalendarBar,
    type EventCalendarBlock,
    type EventCalendarDrawing,
    type EventCalendarEngine,
    type EventCalendarEntry,
    type EventCalendarEvent,
    type EventCalendarEvents,
    type EventCalendarSettings,
    type EventCalendarSettingsProps,
    type EventCalendarViewName,
} from '../../shared/src/event-calendar';
import { cx } from '../../shared/src/utils';
import { Button } from './button';
import { Calendar } from './calendar';
import { ChevronMiniIcon, MicroIcon } from './icons';
import { Dropdown, DropdownItem } from './menus';
import { useNeuraKit } from './provider';
import { filled, mergeRefs, useIsomorphicLayoutEffect } from './utils';

/** x-show: the element stays, hidden. */
const show = (on: boolean): CSSProperties => ({ display: on ? undefined : 'none' });

export interface EventCalendarProps extends HTMLAttributes<HTMLDivElement>, EventCalendarSettingsProps {
    /** The app's events. What is moved here is shown at once and told; the events given next win. */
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
    /** An hour clicked, or the hours or the days a new event was drawn over: the view's `slot-selected`. */
    onSlotSelect?: (detail: EventCalendarEvents['slot-selected']) => void;
    /** The first and last day shown, once in the page and at each change: the view's `range-changed`. */
    onRangeChange?: (detail: EventCalendarEvents['range-changed']) => void;
    /** An event somewhere else (`editable`): the view's `event-moved`. `revert()` puts it back. */
    onEventMove?: (detail: EventCalendarEvents['event-moved']) => void;
    /** An event longer or shorter: the view's `event-resized`. */
    onEventResize?: (detail: EventCalendarEvents['event-resized']) => void;
    /** Dragged with Alt or Ctrl, an event to add: the view's `event-copied`. */
    onEventCopy?: (detail: EventCalendarEvents['event-copied']) => void;
    /** Something of the page, an element with `data-calendar-event`, let go over a day: the view's `event-dropped`. */
    onEventDrop?: (detail: EventCalendarEvents['event-dropped']) => void;
    /** Edit, on an event's card (`details`): the view's `event-edit`. */
    onEventEdit?: (detail: EventCalendarEvents['event-edit']) => void;
    /** Delete, on its card or from the keyboard: the view's `event-delete`. The app takes it away. */
    onEventDelete?: (detail: EventCalendarEvents['event-delete']) => void;
    /** Under the small month (`showMiniCalendar`). */
    sidebar?: ReactNode;
    /** In the toolbar, after the views. */
    children?: ReactNode;
}

/**
 * <neura::event-calendar> in React, drawn as its Blade view draws it and run as its script runs it
 * (shared/src/event-calendar.ts): a month, a week, a day or a list of events, with a toolbar to
 * move through them. The app owns the events: what is clicked comes back in `onEventClick`,
 * `onDaySelect` and `onSlotSelect`, and `onRangeChange` says which days to load. `editable`, they
 * are moved, stretched, copied and drawn by hand or from the keyboard: each change is shown at
 * once and told, and Ctrl + Z takes it back. `date` and `view` are the app's, or the calendar's own
 * from `defaultDate` and `defaultView`. The server draws the frame and the toolbar; the days come
 * once mounted, on the browser's own day and in its words, as Alpine draws them.
 */
export const EventCalendar = forwardRef<HTMLDivElement, EventCalendarProps>(function EventCalendar(
    {
        events, date, defaultDate, onDateChange, view, defaultView, onViewChange, onEventClick, onDaySelect, onSlotSelect, onRangeChange,
        onEventMove, onEventResize, onEventCopy, onEventDrop, onEventEdit, onEventDelete, sidebar,
        views, locale, firstDayOfWeek, hourStart, hourEnd, scrollTo, showMiniCalendar, editable, snap, details, height, rounded, shadow, size,
        className, style, children, onKeyDown, ...rest
    },
    ref,
) {
    const { config, t } = useNeuraKit();
    const redraw = useReducer((n: number) => n + 1, 0)[1];
    const settings = eventCalendarSettings({ views, locale, firstDayOfWeek, hourStart, hourEnd, scrollTo, showMiniCalendar, editable, snap, details, height, rounded, shadow, size }, config, t);
    const now = useRef({ settings, events });
    now.current = { settings, events };
    const told = { onDateChange, onViewChange, onEventClick, onDaySelect, onSlotSelect, onRangeChange, onEventMove, onEventResize, onEventCopy, onEventDrop, onEventEdit, onEventDelete };
    const handlers = useRef(told);
    handlers.current = told;
    const live = useRef(false);
    const [ready, setReady] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    const stage = useRef<HTMLDivElement>(null);
    const weeks = useRef<HTMLDivElement>(null);
    const scroller = useRef<HTMLDivElement>(null);
    const columns = useRef<HTMLDivElement>(null);
    const carried = useRef<HTMLDivElement>(null);
    const [engine] = useState<EventCalendarEngine>(() =>
        createEventCalendar(
            {
                root: () => root.current,
                stage: () => stage.current,
                weeks: () => weeks.current,
                scroller: () => scroller.current,
                columns: () => columns.current,
                carried: () => carried.current,
                events: () => now.current.events,
                render: () => live.current && redraw(),
                dated: (next) => handlers.current.onDateChange?.(next),
                viewed: (next) => handlers.current.onViewChange?.(next),
                sent: (name, detail) => (handlers.current[HANDLERS[name]] as ((detail: unknown) => void) | undefined)?.(detail),
            },
            () => now.current.settings,
            { date: date !== undefined ? date : defaultDate, view: view ?? defaultView },
        ),
    );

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

    // The app's date and view, when they change, and the views it offers.
    const asked = date instanceof Date ? date.getTime() : date;
    const offered = settings.views.join();
    const given = useRef({ asked, view });
    useIsomorphicLayoutEffect(() => {
        const last = given.current;
        given.current = { asked, view };
        engine.given({ date: asked === last.asked ? undefined : date, view: view === last.view ? undefined : view });
    }, [asked, view, offered]);

    const shown = engine.state.view;
    const drawing = ready ? engine.draw() : null;
    const { look, words, labels } = settings;
    const parts: PartProps = { engine, drawing, settings };
    const offers = (...names: EventCalendarViewName[]) => settings.views.some((name) => names.includes(name));

    return (
        <div
            data-slot="event-calendar"
            {...rest}
            ref={mergeRefs(ref, root)}
            data-dragging={drawing?.dragging}
            className={cx(look.root, className)}
            style={{ ...settings.style, ...style }}
            onKeyDown={(event) => {
                onKeyDown?.(event);
                typed(event, engine.onKey);
            }}
        >
            <div className={look.toolbar}>
                <div className={at.nav}>
                    <Button variant="ghost" size="sm" icon={<ChevronMiniIcon to="left" />} aria-label={words.previous} onClick={engine.previous} />
                    <Button variant="ghost" size="sm" icon={<ChevronMiniIcon to="right" />} aria-label={words.next} onClick={engine.next} />
                </div>

                <h2 className={look.title} aria-live="polite">
                    {drawing?.title}
                </h2>

                <div className={at.tools}>
                    <Button variant="outline" size="sm" onClick={engine.today}>
                        {words.today}
                    </Button>

                    {settings.views.length > 1 ? (
                        <>
                            <div className={at.tabs} role="tablist" aria-label={words.views}>
                                {settings.views.map((name) => (
                                    <button key={name} type="button" role="tab" onClick={() => engine.setView(name)} aria-selected={shown === name} className={at.tab}>
                                        {labels[name]}
                                    </button>
                                ))}
                            </div>

                            {/* Narrow: the views in a menu. */}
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

                    {filled(children) ? children : null}
                </div>
            </div>

            <div className={at.body}>
                {settings.miniCalendar ? (
                    <div className={at.side}>
                        <div className={at.mini}>
                            <Calendar value={engine.state.date} locale={settings.locale} firstDayOfWeek={settings.firstDay} className={at.miniCalendar} onSelect={(picked) => engine.goToDate(picked as string)} />
                        </div>
                        {filled(sidebar) ? <div className={at.sidebar}>{sidebar}</div> : null}
                    </div>
                ) : null}

                <div className={at.stage} ref={stage}>
                    {offers('month') ? (
                        <div data-view="month" className={at.frame} style={show(shown === 'month')}>
                            <Month {...parts} weeks={weeks} />
                        </div>
                    ) : null}
                    {offers('week', 'day') ? (
                        <div data-view={shown === 'day' ? 'day' : 'week'} className={at.frame} style={show(shown === 'week' || shown === 'day')}>
                            <Grid {...parts} scroller={scroller} columns={columns} />
                        </div>
                    ) : null}
                    {offers('agenda') ? (
                        <div data-view="agenda" className={at.agenda} style={show(shown === 'agenda')}>
                            <Agenda {...parts} />
                        </div>
                    ) : null}
                    {drawing?.more ? <More {...parts} more={drawing.more} /> : null}
                    {drawing?.card ? <Card key={drawing.card.ev.id} {...parts} card={drawing.card} /> : null}
                </div>
            </div>

            <Carried ref={carried} carried={drawing?.carried} />
            <span className="sr-only" role="status">
                {drawing?.announcement}
            </span>
        </div>
    );
});

/** The callback of each event the view sends. */
const HANDLERS = {
    'event-clicked': 'onEventClick',
    'day-selected': 'onDaySelect',
    'slot-selected': 'onSlotSelect',
    'range-changed': 'onRangeChange',
    'event-moved': 'onEventMove',
    'event-resized': 'onEventResize',
    'event-copied': 'onEventCopy',
    'event-dropped': 'onEventDrop',
    'event-edit': 'onEventEdit',
    'event-delete': 'onEventDelete',
} as const satisfies Record<keyof EventCalendarEvents, string>;

/** A key pressed, as the browser gives it: what stops there stops here too. */
function typed(event: KeyboardEvent, run: (event: globalThis.KeyboardEvent) => void) {
    run(event.nativeEvent);
    if (event.nativeEvent.cancelBubble) event.stopPropagation();
}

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

/** <neura::icon>, outline. */
function Outline({ name, className }: { name: keyof typeof EVENT_CALENDAR_OUTLINE; className: string }) {
    return (
        <svg data-slot="icon" className={className} stroke="currentColor" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            {EVENT_CALENDAR_OUTLINE[name].map((d) => (
                <path key={d} d={d} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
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

/** What an event answers to: a click, not one on what it lies over, and in an `editable` calendar a drag and the keyboard. */
function answers(engine: EventCalendarEngine, ev: EventCalendarEntry, editable: boolean) {
    return {
        onClick(event: React.MouseEvent) {
            event.stopPropagation();
            engine.openEvent(ev, event.currentTarget);
        },
        ...(editable
            ? {
                  onPointerDown: (event: PointerEvent) => engine.takeEvent(event.nativeEvent, ev),
                  onKeyDown: (event: KeyboardEvent) => typed(event, (key) => engine.onEventKey(key, ev)),
              }
            : {}),
    };
}

/** The two ends an event is stretched by. */
function Grips({ engine, ev, start, end }: { engine: EventCalendarEngine; ev: EventCalendarEntry; start: boolean; end: boolean }) {
    return (
        <>
            <span className="nk-ec-grip" data-end="start" style={show(start)} onPointerDown={(event) => engine.takeEvent(event.nativeEvent, ev, 'start')} />
            <span className="nk-ec-grip" data-end="end" style={show(end)} onPointerDown={(event) => engine.takeEvent(event.nativeEvent, ev, 'end')} />
        </>
    );
}

/** An event over days: in a week of the month, or above the hours. */
function BarOf({ engine, bar: { ev, attrs, style, time, grips }, settings: { look, editable } }: { engine: EventCalendarEngine; bar: EventCalendarBar; settings: EventCalendarSettings }) {
    return (
        <button type="button" data-event="" className={look.bar} {...attrs} style={style as CSSProperties} {...answers(engine, ev, editable)}>
            <span className="nk-ec-dot" style={show(!ev.long)} />
            <span className="nk-ec-title">{ev.title}</span>
            <span className={look.barTime} style={show(!ev.allDay)}>
                {time}
            </span>
            {editable ? <Grips engine={engine} ev={ev} {...grips} /> : null}
        </button>
    );
}

function Month({ engine, drawing, settings, weeks }: PartProps & { weeks: Ref<HTMLDivElement> }) {
    const { look, editable } = settings;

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

            <div className={at.weeks} ref={weeks} onPointerDown={editable ? (event) => engine.takeEmpty(event.nativeEvent, 'days') : undefined}>
                {drawing?.weeks.map((week) => (
                    <div key={week.key} className="nk-ec-week">
                        {week.days.map((day) => (
                            <div key={day.key} data-cell="" className="nk-ec-day" {...day.attrs} onClick={(event) => engine.selectDay(day.key, event.nativeEvent)}>
                                <span className={look.number} aria-label={day.label}>
                                    {day.date}
                                </span>
                            </div>
                        ))}
                        {week.bars.map((bar) => (
                            <BarOf key={`event-${bar.key}`} engine={engine} bar={bar} settings={settings} />
                        ))}
                        {week.more.map((day) => (
                            <button
                                key={`more-${day.key}`}
                                type="button"
                                data-event=""
                                className={look.more}
                                style={day.style as CSSProperties}
                                aria-label={day.text}
                                onClick={(event) => {
                                    event.stopPropagation();
                                    engine.showMore(day.key, event.currentTarget);
                                }}
                            >
                                <span className="nk-ec-more-full">{day.text}</span>
                                <span className="nk-ec-more-short">{day.short}</span>
                            </button>
                        ))}
                    </div>
                ))}
            </div>
        </>
    );
}

/** The hours of a week or a day: headings, the events that last all day, and the grid that scrolls. */
function Grid({ engine, drawing, settings, scroller, columns }: PartProps & { scroller: Ref<HTMLDivElement>; columns: Ref<HTMLDivElement> }) {
    const { look, words, editable } = settings;
    const { scrollbar } = engine.state;
    const room: CSSProperties = { paddingInlineEnd: scrollbar ? `${scrollbar}px` : undefined };

    return (
        <>
            <div className={at.headings} style={room}>
                <div className={look.gutterHead} />
                {drawing?.columns.map((column) => (
                    <button key={column.key} type="button" className={look.heading} data-today={column.today} onClick={() => engine.goToDate(column.key, 'day')}>
                        <span>{column.weekday}</span>
                        <span className={look.headingDay}>{column.day}</span>
                    </button>
                ))}
            </div>

            <div className={at.allDay} style={{ ...room, ...show(drawing?.allDay.shown ?? false) }}>
                <div className={look.allDayLabel}>{words.allDay}</div>
                <div className="nk-ec-allday" style={drawing?.allDay.style as CSSProperties}>
                    {drawing?.allDay.bars.map((bar) => <BarOf key={bar.key} engine={engine} bar={bar} settings={settings} />)}
                </div>
            </div>

            <div ref={scroller} className={at.scroll}>
                <div className={at.grid} style={{ height: drawing?.gridHeight }}>
                    <div className={look.gutter}>
                        {drawing?.hours.map(({ hour, label, top, shown }) => (
                            <span key={hour} className={look.hour} style={{ ...show(shown), top }}>
                                {label}
                            </span>
                        ))}
                        {drawing?.now ? (
                            <span className={look.nowTime} style={{ top: drawing.now.top }}>
                                {drawing.now.label}
                            </span>
                        ) : null}
                    </div>

                    <div className="nk-ec-columns" ref={columns} onPointerDown={editable ? (event) => engine.takeEmpty(event.nativeEvent, 'hours') : undefined}>
                        {drawing?.columns.map((column) => (
                            <div key={column.key} className="nk-ec-column" data-today={column.today}>
                                {drawing.hours.map(({ hour }) => (
                                    <div key={hour} className="nk-ec-slot" onClick={(event) => engine.selectSlot(column.date, hour, event.nativeEvent)} />
                                ))}
                                {column.blocks.map((block) => (
                                    <BlockOf key={`event-${block.key}`} engine={engine} block={block} settings={settings} />
                                ))}
                                {column.slot ? (
                                    <div className={look.slot} style={column.slot.style as CSSProperties}>
                                        <span className="nk-ec-title">{words.newEvent}</span>
                                        <span className="nk-ec-meta">{column.slot.range}</span>
                                    </div>
                                ) : null}
                                {drawing.now && column.today ? <div className="nk-ec-now" style={{ top: drawing.now.top }} /> : null}
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </>
    );
}

/** An event in the hours of a day. */
function BlockOf({ engine, block: { ev, attrs, style, range, showRange, showLocation }, settings: { look, editable } }: { engine: EventCalendarEngine; block: EventCalendarBlock; settings: EventCalendarSettings }) {
    return (
        <button type="button" data-event="" className={look.block} {...attrs} style={style as CSSProperties} {...answers(engine, ev, editable)}>
            <span className="nk-ec-title">{ev.title}</span>
            <span className="nk-ec-meta" style={show(showRange)}>
                {range}
            </span>
            <span className="nk-ec-meta" style={show(showLocation)}>
                {ev.location}
            </span>
            {editable ? <Grips engine={engine} ev={ev} start={ev.editable} end={ev.editable} /> : null}
        </button>
    );
}

/** The month's days that have events, one under the other. */
function Agenda({ engine, drawing, settings: { look, words, editable } }: PartProps) {
    return (
        <>
            {drawing && drawing.agenda.length === 0 ? (
                <div className={at.empty}>
                    <Outline name="calendar" className={at.emptyIcon} />
                    <p className={at.emptyText}>{words.empty}</p>
                </div>
            ) : null}

            {drawing?.agenda.map((group) => (
                <section key={group.key} className={look.group} data-today={group.today} aria-label={group.label}>
                    <div className={look.groupDate}>
                        <span className={look.groupDay}>{group.day}</span>
                        <span className={at.groupWeekday}>{group.weekday}</span>
                    </div>
                    <div className={at.groupEvents}>
                        {group.events.map(({ key, ev, time }) => {
                            const { onPointerDown: _, ...on } = answers(engine, ev, editable) as ReturnType<typeof answers> & { onPointerDown?: unknown };

                            return (
                                <button key={key} type="button" data-event="" className="nk-ec-row nk-ec-agenda-row" data-event-id={ev.id} data-color={ev.color} {...on}>
                                    <span className="nk-ec-dot" />
                                    <span className="nk-ec-row-time">{time}</span>
                                    <span className={at.rowTitle}>{ev.title}</span>
                                    <span className="nk-ec-row-place" style={show(Boolean(ev.location))}>
                                        {ev.location}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </section>
            ))}
        </>
    );
}

/** All the events of one day, over it. */
function More({ engine, more, settings: { words, editable } }: PartProps & { more: NonNullable<EventCalendarDrawing['more']> }) {
    return (
        <div>
            <div className={at.veil} onClick={engine.close} />
            <div className={at.more} data-side="bottom" data-align="start" role="dialog" aria-label={more.label} style={more.style}>
                <div className={at.moreHead}>
                    <span className={at.moreTitle}>{more.label}</span>
                    <Button variant="ghost" size="xs" icon={<MicroIcon name="x-mark" />} onClick={engine.close} aria-label={words.close} />
                </div>
                <div className={at.moreEvents}>
                    {more.events.map(({ key, ev, time }) => (
                        <button
                            key={key}
                            type="button"
                            data-event=""
                            className="nk-ec-row"
                            data-color={ev.color}
                            onClick={(event) => {
                                event.stopPropagation();
                                engine.openEvent(ev, event.currentTarget);
                            }}
                            onPointerDown={editable ? (event) => engine.takeEvent(event.nativeEvent, ev, 'move', more.key) : undefined}
                        >
                            <span className="nk-ec-dot" />
                            <span className={at.moreText}>{ev.title}</span>
                            <span className={at.moreTime} style={show(!ev.long)}>
                                {time}
                            </span>
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
}

/** About one event, beside it. */
function Card({ engine, card: { ev, when, side, style }, settings: { words, editable } }: PartProps & { card: NonNullable<EventCalendarDrawing['card']> }) {
    return (
        <div>
            <div className={at.veil} onClick={engine.close} />
            <div className={at.card} role="dialog" tabIndex={-1} aria-label={ev.title} data-side={side} data-align="start" data-color={ev.color} style={style}>
                <div className={at.cardHead}>
                    <span className="nk-ec-dot mt-1.5" />
                    <div className={at.cardBody}>
                        <p className={at.cardTitle}>{ev.title}</p>
                        <p className={at.cardWhen}>{when}</p>
                    </div>
                    <Button variant="ghost" size="xs" icon={<MicroIcon name="x-mark" />} className={at.cardClose} onClick={engine.close} aria-label={words.close} />
                </div>
                <div className={at.cardMore} style={show(Boolean(ev.location || ev.description))}>
                    <p className={at.cardPlace} style={show(Boolean(ev.location))}>
                        <Outline name="place" className={at.cardPlaceIcon} />
                        <span className={at.cardPlaceText}>{ev.location}</span>
                    </p>
                    <p className={at.cardText} style={show(Boolean(ev.description))}>
                        <Outline name="text" className={at.cardTextIcon} />
                        <span className={at.cardTextBody}>{ev.description}</span>
                    </p>
                </div>
                {editable ? (
                    <div className={at.cardActions} style={show(ev.editable)}>
                        <Button variant="ghost" size="sm" icon={<MiniIcon name="pencil" />} onClick={() => engine.ask('event-edit', ev)}>
                            {words.edit}
                        </Button>
                        <Button variant="danger-ghost" size="sm" icon={<MiniIcon name="trash" />} className="ms-auto" onClick={() => engine.ask('event-delete', ev)}>
                            {words.delete}
                        </Button>
                    </div>
                ) : null}
            </div>
        </div>
    );
}

/** What is dragged over days, under the pointer: the engine moves it. */
const Carried = forwardRef<HTMLDivElement, { carried: EventCalendarDrawing['carried'] | undefined }>(function Carried({ carried }, ref) {
    const text = carried?.text;

    return (
        <div className="nk-ec-carried" ref={ref} popover="manual" aria-hidden="true" style={show(Boolean(text))} data-away={carried?.away}>
            <div className="nk-ec-carried-card" data-color={text?.color}>
                <span className="nk-ec-dot" />
                <span className={at.carriedText}>{text?.title}</span>
                <span className="nk-ec-carried-copy" style={show(Boolean(text?.copy))}>
                    +
                </span>
            </div>
            <span className="nk-ec-carried-place" style={show(Boolean(text?.place))}>
                {text?.place}
            </span>
        </div>
    );
});
