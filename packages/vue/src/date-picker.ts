import { computed, defineComponent, h, mergeProps, nextTick, onBeforeUnmount, onMounted, ref, watch, type PropType } from 'vue';
import { anchor } from '../../shared/src/anchor';
import { DATE_PICKER_PANEL_CLASS, DATE_PICKER_ROOT_CLASS, createDatePicker, datePickerEmpty, datePickerSettings, type DatePickerValue } from '../../shared/src/date-picker';
import { menuClass } from '../../shared/src/presence';
import { Calendar } from './calendar';
import { OutlineIcon } from './icons';
import { Input } from './input';
import { useMenuPresence } from './presence';
import { useNeuraKit } from './provider';
import { TimePickerColumns } from './time-picker';

const json = (value: unknown) => JSON.stringify(value);

/**
 * <neura::date-picker> in Vue, drawn as its Blade view draws it and run as its inline Alpine
 * runs it (shared/src/date-picker.ts): a read-only field that opens the calendar under it, for
 * one day, several (`multiple`) or a range (`range`), with the hours and minutes beside it with
 * `time`. Days are local YYYY-MM-DD strings, a day and its time one YYYY-MM-DDTHH:mm; `v-model`
 * gives the value and hears each pick that changes it. The field says it once mounted, in the
 * browser's own words, as Alpine writes it.
 */
export const DatePicker = defineComponent({
    name: 'NeuraDatePicker',
    inheritAttrs: false,
    props: {
        /** '2026-03-04', '2026-03-04T14:30' with `time`; { start, end } with `range`; ['2026-03-04', …] with `multiple` (v-model). */
        modelValue: { type: [String, Object, Array] as PropType<DatePickerValue>, default: undefined },
        /** The value to start with, without v-model. */
        defaultValue: { type: [String, Object, Array] as PropType<DatePickerValue>, default: undefined },
        /** The hidden inputs' name (none: no input). */
        name: { type: String as PropType<string | null>, default: undefined },
        placeholder: { type: String as PropType<string | null>, default: undefined },
        /** The first and last day that can be picked; with `time`, YYYY-MM-DDTHH:mm bounds that day's hours too. */
        minDate: { type: String as PropType<string | null>, default: undefined },
        maxDate: { type: String as PropType<string | null>, default: undefined },
        disabled: { type: Boolean, default: false },
        disabledDates: { type: Array as PropType<string[]>, default: undefined },
        locale: { type: String, default: undefined },
        /** 0 (Sunday) to 6. */
        firstDayOfWeek: { type: [Number, String] as PropType<number | string>, default: undefined },
        multiple: { type: Boolean, default: false },
        range: { type: Boolean, default: false },
        /** A time beside the months, for one day (`range` and `multiple` stay days only). */
        time: { type: Boolean, default: false },
        /** 12 or 24; the locale's without it. */
        hourCycle: { type: [Number, String] as PropType<number | string | null>, default: undefined },
        /** 1, 5, 10, 15 or 30 (5 otherwise). */
        minuteStep: { type: [Number, String] as PropType<number | string | null>, default: undefined },
        /** HH:mm, the time of a day picked first; now, rounded up to the step, without it. */
        defaultTime: { type: String as PropType<string | null>, default: undefined },
        /** A field that takes a date in plain words, over the months. */
        natural: { type: Boolean as PropType<boolean | null>, default: undefined },
        naturalPlaceholder: { type: String as PropType<string | null>, default: undefined },
        /** What a validation error on `name` gives in Blade. */
        invalid: { type: Boolean, default: false },
    },
    emits: {
        /** A pick that changes the value. */
        'update:modelValue': (_value: DatePickerValue) => true,
    },
    setup(props, { attrs, emit }) {
        const kit = useNeuraKit();
        const version = ref(0);
        const ready = ref(false);
        const root = ref<HTMLElement | null>(null);
        const panel = ref<HTMLElement | null>(null);
        const field = ref<{ field: HTMLInputElement | null } | null>(null);
        const settings = computed(() => {
            const { modelValue: _model, defaultValue: _default, ...rest } = props;
            return datePickerSettings(rest, kit.value.config, kit.value.t);
        });
        let alive = false;
        const given = props.modelValue !== undefined ? props.modelValue : props.defaultValue;
        const engine = createDatePicker(
            {
                root: () => root.value,
                panel: () => panel.value,
                field: () => field.value?.field ?? null,
                render: () => alive && version.value++,
                // The calendar's own update comes after this one's: past them both.
                later: (task) => void nextTick(() => alive && task()),
                changed: (value) => emit('update:modelValue', value),
            },
            () => settings.value,
            given === undefined ? datePickerEmpty(settings.value) : given,
        );
        const presence = useMenuPresence(() => (void version.value, engine.state.open), panel);

        let unanchor: (() => void) | undefined;
        onMounted(() => {
            alive = true;
            engine.attach();
            ready.value = true;
            // x-anchor.bottom-start.offset.8="$el.previousElementSibling": below the field, or above.
            const box = panel.value?.previousElementSibling;
            if (box && panel.value) unanchor = anchor(box, panel.value, { placement: 'bottom-start', offset: 8 });
        });
        onBeforeUnmount(() => {
            alive = false;
            engine.destroy();
            unanchor?.();
        });

        // The app's value, when it changes: as the view's $watch, by what it holds.
        watch(
            () => json(props.modelValue),
            () => {
                if (props.modelValue !== undefined) engine.setValue(props.modelValue);
            },
        );

        const calendar = () => {
            const look = settings.value;
            const { state } = engine;
            if (!look.time) {
                return h(Calendar, {
                    ...look.calendar,
                    name: look.name,
                    modelValue: state.value,
                    disabled: look.disabled,
                    multiple: look.multiple,
                    range: look.range,
                    'onUpdate:modelValue': engine.hold,
                    onSelect: engine.picked,
                });
            }

            return h(
                Calendar,
                { ...look.calendar, modelValue: state.date, disabled: look.disabled, naturalTime: true, onSelect: engine.picked, onTimeSelect: engine.timed },
                {
                    aside: () =>
                        h(TimePickerColumns, {
                            modelValue: state.time,
                            onSelect: engine.timed,
                            bounds: engine.timeBounds(),
                            disabled: look.disabled,
                            hourCycle: look.cycle,
                            minuteStep: look.minuteStep,
                            locale: look.locale,
                        }),
                },
            );
        };

        return () => {
            void version.value;
            const look = settings.value;

            return h('div', mergeProps({ class: DATE_PICKER_ROOT_CLASS }, attrs, { ref: root, onKeydown: (event: KeyboardEvent) => event.key === 'Escape' && engine.escape() }), [
                look.time && look.name !== null ? h('input', { type: 'hidden', name: look.name, value: (engine.state.value as string | null) ?? '' }) : null,
                h(Input, {
                    ref: field,
                    name: '',
                    readonly: true,
                    modelValue: ready.value ? engine.display() : '',
                    onClick: engine.toggle,
                    onKeydown: engine.fieldKey,
                    placeholder: look.placeholder,
                    disabled: look.disabled,
                    rightIcon: h(OutlineIcon, { name: 'calendar' }),
                    class: 'cursor-pointer',
                    invalid: look.invalid,
                }),
                h(
                    'div',
                    {
                        ref: panel,
                        class: menuClass(DATE_PICKER_PANEL_CLASS, presence.stage.value),
                        'data-side': 'bottom',
                        'data-align': 'start',
                        // An object always: Vue drops the whole style for none, and with it the place x-anchor wrote.
                        style: presence.mounted.value ? {} : { display: 'none' },
                    },
                    [calendar()],
                ),
            ]);
        };
    },
});
