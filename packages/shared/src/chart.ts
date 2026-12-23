import { componentDefault, roundedClass, shadowClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { NativeChart, SUPPORTED_TYPES, isNativeChartType, type NativeChartData, type NativeChartType } from '../../laravel/resources/js/features/chart/native';
import { resolveNativeOptions } from '../../laravel/resources/js/features/chart/options';
import { cx, phpIsNumeric } from './utils';

/**
 * <neura::chart> (packages/laravel/resources/views/neura/chart/index.blade.php) for the packages.
 *
 * The chart is drawn by the kit's own class (packages/laravel/resources/js/features/chart/native/NativeChart.ts),
 * the same file, on the canvas the view leaves empty. Here is what stands around it: what the
 * view works out in PHP (chartSettings()), and what its Alpine adapter does (createChart()):
 * the first drawing, the theme followed, new data drawn in place.
 *
 * Departures from Blade, each a fault of the view or of its adapter:
 * - no data is an empty chart (the view's own default, `[]`, stops its script);
 * - a figure written as text ("12.50", what a decimal column gives) is a number (Blade's stops
 *   the script at the first one it writes out);
 * - the app's class and style are added to the view's (Blade writes both attributes twice: the
 *   app's are dropped);
 * - update() with options starts from the view's defaults, as the first drawing does (Blade's
 *   gives a slope chart a legend);
 * - a chart taken away no longer watches the page's theme.
 */

export type ChartType = NativeChartType;
export const CHART_TYPES: readonly ChartType[] = SUPPORTED_TYPES;

/** One series: a line, a colour of bars, the slices of a pie, the two ends of a slope. */
export interface ChartDataset {
    label?: string;
    /** A null is drawn as 0. */
    data: ReadonlyArray<number | string | null>;
    borderColor?: string | readonly string[];
    /** One colour, or one a value: bars, slices, waffle cells. */
    backgroundColor?: string | readonly string[];
    /** The area under a line, faded to the baseline: on unless false. */
    fill?: boolean;
}

export interface ChartData {
    /** The categories; 1, 2, 3… without them. */
    labels?: ReadonlyArray<string | number>;
    datasets: readonly ChartDataset[];
}

/** What the script reads of the view's `options`, under its own names or Chart.js's. */
export interface ChartOptions {
    title?: string | null;
    showLegend?: boolean;
    showGrid?: boolean;
    showTooltip?: boolean;
    /** Doughnut and donut: the hole, a share of the radius (0.64). */
    cutout?: number;
    /** After the figures of a waffle or a slope. */
    unit?: string | null;
    /** The waffle's grid (10 by 10). */
    rows?: number;
    columns?: number;
    /** Over the two ends of a slope: Start and End. */
    startLabel?: string | null;
    endLabel?: string | null;
    /** In px: 2.25. */
    lineWidth?: number;
    /** The dots of a line, in px: 0, none. */
    pointRadius?: number;
    /** Between the groups of bars, a share of a group (0.34). */
    barGap?: number;
    /** The opacity of the area at its top (0.22). */
    fillOpacity?: number;
    plugins?: { legend?: { display?: boolean }; tooltip?: boolean; title?: { display?: boolean; text?: string } };
    scales?: { y?: { grid?: { display?: boolean } } };
    elements?: { line?: { borderWidth?: number }; point?: { radius?: number } };
}

export interface ChartSettingsProps {
    type?: ChartType | (string & {}) | null;
    data?: ChartData | string | null;
    options?: ChartOptions | string | null;
    height?: string | number | null;
    /** default, card (the same frame) or minimal. */
    variant?: string | null;
}

/** An array or an object as it is, a string read as JSON (json_decode), nothing for the rest. */
function decoded(value: unknown): Record<string, unknown> {
    let read = value;
    if (typeof value === 'string') {
        try {
            read = JSON.parse(value);
        } catch {
            read = null;
        }
    }

    return typeof read === 'object' && read !== null ? (read as Record<string, unknown>) : {};
}

const isTable = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** PHP's array_replace_recursive() on two tables: a key left undefined is a key left out. */
function replaced(base: Record<string, unknown>, given: Record<string, unknown>): Record<string, unknown> {
    const out = { ...base };
    for (const [key, value] of Object.entries(given)) {
        if (value === undefined) continue;
        out[key] = isTable(value) && isTable(out[key]) ? replaced(out[key], value) : value;
    }

    return out;
}

/** The view's $isRadial: no grid behind these. */
const RADIAL = ['pie', 'doughnut', 'donut', 'waffle', 'slope'];

/** What the script draws with: the view's defaults, the app's options over them, read by the script's own function. */
export function chartOptions(type: string, options: ChartOptions | string | null | undefined) {
    const legend = type !== 'slope';
    const grid = !RADIAL.includes(type);
    const defaults = {
        showLegend: legend,
        showGrid: grid,
        showTooltip: true,
        plugins: { legend: { display: legend }, tooltip: true },
        scales: { y: { grid: { display: grid } } },
    };

    return resolveNativeOptions(type as NativeChartType, replaced(defaults, decoded(options)));
}

/** A figure as JSON carries it: a number, or null (drawn as 0). */
function figure(value: unknown): number | null {
    if (typeof value === 'string' && phpIsNumeric(value)) return Number(value);

    return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/** A copy of the app's data, as the script takes it. */
export function chartData(given: ChartData | string | null | undefined): NativeChartData {
    const data = decoded(given) as Partial<ChartData>;

    return {
        ...(data.labels ? { labels: [...data.labels] as string[] } : {}),
        datasets: [...(data.datasets ?? [])].map((dataset) => ({
            // The lists copied too: the script keeps them, and one changed in place is another one.
            ...Object.fromEntries(Object.entries(dataset).map(([key, value]) => [key, Array.isArray(value) ? [...value] : value])),
            data: [...(dataset.data ?? [])].map(figure) as number[],
        })) as NativeChartData['datasets'],
    };
}

/** What the view works out in PHP. */
export function chartSettings(props: ChartSettingsProps, config: NeuraKitStyleConfig = {}) {
    const type = props.type ?? 'line';
    const frame = cx(roundedClass(componentDefault('chart', 'rounded', config), config), 'border border-edge bg-surface p-4', shadowClass(componentDefault('chart', 'shadow', config), config));
    const height = props.height ?? '400px';

    return {
        className: cx('relative', props.variant === 'minimal' ? 'bg-transparent' : frame),
        height: typeof height === 'number' ? `${height}px` : height,
        chart: { type, data: chartData(props.data), options: chartOptions(type, props.options) },
    };
}

export type ChartDrawing = ReturnType<typeof chartSettings>['chart'];

/** The view's id for its canvas (chart- and a uniqid()), made from a framework's stable id. */
export const chartCanvasId = (stable: string): string => `chart-${stable.replace(/[^\w-]/g, '')}`;

/** The drawing on the canvas: the kit's own class, for what a Blade page does through `chart()`. */
export type ChartInstance = Pick<NativeChart, 'update' | 'setTheme'>;

/** What an app can ask of a chart: the methods a Blade page calls on it. */
export interface ChartHandle {
    /** The chart's root. */
    readonly element: HTMLDivElement | null;
    /** Other data, and options, drawn in place: until the props next change. */
    update(data: ChartData | string | null, options?: ChartOptions | string | null): void;
    /** The drawing itself; null for a type the kit does not draw, or before it is on the page. */
    chart(): ChartInstance | null;
}

/** The adapter's init(), update() and destroy(), for one canvas. */
export function createChart(canvas: HTMLCanvasElement, first: ChartDrawing) {
    let type = first.type;
    let chart: NativeChart | null = null;

    const draw = ({ data, options }: Omit<ChartDrawing, 'type'>) => {
        if (!isNativeChartType(type)) {
            console.warn(`[neura-chart] Unsupported type "${type}". Supported: line, bar, pie, doughnut, donut, waffle, slope.`);
            return;
        }
        // No 2D context to draw with (a page out of them): an empty frame, where the script throws.
        if (canvas.getContext('2d')) chart = new NativeChart(canvas, { type, data, options });
    };
    draw(first);

    const theme = new MutationObserver(() => chart?.setTheme(document.documentElement.classList.contains('dark')));
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    return {
        chart: () => chart,
        /** New props: in place, as the adapter's update(); another type is another chart. */
        draw(next: ChartDrawing) {
            if (next.type === type) {
                chart?.update(next.data, next.options);
                return;
            }
            chart?.destroy();
            chart = null;
            type = next.type;
            draw(next);
        },
        update(data: ChartData | string | null, options?: ChartOptions | string | null) {
            chart?.update(chartData(data), options === undefined || options === null ? undefined : chartOptions(type, options));
        },
        destroy() {
            theme.disconnect();
            chart?.destroy();
            chart = null;
        },
    };
}

export type ChartEngine = ReturnType<typeof createChart>;
