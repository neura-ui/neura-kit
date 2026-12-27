import type { NativeChartData, NativeChartType } from './native';

/** What the chart draws with, from the options an app gives it (Chart.js names included). */
export function resolveNativeOptions(type: NativeChartType, options: Record<string, any> | null | undefined) {
  const opts = options ?? {};
  return {
    showLegend: opts.plugins?.legend?.display !== false && opts.showLegend !== false,
    showGrid: opts.scales?.y?.grid?.display !== false && opts.showGrid !== false,
    showTooltip: opts.plugins?.tooltip !== false && opts.showTooltip !== false,
    cutout: type === 'doughnut' || type === 'donut' ? (opts.cutout ?? 0.64) : 0,
    startLabel: String(opts.startLabel ?? 'Start'),
    endLabel: String(opts.endLabel ?? 'End'),
    unit: String(opts.unit ?? ''),
    rows: Number(opts.rows ?? 10),
    columns: Number(opts.columns ?? 10),
    lineWidth: opts.elements?.line?.borderWidth ?? opts.lineWidth ?? 2.25,
    pointRadius: opts.elements?.point?.radius ?? opts.pointRadius ?? 0,
    barGap: opts.barGap ?? 0.34,
    fillOpacity: opts.fillOpacity ?? 0.22,
    title: opts.plugins?.title?.display
      ? String(opts.plugins.title.text ?? '')
      : String(opts.title ?? ''),
  };
}

const isTable = (value: unknown): value is Record<string, any> => typeof value === 'object' && value !== null;

/** PHP's array_replace_recursive(), as the view lays the app's options over its own. */
function replaced(base: Record<string, any>, given: Record<string, any>): Record<string, any> {
  const out = { ...base };
  for (const [key, value] of Object.entries(given)) {
    if (value === undefined) continue;
    out[key] = isTable(value) && isTable(out[key]) ? replaced(out[key], value) : value;
  }
  return out;
}

/** The app's options over what the view sets for the type: a slope has no legend, only lines and bars a grid. */
export function withTypeDefaults(type: NativeChartType, options: Record<string, any>): Record<string, any> {
  const legend = type !== 'slope';
  const grid = type === 'line' || type === 'bar';
  return replaced(
    {
      showLegend: legend,
      showGrid: grid,
      showTooltip: true,
      plugins: { legend: { display: legend }, tooltip: true },
      scales: { y: { grid: { display: grid } } },
    },
    options
  );
}

/** A list, or the object that a filtered PHP array is in JSON. */
const list = (value: unknown): any[] => (Array.isArray(value) ? value : isTable(value) ? Object.values(value) : []);

const NUMERIC = /^\s*[+-]?(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?\s*$/i;

/** A figure: a number, one written as text ("12.50", a decimal column), or null, drawn as 0. */
function figure(value: unknown): number | null {
  if (typeof value === 'string' && NUMERIC.test(value)) return Number(value);
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/** The app's data as the chart draws it: with none, no series. */
export function readChartData(given: unknown): NativeChartData {
  const data = isTable(given) ? given : {};
  return {
    ...(data.labels ? { labels: list(data.labels) } : {}),
    datasets: list(data.datasets)
      .filter(isTable)
      .map((dataset) => ({ ...dataset, data: list(dataset.data).map(figure) as number[] })),
  };
}
