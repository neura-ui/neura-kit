import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { cleanup, data, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { likeABrowser, stubMedia } from '../../../packages/shared/test/live.mjs';
import { canvasFilm, countThemeWatchers, stubContext2d, stubFrame, stubFrames, stubResize } from '../../../packages/shared/test/graph-page.mjs';
import { CHARTS, endChartPage, playChart, setChartPage } from '../../../packages/shared/test/charts.mjs';

/**
 * The chart (<neura::chart>, its script packages/laravel/resources/js/features/chart) as Alpine runs it: each state
 * of CHARTS drawn from its Blade case in tests/fixtures/markup.json, then played. Recorded with all
 * its canvas was asked to draw. Frozen in tests/fixtures/chart-states.json (rewritten with
 * NEURA_KIT_UPDATE_FIXTURES=1); packages/{react,vue}/test/chart.test.mjs replay each state.
 */

const FIXTURE = new URL('../../fixtures/chart-states.json', import.meta.url);
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;

const media = stubMedia(window);
likeABrowser(window);
const watchers = countThemeWatchers(window);
const page = stubFrame(window);
stubContext2d(window);
const frames = stubFrames(window);
const resize = stubResize(window);
await import('../../../packages/laravel/resources/js/features/chart/index.ts');
start();
after(teardown);

const world = { page, frames, media, resize };

async function chartStates() {
    const states: Array<Record<string, unknown>> = [];
    for (const state of CHARTS as any[]) {
        setChartPage(state, world);
        const root = await mount(blade(state.case));
        const drive = {
            ...world,
            settle,
            run: async (fn: () => void) => fn(),
            // What a Blade page does: update() on the Alpine component, the options as they are when none is given.
            give: async (step: any) => data(root).update(step.data ?? state.steps.findLast((one: any) => one.data)?.data ?? caseOf(state.case).data, step.options),
        };
        const played = await playChart(root, state.steps, drive).catch((error: Error) => {
            throw new Error(`${state.name}: ${error.message}`);
        });
        states.push({ ...state, ...played });
        await cleanup();
        endChartPage(world);
    }
    return states;
}
const caseOf = (name: string) => markup.find((entry: any) => entry.name === name).props;

test('the Blade chart, as Alpine runs it, is frozen in chart-states.json', async () => {
    const states = await chartStates();
    assert.deepEqual(errors, []);

    const json = `${JSON.stringify(states, null, 1)}\n`;
    if (process.env.NEURA_KIT_UPDATE_FIXTURES) {
        writeFileSync(FIXTURE, json);
        return;
    }

    const known = JSON.parse(readFileSync(FIXTURE, 'utf8'));
    assert.deepEqual(states.map((s) => s.name), known.map((s: any) => s.name), 'The states changed: rewrite the fixture.');
    states.forEach((state, i) => assert.deepEqual(JSON.parse(JSON.stringify(state)), known[i], `${state.name}: the Blade view or its script changed; rewrite the fixture (NEURA_KIT_UPDATE_FIXTURES=1) and bring React and Vue in line.`));
});

/** A chart of the kit's page, its canvas' last paint in one text. */
async function shown(html: string, act: (chart: any, root: HTMLElement) => unknown = () => {}) {
    setChartPage({}, world);
    const root = await mount(html);
    await frames.tick(40);
    await act(data(root), root);
    const drawn = canvasFilm(root.querySelector('canvas')).last.join('\n');
    return { root, drawn };
}
const component = (type: string, given: unknown, options: unknown = {}) =>
    `<div data-nk-chart x-data='chartComponent("chart-1", ${JSON.stringify(type)}, ${JSON.stringify(given)}, ${JSON.stringify(options)})' style="height: 200px"><canvas x-ref="chartCanvas"></canvas></div>`;

// What a state cannot show.
test("the view's own default data, [], and data it cannot read, are an empty chart", async () => {
    const { drawn } = await shown(blade('chart: no data'));
    assert.match(drawn, /fillText\(0\.5,/, 'its axis, zero to one');
    await cleanup();
    for (const given of [null, {}, 'no JSON', { labels: ['A'] }, { datasets: [{ label: 'Empty' }] }]) {
        const { drawn: other } = await shown(component('line', given));
        assert.match(other, /fillText\(0\.5,/, JSON.stringify(given));
        await cleanup();
    }
    assert.deepEqual(errors, []);
    endChartPage(world);
});

test('a figure as text (a decimal column) is a number, at first and with update()', async () => {
    const over = (_: any, root: HTMLElement) => void root.querySelector('canvas')!.dispatchEvent(new window.MouseEvent('mousemove', { clientX: 375, clientY: 110 }));
    const donut = (values: unknown[]) => ({ labels: ['A', 'B'], datasets: [{ data: values }] });
    const drawn: string[] = [];
    for (const values of [['12.50', '7'], [12.5, 7]]) {
        drawn.push((await shown(component('donut', donut(values)), over)).drawn);
        await cleanup();
        drawn.push((await shown(component('donut', donut([1, 2])), (chart, root) => {
            chart.update(donut(values));
            over(chart, root);
        })).drawn);
        await cleanup();
    }
    assert.match(drawn[0], /fillText\(12\.5/);
    assert.equal(drawn[0], drawn[2]);
    assert.equal(drawn[1], drawn[3]);
    assert.deepEqual(errors, []);
    endChartPage(world);
});

test('update() with options keeps what the type sets: a slope has no legend', async () => {
    const slope = { datasets: [{ label: 'Email', data: [3, 4] }] };
    const { drawn } = await shown(component('slope', slope, { showLegend: false }), (chart) => chart.update(slope, { startLabel: 'Then' }));
    assert.match(drawn, /fillText\(Then,/);
    assert.doesNotMatch(drawn, /fillText\(Email,/);
    await cleanup();
    endChartPage(world);
});

test('a chart taken away no longer watches the theme', async () => {
    const before = watchers();
    await shown(blade('chart: line'));
    assert.equal(watchers(), before + 1);
    await cleanup();
    assert.equal(watchers(), before);
    endChartPage(world);
});

// Faults of the drawing class itself (NativeChart), which the packages run as it is.
test('NativeChart: a bar chart writes its labels on the line\'s scale, not under the bars', async () => {
    const { drawn } = await shown(component('bar', { labels: ['A', 'B', 'C'], datasets: [{ label: 'Sales', data: [1, 2, 3] }] }, { showLegend: false }));
    const at = (text: string) => Number(new RegExp(`fillText\\(${text},([\\d.]+),`).exec(drawn)![1]);
    // Three bars share the width: the middle of the first is a sixth of it, its label is at the left edge.
    assert.ok(at('A') < at('B') - (at('C') - at('B')) + 1);
    assert.ok(at('A') <= 60, `at the left edge: ${at('A')}`);
    await cleanup();
    endChartPage(world);
});

test('NativeChart: a line of one value draws nothing but its axis until the pointer is over it', async () => {
    const { drawn } = await shown(component('line', { labels: ['A'], datasets: [{ label: 'Sales', data: [5] }] }, { showLegend: false }));
    assert.doesNotMatch(drawn, /bezierCurveTo|lineTo\(.*lineTo\(.*path/);
    assert.doesNotMatch(drawn, /arc\(/);
    await cleanup();
    endChartPage(world);
});
