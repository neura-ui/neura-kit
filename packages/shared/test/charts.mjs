/**
 * The chart's states (tests/fixtures/chart-states.json, from tests/js/parity/chart-states.test.ts):
 * each drawn from its described case, then played step by step on the page of graph-page.mjs. What is
 * compared is all the canvas was asked to draw, paint by paint, its size and what the page holds.
 *
 * Steps: `{ tick }` runs frames (the entry's reveal), `{ at: [x, y] }` moves the mouse over the canvas,
 * `{ leave }` takes it off, `{ data, options }` gives new ones, `{ width }` makes the frame wider or
 * narrower, `{ dark }` turns the page. Frames still asked for at the end are noted.
 */
import { canvasFilm } from './graph-page.mjs';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
const line = (...datasets) => ({ labels: MONTHS, datasets });
const END = { tick: 40 };

export const CHARTS = [
    { name: 'line: its reveal, to the end', case: 'chart: line', steps: [{ tick: 3 }, END] },
    { name: 'line: the pointer over three months, and off', case: 'chart: line', steps: [END, { at: [60, 100] }, { at: [330, 120] }, { at: [331, 120] }, { at: [600, 100] }, { leave: true }] },
    { name: 'line: the pointer left of the plot', case: 'chart: line', steps: [END, { at: [10, 100] }] },
    { name: 'line: no colour, dots, no grid, hovered', case: 'chart: line, no colour, dots, no grid', steps: [END, { at: [300, 100] }] },
    { name: 'line: no data given one, then more', case: 'chart: line', steps: [END, { data: line({ label: 'Sales', data: [1, 2, 3, 4, 5, 6] }) }, { data: { labels: ['A'], datasets: [{ label: 'One', data: [7] }] } }] },
    { name: 'line: new data mid reveal', case: 'chart: line', steps: [{ tick: 5 }, { data: line({ label: 'Sales', data: [10, 20, 30, 40, 50, 60] }) }, END] },
    { name: 'line: new data under the pointer', case: 'chart: line', steps: [END, { at: [330, 120] }, { data: line({ label: 'Sales', data: [1, 200, 3000, 4, 5, 6] }) }] },
    { name: 'line: one value', case: 'chart: line', steps: [{ data: { labels: ['Jan'], datasets: [{ label: 'One', data: [5] }] } }, END, { at: [60, 100] }] },
    { name: 'line: all zero, null, under zero', case: 'chart: line', steps: [{ data: line({ label: 'Zero', data: [0, 0, 0, 0, 0, 0] }, { label: 'Net', data: [-4, null, 2.25, -1, 0, null] }) }, END, { at: [330, 120] }] },
    { name: 'line: no series', case: 'chart: line', steps: [{ data: { labels: [], datasets: [] } }, END, { at: [100, 100] }] },
    { name: 'line: a long legend wraps, a long axis skips', case: 'chart: line', steps: [{ data: { labels: Array.from({ length: 40 }, (_, i) => `Day ${i + 1}`), datasets: Array.from({ length: 8 }, (_, s) => ({ label: `A rather long series ${s + 1}`, data: Array.from({ length: 40 }, (_, i) => (i * 7 + s * 13) % 29) })) } }, END] },
    { name: 'line: new options', case: 'chart: line', steps: [END, { options: { title: 'A title', showLegend: false, showTooltip: false, lineWidth: 1, pointRadius: 2 } }, { at: [330, 120] }] },
    { name: 'line: a narrower frame, then a hidden one', case: 'chart: line', steps: [END, { width: 320 }, { tick: 1 }, { width: 0 }, { tick: 1 }] },
    { name: 'line: the page turned dark and back', case: 'chart: line', steps: [END, { dark: true }, { at: [330, 120] }, { dark: false }] },
    { name: 'line: a dark page, no theme sheet', case: 'chart: line', dark: true, bare: true, steps: [END, { at: [330, 120] }] },
    { name: 'line: two pixels to the point', case: 'chart: line', dpr: 2, steps: [END, { at: [330, 120] }] },
    { name: 'line: motion reduced', case: 'chart: line', reduced: true, steps: [{ tick: 2 }] },
    { name: 'bar: hovered', case: 'chart: bar', steps: [END, { at: [200, 90] }, { at: [590, 90] }, { leave: true }] },
    { name: 'bar: two series, a title, hovered', case: 'chart: bar, two series, a title', steps: [END, { at: [200, 90] }] },
    { name: 'bar: a colour a value, no legend', case: 'chart: bar, a colour a value, no legend', steps: [END, { at: [300, 90] }] },
    { name: 'bar: under zero', case: 'chart: bar, under zero', steps: [END, { at: [300, 90] }] },
    { name: 'bar: all under zero (they climb over the frame, as in Blade)', case: 'chart: bar', steps: [{ data: { labels: ['A', 'B'], datasets: [{ label: 'Net', data: [-5, -1] }] } }, END] },
    { name: 'pie: hovered', case: 'chart: pie', steps: [END, { at: [320, 120] }, { at: [380, 130] }, { at: [2, 2] }] },
    { name: 'pie: all zero, one slice, under zero', case: 'chart: pie', steps: [{ data: { labels: ['A', 'B'], datasets: [{ data: [0, 0] }] } }, END, { data: { labels: ['A'], datasets: [{ data: [3] }] } }, { data: { labels: ['A', 'B'], datasets: [{ data: [-3, 3] }] } }, { at: [320, 130] }] },
    { name: 'doughnut: its total, then a slice', case: 'chart: doughnut', steps: [END, { at: [365, 130] }, { at: [300, 130] }, { leave: true }] },
    { name: 'donut: a hole, a title, large figures', case: 'chart: donut, a hole, a title', steps: [{ data: { labels: ['Search', 'A long name for a source'], datasets: [{ data: [16840, 8120.5] }] } }, END, { at: [160, 200] }] },
    { name: 'waffle: its reveal, hovered', case: 'chart: waffle', steps: [{ tick: 4 }, { tick: 8 }, END, { at: [200, 330] }, { leave: true }] },
    { name: 'waffle: five by four, all zero after', case: 'chart: waffle, five by four', steps: [END, { data: { labels: ['One', 'Two'], datasets: [{ data: [0, 0] }] } }] },
    { name: 'waffle: motion reduced', case: 'chart: waffle', reduced: true, steps: [{ tick: 1 }] },
    { name: 'slope: its reveal, hovered', case: 'chart: slope', steps: [{ tick: 6 }, END, { at: [200, 120] }, { at: [200, 330] }, { leave: true }] },
    { name: 'slope: one series, one end missing', case: 'chart: slope', steps: [{ data: { datasets: [{ label: 'Email', data: [3] }] } }, END, { at: [330, 200] }] },
    { name: 'slope: new options, still no legend', case: 'chart: slope', steps: [END, { options: { startLabel: 'Then', unit: 'pt' } }] },
    { name: 'no data, as the view draws it by default', case: 'chart: no data', steps: [END, { at: [100, 100] }] },
    { name: 'donut: figures as text, a slice hovered', case: 'chart: donut, a hole, a title', steps: [{ data: { labels: ['Search', 'Direct'], datasets: [{ data: ['12.50', '7'] }] } }, END, { at: [160, 200] }] },
    { name: 'minimal: no padding', case: 'chart: minimal', steps: [END, { at: [330, 100] }] },
];

/** Plays a state's steps: `drive` runs frames, turns the page, and hands the chart new data. */
export async function playChart(root, steps, drive) {
    const canvas = root.querySelector('canvas');
    const films = [];
    let moving = false;
    for (const step of steps) {
        if (step.tick) moving = await drive.frames.tick(step.tick);
        if (step.at) await drive.run(() => canvas.dispatchEvent(new window.MouseEvent('mousemove', { clientX: 10 + step.at[0], clientY: 20 + step.at[1], bubbles: true })));
        if (step.leave) await drive.run(() => canvas.dispatchEvent(new window.MouseEvent('mouseleave')));
        if (step.data || step.options) await drive.give(step);
        if ('width' in step) {
            drive.page.width = step.width;
            await drive.run(() => drive.resize.report());
        }
        if ('dark' in step) await drive.run(() => document.documentElement.classList.toggle('dark', step.dark));
        await drive.settle();
        films.push(canvasFilm(canvas));
        canvas.__nkPaints.length = 0;
    }

    return { films, moving };
}

/** The page as a state asks for it, and as it was after. */
export function setChartPage(state, { page, frames, media, resize }) {
    media.reset({ reduced: !!state.reduced });
    page.width = 640;
    page.bare = !!state.bare;
    window.devicePixelRatio = state.dpr ?? 1;
    document.documentElement.classList.toggle('dark', !!state.dark);
    resize.forget();
    frames.on();
}
export function endChartPage({ page, frames, media, resize }) {
    frames.off();
    media.reset({});
    page.width = 640;
    page.bare = false;
    window.devicePixelRatio = 1;
    document.documentElement.classList.remove('dark');
    resize.forget();
}
