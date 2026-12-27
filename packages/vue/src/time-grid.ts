import { computed, defineComponent, h, onBeforeUnmount, onMounted, ref, shallowRef, triggerRef, watch, type PropType } from 'vue';
import {
    TIME_GRID_CLASSES as at,
    TIME_GRID_CLEAR_ICON,
    createTimeGrid,
    timeGridFields,
    timeGridSettings,
    type TimeGridSettings,
    type TimeGridSettingsProps,
    type TimeGridValue,
    type TimeGridWeekday,
} from '../../shared/src/time-grid';
import { cx } from '../../shared/src/utils';
import { Button } from './button';
import { useNeuraKit } from './provider';

const flag = (on: boolean) => (on ? '' : undefined);

/** The headings and the cells, drawn once: their state, their fill and the one in the tab order are the script's. */
const Cells = defineComponent({
    name: 'NeuraTimeGridCells',
    props: { settings: { type: Object as PropType<TimeGridSettings>, required: true } },
    setup(props) {
        return () => {
            const { columns, hours, byRows, cellLabel } = props.settings;
            const cell = (ci: number, si: number) =>
                h('div', { role: 'gridcell', 'data-ci': ci, 'data-si': si, 'data-state': 'free', tabindex: ci === 0 && si === 0 ? 0 : -1, 'aria-selected': 'false', 'aria-label': cellLabel(ci, si) });
            const day = (ci: number, role: string, className: string) => h('div', { role, 'data-tg-column': ci, class: className, title: columns[ci].name }, columns[ci].label);
            const hour = (si: number, role: string, className: string) => h('div', { role, 'data-tg-slot': si, class: className, title: hours[si].title }, hours[si].text);
            const row = (children: ReturnType<typeof h>[]) => h('div', { role: 'row', class: at.row }, children);
            const corner = h('div', { role: 'columnheader', class: at.corner });

            return byRows
                ? [row([corner, ...hours.map((_, si) => hour(si, 'columnheader', at.headAcross))]), ...columns.map((_, ci) => row([day(ci, 'rowheader', at.head), ...hours.map((__, si) => cell(ci, si))]))]
                : [row([corner, ...columns.map((_, ci) => day(ci, 'columnheader', at.headAcross))]), ...hours.map((_, si) => row([hour(si, 'rowheader', at.head), ...columns.map((__, ci) => cell(ci, si))]))];
        };
    },
});

/**
 * <neura::time-grid> in Vue: a week, or any list of columns, of time cells to fill by dragging,
 * with the keys (arrows, Shift and arrows, Space), a heading or a long press. Same markup and
 * classes as packages/laravel/resources/views/neura/time-grid/index.blade.php, and the same script runs it
 * (shared/src/time-grid.ts).
 *
 * `v-model` holds the slots, in the shape of `format`; `change` fires with new ones. Without
 * v-model, `defaultValue` sets the start. The server draws the cells empty, as Blade's does; the
 * slots are painted once mounted. Another layout (days, hours, step, levels…) starts the grid
 * again with its slots kept.
 */
export const TimeGrid = defineComponent({
    name: 'NeuraTimeGrid',
    inheritAttrs: false,
    props: {
        /** A form field name: hidden inputs hold the ranges, `slots[0][day]`, `slots[0][start]`… */
        name: { type: String, default: undefined },
        /** `[{ day: 'mon', start: '09:00', end: '12:00' }]`, or `{ mon: [{ start, end }] }`: either is read. */
        modelValue: { type: [Array, Object] as PropType<TimeGridValue | null>, default: undefined },
        defaultValue: { type: [Array, Object] as PropType<TimeGridValue | null>, default: undefined },
        /** The columns: weekdays (the whole week by default), or a list of your own, as keys or as key => label. */
        days: { type: [Array, Object] as PropType<TimeGridSettingsProps['days']>, default: undefined },
        /** The weekday drawn first; the locale's by default. */
        firstDay: { type: String as PropType<TimeGridWeekday | null>, default: undefined },
        /** The first and last hour: 8, '08:00'; the whole day by default. */
        start: { type: [Number, String] as PropType<number | string | null>, default: undefined },
        end: { type: [Number, String] as PropType<number | string | null>, default: undefined },
        /** A cell's minutes: 15, 30 or 60. */
        step: { type: [Number, String], default: 60 },
        /** The hours across (`rows`) or down (`columns`); `auto` turns them down past 24 cells. */
        orientation: { type: String as PropType<'auto' | 'rows' | 'columns'>, default: 'auto' },
        /** A drag fills a rectangle, or paints the cells it crosses. */
        selection: { type: String as PropType<'rectangle' | 'paint'>, default: 'rectangle' },
        /** The brushes: key => label, or key => { label, color }. */
        levels: { type: [Array, Object] as PropType<TimeGridSettingsProps['levels']>, default: undefined },
        /** `true` locks the grid with its value in view; stretches, in either format, block those only. */
        disabled: { type: [Boolean, Array, Object] as PropType<boolean | TimeGridValue | null>, default: false },
        /** The value in view, nothing to press. */
        readonly: { type: Boolean, default: false },
        /** Shows the grid as invalid, as a validation error does in Blade. */
        invalid: { type: Boolean, default: false },
        /** 12 or 24; the locale's by default. */
        hourCycle: { type: [Number, String] as PropType<number | string | null>, default: undefined },
        /** For the days, their order and the clock: `en` by default, as in the view. */
        locale: { type: String, default: undefined },
        /** The value's shape: a list of ranges, or a list per column. */
        format: { type: String as PropType<'ranges' | 'days'>, default: 'ranges' },
        /** The button that clears the grid. */
        clearable: { type: Boolean, default: true },
        /** sm, md or lg. */
        size: { type: String, default: undefined },
        rounded: { type: String, default: undefined },
        /** The first level's colour: a design-system colour, a palette shade or any CSS colour. */
        color: { type: String, default: undefined },
    },
    emits: {
        'update:modelValue': (value: TimeGridValue) => typeof value === 'object',
        change: (value: TimeGridValue) => typeof value === 'object',
    },
    setup(props, { attrs, emit }) {
        const kit = useNeuraKit();
        const fresh = computed(() => timeGridSettings(props, kit.value.config, kit.value.t));
        // The script reads its settings once, when it starts: it starts again when they change.
        const settings = shallowRef(fresh.value);
        const root = ref<HTMLElement | null>(null);
        const drawn = shallowRef({});
        const grid = createTimeGrid(
            {
                render: () => triggerRef(drawn),
                changed(next) {
                    emit('update:modelValue', next);
                    emit('change', next);
                },
            },
            props.modelValue !== undefined ? props.modelValue : props.defaultValue,
            settings.value.levels[0].key,
        );

        watch(fresh, (next) => {
            if (next.key !== settings.value.key) settings.value = next;
        });
        // The app's value, when it changes, or is changed in place as Alpine's may be.
        watch(() => props.modelValue, (value) => value !== undefined && grid.give(value), { deep: true, flush: 'post' });
        // Once the new cells are drawn.
        watch(
            settings,
            (next) => {
                grid.detach();
                grid.attach(root.value as HTMLElement, next);
            },
            { flush: 'post' },
        );
        onMounted(() => grid.attach(root.value as HTMLElement, settings.value));
        onBeforeUnmount(grid.detach);

        return () => {
            void drawn.value;
            const look = fresh.value;
            const { levels, words, key, template, orientation, readonly, locked } = settings.value;
            const { brush, status, value } = grid.state;
            const { class: className, style, 'aria-label': label, 'aria-labelledby': labelledBy, ...rest } = attrs;

            return h('div', { ...rest, ref: root, class: [at.root, className], style: [look.style, style as string], 'data-slot': 'time-grid', 'data-invalid': flag(props.invalid) }, [
                h('div', { class: at.body }, [
                    look.showToolbar
                        ? h('div', { 'data-tg-toolbar': '', class: at.toolbar }, [
                              levels.length > 1
                                  ? h(
                                        'div',
                                        { role: 'group', 'aria-label': words.level, class: at.levels },
                                        levels.map((level, index) =>
                                            h('button', { key: level.key, type: 'button', 'data-tg-level': level.key, 'aria-pressed': brush === level.key, class: at.level, onClick: () => grid.setBrush(level.key) }, [
                                                h('span', { class: at.swatch, style: { background: `var(--nk-tg-level-${index})` } }),
                                                ` ${level.label}`,
                                            ]),
                                        ),
                                    )
                                  : null,
                              h('p', { 'data-tg-status': '', 'aria-live': 'polite', class: at.status }, status),
                              look.clearable
                                  ? h(
                                        Button,
                                        { variant: 'ghost', size: 'sm', 'data-tg-clear': 'data-tg-clear', onClick: () => grid.clear() },
                                        {
                                            default: () => words.clear,
                                            icon: () =>
                                                h('svg', { xmlns: 'http://www.w3.org/2000/svg', width: '20', height: '20', viewBox: '0 0 20 20', fill: 'currentColor' }, [
                                                    h('path', { 'fill-rule': 'evenodd', 'clip-rule': 'evenodd', d: TIME_GRID_CLEAR_ICON }),
                                                ]),
                                        },
                                    )
                                  : null,
                          ])
                        : null,
                    h('div', { class: look.frame }, [
                        h(
                            'div',
                            {
                                key,
                                role: 'grid',
                                'aria-label': labelledBy ? undefined : label || words.grid,
                                'aria-labelledby': labelledBy,
                                'aria-multiselectable': 'true',
                                'aria-readonly': readonly ? 'true' : undefined,
                                'aria-disabled': locked ? 'true' : undefined,
                                'data-tg-grid': '',
                                'data-orientation': orientation,
                                class: look.grid,
                                style: { gridTemplateColumns: template },
                            },
                            [h(Cells, { settings: settings.value })],
                        ),
                    ]),
                    ...timeGridFields(settings.value, value).map((field) => h('input', { key: field.name, type: 'hidden', name: field.name, value: field.value })),
                ]),
            ]);
        };
    },
});
