import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bladeRoot, byName, compare } from './markup.mjs';
import { freeze } from './live.mjs';
import { canvasFilm } from './graph-page.mjs';
import { endChartPage, playChart, setChartPage } from './charts.mjs';

/**
 * The chart in React and in Vue: its states (tests/fixtures/chart-states.json) replayed and compared
 * with what Blade's canvas was asked to draw, then what a state cannot show. A package gives a
 * `drive`: mount(props) → { root, update(props), unmount(), handle }, run(fn), settle(), and the
 * page's controls (graph-page.mjs).
 */
export const chartStates = () => JSON.parse(readFileSync(new URL('../../../tests/fixtures/chart-states.json', import.meta.url), 'utf8'));
const caseOf = (name) => structuredClone(byName[name].props);

export async function checkChartState(state, drive) {
    setChartPage(state, drive);
    try {
        let props = caseOf(state.case);
        const chart = await drive.mount(props);
        const { films, moving } = await playChart(chart.root, state.steps, {
            ...drive,
            give: async (step) => {
                props = { ...props, ...(step.data ? { data: step.data } : {}), ...(step.options ? { options: step.options } : {}) };
                await chart.update(props);
            },
        });
        // Under StrictMode the chart is drawn, let go and drawn again: a first paint more.
        if (drive.strict) films[0].paints.shift();
        films.forEach((film, i) => assert.deepEqual(film, state.films[i], `${state.name}: step ${i + 1}, ${JSON.stringify(state.steps[i])}`));
        assert.equal(moving, state.moving, 'whether a frame is still asked for');
        compare(bladeRoot(byName[state.case].html), freeze(chart.root), { ids: /chart-[\w-]+/g, ownOnly: ['width', 'height', 'style'] });
        await chart.unmount();
    } finally {
        endChartPage(drive);
    }
}

const on = async (drive, check, state = {}) => {
    setChartPage(state, drive);
    try {
        await check();
    } finally {
        endChartPage(drive);
    }
};
const canvasOf = (chart) => chart.root.querySelector('canvas');
const paints = (chart) => canvasFilm(canvasOf(chart)).paints.length;
const last = (chart) => canvasFilm(canvasOf(chart)).last.join('\n');
const DATA = { labels: ['A', 'B'], datasets: [{ label: 'Sales', data: [1, 2] }] };

/** An app that writes its data inline gives a new object on every render: nothing is drawn again. */
export const checkSameDataDrawsNothing = (drive) => on(drive, async () => {
    const chart = await drive.mount({ data: structuredClone(DATA), options: { title: 'T', unit: undefined } });
    await drive.frames.tick(40);
    const before = paints(chart);
    await chart.update({ data: structuredClone(DATA), options: { title: 'T' }, className: undefined });
    assert.equal(paints(chart), before);
    await chart.update({ data: { ...DATA, labels: ['A', 'C'] }, options: { title: 'T' } });
    assert.equal(paints(chart), before + 1, 'other data: drawn once, in place');
    assert.equal(drive.frames.asked(), 0, 'with no reveal');
    assert.match(last(chart), /fillText\(C,/);
});

/** Another type is another chart: it comes in as a new one. */
export const checkNewType = (drive) => on(drive, async () => {
    const chart = await drive.mount({ type: 'line', data: DATA });
    await drive.frames.tick(40);
    assert.equal(drive.frames.asked(), 0);
    await chart.update({ type: 'waffle', data: DATA });
    assert.equal(drive.frames.asked(), 1, 'the reveal starts');
    await drive.frames.tick(40);
    assert.equal(drive.frames.asked(), 0, 'one loop');
    assert.equal(last(chart).match(/scale\(1,1\)/g).length, 100, 'a hundred cells');
    // The line's own listeners are gone: one paint a move.
    const before = paints(chart);
    await drive.run(() => canvasOf(chart).dispatchEvent(new window.MouseEvent('mousemove', { clientX: 330, clientY: 220 })));
    assert.equal(paints(chart), before + 1);
});

/** Taken away in the middle of its reveal: no frame, no observer, no listener, no paint. */
export const checkChartUnmount = (drive) => on(drive, async () => {
    const chart = await drive.mount({ type: 'waffle', data: DATA });
    const canvas = canvasOf(chart);
    await drive.frames.tick(3);
    assert.equal(drive.frames.asked(), 1, 'one loop');
    assert.equal(drive.resize.left(), 1);
    assert.equal(drive.watchers(), 1);
    const before = canvasFilm(canvas).paints.length;
    await chart.unmount();
    assert.equal(drive.frames.asked(), 0, 'no frame asked for');
    assert.equal(drive.resize.left(), 0, 'no box watched');
    assert.equal(drive.watchers(), 0, 'the theme no longer watched (Blade goes on)');
    document.documentElement.classList.add('dark');
    canvas.dispatchEvent(new window.MouseEvent('mousemove', { clientX: 300, clientY: 200 }));
    drive.resize.report();
    await drive.settle();
    await drive.frames.tick(3);
    assert.equal(canvasFilm(canvas).paints.length, before);
});

/** The view's own default, `[]`, stops Blade's script: here, and with nothing readable, an empty chart. */
export const checkNoData = (drive) => on(drive, async () => {
    for (const data of [undefined, null, [], {}, 'no JSON', '', { labels: ['A'] }, { datasets: [{ label: 'Empty' }] }]) {
        const chart = await drive.mount({ data });
        await drive.frames.tick(40);
        assert.match(last(chart), /fillText\(0\.5,/, `${JSON.stringify(data)}: its axis, zero to one`);
        await chart.unmount();
    }
    // The view reads JSON, in both props.
    const chart = await drive.mount({ type: 'bar', data: JSON.stringify(DATA), options: '{"title":"From JSON"}' });
    await drive.frames.tick(40);
    assert.match(last(chart), /fillText\(From JSON,/);
    assert.match(last(chart), /fillText\(Sales,/);
});

/** Figures as text, what a decimal column gives: Blade's script stops at the first one it writes. */
export const checkFiguresAsText = (drive) => on(drive, async () => {
    const draw = async (values) => {
        const chart = await drive.mount({ type: 'donut', data: { labels: ['A', 'B'], datasets: [{ data: values }] } });
        await drive.frames.tick(40);
        const drawn = last(chart);
        await chart.unmount();
        return drawn;
    };
    assert.equal(await draw(['12.50', '7']), await draw([12.5, 7]));
    assert.equal(await draw([null, Number.NaN, 3]), await draw([0, 0, 3]));
});

/** What the ref gives: the methods a Blade page calls. */
export const checkChartHandle = (drive) => on(drive, async () => {
    const chart = await drive.mount({ type: 'slope', data: { datasets: [{ label: 'Email', data: [3, 4] }] } });
    await drive.frames.tick(40);
    const handle = chart.handle();
    assert.equal(handle.element, chart.root);
    assert.ok(handle.chart());
    await drive.run(() => handle.update({ datasets: [{ label: 'Post', data: [5, 9] }] }, { startLabel: 'Then' }));
    assert.match(last(chart), /fillText\(Then,/);
    assert.match(last(chart), /fillText\(Post  5,/);
    assert.doesNotMatch(last(chart), /fillText\(Post,/, 'no legend: a slope has none unless asked (Blade draws one here)');
    await drive.run(() => handle.chart().setTheme(true, { text: 'rgb(1, 2, 3)' }));
    assert.match(last(chart), /fillStyle=rgb\(1, 2, 3\)/);
    await chart.unmount();
    assert.equal(handle.chart(), null);
    handle.update(DATA);
});

/** The app's class, style and attributes: on the root, with the view's own. */
export const checkChartAttributes = (drive) => on(drive, async () => {
    const chart = await drive.mount({ data: DATA, height: 220, ...drive.attributes({ class: 'mt-4', style: { marginTop: '4px' }, id: 'sales', role: 'img', 'aria-label': 'Sales' }) });
    assert.equal(chart.root.className, 'relative rounded-lg border border-edge bg-surface p-4 shadow-sm mt-4');
    assert.equal(chart.root.getAttribute('style'), 'height: 220px; margin-top: 4px;');
    assert.deepEqual(['id', 'role', 'aria-label', 'data-nk-chart'].map((name) => chart.root.getAttribute(name)), ['sales', 'img', 'Sales', '']);
    assert.match(canvasOf(chart).id, /^chart-[\w-]+$/);
});

/** A type the kit does not draw is said so and left empty; so is a page with no 2D context, quietly. */
export const checkNothingToDrawWith = (drive) => on(drive, async () => {
    const said = [];
    const warn = console.warn;
    console.warn = (text) => said.push(text);
    try {
        const chart = await drive.mount({ type: 'radar', data: DATA });
        assert.equal(paints(chart), 0);
        assert.equal(chart.handle().chart(), null);
        await chart.update({ type: 'bar', data: DATA });
        assert.equal(paints(chart), 1, 'then one it draws');
        await chart.unmount();
    } finally {
        console.warn = warn;
    }
    assert.equal(new Set(said).size, 1);
    assert.match(said[0], /Unsupported type "radar"/);

    window.NEURA_KIT_NO_CANVAS = true;
    try {
        const chart = await drive.mount({ data: DATA });
        assert.equal(chart.handle().chart(), null);
        await chart.update({ data: { ...DATA, labels: ['X', 'Y'] } });
        await chart.unmount();
    } finally {
        delete window.NEURA_KIT_NO_CANVAS;
    }
});

/** The provider's corners and shadow, for this component or the whole kit. */
export const checkChartConfig = (drive) => on(drive, async () => {
    const chart = await drive.mount({ data: DATA }, { style: { rounded: 'xl' }, components: { chart: { shadow: 'lg' } } });
    assert.equal(chart.root.className, 'relative rounded-xl border border-edge bg-surface p-4 shadow-lg');
});

export const CHART_CHECKS = {
    'the same data in new objects draws nothing': checkSameDataDrawsNothing,
    'another type is another chart': checkNewType,
    'taken away mid reveal, it leaves nothing': checkChartUnmount,
    'no data, or none it can read, is an empty chart': checkNoData,
    'figures as text are numbers': checkFiguresAsText,
    'its ref': checkChartHandle,
    "the app's attributes": checkChartAttributes,
    'a type it does not draw, a page with no canvas': checkNothingToDrawWith,
    "the provider's look": checkChartConfig,
};
