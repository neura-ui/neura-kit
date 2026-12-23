import { computed, defineComponent, h, mergeProps, onBeforeUnmount, onMounted, onUpdated, ref, watch, type PropType, type Ref } from 'vue';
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
    type EventCalendarViewName,
} from '../../shared/src/event-calendar';
import { cx } from '../../shared/src/utils';
import { Button } from './button';
import { Calendar } from './calendar';
import { ChevronMiniIcon, OutlineIcon } from './icons';
import { Dropdown, DropdownItem } from './menus';
import { useNeuraKit } from './provider';
import { isBlank } from './utils';

const HIDDEN = { display: 'none' };
/** x-show: the element stays, hidden. */
const show = (on: boolean) => (on ? undefined : HIDDEN);

/** The mini icons <neura::button> and <neura::dropdown.item> draw here. */
const miniIcon = (name: keyof typeof EVENT_CALENDAR_ICONS) =>
    h(
        'svg',
        { xmlns: 'http://www.w3.org/2000/svg', width: '20', height: '20', viewBox: '0 0 20 20', fill: 'currentColor', 'aria-hidden': 'true' },
        EVENT_CALENDAR_ICONS[name].map(({ d, evenOdd }) => h('path', { ...(evenOdd ? { 'fill-rule': 'evenodd', 'clip-rule': 'evenodd' } : {}), d })),
    );

/** A click on an event is not one on what it lies over. */
const open = (engine: EventCalendarEngine, event: EventCalendarEvent) => (click: Event) => {
    click.stopPropagation();
    engine.openEvent(event);
};

function monthOf(engine: EventCalendarEngine, drawing: EventCalendarDrawing | null, { look }: EventCalendarSettings) {
    const entry = (line: EventCalendarLine) =>
        h('button', { key: line.key, type: 'button', 'data-event': '', onClick: open(engine, line.event), class: line.className }, [
            line.time === null ? null : h('span', { class: cx(look.eventDot, line.dot) }),
            line.time === null ? null : h('span', { class: look.eventTime }, line.time),
            h('span', { class: line.titleClass }, line.title),
        ]);

    return [
        h(
            'div',
            { class: at.weekdays },
            drawing?.weekDays.map((day, index) => h('div', { key: index, class: look.weekday }, [h('span', { class: at.weekdayShort }, day.short), h('span', { class: at.weekdayNarrow }, day.narrow)])),
        ),
        h(
            'div',
            { class: at.weeks },
            drawing?.weeks.map((week, index) =>
                h(
                    'div',
                    { key: index, class: at.week },
                    week.map((cell) =>
                        h('div', { key: cell.key, 'data-cell': '', class: cell.className, onClick: (event: Event) => engine.selectDay(cell.key, event) }, [
                            h('div', { class: at.cellHead }, [h('span', { class: cell.numberClass }, String(cell.date))]),
                            h('div', { class: at.cellEvents }, [
                                ...cell.events.map(entry),
                                cell.more === null
                                    ? null
                                    : h(
                                          'button',
                                          {
                                              key: 'more',
                                              type: 'button',
                                              'data-event': '',
                                              onClick: (event: Event) => {
                                                  event.stopPropagation();
                                                  engine.showMore(cell.key, event.currentTarget as Element);
                                              },
                                              class: look.overflow,
                                          },
                                          cell.more,
                                      ),
                            ]),
                        ]),
                    ),
                ),
            ),
        ),
    ];
}

/** The hours of a week or a day: headings, the events that last all day, and the grid that scrolls. */
function gridOf(engine: EventCalendarEngine, drawing: EventCalendarDrawing | null, { look, words }: EventCalendarSettings, scroller: Ref<HTMLElement | null>) {
    const { scrollbar } = engine.state;
    const columnsClass = cx('flex flex-1', drawing?.columnsClass);

    return [
        h('div', { class: at.headings, style: scrollbar ? { '--nk-cal-scrollbar': `${scrollbar}px` } : undefined }, [
            h('div', { class: look.gutter }),
            h(
                'div',
                { class: columnsClass },
                drawing?.columns.map((column, index) =>
                    h('button', { key: index, type: 'button', onClick: () => engine.goToDate(column.key, 'day'), class: look.heading }, [
                        h('span', { class: at.headingWeekday }, column.weekday),
                        h('span', { class: column.dayClass }, String(column.day)),
                    ]),
                ),
            ),
        ]),

        h('div', { class: at.allDay, style: { ...(scrollbar ? { paddingInlineEnd: `${scrollbar}px` } : {}), ...show(drawing?.hasAllDay ?? false) } }, [
            h('div', { class: look.allDayLabel }, words.allDay),
            h(
                'div',
                { class: columnsClass },
                drawing?.columns.map((column, index) =>
                    h(
                        'div',
                        { key: index, class: at.allDayColumn },
                        column.allDay.map((line) => h('button', { key: line.key, type: 'button', 'data-event': '', onClick: open(engine, line.event), class: line.barClass }, line.title)),
                    ),
                ),
            ),
        ]),

        h('div', { ref: scroller, class: at.scroll }, [
            h('div', { class: at.grid, style: drawing ? { height: drawing.gridHeight } : undefined }, [
                h(
                    'div',
                    { class: look.gutter },
                    drawing?.hours.map(({ hour, label }, index) => h('div', { key: hour, class: at.hour, style: { height: drawing.hourHeight } }, [h('span', { style: show(index > 0), class: look.hourLabel }, label)])),
                ),
                h('div', { class: cx('relative', columnsClass) }, [
                    h('div', { key: 'lines', class: at.lines }, drawing?.hours.map(({ hour }) => h('div', { key: hour, class: at.line, style: { height: drawing.hourHeight } }))),
                    ...(drawing?.columns ?? []).map((column, index) =>
                        h('div', { key: index, class: column.className }, [
                            ...drawing!.hours.map(({ hour }) =>
                                h('div', { key: `hour-${hour}`, class: at.slot, style: { height: drawing!.hourHeight }, onClick: (event: Event) => engine.selectSlot(column.date, hour, event) }),
                            ),
                            ...column.blocks.map((block) =>
                                h('button', { key: `event-${block.key}`, type: 'button', 'data-event': '', onClick: open(engine, block.event), class: block.className, style: block.style }, [
                                    h('span', { class: at.blockTitle }, block.title),
                                    h('span', { class: at.blockTime, style: show(block.showRange) }, block.range),
                                    h('span', { class: at.blockPlace, style: show(block.showLocation) }, block.location ?? ''),
                                ]),
                            ),
                            column.now === null ? null : h('div', { key: 'now', class: at.now, style: { top: column.now } }, [h('div', { class: at.nowLine }, [h('span', { class: at.nowDot })])]),
                        ]),
                    ),
                ]),
            ]),
        ]),
    ];
}

/** The month's days that have events, one under the other. */
function agendaOf(engine: EventCalendarEngine, drawing: EventCalendarDrawing | null, { look, words }: EventCalendarSettings) {
    return [
        drawing && drawing.agenda.length === 0
            ? h('div', { class: at.empty }, [
                  h('svg', { 'data-slot': 'icon', class: at.emptyIcon, stroke: 'currentColor', xmlns: 'http://www.w3.org/2000/svg', width: '24', height: '24', viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' }, [
                      h('path', { d: EVENT_CALENDAR_ICON_PATH, 'stroke-width': '1.5', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
                  ]),
                  h('p', { class: at.emptyText }, words.empty),
              ])
            : null,
        h(
            'div',
            { class: at.groups },
            drawing?.agenda.map((group) =>
                h('div', { key: group.key, class: look.group }, [
                    h('div', { class: look.groupDate }, [h('span', { class: at.groupWeekday }, group.weekday), h('span', { class: group.dayClass }, String(group.day))]),
                    h(
                        'div',
                        { class: at.groupEvents },
                        group.events.map((line) =>
                            h('button', { key: line.key, type: 'button', 'data-event': '', onClick: open(engine, line.event), class: at.row }, [
                                h('span', { class: cx(at.rowDot, line.dot) }),
                                h('div', { class: at.rowBody }, [
                                    h('p', { class: at.rowTitle }, line.title),
                                    h('p', { class: at.rowText }, [
                                        h('span', line.range),
                                        ' ',
                                        line.location ? h('span', [h('span', { class: 'mx-1' }, '·'), h('span', line.location)]) : null,
                                    ]),
                                ]),
                            ]),
                        ),
                    ),
                ]),
            ),
        ),
    ];
}

/** All the events of one day, over its cell. */
const moreOf = (engine: EventCalendarEngine, more: NonNullable<EventCalendarDrawing['more']>, { words }: EventCalendarSettings) =>
    h('div', { key: 'more' }, [
        h('div', { class: at.moreVeil, onClick: engine.closeMore }),
        h('div', { class: at.more, 'data-side': 'bottom', 'data-align': 'start', style: more.style }, [
            h('div', { class: at.moreHead }, [
                h('span', { class: at.moreTitle }, more.label),
                h('button', { type: 'button', class: at.moreClose, onClick: engine.closeMore, 'aria-label': words.close }, [h(OutlineIcon, { name: 'x-mark', class: 'size-4', 'data-slot': 'icon' })]),
            ]),
            h(
                'div',
                { class: at.moreEvents },
                more.events.map((line) =>
                    h('button', { key: line.key, type: 'button', onClick: open(engine, line.event), class: at.moreRow }, [
                        h('span', { class: cx(at.moreDot, line.dot) }),
                        h('span', { class: at.moreTime, style: show(line.time !== null) }, line.start),
                        h('span', { class: at.moreText }, line.title),
                    ]),
                ),
            ),
        ]),
    ]);

/**
 * <neura::event-calendar> in Vue, drawn as its Blade view draws it and run as its inline
 * Alpine runs it (shared/src/event-calendar.ts): a month, a week, a day or a list of events,
 * with a toolbar to move through them. The app owns the events: what is clicked comes back in
 * `@event-click`, `@day-select` and `@slot-select`, and `@range-change` says which days to
 * load. `v-model:date` and `v-model:view` are the app's, or the calendar's own from
 * `defaultDate` and `defaultView`. The default slot sits in the toolbar, before the views; the
 * `sidebar` slot under the small month (`showMiniCalendar`). The server draws the frame and the
 * toolbar; the days come once mounted, on the browser's own day and in its words, as Alpine
 * draws them.
 */
export const EventCalendar = defineComponent({
    name: 'NeuraEventCalendar',
    inheritAttrs: false,
    props: {
        /** The app's events; the calendar draws them and never changes them. */
        events: { type: Array as PropType<readonly EventCalendarEvent[]>, default: undefined },
        /** The day shown, or in the month or week shown: YYYY-MM-DD (v-model:date). */
        date: { type: [String, Date] as PropType<string | Date | null>, default: undefined },
        /** The day to start on, without v-model:date: today. */
        defaultDate: { type: [String, Date] as PropType<string | Date | null>, default: undefined },
        /** v-model:view. */
        view: { type: String as PropType<EventCalendarViewName>, default: undefined },
        /** The view to start with, without v-model:view: month. */
        defaultView: { type: String as PropType<EventCalendarViewName>, default: undefined },
        /** The views offered, month, week, day and agenda; with one, no switcher. */
        views: { type: [String, Array] as PropType<EventCalendarViewName | EventCalendarViewName[]>, default: undefined },
        /** For the names of the days and months, and the hours. */
        locale: { type: String, default: undefined },
        /** 0 (Sunday) to 6. */
        firstDayOfWeek: { type: [Number, String] as PropType<number | string>, default: undefined },
        /** The first and last hour of the week and the day, 0 to 24. */
        hourStart: { type: [Number, String] as PropType<number | string>, default: undefined },
        hourEnd: { type: [Number, String] as PropType<number | string>, default: undefined },
        /** The hour the week and the day open on. */
        scrollTo: { type: [Number, String] as PropType<number | string>, default: undefined },
        /** A month to pick a date from, beside the calendar on a wide screen. */
        showMiniCalendar: { type: Boolean, default: false },
        /** Any CSS length. */
        height: { type: String, default: undefined },
        rounded: { type: String, default: undefined },
        shadow: { type: String, default: undefined },
        size: { type: String, default: undefined },
    },
    emits: {
        /** The arrows, Today, the small month or a day's heading: YYYY-MM-DD. */
        'update:date': (_date: string) => true,
        'update:view': (_view: EventCalendarViewName) => true,
        /** An event clicked, the app's own object: the view's `event-clicked`, also sent from the root. */
        eventClick: (_detail: EventCalendarEvents['event-clicked']) => true,
        /** A day of the month clicked: the view's `day-selected`. */
        daySelect: (_detail: EventCalendarEvents['day-selected']) => true,
        /** An hour of the week or the day clicked, 'YYYY-MM-DD HH:00': the view's `slot-selected`. */
        slotSelect: (_detail: EventCalendarEvents['slot-selected']) => true,
        /** The first and last day shown, once in the page and at each change: the view's `range-changed`. */
        rangeChange: (_detail: EventCalendarEvents['range-changed']) => true,
    },
    setup(props, { attrs, emit, slots }) {
        const kit = useNeuraKit();
        const version = ref(0);
        const ready = ref(false);
        const root = ref<HTMLElement | null>(null);
        const stage = ref<HTMLElement | null>(null);
        const scroller = ref<HTMLElement | null>(null);
        const look = computed(() => eventCalendarSettings(props, kit.value.config, kit.value.t));
        let alive = false;
        const engine = createEventCalendar(
            {
                root: () => root.value,
                stage: () => stage.value,
                scroller: () => scroller.value,
                events: () => props.events,
                render: () => alive && version.value++,
                dated: (date) => emit('update:date', date),
                viewed: (view) => emit('update:view', view),
                sent(name, detail) {
                    if (name === 'event-clicked') emit('eventClick', detail as EventCalendarEvents['event-clicked']);
                    else if (name === 'day-selected') emit('daySelect', detail as EventCalendarEvents['day-selected']);
                    else if (name === 'slot-selected') emit('slotSelect', detail as EventCalendarEvents['slot-selected']);
                    else emit('rangeChange', detail as EventCalendarEvents['range-changed']);
                },
            },
            () => look.value,
            { date: props.date !== undefined ? props.date : props.defaultDate, view: props.view ?? props.defaultView },
        );
        const firstDate = engine.state.date;

        onMounted(() => {
            alive = true;
            engine.attach();
            ready.value = true;
        });
        // What waits for the days to be drawn.
        onUpdated(() => {
            if (ready.value) engine.rendered();
        });
        onBeforeUnmount(() => {
            alive = false;
            engine.destroy();
        });

        // The app's date and view, when they change.
        watch([() => (props.date instanceof Date ? props.date.getTime() : props.date), () => props.view], ([date, view], [lastDate, lastView]) =>
            engine.given({ date: date === lastDate ? undefined : props.date, view: view === lastView ? undefined : view }),
        );

        return () => {
            void version.value;
            const settings = look.value;
            const { words, labels } = settings;
            const shown = engine.state.view;
            const drawing = ready.value ? engine.draw() : null;
            const tools = slots.default?.();
            const sidebar = settings.miniCalendar ? slots.sidebar?.() : undefined;

            return h('div', mergeProps({ class: settings.look.root, style: { height: settings.height } }, attrs, { ref: root }), [
                h('div', { class: settings.look.toolbar }, [
                    h('div', { class: at.nav }, [
                        h(Button, { variant: 'outline', size: 'sm', onClick: engine.today }, () => words.today),
                        h('div', { class: at.arrows }, [
                            h(Button, { variant: 'ghost', size: 'sm', icon: h(ChevronMiniIcon, { to: 'left' }), 'aria-label': words.previous, onClick: engine.previous }),
                            h(Button, { variant: 'ghost', size: 'sm', icon: h(ChevronMiniIcon, { to: 'right' }), 'aria-label': words.next, onClick: engine.next }),
                        ]),
                    ]),
                    h('h2', { class: settings.look.title, 'aria-live': 'polite' }, drawing?.title ?? ''),
                    h('div', { class: at.tools }, [
                        isBlank(tools) ? null : tools,
                        settings.views.length > 1
                            ? h(
                                  'div',
                                  { key: 'tabs', class: at.tabs, role: 'tablist', 'aria-label': words.views },
                                  settings.views.map((name) =>
                                      h(
                                          'button',
                                          {
                                              key: name,
                                              type: 'button',
                                              role: 'tab',
                                              onClick: () => engine.setView(name),
                                              'aria-selected': shown === name ? 'true' : 'false',
                                              class: cx('rounded-md px-2.5 py-1 text-sm font-medium transition-colors', shown === name ? 'bg-surface-raised text-fg shadow-sm' : 'text-fg-secondary hover:text-fg'),
                                          },
                                          labels[name],
                                      ),
                                  ),
                              )
                            : null,
                        // Compact view switcher on mobile.
                        settings.views.length > 1
                            ? h('div', { key: 'compact', class: at.compact }, [
                                  h(Dropdown, null, {
                                      button: () => h(Button, { variant: 'outline', size: 'sm', iconAfter: miniIcon('chevronDown') }, () => h('span', labels[shown])),
                                      menu: () => settings.views.map((name) => h(DropdownItem, { key: name, icon: miniIcon(name), onClick: () => engine.setView(name) }, () => labels[name])),
                                  }),
                              ])
                            : null,
                    ]),
                ]),

                h('div', { class: at.body }, [
                    settings.miniCalendar
                        ? h('div', { key: 'side', class: at.side }, [
                              h('div', { class: at.mini }, [
                                  h(Calendar, { defaultValue: firstDate, locale: settings.locale, firstDayOfWeek: settings.firstDay, class: at.miniCalendar, onSelect: (picked: unknown) => engine.goToDate(picked as string) }),
                              ]),
                              isBlank(sidebar) ? null : h('div', { class: at.sidebar }, sidebar),
                          ])
                        : null,
                    h('div', { key: 'stage', ref: stage, class: at.stage }, [
                        h('div', { key: 'month', class: at.frame, style: show(shown === 'month') }, monthOf(engine, drawing, settings)),
                        h('div', { key: 'grid', class: at.frame, style: show(shown === 'week' || shown === 'day') }, gridOf(engine, drawing, settings, scroller)),
                        h('div', { key: 'agenda', class: at.agenda, style: show(shown === 'agenda') }, agendaOf(engine, drawing, settings)),
                        drawing?.more ? moreOf(engine, drawing.more, settings) : null,
                    ]),
                ]),
            ]);
        };
    },
});
