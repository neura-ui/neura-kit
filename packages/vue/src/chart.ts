import { computed, defineComponent, h, onBeforeUnmount, onMounted, ref, useId, watch, type PropType } from 'vue';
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
    type ChartType,
} from '../../shared/src/chart';
import { sameData } from '../../shared/src/same-data';
import { useNeuraKit } from './provider';

export type { ChartData, ChartDataset, ChartHandle, ChartInstance, ChartOptions, ChartType };

/**
 * <neura::chart> in Vue: a line, bar, pie, doughnut, donut, waffle or slope chart on a canvas,
 * drawn by the kit's own class (shared/src/chart.ts), which follows its frame's size and the
 * page's theme. New data and options, changed in place or not, are drawn as the view's update()
 * draws them. A template ref has `update()`, `chart()` and `element`.
 */
export const Chart = defineComponent({
    name: 'NeuraChart',
    props: {
        /** line (the default), bar, pie, doughnut, donut, waffle or slope. */
        type: { type: String as PropType<ChartType | (string & {}) | null>, default: undefined },
        /** The labels and the series, or their JSON. */
        data: { type: [Object, String] as PropType<ChartData | string | null>, default: undefined },
        options: { type: [Object, String] as PropType<ChartOptions | string | null>, default: undefined },
        /** The frame's height, any CSS length (a number is in px): 400px. */
        height: { type: [String, Number] as PropType<string | number | null>, default: undefined },
        /** default, card (the same frame) or minimal: neither frame nor padding. */
        variant: { type: String as PropType<string | null>, default: undefined },
    },
    setup(props, { expose }) {
        const kit = useNeuraKit();
        const root = ref<HTMLDivElement | null>(null);
        const canvas = ref<HTMLCanvasElement | null>(null);
        const id = chartCanvasId(useId() ?? '');
        const settings = computed(() => chartSettings(props, kit.value.config));
        let engine: ChartEngine | null = null;

        onMounted(() => {
            if (canvas.value) engine = createChart(canvas.value, settings.value.chart);
        });
        onBeforeUnmount(() => {
            engine?.destroy();
            engine = null;
        });
        // New props: what they draw, when it is not what is drawn.
        watch(
            () => settings.value.chart,
            (next, before) => {
                if (!sameData(before, next)) engine?.draw(next);
            },
            { flush: 'post' },
        );

        const handle: ChartHandle = {
            get element() {
                return root.value;
            },
            update: (data, options) => engine?.update(data, options),
            chart: () => engine?.chart() ?? null,
        };
        expose(handle as never);

        return () =>
            h('div', { ref: root, 'data-nk-chart': '', class: settings.value.className, style: { height: settings.value.height } }, [
                h('canvas', { ref: canvas, id, class: 'block max-w-full' }),
            ]);
    },
});
