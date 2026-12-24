import type { NativeChartType } from './native';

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
