import { defineComponent, h, useId, type PropType } from 'vue';
import { DIFF_ICON_PATH, asWritten, barsModel, diffModel, graphStyles, imageBox, imageGlow, sparklineModel, type BarDatum, type DiffRow } from '../../shared/src/classes';
import { buildGraph, dayLabel, type GraphData, type GraphDate } from '../../shared/src/contribution-graph';
import { cx, filledValue, laravelTrans, phpNumberFormat } from '../../shared/src/utils';
import { useNeuraKit } from './provider';
import { Text } from './typography';

/**
 * The data views: <neura::bars>, <neura::sparkline>, <neura::file-diff>,
 * <neura::image-generation> and <neura::contribution-graph> in Vue. Numbers are written as
 * PHP writes them (sprintf, number_format, a float's 14 digits), so the markup is Blade's.
 * The caller's attributes and class fall through to the root.
 */

const numeric = [Number, String] as PropType<number | string>;

/** The summary and "No data" are Laravel strings (__()): give the translator those keys to translate them. */
export const Bars = defineComponent({
    name: 'NeuraBars',
    props: {
        /** Numbers, [value, label] pairs, or { value, label, color }. */
        data: { type: Array as PropType<readonly BarDatum[]>, default: () => [] },
        height: { type: String, default: '8rem' },
        gap: { type: String, default: undefined },
        color: { type: String, default: undefined },
        rounded: { type: String, default: undefined },
        showLabels: { type: Boolean, default: false },
        showValues: { type: Boolean, default: false },
        min: { type: numeric, default: undefined },
        max: { type: numeric, default: undefined },
        variant: { type: String as PropType<'solid' | 'soft'>, default: undefined },
    },
    setup(props) {
        const kit = useNeuraKit();

        return () => {
            const say = (key: string, params?: Record<string, number>) => laravelTrans((text) => kit.value.t(text), key, params);
            const model = barsModel(props.data, props);

            return h(
                'div',
                {
                    'data-nk-bars': '',
                    role: 'img',
                    'aria-label': model.count ? say('Bar chart with :count values', { count: model.count }) : say('Empty bar chart'),
                    class: model.className,
                    style: { height: props.height },
                },
                model.bars.length
                    ? model.bars.map((bar) =>
                          h('div', { class: 'flex min-w-0 flex-1 flex-col items-center justify-end gap-1.5 h-full' }, [
                              props.showValues ? h('span', { class: 'font-mono text-micro tabular-nums text-fg-muted leading-none' }, bar.value) : null,
                              h('div', { class: 'relative flex w-full flex-1 items-end' }, [h('span', { class: bar.className, style: { height: bar.height }, title: bar.title })]),
                              props.showLabels && bar.label !== null ? h('span', { class: 'w-full truncate text-center text-micro font-medium text-fg-muted leading-none' }, bar.label) : null,
                          ]),
                      )
                    : [h('div', { class: 'flex h-full w-full items-center justify-center text-xs text-fg-muted' }, say('No data'))],
            );
        };
    },
});

/** The gradient's id comes from useId() (Blade's is random): stable across server and client. */
export const Sparkline = defineComponent({
    name: 'NeuraSparkline',
    props: {
        data: { type: Array as PropType<readonly unknown[]>, default: () => [] },
        width: { type: numeric, default: undefined },
        height: { type: numeric, default: undefined },
        color: { type: String, default: undefined },
        /** The gradient under the line. */
        fill: { type: Boolean, default: true },
        strokeWidth: { type: numeric, default: 1.75 },
        curve: { type: String as PropType<'smooth' | 'linear'>, default: undefined },
        showDots: { type: Boolean, default: false },
        dotRadius: { type: numeric, default: 2 },
        min: { type: numeric, default: undefined },
        max: { type: numeric, default: undefined },
    },
    setup(props) {
        const kit = useNeuraKit();
        const id = 'nk-spark-' + useId().replace(/[^a-zA-Z0-9_-]/g, '');

        return () => {
            const say = (key: string, params?: Record<string, number>) => laravelTrans((text) => kit.value.t(text), key, params);
            const model = sparklineModel(props.data, props);

            return h(
                'svg',
                {
                    'data-nk-sparkline': '',
                    viewBox: `0 0 ${model.width} ${model.height}`,
                    width: model.width,
                    height: model.height,
                    role: 'img',
                    'aria-label': model.count ? say('Sparkline with :count values from :min to :max', { count: model.count, min: model.low, max: model.high }) : say('Empty sparkline'),
                    class: cx('[:where(&)]:inline-block overflow-visible', model.tone),
                },
                [
                    model.count > 0 && props.fill && model.area !== ''
                        ? [
                              h('defs', [
                                  h('linearGradient', { id, x1: '0', y1: '0', x2: '0', y2: '1' }, [
                                      h('stop', { offset: '0%', 'stop-color': 'currentColor', 'stop-opacity': '0.22' }),
                                      h('stop', { offset: '100%', 'stop-color': 'currentColor', 'stop-opacity': '0' }),
                                  ]),
                              ]),
                              h('path', { d: model.area, fill: `url(#${id})`, class: 'stroke-none' }),
                          ]
                        : null,
                    model.count > 0 && model.line !== ''
                        ? h('path', {
                              d: model.line,
                              fill: 'none',
                              class: model.stroke,
                              'stroke-width': asWritten(props.strokeWidth),
                              'stroke-linecap': 'round',
                              'stroke-linejoin': 'round',
                              'vector-effect': 'non-scaling-stroke',
                          })
                        : null,
                    model.count > 0 && props.showDots ? model.dots.map(([x, y]) => h('circle', { cx: x, cy: y, r: asWritten(props.dotRadius), class: `${model.dot} stroke-none` })) : null,
                ],
            );
        };
    },
});

export const FileDiff = defineComponent({
    name: 'NeuraFileDiff',
    props: {
        file: { type: String, default: '' },
        /** { old, cur (or new), type: add | del | ctx, text }; a row with no text is left out. */
        rows: { type: Array as PropType<readonly DiffRow[]>, default: () => [] },
    },
    setup(props) {
        const kit = useNeuraKit();

        return () => {
            const { t } = kit.value;
            const { lines, added, removed } = diffModel(props.rows);
            const name = String(props.file ?? '');

            return h('div', { 'data-slot': 'file-diff', class: 'nk-diff' }, [
                h('div', { class: 'nk-diff-head' }, [
                    h('span', { class: 'nk-diff-file-wrap' }, [
                        h('svg', { class: 'nk-diff-icon', viewBox: '0 0 24 24', width: '15', height: '15', 'aria-hidden': 'true' }, [
                            h('path', { d: DIFF_ICON_PATH, fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
                        ]),
                        h('span', { class: 'nk-diff-file' }, name !== '' ? name : t('untitledFile')),
                    ]),
                    h('span', { class: 'nk-diff-stat' }, [h('span', { class: 'nk-diff-add' }, `+${added}`), h('span', { class: 'nk-diff-del' }, `-${removed}`)]),
                ]),
                h(
                    'div',
                    { class: 'nk-diff-body', role: 'table', 'aria-label': t('fileDiffAria', { file: name !== '' ? name : 'file' }) },
                    lines.length
                        ? lines.map((line) =>
                              h('div', { class: line.className }, [
                                  h('span', { class: 'nk-diff-ln-old' }, String(line.old ?? '')),
                                  h('span', { class: 'nk-diff-ln-new' }, String(line.cur ?? '')),
                                  h('span', { class: 'nk-diff-sign' }, line.sign),
                                  h('code', { class: 'nk-diff-code' }, line.text),
                              ]),
                          )
                        : [
                              h('div', { class: 'nk-diff-row' }, [
                                  h('span', { class: 'nk-diff-ln-old' }),
                                  h('span', { class: 'nk-diff-ln-new' }),
                                  h('span', { class: 'nk-diff-sign' }),
                                  h('code', { class: 'nk-diff-code text-fg-muted' }, t('fileDiffEmpty')),
                              ]),
                          ],
                ),
            ]);
        };
    },
});

export const ImageGeneration = defineComponent({
    name: 'NeuraImageGeneration',
    props: {
        prompt: { type: String, default: '' },
        /** The size written on the canvas; the aspect's by default. */
        resolution: { type: String, default: undefined },
        aspect: { type: String as PropType<'square' | 'portrait' | 'landscape'>, default: 'square' },
        label: { type: String, default: undefined },
        status: { type: String as PropType<'generating' | 'done'>, default: 'generating' },
        /** The image, once done (an address alone counts as done). */
        src: { type: String, default: undefined },
        alt: { type: String, default: undefined },
    },
    setup(props) {
        const kit = useNeuraKit();

        return () => {
            const { t } = kit.value;
            const text = String(props.prompt ?? '');
            const done = props.status === 'done' || filledValue(props.src);
            const labelText = props.label ?? (done ? t('imageGenerated') : t('generatingImage'));
            const altText = props.alt ?? (text !== '' ? text : labelText);
            const box = imageBox(props.aspect);

            return h(
                'div',
                { 'data-slot': 'image-generation', 'data-aspect': props.aspect, 'data-status': done ? 'done' : 'generating', class: 'nk-ig-wrap', style: { width: `${box.w}px`, maxWidth: '100%' } },
                [
                    h('div', { class: 'nk-ig-canvas', role: 'img', 'aria-label': altText, style: { height: `${box.h}px`, maxWidth: '100%', aspectRatio: 'auto' } }, [
                        done && filledValue(props.src)
                            ? h('img', { class: 'nk-ig-image', src: props.src, alt: altText })
                            : [h('span', { class: 'nk-ig-dots', 'aria-hidden': 'true' }), h('span', { class: 'nk-ig-glow', 'aria-hidden': 'true', style: { '--ig-glow': `${imageGlow(box)}px` } })],
                        h('span', { class: 'nk-ig-res' }, props.resolution ?? box.label),
                    ]),
                    h('div', { class: 'nk-ig-meta', style: { maxWidth: 'none' } }, [
                        h('span', { class: cx('nk-ig-label', !done && 'nk-ig-shimmer') }, labelText),
                        text !== '' ? h('span', { class: 'nk-ig-prompt' }, `“${text}”`) : null,
                    ]),
                ],
            );
        };
    },
});

const optionalBoolean = { type: Boolean, default: undefined };

/** Defaults from the config's contribution-graph section, as Blade's neura_config(). The `actions` slot sits beside the total. */
export const ContributionGraph = defineComponent({
    name: 'NeuraContributionGraph',
    props: {
        /** date => count, or [{ date, count }]; dates as YYYY-MM-DD. */
        data: { type: [Object, Array] as PropType<GraphData>, default: () => ({}) },
        /** A year back from `to` by default. */
        from: { type: [String, Date] as PropType<GraphDate>, default: undefined },
        /** `today` by default. */
        to: { type: [String, Date] as PropType<GraphDate>, default: undefined },
        /** Carbon::today(): the day the page renders by default. Pass it (or `to`) when the server renders, so the client draws the same days. */
        today: { type: [String, Date] as PropType<GraphDate>, default: undefined },
        color: { type: String as PropType<'green' | 'emerald' | 'primary'>, default: undefined },
        size: { type: String as PropType<'sm' | 'md' | 'lg'>, default: undefined },
        showLegend: optionalBoolean,
        showMonths: optionalBoolean,
        showWeekdays: optionalBoolean,
        showTotal: optionalBoolean,
        /** In place of "N contributions in the last year". */
        heading: { type: String, default: undefined },
        /** The count floors of levels 1 to 4. */
        thresholds: { type: Array as PropType<readonly number[]>, default: undefined },
        rounded: { type: String, default: undefined },
    },
    setup(props, { slots }) {
        const kit = useNeuraKit();

        return () => {
            const { config, locale, t } = kit.value;
            const look = graphStyles(props, config);
            const graph = buildGraph(props.data, { from: props.from, to: props.to, thresholds: look.thresholds, locale, ...(props.today ? { today: props.today } : {}) });
            const total = props.heading ?? t('contributionsInLastYear', { count: phpNumberFormat(graph.total) });
            const weekdays = ['', t('weekdayMon'), '', t('weekdayWed'), '', t('weekdayFri'), ''];

            return h('div', { 'data-slot': 'contribution-graph', class: 'nk-contribution-graph w-full min-w-0' }, [
                look.showTotal ? h('div', { class: 'mb-3 flex flex-wrap items-center justify-between gap-2' }, [h(Text, { size: 'sm', class: 'text-fg' }, () => total), slots.actions?.()]) : null,
                h('div', { class: 'overflow-x-auto overscroll-x-contain pb-1' }, [
                    h('div', { class: `inline-flex min-w-max flex-col ${look.gap}` }, [
                        look.showMonths
                            ? h('div', { class: `flex ${look.gap}` }, [
                                  look.showWeekdays ? h('div', { class: 'w-9 shrink-0', 'aria-hidden': 'true' }) : null,
                                  h(
                                      'div',
                                      { class: `flex ${look.gap} font-mono text-micro leading-none text-fg-muted` },
                                      graph.monthLabels.map((label) => h('div', { class: `${look.cell} shrink-0 overflow-visible whitespace-nowrap` }, label)),
                                  ),
                              ])
                            : null,
                        h('div', { class: `flex ${look.gap}` }, [
                            look.showWeekdays
                                ? h(
                                      'div',
                                      { class: 'flex w-9 shrink-0 flex-col justify-between py-px font-mono text-micro leading-none text-fg-muted', 'aria-hidden': 'true' },
                                      weekdays.map((label) => h('span', { class: `${look.weekdayRow} flex items-center whitespace-nowrap` }, label)),
                                  )
                                : null,
                            h(
                                'div',
                                { class: `flex ${look.gap}`, role: 'grid', 'aria-label': total },
                                graph.weeks.map((week) =>
                                    h(
                                        'div',
                                        { class: `flex flex-col ${look.gap}`, role: 'row' },
                                        week.map((day) =>
                                            h('div', {
                                                role: 'gridcell',
                                                class: `${look.cell} ${look.radius} ${day.level < 0 ? 'bg-transparent' : (look.levels[day.level] ?? look.levels[0])}`,
                                                ...(day.inRange
                                                    ? {
                                                          title: t('contributionsOnDate', { count: phpNumberFormat(day.count), date: dayLabel(day.date, locale) }),
                                                          'data-date': day.date,
                                                          'data-count': String(day.count),
                                                          'data-level': String(day.level),
                                                      }
                                                    : {}),
                                            }),
                                        ),
                                    ),
                                ),
                            ),
                        ]),
                    ]),
                ]),
                look.showLegend
                    ? h('div', { class: 'mt-3 flex items-center justify-end gap-1.5 font-mono text-micro text-fg-muted' }, [
                          h('span', t('less')),
                          ...[0, 1, 2, 3, 4].map((at) => h('span', { class: `${look.cell} ${look.radius} ${look.levels[at]}`, 'aria-hidden': 'true' })),
                          h('span', t('more')),
                      ])
                    : null,
            ]);
        };
    },
});
