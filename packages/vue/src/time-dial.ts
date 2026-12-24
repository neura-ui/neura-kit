import { defineComponent, h, onMounted, ref, watch, type PropType } from 'vue';
import { TIME_DIAL_MOON, TIME_DIAL_SUN, timeDialMachine, timeDialPhrases, timeDialSettings, type TimeDialCity, type TimeDialDetail } from '../../shared/src/time-dial';
import { useNeuraKit } from './provider';
import { cx } from './utils';

/**
 * <neura::time-dial> in Vue, drawn as its Blade view draws it and run as its Alpine script runs
 * it (shared/src/time-dial.ts): a 24 hour face to drag or step with the keys, up to five cities
 * around it, their office hours, and the time that suits most of them. `v-model` is the value
 * (UTC minutes from midnight); `time-dial-change` and `time-dial-home` go out from its root, as
 * the view sends them.
 */

const HIDDEN = { display: 'none' };
const pinStyle = (style: string) => Object.fromEntries(style.split(';').filter(Boolean).map((part) => part.split(':')));
const sun = (attrs: Record<string, unknown>) =>
    h('svg', { ...attrs, viewBox: '0 0 16 16', 'aria-hidden': 'true' }, [
        h('circle', { cx: '8', cy: '8', r: '2.1', fill: 'currentColor' }),
        h('g', { fill: 'none', stroke: 'currentColor', 'stroke-width': '1.3', 'stroke-linecap': 'round' }, [h('path', { d: TIME_DIAL_SUN.rays })]),
    ]);
const moon = (attrs: Record<string, unknown>) => h('svg', { ...attrs, viewBox: '0 0 16 16', 'aria-hidden': 'true' }, [h('path', { fill: 'currentColor', d: TIME_DIAL_MOON })]);

export const TimeDial = defineComponent({
    name: 'NeuraTimeDial',
    inheritAttrs: false,
    props: {
        /** Up to five cities: `id`, `name`, `code`, `offset` (minutes from UTC). */
        cities: { type: Array as PropType<Array<Partial<TimeDialCity> & { id: string }>>, default: () => [] },
        /** UTC minutes from midnight (v-model): the app's changes reach the dial. */
        modelValue: { type: Number as PropType<number | null>, default: undefined },
        /** The value to start with, without v-model. */
        defaultValue: { type: [Number, String], default: undefined },
        /** The city whose time the dial shows; the first by default. Read once, as the view reads it. */
        homeId: { type: String as PropType<string | null>, default: null },
        min: { type: [Number, String] as PropType<number | string | null>, default: null },
        max: { type: [Number, String] as PropType<number | string | null>, default: null },
        /** The reference day's weekday, 0 for Sunday. */
        weekday: { type: [Number, String], default: 1 },
        hourCycle: { type: [Number, String] as PropType<12 | 24 | '12' | '24'>, default: 12 },
        /** Office hours, in local minutes: [start, end]. */
        workingHours: { type: Array as unknown as PropType<[number, number]>, default: () => [540, 1080] },
        label: { type: String, default: 'Time' },
        /** The hidden input's name. */
        name: { type: String, default: undefined },
        /** The home city chosen; also sent as a `time-dial-home` event. */
        onHomeChange: { type: Function as PropType<(detail: TimeDialDetail) => void>, default: undefined },
    },
    emits: { 'update:modelValue': (value: number) => typeof value === 'number' },
    setup(props, { attrs, emit }) {
        const kit = useNeuraKit();
        const version = ref(0);
        // The weekday is written in the browser's language: drawn once mounted, as Alpine draws it.
        const ready = ref(false);
        onMounted(() => (ready.value = true));
        const root = ref<HTMLElement | null>(null);
        const dial = ref<HTMLElement | null>(null);
        const settingsOf = () =>
            timeDialSettings(
                { cities: props.cities, value: props.modelValue ?? props.defaultValue ?? null, homeId: props.homeId, min: props.min, max: props.max, weekday: props.weekday, hourCycle: props.hourCycle, workingHours: props.workingHours, label: props.label },
                timeDialPhrases(kit.value.t),
                kit.value.config,
            );
        const machine = timeDialMachine(
            settingsOf().machine,
            {
                dial: () => dial.value,
                emit(event, detail) {
                    root.value?.dispatchEvent(new CustomEvent(event, { detail, bubbles: true, composed: true, cancelable: true }));
                    if (event === 'time-dial-home') props.onHomeChange?.(detail);
                },
                changed: (next) => emit('update:modelValue', next),
            },
            () => version.value++,
        );
        watch(
            () => props.modelValue,
            (next) => {
                // The limits it comes with first: the watch runs before the render.
                machine.configure(settingsOf().machine);
                machine.receive(next);
            },
        );

        return () => {
            void version.value;
            const { t } = kit.value;
            const settings = settingsOf();
            // New cities, limits, hours and words reach the dial; its value is its own, or the app's.
            machine.configure(settings.machine);
            const m = machine;
            const home = m.home;
            return h('div', { ...attrs, ref: root, class: cx('nk-time-dial', attrs.class as string, m.dragging && 'is-dragging') }, [
                h('div', { class: 'nk-time-dial-body' }, [
                    h(
                        'div',
                        {
                            ref: dial,
                            class: 'nk-dial-stage',
                            role: 'slider',
                            tabindex: '0',
                            'aria-label': settings.label,
                            'aria-valuemin': '0',
                            'aria-valuemax': '1439',
                            'aria-valuenow': m.homeMinutes,
                            'aria-valuetext': m.valueText,
                            'data-pointer-focus': m.pointerFocus ? 'true' : undefined,
                            onPointerdown: (event: PointerEvent) => m.onPointerDown(event),
                            onPointermove: (event: PointerEvent) => m.onPointerMove(event),
                            onPointerup: () => m.onPointerUp(),
                            onPointercancel: () => m.onPointerUp(),
                            onKeydown: (event: KeyboardEvent) => m.onKey(event),
                            onBlur: () => m.clearPointerFocus(),
                            onSelectstart: (event: Event) => event.preventDefault(),
                        },
                        [
                            h('span', { class: cx('nk-dial-disc', settings.shadowClass), 'aria-hidden': 'true' }),
                            h('svg', { class: 'nk-dial-svg', viewBox: '0 0 200 200', 'aria-hidden': 'true' }, [
                                h('g', { class: 'nk-dial-ring' }, [
                                    h('circle', { class: 'nk-dial-face', cx: '100', cy: '100', r: '78' }),
                                    h('path', { class: 'nk-dial-band', d: m.bandPath }),
                                    h('circle', { class: 'nk-dial-track', cx: '100', cy: '100', r: '78' }),
                                    ...settings.ticks.map((tick) => h('circle', { class: `nk-dial-tick ${tick.major ? 'is-major' : ''}`, cx: tick.cx, cy: tick.cy, r: tick.r })),
                                    ...settings.marks.map((mark) => h('text', { class: 'nk-dial-hour', x: mark.x, y: mark.y }, mark.text)),
                                ]),
                                h('circle', { class: 'nk-dial-hole', cx: '100', cy: '100', r: '46' }),
                                h('g', { class: 'nk-dial-needle', style: m.needleStyle }, [h('line', { x1: '100', y1: '54', x2: '100', y2: '28' })]),
                            ]),
                            h('div', { class: 'nk-dial-readout', 'aria-hidden': 'true' }, [
                                h('p', { class: 'nk-dial-cityname' }, home?.name ?? ''),
                                h('p', { class: 'nk-dial-time' }, m.formatTime(m.homeLocal)),
                                h('p', { class: 'nk-dial-day' }, ready.value && home ? m.weekdayName(home) : ''),
                            ]),
                            ...m.cities.map((city) =>
                                h('span', { key: city.id, class: cx('nk-dial-pin', m.isWorking(city) && 'is-on'), style: [pinStyle(m.cityStyle(city)), city.id !== m.homeId ? null : HIDDEN] }, city.code),
                            ),
                            h('span', { class: 'nk-dial-cursor', 'aria-hidden': 'true', style: pinStyle(m.cursorStyle()) }, [
                                sun({ style: home && m.isWorking(home) ? undefined : HIDDEN }),
                                moon({ style: home && !m.isWorking(home) ? undefined : HIDDEN }),
                            ]),
                        ],
                    ),
                    h('div', { class: 'nk-dial-panel' }, [
                        h(
                            'ul',
                            { class: 'nk-dial-list' },
                            m.cities.map((city) => {
                                const note = m.dayNote(city);
                                const working = m.isWorking(city);
                                return h('li', { key: city.id }, [
                                    h('button', { type: 'button', class: cx('nk-dial-row', settings.roundedClass), onClick: () => m.setHome(city.id), 'aria-pressed': city.id === m.homeId ? 'true' : 'false' }, [
                                        sun({ class: cx('nk-dial-sky', working && 'is-on'), style: working ? undefined : HIDDEN }),
                                        moon({ class: 'nk-dial-sky', style: working ? HIDDEN : undefined }),
                                        h('span', { class: 'nk-dial-copy' }, [h('span', { class: 'nk-dial-name' }, city.name), h('span', { class: 'nk-dial-meta' }, m.cityMeta(city))]),
                                        h('span', { class: 'nk-dial-shift', style: note ? undefined : HIDDEN }, note),
                                        h('span', { class: 'nk-dial-clock' }, m.formatTime(m.localMinutes(city))),
                                    ]),
                                ]);
                            }),
                        ),
                        h('div', { class: 'nk-dial-foot' }, [
                            h('p', { class: 'nk-dial-count', 'aria-hidden': 'true' }, m.atWorkText()),
                            h('div', { class: 'nk-dial-actions' }, [
                                h('button', { type: 'button', class: 'nk-dial-action is-primary', onClick: () => m.findOverlap() }, t('timeDialFindOverlap')),
                                h('button', { type: 'button', class: 'nk-dial-action', onClick: () => m.reset() }, t('reset')),
                            ]),
                        ]),
                        h('p', { class: 'nk-dial-hint' }, t('timeDialHint')),
                    ]),
                ]),
                h('input', { type: 'hidden', name: props.name || undefined, value: String(m.value) }),
                h('p', { class: 'nk-time-dial-status', role: 'status' }, m.announcement),
            ]);
        };
    },
});
