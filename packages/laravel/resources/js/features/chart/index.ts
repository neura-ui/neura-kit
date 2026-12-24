import { onAlpineInit } from '../../runtime/alpine';
import {
  NativeChart,
  isNativeChartType,
  type NativeChartData,
} from './native';
import { resolveNativeOptions } from './options';

if (typeof document !== 'undefined') {
  onAlpineInit(() => {
    window.Alpine.data(
      'chartComponent',
      (_chartId: string, type: string, data: unknown, options: unknown) => {
        let chartInstance: NativeChart | null = null;

        return {
          chart(): NativeChart | null {
            return chartInstance;
          },

          isDark(): boolean {
            return document.documentElement.classList.contains('dark');
          },

          init(): void {
            const canvas = (this as any).$refs.chartCanvas as HTMLCanvasElement | null;
            if (!canvas) return;

            if (!isNativeChartType(type)) {
              console.warn(
                `[neura-chart] Unsupported type "${type}". Supported: line, bar, pie, doughnut, donut, waffle, slope.`
              );
              return;
            }

            chartInstance = new NativeChart(canvas, {
              type,
              data: data as NativeChartData,
              options: resolveNativeOptions(type, options as Record<string, any>),
            });

            new MutationObserver(() => {
              chartInstance?.setTheme(this.isDark());
            }).observe(document.documentElement, {
              attributes: true,
              attributeFilter: ['class'],
            });
          },

          update(newData: unknown, newOptions?: Record<string, any>): void {
            if (!chartInstance || !isNativeChartType(type)) return;
            chartInstance.update(
              newData as NativeChartData,
              newOptions ? resolveNativeOptions(type, newOptions) : undefined
            );
          },

          destroy(): void {
            chartInstance?.destroy();
            chartInstance = null;
          },
        };
      }
    );
  });
}
