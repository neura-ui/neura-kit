import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { React, act, cleanup, errors, h, kit, render, teardown } from './support/dom.mjs';
import { likeABrowser, stubMedia } from '../../shared/test/live.mjs';
import { countThemeWatchers, stubContext2d, stubFrame, stubFrames, stubResize } from '../../shared/test/graph-page.mjs';
import { CHART_CHECKS, chartStates, checkChartState } from '../../shared/test/chart-behaviour.mjs';

/**
 * The chart against the Blade view as Alpine runs it (tests/fixtures/chart-states.json, from
 * tests/js/parity/chart-states.test.ts), then what a state cannot show, all under <StrictMode>.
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
    media, watchers, page, frames, resize, strict: true,
    run: (fn) => act(async () => fn()),
    settle: () => act(async () => {}),
    attributes: ({ class: className, ...rest }) => ({ className, ...rest }),
    async mount(props, config) {
        const ref = React.createRef();
        const wrap = (given) => (config ? h(kit.NeuraKitProvider, { config }, h(kit.Chart, { ...given, ref })) : h(kit.Chart, { ...given, ref }));
        const { host, root, rerender } = await render(wrap(props));
        return { root: host.firstElementChild, update: (next) => rerender(wrap(next)), unmount: () => act(async () => root.unmount()), handle: () => ref.current ?? handles.get(host) ?? null, ...keep(host, ref) };
    },
};
// A ref is emptied on unmount: what an app kept of it is still checked.
const handles = new Map();
function keep(host, ref) {
    handles.set(host, ref.current);
    return {};
}

for (const state of chartStates()) test(`chart: ${state.name}`, () => checkChartState(state, drive));
for (const [name, check] of Object.entries(CHART_CHECKS)) test(`chart: ${name}`, () => check(drive));

test('no errors or React warnings', () => assert.deepEqual(errors, []));
