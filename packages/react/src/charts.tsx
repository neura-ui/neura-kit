import { forwardRef, useId, type CSSProperties, type HTMLAttributes, type ReactNode, type SVGAttributes } from 'react';
import {
    DIFF_ICON_PATH,
    asWritten,
    barsModel,
    diffModel,
    graphStyles,
    imageBox,
    imageGlow,
    sparklineModel,
    type BarDatum,
    type BarsOptions,
    type DiffRow,
    type SparklineOptions,
} from '../../shared/src/classes';
import { buildGraph, dayLabel, type GraphData, type GraphDate } from '../../shared/src/contribution-graph';
import { cx, filledValue, laravelTrans, phpNumberFormat } from '../../shared/src/utils';
import { useNeuraKit } from './provider';
import { Text } from './typography';

/**
 * The data views: <neura::bars>, <neura::sparkline>, <neura::file-diff>,
 * <neura::image-generation> and <neura::contribution-graph> in React. Numbers are written as
 * PHP writes them (sprintf, number_format, a float's 14 digits), so the markup is Blade's.
 */

export interface BarsProps extends HTMLAttributes<HTMLDivElement>, BarsOptions {
    /** Numbers, [value, label] pairs, or { value, label, color }. */
    data?: readonly BarDatum[];
    /** The chart's height, any CSS length. */
    height?: string;
    showLabels?: boolean;
    showValues?: boolean;
}

/** The summary and "No data" are Laravel strings (__()): give the translator those keys to translate them. */
export const Bars = forwardRef<HTMLDivElement, BarsProps>(function Bars({ data = [], height = '8rem', gap, color, rounded, showLabels = false, showValues = false, min, max, variant, className, style, ...rest }, ref) {
    const { t } = useNeuraKit();
    const say = (key: string, params?: Record<string, number>) => laravelTrans((text) => t(text), key, params);
    const model = barsModel(data, { gap, color, rounded, min, max, variant });

    return (
        <div
            data-nk-bars=""
            role="img"
            aria-label={model.count ? say('Bar chart with :count values', { count: model.count }) : say('Empty bar chart')}
            {...rest}
            ref={ref}
            className={cx(model.className, className)}
            style={{ height, ...style }}
        >
            {model.bars.length ? (
                model.bars.map((bar, index) => (
                    <div key={index} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1.5 h-full">
                        {showValues ? <span className="font-mono text-micro tabular-nums text-fg-muted leading-none">{bar.value}</span> : null}
                        <div className="relative flex w-full flex-1 items-end">
                            <span className={bar.className} style={{ height: bar.height }} title={bar.title} />
                        </div>
                        {showLabels && bar.label !== null ? <span className="w-full truncate text-center text-micro font-medium text-fg-muted leading-none">{bar.label}</span> : null}
                    </div>
                ))
            ) : (
                <div className="flex h-full w-full items-center justify-center text-xs text-fg-muted">{say('No data')}</div>
            )}
        </div>
    );
});

export interface SparklineProps extends Omit<SVGAttributes<SVGSVGElement>, 'width' | 'height' | 'color' | 'min' | 'max' | 'strokeWidth' | 'fill'>, SparklineOptions {
    data?: readonly unknown[];
    /** The gradient under the line. */
    fill?: boolean;
    showDots?: boolean;
}

/** The gradient's id comes from useId() (Blade's is random): stable across server and client. */
export const Sparkline = forwardRef<SVGSVGElement, SparklineProps>(function Sparkline(
    { data = [], width, height, color, fill = true, strokeWidth = 1.75, curve, showDots = false, dotRadius = 2, min, max, className, ...rest },
    ref,
) {
    const { t } = useNeuraKit();
    const say = (key: string, params?: Record<string, number>) => laravelTrans((text) => t(text), key, params);
    const id = 'nk-spark-' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
    const model = sparklineModel(data, { width, height, color, strokeWidth, curve, dotRadius, min, max });

    return (
        <svg
            data-nk-sparkline=""
            viewBox={`0 0 ${model.width} ${model.height}`}
            width={model.width}
            height={model.height}
            role="img"
            aria-label={model.count ? say('Sparkline with :count values from :min to :max', { count: model.count, min: model.low, max: model.high }) : say('Empty sparkline')}
            {...rest}
            ref={ref}
            className={cx('[:where(&)]:inline-block overflow-visible', model.tone, className)}
        >
            {model.count > 0 && fill && model.area !== '' ? (
                <>
                    <defs>
                        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="currentColor" stopOpacity="0.22" />
                            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
                        </linearGradient>
                    </defs>
                    <path d={model.area} fill={`url(#${id})`} className="stroke-none" />
                </>
            ) : null}
            {model.count > 0 && model.line !== '' ? (
                <path d={model.line} fill="none" className={model.stroke} strokeWidth={asWritten(strokeWidth)} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            ) : null}
            {model.count > 0 && showDots ? model.dots.map(([x, y], index) => <circle key={index} cx={x} cy={y} r={asWritten(dotRadius)} className={`${model.dot} stroke-none`} />) : null}
        </svg>
    );
});

export interface FileDiffProps extends HTMLAttributes<HTMLDivElement> {
    file?: string;
    /** { old, cur (or new), type: add | del | ctx, text }; a row with no text is left out. */
    rows?: readonly DiffRow[];
}

export const FileDiff = forwardRef<HTMLDivElement, FileDiffProps>(function FileDiff({ file = '', rows = [], className, ...rest }, ref) {
    const { t } = useNeuraKit();
    const { lines, added, removed } = diffModel(rows);
    const name = String(file ?? '');

    return (
        <div data-slot="file-diff" {...rest} ref={ref} className={cx('nk-diff', className)}>
            <div className="nk-diff-head">
                <span className="nk-diff-file-wrap">
                    <svg className="nk-diff-icon" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
                        <path d={DIFF_ICON_PATH} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <span className="nk-diff-file">{name !== '' ? name : t('untitledFile')}</span>
                </span>
                <span className="nk-diff-stat">
                    <span className="nk-diff-add">+{added}</span>
                    <span className="nk-diff-del">-{removed}</span>
                </span>
            </div>
            <div className="nk-diff-body" role="table" aria-label={t('fileDiffAria', { file: name !== '' ? name : 'file' })}>
                {lines.length ? (
                    lines.map((line, index) => (
                        <div key={index} className={line.className}>
                            <span className="nk-diff-ln-old">{line.old ?? ''}</span>
                            <span className="nk-diff-ln-new">{line.cur ?? ''}</span>
                            <span className="nk-diff-sign">{line.sign}</span>
                            <code className="nk-diff-code">{line.text}</code>
                        </div>
                    ))
                ) : (
                    <div className="nk-diff-row">
                        <span className="nk-diff-ln-old" />
                        <span className="nk-diff-ln-new" />
                        <span className="nk-diff-sign" />
                        <code className="nk-diff-code text-fg-muted">{t('fileDiffEmpty')}</code>
                    </div>
                )}
            </div>
        </div>
    );
});

export interface ImageGenerationProps extends HTMLAttributes<HTMLDivElement> {
    prompt?: string;
    /** The size written on the canvas; the aspect's by default. */
    resolution?: string;
    aspect?: 'square' | 'portrait' | 'landscape';
    label?: string;
    status?: 'generating' | 'done';
    /** The image, once done (an address alone counts as done). */
    src?: string;
    alt?: string;
}

export const ImageGeneration = forwardRef<HTMLDivElement, ImageGenerationProps>(function ImageGeneration(
    { prompt = '', resolution, aspect = 'square', label, status = 'generating', src, alt, className, style, ...rest },
    ref,
) {
    const { t } = useNeuraKit();
    const text = String(prompt ?? '');
    const done = status === 'done' || filledValue(src);
    const labelText = label ?? (done ? t('imageGenerated') : t('generatingImage'));
    const altText = alt ?? (text !== '' ? text : labelText);
    const box = imageBox(aspect);

    return (
        <div
            data-slot="image-generation"
            data-aspect={aspect}
            data-status={done ? 'done' : 'generating'}
            {...rest}
            ref={ref}
            className={cx('nk-ig-wrap', className)}
            style={{ width: `${box.w}px`, maxWidth: '100%', ...style }}
        >
            <div className="nk-ig-canvas" role="img" aria-label={altText} style={{ height: `${box.h}px`, maxWidth: '100%', aspectRatio: 'auto' }}>
                {done && filledValue(src) ? (
                    <img className="nk-ig-image" src={src} alt={altText} />
                ) : (
                    <>
                        <span className="nk-ig-dots" aria-hidden="true" />
                        <span className="nk-ig-glow" aria-hidden="true" style={{ '--ig-glow': `${imageGlow(box)}px` } as CSSProperties} />
                    </>
                )}
                <span className="nk-ig-res">{resolution ?? box.label}</span>
            </div>
            <div className="nk-ig-meta" style={{ maxWidth: 'none' }}>
                <span className={cx('nk-ig-label', !done && 'nk-ig-shimmer')}>{labelText}</span>
                {text !== '' ? <span className="nk-ig-prompt">“{text}”</span> : null}
            </div>
        </div>
    );
});

export interface ContributionGraphProps extends HTMLAttributes<HTMLDivElement> {
    /** date => count, or [{ date, count }]; dates as YYYY-MM-DD. */
    data?: GraphData;
    /** A year back from `to` by default. */
    from?: GraphDate;
    /** `today` by default. */
    to?: GraphDate;
    /** Carbon::today(): the day the page renders by default. Pass it (or `to`) when the server renders, so the client draws the same days. */
    today?: GraphDate;
    color?: 'green' | 'emerald' | 'primary';
    size?: 'sm' | 'md' | 'lg';
    showLegend?: boolean;
    showMonths?: boolean;
    showWeekdays?: boolean;
    showTotal?: boolean;
    /** In place of "N contributions in the last year". */
    heading?: string;
    /** The count floors of levels 1 to 4. */
    thresholds?: readonly number[];
    rounded?: string;
    /** Beside the total. */
    actions?: ReactNode;
}

/** Defaults from the config's contribution-graph section, as Blade's neura_config(). */
export const ContributionGraph = forwardRef<HTMLDivElement, ContributionGraphProps>(function ContributionGraph(
    { data = {}, from, to, today, color, size, showLegend, showMonths, showWeekdays, showTotal, heading, thresholds, rounded, actions, className, ...rest },
    ref,
) {
    const { config, locale, t } = useNeuraKit();
    const look = graphStyles({ color, size, rounded, thresholds, showLegend, showMonths, showWeekdays, showTotal }, config);
    const graph = buildGraph(data, { from, to, thresholds: look.thresholds, locale, ...(today ? { today } : {}) });
    const total = heading ?? t('contributionsInLastYear', { count: phpNumberFormat(graph.total) });
    const weekdays = ['', t('weekdayMon'), '', t('weekdayWed'), '', t('weekdayFri'), ''];

    return (
        <div data-slot="contribution-graph" {...rest} ref={ref} className={cx('nk-contribution-graph w-full min-w-0', className)}>
            {look.showTotal ? (
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <Text size="sm" className="text-fg">
                        {total}
                    </Text>
                    {actions}
                </div>
            ) : null}
            <div className="overflow-x-auto overscroll-x-contain pb-1">
                <div className={`inline-flex min-w-max flex-col ${look.gap}`}>
                    {look.showMonths ? (
                        <div className={`flex ${look.gap}`}>
                            {look.showWeekdays ? <div className="w-9 shrink-0" aria-hidden="true" /> : null}
                            <div className={`flex ${look.gap} font-mono text-micro leading-none text-fg-muted`}>
                                {graph.monthLabels.map((label, index) => (
                                    <div key={index} className={`${look.cell} shrink-0 overflow-visible whitespace-nowrap`}>
                                        {label}
                                    </div>
                                ))}
                            </div>
                        </div>
                    ) : null}
                    <div className={`flex ${look.gap}`}>
                        {look.showWeekdays ? (
                            <div className="flex w-9 shrink-0 flex-col justify-between py-px font-mono text-micro leading-none text-fg-muted" aria-hidden="true">
                                {weekdays.map((label, index) => (
                                    <span key={index} className={`${look.weekdayRow} flex items-center whitespace-nowrap`}>
                                        {label}
                                    </span>
                                ))}
                            </div>
                        ) : null}
                        <div className={`flex ${look.gap}`} role="grid" aria-label={total}>
                            {graph.weeks.map((week, index) => (
                                <div key={index} className={`flex flex-col ${look.gap}`} role="row">
                                    {week.map((day) => (
                                        <div
                                            key={day.date}
                                            role="gridcell"
                                            className={`${look.cell} ${look.radius} ${day.level < 0 ? 'bg-transparent' : (look.levels[day.level] ?? look.levels[0])}`}
                                            {...(day.inRange
                                                ? {
                                                      title: t('contributionsOnDate', { count: phpNumberFormat(day.count), date: dayLabel(day.date, locale) }),
                                                      'data-date': day.date,
                                                      'data-count': String(day.count),
                                                      'data-level': String(day.level),
                                                  }
                                                : {})}
                                        />
                                    ))}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
            {look.showLegend ? (
                <div className="mt-3 flex items-center justify-end gap-1.5 font-mono text-micro text-fg-muted">
                    <span>{t('less')}</span>
                    {[0, 1, 2, 3, 4].map((at) => (
                        <span key={at} className={`${look.cell} ${look.radius} ${look.levels[at]}`} aria-hidden="true" />
                    ))}
                    <span>{t('more')}</span>
                </div>
            ) : null}
        </div>
    );
});
