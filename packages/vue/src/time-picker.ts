import { computed, defineComponent, Fragment, h, mergeProps, onBeforeUnmount, onMounted, onUpdated, ref, watch, type PropType, type VNode } from 'vue';
import { anchor } from '../../shared/src/anchor';
import { menuClass } from '../../shared/src/presence';
import {
    TIME_COLUMNS_HEAD_CLASS,
    TIME_COLUMNS_ICON_CLASS,
    TIME_COLUMNS_LABEL_CLASS,
    TIME_COLUMNS_LISTS_CLASS,
    TIME_COLUMNS_ROOT_CLASS,
    TIME_COLUMNS_SHOWN_CLASS,
    TIME_PICKER_FIELD_BOX_CLASS,
    TIME_PICKER_PANEL_CLASS,
    TIME_PICKER_ROOT_CLASS,
    TIME_PICKER_ROWS_CLASS,
    TIME_PICKER_ROW_CLASS,
    createTimeColumns,
    createTimePicker,
    timeColumnsSettings,
    timeOptionClass,
    timePickerEmpty,
    timePickerSettings,
    type TimeBounds,
    type TimeKind,
    type TimeOption,
    type TimePickerEngine,
    type TimePickerValue,
    type TimeRow,
} from '../../shared/src/time-picker';
import { cx } from '../../shared/src/utils';
import { Button } from './button';
import { OutlineIcon, PlusMiniIcon, XMarkIcon } from './icons';
import { Input } from './input';
import { useMenuPresence } from './presence';
import { useNeuraKit } from './provider';

const json = (value: unknown) => JSON.stringify(value);

/**
 * <neura::time-picker.columns> in Vue, drawn as its Blade view draws it and run as its inline
 * Alpine runs it (shared/src/time-picker.ts): an hour list, a minute list and, on a 12-hour
 * clock, AM / PM, that pick a 24-hour HH:mm, kept inside `bounds`. `v-model` gives the time
 * (its changes from outside bring the selection into view) and hears each pick that changes
 * it; `select` (and the view's `time-selected`, sent from the root) hears every pick. The
 * lists are drawn once mounted, in the browser's own words for the time, as Alpine draws them.
 */
export const TimePickerColumns = defineComponent({
    name: 'NeuraTimePickerColumns',
    inheritAttrs: false,
    props: {
        /** The time, HH:mm (v-model). */
        modelValue: { type: String as PropType<string | null>, default: undefined },
        /** The time to start with, without v-model. */
        defaultValue: { type: String as PropType<string | null>, default: undefined },
        /** The earliest and latest HH:mm. */
        bounds: { type: Object as PropType<TimeBounds | null>, default: null },
        disabled: { type: Boolean, default: false },
        /** 12 or 24; the locale's without it. */
        hourCycle: { type: [Number, String] as PropType<number | string | null>, default: null },
        /** 1, 5, 10, 15 or 30 (5 otherwise). */
        minuteStep: { type: [Number, String] as PropType<number | string | null>, default: 5 },
        locale: { type: String, default: 'en' },
        /** Written over the lists, in place of the clock. */
        label: { type: String as PropType<string | null>, default: null },
        size: { type: String as PropType<string | null>, default: null },
        /** Inside the picker: `time-selected` stays in (the view's `.stop`). */
        contained: { type: Boolean, default: false },
    },
    emits: {
        /** A pick that changes the time. */
        'update:modelValue': (time: string) => typeof time === 'string',
        /** Every pick, the same time again included. */
        select: (time: string) => typeof time === 'string',
    },
    setup(props, { attrs, emit }) {
        const kit = useNeuraKit();
        const version = ref(0);
        const ready = ref(false);
        const root = ref<HTMLElement | null>(null);
        const look = computed(() => timeColumnsSettings({ hourCycle: props.hourCycle, minuteStep: props.minuteStep, locale: props.locale, label: props.label, size: props.size }, kit.value.config, kit.value.t));
        let alive = false;
        const engine = createTimeColumns(
            {
                root: () => root.value,
                render: () => alive && version.value++,
                selected(time) {
                    if (!props.contained) root.value?.dispatchEvent(new CustomEvent('time-selected', { detail: { time }, bubbles: true, composed: true, cancelable: true }));
                    emit('select', time);
                },
                changed: (time) => emit('update:modelValue', time),
            },
            {
                cycle: () => look.value.cycle,
                step: () => look.value.step,
                locale: () => look.value.locale,
                bounds: () => props.bounds,
                disabled: () => props.disabled,
            },
            (props.modelValue !== undefined ? props.modelValue : props.defaultValue) ?? '',
        );

        onMounted(() => {
            alive = true;
            engine.attach();
            ready.value = true;
        });
        onBeforeUnmount(() => {
            alive = false;
            engine.destroy();
        });
        // A $nextTick asked for, once drawn.
        onUpdated(() => engine.rendered());

        watch([() => look.value.cycle, () => look.value.locale], () => engine.refresh());
        watch(
            () => props.modelValue,
            (value) => {
                if (value !== undefined) engine.setTime(value ?? '');
            },
        );

        const list = (kind: TimeKind, label: string, options: TimeOption[] | null) =>
            h(
                'div',
                { role: 'listbox', 'aria-label': label, class: look.value.column, onKeydown: (event: KeyboardEvent) => engine.keydown(event, kind) },
                (options ?? []).map((option) =>
                    h(
                        'button',
                        {
                            key: option.value,
                            type: 'button',
                            role: 'option',
                            class: timeOptionClass(look.value.option, look.value.selected, option),
                            'aria-selected': option.selected ? 'true' : 'false',
                            disabled: props.disabled || option.disabled,
                            tabindex: option.tabindex,
                            onClick: () => engine.pick(kind, option.value),
                        },
                        option.label,
                    ),
                ),
            );

        return () => {
            void version.value;
            const settings = look.value;
            const model = ready.value ? engine.model() : null;

            return h('div', { ...attrs, ref: root, class: cx(TIME_COLUMNS_ROOT_CLASS, attrs.class as string), role: 'group', 'aria-label': settings.labels.time, 'data-slot': 'time-columns' }, [
                // Lines up with the calendar's month caption.
                h('div', { class: TIME_COLUMNS_HEAD_CLASS }, [
                    settings.label !== null ? h('span', { class: TIME_COLUMNS_LABEL_CLASS }, settings.label) : h(OutlineIcon, { name: 'clock', class: TIME_COLUMNS_ICON_CLASS, 'data-slot': 'icon' }),
                    h('span', { class: TIME_COLUMNS_SHOWN_CLASS }, model ? model.shown || '--:--' : ''),
                ]),
                // A 0px basis: the columns fill the calendar's height without adding to it.
                h('div', { class: TIME_COLUMNS_LISTS_CLASS }, [
                    list('hour', settings.labels.hour, model?.hours ?? null),
                    list('minute', settings.labels.minute, model?.minutes ?? null),
                    ready.value && engine.state.cycle === 12 ? list('period', settings.labels.period, model?.periods ?? null) : null,
                ]),
            ]);
        };
    },
});

type Settings = ReturnType<typeof timePickerSettings>;

/** A row: its field, and the columns under it, placed and shown as x-anchor and x-show do. */
const TimePickerRow = defineComponent({
    name: 'NeuraTimePickerRow',
    props: {
        engine: { type: Object as PropType<TimePickerEngine>, required: true },
        row: { type: Object as PropType<TimeRow>, required: true },
        open: { type: Boolean, required: true },
        settings: { type: Object as PropType<Settings>, required: true },
        /** Redrawn with the picker: its engine's rows change in place. */
        version: { type: Number, required: true },
    },
    setup(props) {
        const box = ref<HTMLElement | null>(null);
        const panel = ref<HTMLElement | null>(null);
        const presence = useMenuPresence(() => props.open, panel);
        let unanchor: (() => void) | undefined;
        // x-anchor.bottom-start.offset.8="$el.previousElementSibling": below the field, or above.
        onMounted(() => {
            if (box.value && panel.value) unanchor = anchor(box.value, panel.value, { placement: 'bottom-start', offset: 8 });
        });
        onBeforeUnmount(() => unanchor?.());

        const columns = (part: 'start' | 'end', label: string | null) =>
            h(TimePickerColumns, {
                contained: true,
                modelValue: part === 'start' ? props.row.start : props.row.end,
                bounds: props.engine.boundsFor(props.row, part),
                disabled: props.settings.disabled,
                onSelect: (time: string) => (part === 'start' ? props.engine.pickStart(props.row, time) : props.engine.pickEnd(props.row, time)),
                label,
                hourCycle: props.settings.cycle,
                minuteStep: props.settings.minuteStep,
                locale: props.settings.locale,
                size: props.settings.size,
            });

        return () => {
            void props.version;
            const { engine, row, settings } = props;

            return h('div', { class: TIME_PICKER_ROW_CLASS, 'data-slot': 'time-picker-row' }, [
                h('div', { ref: box, class: TIME_PICKER_FIELD_BOX_CLASS }, [
                    h(Input, {
                        name: '',
                        readonly: true,
                        modelValue: engine.describe(row),
                        onClick: () => engine.open(row),
                        onKeydown: (event: KeyboardEvent) => {
                            if (event.key !== 'Enter' && event.key !== 'ArrowDown') return;
                            event.preventDefault();
                            engine.open(row);
                        },
                        placeholder: settings.placeholder,
                        disabled: settings.disabled,
                        invalid: settings.invalid,
                        size: settings.sizes.field,
                        rounded: settings.rounded ?? undefined,
                        shadow: settings.shadow ?? undefined,
                        rightIcon: h(OutlineIcon, { name: 'clock' }),
                        class: 'cursor-pointer',
                    }),
                ]),
                // Right after the field, so the open motion grows out of it.
                h(
                    'div',
                    {
                        ref: panel,
                        class: menuClass(TIME_PICKER_PANEL_CLASS, presence.stage.value),
                        'data-side': 'bottom',
                        'data-align': 'start',
                        // An object always: Vue drops the whole style for none, and with it the place x-anchor wrote.
                        style: presence.mounted.value ? {} : { display: 'none' },
                    },
                    [
                        h('div', { class: settings.box }, [
                            h('div', { class: settings.startList }, [columns('start', settings.range ? settings.fromLabel : null)]),
                            settings.range ? h('div', { class: settings.endList }, [columns('end', settings.toLabel)]) : null,
                        ]),
                    ],
                ),
                settings.multiple
                    ? h(Button, { type: 'button', variant: 'ghost', size: 'sm', icon: XMarkIcon, onClick: () => engine.remove(row), disabled: settings.disabled, 'aria-label': settings.removeLabel })
                    : null,
            ]);
        };
    },
});

/**
 * <neura::time-picker> in Vue, drawn as its Blade view draws it and run as its inline Alpine
 * runs it (shared/src/time-picker.ts): a time, a From – To range (`range`), or several of
 * either (`multiple`), each a read-only field that opens the time columns under it. Times are
 * 24-hour HH:mm whatever the clock shown; `v-model` gives the value and hears each pick that
 * changes it. The rows are drawn once mounted, in the browser's own words for the time, as
 * Alpine draws them.
 */
export const TimePicker = defineComponent({
    name: 'NeuraTimePicker',
    inheritAttrs: false,
    props: {
        /** '09:00'; { start, end }; ['08:00', '20:00']; [{ start, end }, …] (v-model). */
        modelValue: { type: [String, Object, Array] as PropType<TimePickerValue>, default: undefined },
        /** The value to start with, without v-model. */
        defaultValue: { type: [String, Object, Array] as PropType<TimePickerValue>, default: undefined },
        name: { type: String as PropType<string | null>, default: undefined },
        placeholder: { type: String as PropType<string | null>, default: undefined },
        disabled: { type: Boolean, default: false },
        locale: { type: String, default: undefined },
        hourCycle: { type: [Number, String] as PropType<number | string | null>, default: undefined },
        minuteStep: { type: [Number, String] as PropType<number | string | null>, default: undefined },
        min: { type: String as PropType<string | null>, default: undefined },
        max: { type: String as PropType<string | null>, default: undefined },
        range: { type: Boolean, default: false },
        multiple: { type: Boolean, default: false },
        addLabel: { type: String as PropType<string | null>, default: undefined },
        size: { type: String as PropType<string | null>, default: undefined },
        rounded: { type: String as PropType<string | null>, default: undefined },
        shadow: { type: String as PropType<string | null>, default: undefined },
        /** What a validation error on `name` gives in Blade. */
        invalid: { type: Boolean, default: false },
    },
    emits: {
        /** A pick that changes the value. */
        'update:modelValue': (_value: TimePickerValue) => true,
    },
    setup(props, { attrs, emit }) {
        const kit = useNeuraKit();
        const version = ref(0);
        const ready = ref(false);
        const root = ref<HTMLElement | null>(null);
        const settings = computed(() => {
            const { modelValue: _model, defaultValue: _default, ...rest } = props;
            return timePickerSettings(rest, kit.value.config, kit.value.t);
        });
        const controlled = () => props.modelValue !== undefined;
        let alive = false;
        const given = controlled() ? props.modelValue : props.defaultValue;
        const engine = createTimePicker(
            {
                render: () => alive && version.value++,
                changed: (value) => emit('update:modelValue', value),
                root: () => root.value,
            },
            {
                range: () => settings.value.range,
                multiple: () => settings.value.multiple,
                locked: () => settings.value.disabled,
                locale: () => settings.value.locale,
                cycle: () => settings.value.cycle,
                min: () => props.min,
                max: () => props.max,
            },
            given === undefined ? timePickerEmpty(settings.value.range, settings.value.multiple) : given,
        );

        onMounted(() => {
            alive = true;
            engine.attach();
            ready.value = true;
        });
        onBeforeUnmount(() => {
            alive = false;
            engine.destroy();
        });

        // The app's value, when it changes: as the view's $watch, by what it holds.
        watch(
            () => json(props.modelValue),
            () => {
                if (controlled()) engine.setValue(props.modelValue as TimePickerValue);
            },
        );

        return () => {
            const tick = version.value;
            const look = settings.value;
            const state = engine.state;
            const first = state.rows[0];
            const name = look.name;
            let hidden: VNode[] | VNode | null = null;
            if (name !== null) {
                if (look.multiple) {
                    hidden = ready.value
                        ? engine.posted().map((row, index) =>
                              h(
                                  'div',
                                  { key: row.id, hidden: true },
                                  look.range
                                      ? [h('input', { type: 'hidden', name: `${name}[${index}][start]`, value: row.start }), h('input', { type: 'hidden', name: `${name}[${index}][end]`, value: row.end })]
                                      : [h('input', { type: 'hidden', name: `${name}[]`, value: row.start })],
                              ),
                          )
                        : null;
                } else if (look.range) {
                    hidden = h(Fragment, [h('input', { type: 'hidden', name: `${name}[start]`, value: first?.start ?? '' }), h('input', { type: 'hidden', name: `${name}[end]`, value: first?.end ?? '' })]);
                } else {
                    hidden = h('input', { type: 'hidden', name, value: first?.start ?? '' });
                }
            }

            return h(
                'div',
                mergeProps({ class: TIME_PICKER_ROOT_CLASS }, attrs, {
                    ref: root,
                    'data-slot': 'time-picker',
                    onKeydown: (event: KeyboardEvent) => event.key === 'Escape' && engine.escape(),
                }),
                [
                    hidden,
                    h('div', { class: TIME_PICKER_ROWS_CLASS }, [
                        ...(ready.value ? state.rows.map((row) => h(TimePickerRow, { key: row.id, engine, row, open: state.editing === row.id, settings: look, version: tick })) : []),
                        look.multiple
                            ? h('div', null, [h(Button, { type: 'button', variant: 'ghost', size: 'sm', icon: PlusMiniIcon, onClick: () => engine.add(), disabled: look.disabled }, () => look.addLabel)])
                            : null,
                    ]),
                ],
            );
        };
    },
});
