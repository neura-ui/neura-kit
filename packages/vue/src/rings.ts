import { defineComponent, h, nextTick, onBeforeUnmount, onMounted, onUpdated, ref, watch, type PropType } from 'vue';
import { componentDefault, roundedClass } from '@neura-kit/tokens';
import { ringDays, ringMetrics, ringPhrases, ringsMachine, type RingDay, type RingMetric } from '../../shared/src/rings';
import { useNeuraKit } from './provider';
import { cx, prefersReducedMotion } from './utils';

/**
 * <neura::activity-rings> in Vue, drawn as its Blade view draws it and run as its Alpine
 * script runs it (shared/src/rings.ts): the legend, the days and the figures once in the page.
 */

export const ActivityRings = defineComponent({
    name: 'NeuraActivityRings',
    inheritAttrs: false,
    props: {
        /** Up to four goals: `id`, `label`, `unit`, `goal`, `color` (a colour name, or any CSS colour). */
        metrics: { type: Array as PropType<Array<Partial<RingMetric> & { id: string }>>, default: () => [] },
        /** The days: `id`, `label`, `short` and `values` (by goal id). */
        days: { type: Array as PropType<Array<Partial<RingDay> & { id: string }>>, default: () => [] },
        /** The day shown first; the last by default. Read once, as the view reads it. */
        day: { type: String, default: null },
        /** The goal shown first, the others dimmed. Read once. */
        focused: { type: String, default: null },
        /** The svg's name, before its goals. Read once. */
        label: { type: String, default: 'Activity' },
        /** A day chosen; also sent as an `activity-rings-day` event, as the Blade view does. */
        onDayChange: { type: Function as PropType<(detail: { day: string }) => void>, default: undefined },
        /** A goal focused or let go; also sent as an `activity-rings-focus` event. */
        onFocusChange: { type: Function as PropType<(detail: { metric: string | null }) => void>, default: undefined },
    },
    setup(props, { attrs }) {
        const kit = useNeuraKit();
        const version = ref(0);
        const ready = ref(false);
        const root = ref<HTMLElement | null>(null);
        const face = ref<Element | null>(null);
        const { t } = kit.value;
        const machine = ringsMachine(
            { metrics: ringMetrics(props.metrics), days: ringDays(props.days), day: props.day, focused: props.focused, label: String(props.label ?? ''), phrases: ringPhrases(t) },
            {
                face: () => face.value,
                root: () => root.value,
                reduced: prefersReducedMotion,
                emit(name, detail) {
                    root.value?.dispatchEvent(new CustomEvent(name, { detail, bubbles: true }));
                    if (name === 'activity-rings-day') props.onDayChange?.(detail as never);
                    else props.onFocusChange?.(detail as never);
                },
            },
            () => version.value++,
        );
        onMounted(async () => {
            ready.value = true;
            // The script's init(), once the legend and the days are drawn.
            await nextTick();
            machine.start();
        });
        onUpdated(() => machine.drawn());
        // New goals or days, only when they are new (changed in place too): the same ones given again change nothing.
        let given = JSON.stringify([props.metrics, props.days]);
        watch(
            () => [props.metrics, props.days],
            () => {
                const text = JSON.stringify([props.metrics, props.days]);
                if (text === given) return;
                given = text;
                machine.setData(ringMetrics(props.metrics), ringDays(props.days));
            },
            { deep: true },
        );
        onBeforeUnmount(() => machine.stop());

        return () => {
            void version.value;
            const on = ready.value;
            const rounded = roundedClass(componentDefault('activity-rings', 'rounded', kit.value.config) as never, kit.value.config);
            return h('div', { ...attrs, ref: root, class: cx('nk-rings', attrs.class as string) }, [
                h('div', { class: 'nk-rings-body' }, [
                    h('div', { class: 'nk-rings-stage' }, [
                        h('svg', { class: 'nk-rings-svg', viewBox: '0 0 220 220', role: 'img', 'aria-label': on ? machine.settledLabel() : undefined }, [h('g', { 'data-rings': '', ref: face })]),
                        h('div', { class: 'nk-rings-center', 'aria-hidden': 'true' }, [
                            h('p', { class: 'nk-rings-score' }, on ? `${machine.centerPercent()}%` : undefined),
                            h('p', { class: 'nk-rings-of' }, on ? machine.phrases.ofGoals : undefined),
                        ]),
                    ]),
                    h(
                        'div',
                        { class: 'nk-rings-legend' },
                        on
                            ? machine.metrics.map((metric, index) =>
                                  h(
                                      'button',
                                      {
                                          key: metric.id,
                                          type: 'button',
                                          class: cx('nk-rings-row', rounded, machine.isDim(metric.id) && 'is-dim'),
                                          'aria-pressed': machine.focusedId === metric.id ? 'true' : 'false',
                                          'aria-label': machine.spoken(metric, index),
                                          onClick: () => machine.toggleFocus(metric.id),
                                          onMouseenter: () => machine.hover(metric.id),
                                          onMouseleave: () => machine.hover(null),
                                      },
                                      [
                                          h('span', { class: 'nk-rings-swatch', style: { background: machine.colorOf(metric, index) } }),
                                          h('span', { class: 'nk-rings-name' }, metric.label),
                                          h('span', { class: 'nk-rings-pct' }, `${machine.percentOf(index)}%`),
                                          h('span', { class: 'nk-rings-meta' }, machine.amountLabel(metric, index)),
                                      ],
                                  ),
                              )
                            : [],
                    ),
                ]),
                h(
                    'div',
                    { class: 'nk-rings-week', role: 'radiogroup', 'aria-label': t('activityRingsWeek'), onKeydown: (event: KeyboardEvent) => machine.onWeekKey(event) },
                    on
                        ? machine.days.map((item) =>
                              h(
                                  'button',
                                  {
                                      key: item.id,
                                      type: 'button',
                                      class: cx('nk-rings-day', rounded),
                                      role: 'radio',
                                      'data-day': '',
                                      'aria-checked': item.id === machine.dayId ? 'true' : 'false',
                                      tabindex: item.id === machine.dayId ? '0' : '-1',
                                      'aria-label': item.label,
                                      onClick: () => machine.selectDay(item.id),
                                  },
                                  [h('span', null, item.short)],
                              ),
                          )
                        : [],
                ),
                h('p', { class: 'nk-rings-caption' }, on ? machine.caption() : undefined),
                h('p', { class: 'nk-rings-status', role: 'status' }, machine.announcement),
            ]);
        };
    },
});
