import { computed, defineComponent, h, mergeProps, onBeforeUnmount, onMounted, onUpdated, ref, watch, type PropType, type Ref } from 'vue';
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
    type EventCalendarViewName,
} from '../../shared/src/event-calendar';
import { Button } from './button';
import { Calendar } from './calendar';
import { ChevronMiniIcon, MicroIcon } from './icons';
import { Dropdown, DropdownItem } from './menus';
import { useNeuraKit } from './provider';
import { isBlank } from './utils';

/** x-show: the element stays, hidden. */
const show = (on: boolean) => ({ display: on ? '' : 'none' });

/** The mini icons <neura::button> and <neura::dropdown.item> draw here. */
const miniIcon = (name: keyof typeof EVENT_CALENDAR_ICONS) =>
    h(
        'svg',
        { xmlns: 'http://www.w3.org/2000/svg', width: '20', height: '20', viewBox: '0 0 20 20', fill: 'currentColor', 'aria-hidden': 'true' },
        EVENT_CALENDAR_ICONS[name].map(({ d, evenOdd }) => h('path', { ...(evenOdd ? { 'fill-rule': 'evenodd', 'clip-rule': 'evenodd' } : {}), d })),
    );

/** <neura::icon>, outline. */
const outline = (name: keyof typeof EVENT_CALENDAR_OUTLINE, className: string) =>
    h(
        'svg',
        { 'data-slot': 'icon', class: className, stroke: 'currentColor', xmlns: 'http://www.w3.org/2000/svg', width: '24', height: '24', viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' },
        EVENT_CALENDAR_OUTLINE[name].map((d) => h('path', { d, 'stroke-width': '1.5', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })),
    );

/** A click on an event is not one on what it lies over. */
const opens = (engine: EventCalendarEngine, ev: EventCalendarEntry) => (event: Event) => {
    event.stopPropagation();
    engine.openEvent(ev, event.currentTarget as Element);
};
/** What an event answers to: a click, and in an `editable` calendar a drag and the keyboard. */
const answers = (engine: EventCalendarEngine, ev: EventCalendarEntry, editable: boolean) => ({
    onClick: opens(engine, ev),
    ...(editable ? { onPointerdown: (event: PointerEvent) => engine.takeEvent(event, ev), onKeydown: (event: KeyboardEvent) => engine.onEventKey(event, ev) } : {}),
});

/** The two ends an event is stretched by. */
const gripsOf = (engine: EventCalendarEngine, ev: EventCalendarEntry, { start, end }: { start: boolean; end: boolean }) => [
    h('span', { class: 'nk-ec-grip', 'data-end': 'start', style: show(start), onPointerdown: (event: PointerEvent) => engine.takeEvent(event, ev, 'start') }),
    h('span', { class: 'nk-ec-grip', 'data-end': 'end', style: show(end), onPointerdown: (event: PointerEvent) => engine.takeEvent(event, ev, 'end') }),
];

/** An event over days: in a week of the month, or above the hours. */
const barOf = (engine: EventCalendarEngine, { key, ev, attrs, style, time, grips }: EventCalendarBar, { look, editable }: EventCalendarSettings) =>
    h('button', { key: `event-${key}`, type: 'button', 'data-event': '', class: look.bar, ...attrs, style, ...answers(engine, ev, editable) }, [
        h('span', { class: 'nk-ec-dot', style: show(!ev.long) }),
        h('span', { class: 'nk-ec-title' }, ev.title),
        h('span', { class: look.barTime, style: show(!ev.allDay) }, time),
        ...(editable ? gripsOf(engine, ev, grips) : []),
    ]);

/** An event in the hours of a day. */
const blockOf = (engine: EventCalendarEngine, { key, ev, attrs, style, range, showRange, showLocation }: EventCalendarBlock, { look, editable }: EventCalendarSettings) =>
    h('button', { key: `event-${key}`, type: 'button', 'data-event': '', class: look.block, ...attrs, style, ...answers(engine, ev, editable) }, [
        h('span', { class: 'nk-ec-title' }, ev.title),
        h('span', { class: 'nk-ec-meta', style: show(showRange) }, range),
        h('span', { class: 'nk-ec-meta', style: show(showLocation) }, ev.location ?? ''),
        ...(editable ? gripsOf(engine, ev, { start: ev.editable, end: ev.editable }) : []),
    ]);

function monthOf(engine: EventCalendarEngine, drawing: EventCalendarDrawing | null, settings: EventCalendarSettings, weeks: Ref<HTMLElement | null>) {
    const { look, editable } = settings;

    return [
        h(
            'div',
            { class: at.weekdays },
            drawing?.weekDays.map((day, index) => h('div', { key: index, class: look.weekday }, [h('span', { class: at.weekdayShort }, day.short), h('span', { class: at.weekdayNarrow }, day.narrow)])),
        ),
        h(
            'div',
            { ref: weeks, class: at.weeks, ...(editable ? { onPointerdown: (event: PointerEvent) => engine.takeEmpty(event, 'days') } : {}) },
            drawing?.weeks.map((week) =>
                h('div', { key: week.key, class: 'nk-ec-week' }, [
                    ...week.days.map((day) =>
                        h('div', { key: day.key, 'data-cell': '', class: 'nk-ec-day', ...day.attrs, onClick: (event: Event) => engine.selectDay(day.key, event) }, [h('span', { class: look.number, 'aria-label': day.label }, String(day.date))]),
                    ),
                    ...week.bars.map((bar) => barOf(engine, bar, settings)),
                    ...week.more.map((day) =>
                        h(
                            'button',
                            {
                                key: `more-${day.key}`,
                                type: 'button',
                                'data-event': '',
                                class: look.more,
                                style: day.style,
                                'aria-label': day.text,
                                onClick: (event: Event) => {
                                    event.stopPropagation();
                                    engine.showMore(day.key, event.currentTarget as Element);
                                },
                            },
                            [h('span', { class: 'nk-ec-more-full' }, day.text), h('span', { class: 'nk-ec-more-short' }, day.short)],
                        ),
                    ),
                ]),
            ),
        ),
    ];
}

/** The hours of a week or a day: headings, the events that last all day, and the grid that scrolls. */
function gridOf(engine: EventCalendarEngine, drawing: EventCalendarDrawing | null, settings: EventCalendarSettings, scroller: Ref<HTMLElement | null>, columns: Ref<HTMLElement | null>) {
    const { look, words, editable } = settings;
    const { scrollbar } = engine.state;
    const room = { paddingInlineEnd: scrollbar ? `${scrollbar}px` : '' };

    return [
        h('div', { class: at.headings, style: room }, [
            h('div', { key: 'gutter', class: look.gutterHead }),
            ...(drawing?.columns ?? []).map((column) =>
                h('button', { key: column.key, type: 'button', class: look.heading, 'data-today': column.today, onClick: () => engine.goToDate(column.key, 'day') }, [
                    h('span', column.weekday),
                    h('span', { class: look.headingDay }, String(column.day)),
                ]),
            ),
        ]),

        h('div', { class: at.allDay, style: { ...room, ...show(drawing?.allDay.shown ?? false) } }, [
            h('div', { class: look.allDayLabel }, words.allDay),
            h(
                'div',
                { class: 'nk-ec-allday', style: drawing?.allDay.style },
                drawing?.allDay.bars.map((bar) => barOf(engine, bar, settings)),
            ),
        ]),

        h('div', { ref: scroller, class: at.scroll }, [
            h('div', { class: at.grid, style: { height: drawing?.gridHeight } }, [
                h('div', { class: look.gutter }, [
                    ...(drawing?.hours ?? []).map(({ hour, label, top, shown }) => h('span', { key: hour, class: look.hour, style: { ...show(shown), top } }, label)),
                    drawing?.now ? h('span', { key: 'now', class: look.nowTime, style: { top: drawing.now.top } }, drawing.now.label) : null,
                ]),
                h(
                    'div',
                    { ref: columns, class: 'nk-ec-columns', ...(editable ? { onPointerdown: (event: PointerEvent) => engine.takeEmpty(event, 'hours') } : {}) },
                    drawing?.columns.map((column) =>
                        h('div', { key: column.key, class: 'nk-ec-column', 'data-today': column.today }, [
                            ...drawing!.hours.map(({ hour }) => h('div', { key: `hour-${hour}`, class: 'nk-ec-slot', onClick: (event: Event) => engine.selectSlot(column.date, hour, event) })),
                            ...column.blocks.map((block) => blockOf(engine, block, settings)),
                            column.slot
                                ? h('div', { key: 'new', class: look.slot, style: column.slot.style }, [h('span', { class: 'nk-ec-title' }, words.newEvent), h('span', { class: 'nk-ec-meta' }, column.slot.range)])
                                : null,
                            drawing!.now && column.today ? h('div', { key: 'now', class: 'nk-ec-now', style: { top: drawing!.now.top } }) : null,
                        ]),
                    ),
                ),
            ]),
        ]),
    ];
}

/** The month's days that have events, one under the other. */
function agendaOf(engine: EventCalendarEngine, drawing: EventCalendarDrawing | null, { look, words, editable }: EventCalendarSettings) {
    return [
        drawing && drawing.agenda.length === 0 ? h('div', { key: 'empty', class: at.empty }, [outline('calendar', at.emptyIcon), h('p', { class: at.emptyText }, words.empty)]) : null,
        ...(drawing?.agenda ?? []).map((group) =>
            h('section', { key: group.key, class: look.group, 'data-today': group.today, 'aria-label': group.label }, [
                h('div', { class: look.groupDate }, [h('span', { class: look.groupDay }, String(group.day)), h('span', { class: at.groupWeekday }, group.weekday)]),
                h(
                    'div',
                    { class: at.groupEvents },
                    group.events.map(({ key, ev, time }) =>
                        h(
                            'button',
                            {
                                key,
                                type: 'button',
                                'data-event': '',
                                class: 'nk-ec-row nk-ec-agenda-row',
                                'data-event-id': ev.id,
                                'data-color': ev.color,
                                onClick: opens(engine, ev),
                                ...(editable ? { onKeydown: (event: KeyboardEvent) => engine.onEventKey(event, ev) } : {}),
                            },
                            [
                                h('span', { class: 'nk-ec-dot' }),
                                h('span', { class: 'nk-ec-row-time' }, time),
                                h('span', { class: at.rowTitle }, ev.title),
                                h('span', { class: 'nk-ec-row-place', style: show(Boolean(ev.location)) }, ev.location ?? ''),
                            ],
                        ),
                    ),
                ),
            ]),
        ),
    ];
}

const closing = (engine: EventCalendarEngine, label: string, className?: string) => h(Button, { variant: 'ghost', size: 'xs', icon: h(MicroIcon, { name: 'x-mark' }), class: className, onClick: engine.close, 'aria-label': label });

/** All the events of one day, over it. */
const moreOf = (engine: EventCalendarEngine, more: NonNullable<EventCalendarDrawing['more']>, { words, editable }: EventCalendarSettings) =>
    h('div', { key: 'more' }, [
        h('div', { class: at.veil, onClick: engine.close }),
        h('div', { class: at.more, 'data-side': 'bottom', 'data-align': 'start', role: 'dialog', 'aria-label': more.label, style: more.style }, [
            h('div', { class: at.moreHead }, [h('span', { class: at.moreTitle }, more.label), closing(engine, words.close)]),
            h(
                'div',
                { class: at.moreEvents },
                more.events.map(({ key, ev, time }) =>
                    h(
                        'button',
                        {
                            key,
                            type: 'button',
                            'data-event': '',
                            class: 'nk-ec-row',
                            'data-color': ev.color,
                            onClick: opens(engine, ev),
                            ...(editable ? { onPointerdown: (event: PointerEvent) => engine.takeEvent(event, ev, 'move', more.key) } : {}),
                        },
                        [h('span', { class: 'nk-ec-dot' }), h('span', { class: at.moreText }, ev.title), h('span', { class: at.moreTime, style: show(!ev.long) }, time)],
                    ),
                ),
            ),
        ]),
    ]);

/** About one event, beside it. */
const cardOf = (engine: EventCalendarEngine, { ev, when, side, style }: NonNullable<EventCalendarDrawing['card']>, { words, editable }: EventCalendarSettings) =>
    h('div', { key: `card-${ev.id}` }, [
        h('div', { class: at.veil, onClick: engine.close }),
        h('div', { class: at.card, role: 'dialog', tabindex: '-1', 'aria-label': ev.title, 'data-side': side, 'data-align': 'start', 'data-color': ev.color, style }, [
            h('div', { class: at.cardHead }, [
                h('span', { class: 'nk-ec-dot mt-1.5' }),
                h('div', { class: at.cardBody }, [h('p', { class: at.cardTitle }, ev.title), h('p', { class: at.cardWhen }, when)]),
                closing(engine, words.close, at.cardClose),
            ]),
            h('div', { class: at.cardMore, style: show(Boolean(ev.location || ev.description)) }, [
                h('p', { class: at.cardPlace, style: show(Boolean(ev.location)) }, [outline('place', at.cardPlaceIcon), h('span', { class: at.cardPlaceText }, ev.location ?? '')]),
                h('p', { class: at.cardText, style: show(Boolean(ev.description)) }, [outline('text', at.cardTextIcon), h('span', { class: at.cardTextBody }, ev.description ?? '')]),
            ]),
            editable
                ? h('div', { class: at.cardActions, style: show(ev.editable) }, [
                      h(Button, { variant: 'ghost', size: 'sm', icon: miniIcon('pencil'), onClick: () => engine.ask('event-edit', ev) }, () => words.edit),
                      h(Button, { variant: 'danger-ghost', size: 'sm', icon: miniIcon('trash'), class: 'ms-auto', onClick: () => engine.ask('event-delete', ev) }, () => words.delete),
                  ])
                : null,
        ]),
    ]);

/** What is dragged over days, under the pointer: the engine moves it. */
function carriedOf(drawn: EventCalendarDrawing['carried'] | undefined, carried: Ref<HTMLElement | null>) {
    const text = drawn?.text;

    return h('div', { key: 'carried', ref: carried, class: 'nk-ec-carried', popover: 'manual', 'aria-hidden': 'true', style: show(Boolean(text)), 'data-away': drawn?.away }, [
        h('div', { class: 'nk-ec-carried-card', 'data-color': text?.color }, [
            h('span', { class: 'nk-ec-dot' }),
            h('span', { class: at.carriedText }, text?.title ?? ''),
            h('span', { class: 'nk-ec-carried-copy', style: show(Boolean(text?.copy)) }, '+'),
        ]),
        h('span', { class: 'nk-ec-carried-place', style: show(Boolean(text?.place)) }, text?.place ?? ''),
    ]);
}

/** The event of the component for each one the view sends. */
const TOLD = {
    'event-clicked': 'eventClick',
    'day-selected': 'daySelect',
    'slot-selected': 'slotSelect',
    'range-changed': 'rangeChange',
    'event-moved': 'eventMove',
    'event-resized': 'eventResize',
    'event-copied': 'eventCopy',
    'event-dropped': 'eventDrop',
    'event-edit': 'eventEdit',
    'event-delete': 'eventDelete',
} as const satisfies Record<keyof EventCalendarEvents, string>;

/**
 * <neura::event-calendar> in Vue, drawn as its Blade view draws it and run as its script runs it
 * (shared/src/event-calendar.ts): a month, a week, a day or a list of events, with a toolbar to
 * move through them. The app owns the events: what is clicked comes back in `@event-click`,
 * `@day-select` and `@slot-select`, and `@range-change` says which days to load. `editable`, they
 * are moved, stretched, copied and drawn by hand or from the keyboard: each change is shown at
 * once and told, and Ctrl + Z takes it back. `v-model:date` and `v-model:view` are the app's, or
 * the calendar's own from `defaultDate` and `defaultView`. The default slot sits in the toolbar,
 * after the views; the `sidebar` slot under the small month (`showMiniCalendar`). The server draws
 * the frame and the toolbar; the days come once mounted, on the browser's own day and in its
 * words, as Alpine draws them.
 */
export const EventCalendar = defineComponent({
    name: 'NeuraEventCalendar',
    inheritAttrs: false,
    props: {
        /** The app's events. What is moved here is shown at once and told; the events given next win. */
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
        /** Events are moved, stretched, copied and drawn, by hand or from the keyboard. */
        editable: { type: Boolean, default: false },
        /** Minutes a drag moves by: 15. */
        snap: { type: [Number, String] as PropType<number | string>, default: undefined },
        /** A click on an event opens a card about it. */
        details: { type: Boolean, default: false },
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
        /** An hour clicked, or the hours or the days a new event was drawn over: the view's `slot-selected`. */
        slotSelect: (_detail: EventCalendarEvents['slot-selected']) => true,
        /** The first and last day shown, once in the page and at each change: the view's `range-changed`. */
        rangeChange: (_detail: EventCalendarEvents['range-changed']) => true,
        /** An event somewhere else (`editable`): the view's `event-moved`. `revert()` puts it back. */
        eventMove: (_detail: EventCalendarEvents['event-moved']) => true,
        /** An event longer or shorter: the view's `event-resized`. */
        eventResize: (_detail: EventCalendarEvents['event-resized']) => true,
        /** Dragged with Alt or Ctrl, an event to add: the view's `event-copied`. */
        eventCopy: (_detail: EventCalendarEvents['event-copied']) => true,
        /** Something of the page, an element with `data-calendar-event`, let go over a day: the view's `event-dropped`. */
        eventDrop: (_detail: EventCalendarEvents['event-dropped']) => true,
        /** Edit, on an event's card (`details`): the view's `event-edit`. */
        eventEdit: (_detail: EventCalendarEvents['event-edit']) => true,
        /** Delete, on its card or from the keyboard: the view's `event-delete`. The app takes it away. */
        eventDelete: (_detail: EventCalendarEvents['event-delete']) => true,
    },
    setup(props, { attrs, emit, slots }) {
        const kit = useNeuraKit();
        const version = ref(0);
        const ready = ref(false);
        const root = ref<HTMLElement | null>(null);
        const stage = ref<HTMLElement | null>(null);
        const weeks = ref<HTMLElement | null>(null);
        const scroller = ref<HTMLElement | null>(null);
        const columns = ref<HTMLElement | null>(null);
        const carried = ref<HTMLElement | null>(null);
        const look = computed(() => eventCalendarSettings(props, kit.value.config, kit.value.t));
        let alive = false;
        const engine = createEventCalendar(
            {
                root: () => root.value,
                stage: () => stage.value,
                weeks: () => weeks.value,
                scroller: () => scroller.value,
                columns: () => columns.value,
                carried: () => carried.value,
                events: () => props.events,
                render: () => alive && version.value++,
                dated: (date) => emit('update:date', date),
                viewed: (view) => emit('update:view', view),
                sent: (name, detail) => (emit as (name: string, detail: unknown) => void)(TOLD[name], detail),
            },
            () => look.value,
            { date: props.date !== undefined ? props.date : props.defaultDate, view: props.view ?? props.defaultView },
        );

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

        // The app's date and view, when they change, and the views it offers.
        watch([() => (props.date instanceof Date ? props.date.getTime() : props.date), () => props.view, () => look.value.views.join()], ([date, view], [lastDate, lastView]) =>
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
            const offers = (...names: EventCalendarViewName[]) => settings.views.some((name) => names.includes(name));

            return h('div', mergeProps({ 'data-slot': 'event-calendar', class: settings.look.root, style: settings.style }, attrs, { ref: root, 'data-dragging': drawing?.dragging, onKeydown: engine.onKey }), [
                h('div', { class: settings.look.toolbar }, [
                    h('div', { class: at.nav }, [
                        h(Button, { variant: 'ghost', size: 'sm', icon: h(ChevronMiniIcon, { to: 'left' }), 'aria-label': words.previous, onClick: engine.previous }),
                        h(Button, { variant: 'ghost', size: 'sm', icon: h(ChevronMiniIcon, { to: 'right' }), 'aria-label': words.next, onClick: engine.next }),
                    ]),
                    h('h2', { class: settings.look.title, 'aria-live': 'polite' }, drawing?.title ?? ''),
                    h('div', { class: at.tools }, [
                        h(Button, { variant: 'outline', size: 'sm', onClick: engine.today }, () => words.today),
                        settings.views.length > 1
                            ? h(
                                  'div',
                                  { key: 'tabs', class: at.tabs, role: 'tablist', 'aria-label': words.views },
                                  settings.views.map((name) =>
                                      h('button', { key: name, type: 'button', role: 'tab', onClick: () => engine.setView(name), 'aria-selected': shown === name ? 'true' : 'false', class: at.tab }, labels[name]),
                                  ),
                              )
                            : null,
                        // Narrow: the views in a menu.
                        settings.views.length > 1
                            ? h('div', { key: 'compact', class: at.compact }, [
                                  h(Dropdown, null, {
                                      button: () => h(Button, { variant: 'outline', size: 'sm', iconAfter: miniIcon('chevronDown') }, () => h('span', labels[shown])),
                                      menu: () => settings.views.map((name) => h(DropdownItem, { key: name, icon: miniIcon(name), onClick: () => engine.setView(name) }, () => labels[name])),
                                  }),
                              ])
                            : null,
                        isBlank(tools) ? null : tools,
                    ]),
                ]),

                h('div', { class: at.body }, [
                    settings.miniCalendar
                        ? h('div', { key: 'side', class: at.side }, [
                              h('div', { class: at.mini }, [
                                  h(Calendar, { modelValue: engine.state.date, locale: settings.locale, firstDayOfWeek: settings.firstDay, class: at.miniCalendar, onSelect: (picked: unknown) => engine.goToDate(picked as string) }),
                              ]),
                              isBlank(sidebar) ? null : h('div', { class: at.sidebar }, sidebar),
                          ])
                        : null,
                    h('div', { key: 'stage', ref: stage, class: at.stage }, [
                        offers('month') ? h('div', { key: 'month', 'data-view': 'month', class: at.frame, style: show(shown === 'month') }, monthOf(engine, drawing, settings, weeks)) : null,
                        offers('week', 'day')
                            ? h('div', { key: 'grid', 'data-view': shown === 'day' ? 'day' : 'week', class: at.frame, style: show(shown === 'week' || shown === 'day') }, gridOf(engine, drawing, settings, scroller, columns))
                            : null,
                        offers('agenda') ? h('div', { key: 'agenda', 'data-view': 'agenda', class: at.agenda, style: show(shown === 'agenda') }, agendaOf(engine, drawing, settings)) : null,
                        drawing?.more ? moreOf(engine, drawing.more, settings) : null,
                        drawing?.card ? cardOf(engine, drawing.card, settings) : null,
                    ]),
                ]),

                carriedOf(drawing?.carried, carried),
                h('span', { class: 'sr-only', role: 'status' }, drawing?.announcement ?? ''),
            ]);
        };
    },
});
