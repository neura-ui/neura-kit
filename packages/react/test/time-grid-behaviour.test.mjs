import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { StrictMode, createElement, useState } from 'react';
import { errors, act, cleanup, h, kit, render, teardown } from './support/dom.mjs';
import fr from '@neura-kit/core/lang/fr';
import { FRAME, gesture, layGrid } from '../../shared/test/time-grids.mjs';
import { CHECKS, LOOK, checkFrench, checkLook } from '../../shared/test/time-grid-behaviour.mjs';

/** What the time grid does beside the Blade states: shared/test/time-grid-behaviour.mjs. In StrictMode. */

layGrid(window);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

afterEach(cleanup);
after(teardown);

const player = (root) => async (...steps) => {
    for (const step of steps) {
        await act(async () => void gesture(root(), step));
        await act(() => pause(FRAME));
    }
};
const drive = {
    async mount(props) {
        let give;
        const App = () => {
            const [given, set] = useState(props);
            give = set;
            return createElement(kit.TimeGrid, given);
        };
        const { host, root } = await render(h(StrictMode, null, h(App)));
        const current = () => host.firstElementChild;
        return {
            current,
            update: async (next) => {
                await act(async () => give(next));
                await act(() => pause(FRAME));
            },
            // From a callback of the grid: no act() inside another.
            answer: (next) => give(next),
            play: player(current),
            unmount: async () => act(async () => root.unmount()),
        };
    },
    pause: (ms) => act(() => pause(ms)),
};

for (const [name, check] of Object.entries(CHECKS)) test(`time grid: ${name}`, () => check(drive, window));

test("time grid: in the app's language", async () => {
    const { host } = await render(h(kit.NeuraKitProvider, { locale: 'fr', messages: fr }, h(kit.TimeGrid, { locale: 'fr', levels: { a: 'A', b: 'B' } }), h(kit.TimeGrid, { 'data-top': 300 })));
    const [french, plain] = host.querySelectorAll('[data-slot=time-grid]');
    await checkFrench(french, player(() => french), plain);
});

test("time grid: in the app's look", async () => {
    const { host } = await render(h(kit.NeuraKitProvider, { config: LOOK }, h(kit.TimeGrid)));
    checkLook(host.firstElementChild);
});

test('time grid: the ref is its root, the class, the style and the attributes are its own', async () => {
    const ref = { current: null };
    const { host } = await render(h(kit.TimeGrid, { ref, id: 'week', className: 'mt-4', style: { maxWidth: 300 }, 'data-test': 'x' }));
    assert.equal(ref.current, host.firstElementChild);
    assert.ok(ref.current.classList.contains('mt-4') && ref.current.id === 'week' && ref.current.dataset.test === 'x');
    assert.equal(ref.current.style.maxWidth, '300px');
    assert.equal(ref.current.style.getPropertyValue('--nk-tg-cell'), '1.375rem');
});

test('no errors or React warnings', () => assert.deepEqual(errors, []));
