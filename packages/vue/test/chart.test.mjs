import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanup, errors, h, kit, render, settle, teardown, Vue } from './support/dom.mjs';
import { likeABrowser, stubMedia } from '../../shared/test/live.mjs';
import { canvasFilm, countThemeWatchers, stubContext2d, stubFrame, stubFrames, stubResize } from '../../shared/test/graph-page.mjs';
import { CHART_CHECKS, chartStates, checkChartState } from '../../shared/test/chart-behaviour.mjs';
import { endChartPage, setChartPage } from '../../shared/test/charts.mjs';

/**
 * The chart against the Blade view as Alpine runs it (tests/fixtures/chart-states.json, from
 * tests/js/parity/chart-states.test.ts), then what a state cannot show.
 */

const media = stubMedia(window);
likeABrowser(window);
const watchers = countThemeWatchers(window);
const page = stubFrame(window);
stubContext2d(window);
const frames = stubFrames(window);
const resize = stubResize(window);

afterEach(cleanup);
after(teardown);

const drive = {
    media, watchers, page, frames, resize,
    async run(fn) {
        await fn();
        await settle();
    },
    settle,
    attributes: (given) => given,
    async mount(props, config) {
        const given = Vue.shallowRef(props);
        let kept = null;
        const ref = (instance) => (kept = instance ?? kept);
        const chart = () => h(kit.Chart, { ...given.value, ref });
        const { host, app } = await render(() => (config ? h(kit.NeuraKitProvider, { config }, chart) : chart()));
        return {
            root: host.firstElementChild ?? host.children[0],
            update: async (next) => {
                given.value = next;
                await settle();
            },
            unmount: async () => app.unmount(),
            handle: () => kept,
        };
    },
};

for (const state of chartStates()) test(`chart: ${state.name}`, () => checkChartState(state, drive));
for (const [name, check] of Object.entries(CHART_CHECKS)) test(`chart: ${name}`, () => check(drive));

test('chart: data changed in place is drawn', async () => {
    setChartPage({}, drive);
    const data = Vue.reactive({ labels: ['A', 'B'], datasets: [{ label: 'Sales', data: [1, 2], backgroundColor: ['red', 'blue'] }] });
    const { host } = await render(() => h(kit.Chart, { type: 'bar', data }));
    const canvas = host.querySelector('canvas');
    const last = () => canvasFilm(canvas).last.join('\n');
    data.datasets[0].data.push(3);
    data.labels.push('C');
    await settle();
    assert.match(last(), /fillText\(C,/);
    data.datasets[0].backgroundColor[0] = 'green';
    await settle();
    assert.match(last(), /fillStyle=green/);
    endChartPage(drive);
});

test('no errors or Vue warnings', () => assert.deepEqual(errors, []));
