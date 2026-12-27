import { forwardRef, useId, useImperativeHandle, useRef, type CSSProperties, type HTMLAttributes } from 'react';
import {
    chartCanvasId,
    chartSettings,
    createChart,
    type ChartData,
    type ChartDataset,
    type ChartEngine,
    type ChartHandle,
    type ChartInstance,
    type ChartOptions,
    type ChartSettingsProps,
    type ChartType,
} from '../../shared/src/chart';
import { sameData } from '../../shared/src/same-data';
import { cx } from '../../shared/src/utils';
import { useNeuraKit } from './provider';
import { useIsomorphicLayoutEffect } from './utils';

export type { ChartData, ChartDataset, ChartHandle, ChartInstance, ChartOptions, ChartType };

/**
 * <neura::chart> in React: a line, bar, pie, doughnut, donut, waffle or slope chart on a canvas,
 * drawn by the kit's own class (shared/src/chart.ts), which follows its frame's size and the
 * page's theme. New data and options are drawn in place, as the view's update() draws them.
 */
export interface ChartProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
    /** line (the default), bar, pie, doughnut, donut, waffle or slope. */
    type?: ChartSettingsProps['type'];
    /** The labels and the series, or their JSON. */
    data?: ChartSettingsProps['data'];
    options?: ChartSettingsProps['options'];
    /** The frame's height, any CSS length (a number is in px): 400px. */
    height?: ChartSettingsProps['height'];
    /** default, card (the same frame) or minimal: neither frame nor padding. */
    variant?: ChartSettingsProps['variant'];
}

export const Chart = forwardRef<ChartHandle, ChartProps>(function Chart({ type, data, options, height, variant, className, style, ...rest }, ref) {
    const { config } = useNeuraKit();
    const settings = chartSettings({ type, data, options, height, variant }, config);
    const id = chartCanvasId(useId());
    const root = useRef<HTMLDivElement>(null);
    const canvas = useRef<HTMLCanvasElement>(null);
    const engine = useRef<ChartEngine | null>(null);
    const drawn = useRef(settings.chart);

    useIsomorphicLayoutEffect(() => {
        if (!canvas.current) return;
        const made = createChart(canvas.current, drawn.current);
        engine.current = made;

        return () => {
            engine.current = null;
            made.destroy();
        };
    }, []);

    // New props: what they draw, when it is not what is drawn.
    useIsomorphicLayoutEffect(() => {
        if (sameData(drawn.current, settings.chart)) return;
        drawn.current = settings.chart;
        engine.current?.draw(settings.chart);
    });

    useImperativeHandle(
        ref,
        () => ({
            get element() {
                return root.current;
            },
            update: (next, nextOptions) => engine.current?.update(next, nextOptions),
            chart: () => engine.current?.chart() ?? null,
        }),
        [],
    );

    return (
        <div {...rest} ref={root} data-nk-chart="" className={cx(settings.className, className)} style={{ height: settings.height, ...style } as CSSProperties}>
            <canvas ref={canvas} id={id} className="block max-w-full" />
        </div>
    );
});
