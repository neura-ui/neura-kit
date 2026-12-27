import { onAlpineInit } from '../../runtime/alpine';
import { NativeChart, isNativeChartType } from './native';
import { readChartData, resolveNativeOptions, withTypeDefaults } from './options';

if (typeof document !== 'undefined') {
  onAlpineInit(() => {
    window.Alpine.data(
      'chartComponent',
      (_chartId: string, type: string, data: unknown, options: unknown) => {
        let chartInstance: NativeChart | null = null;
        let theme: MutationObserver | null = null;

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
              data: readChartData(data),
              options: resolveNativeOptions(type, options as Record<string, any>),
            });

            theme = new MutationObserver(() => {
              chartInstance?.setTheme(this.isDark());
            });
            theme.observe(document.documentElement, {
              attributes: true,
              attributeFilter: ['class'],
            });
          },

          update(newData: unknown, newOptions?: Record<string, any>): void {
            if (!chartInstance || !isNativeChartType(type)) return;
            chartInstance.update(
              readChartData(newData),
              newOptions ? resolveNativeOptions(type, withTypeDefaults(type, newOptions)) : undefined
            );
          },

          destroy(): void {
            theme?.disconnect();
            chartInstance?.destroy();
            chartInstance = null;
          },
        };
      }
    );
  });
}
