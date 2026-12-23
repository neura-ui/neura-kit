import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { StrictMode, useState } from 'react';
import { errors, act, cleanup, h, kit, render, teardown } from './support/dom.mjs';
import { likeABrowser } from '../../shared/test/live.mjs';
import { untilStill } from '../../shared/test/still.mjs';
import { byName } from '../../shared/test/markup.mjs';
import { adapt } from '../../shared/test/described.mjs';
import { KANBAN_MODELLED, checkKanbanState, hearBoard, kanbanStates, playKanban, stubBoard } from '../../shared/test/kanban.mjs';
import * as behaviour from '../../shared/test/kanban-behaviour.mjs';

/**
 * The kanban against the Blade view as Alpine runs it (tests/fixtures/kanban-states.json, from
 * tests/js/parity/kanban-states.test.ts): each state drawn from its case, played, then checked
 * (shared/test/kanban.mjs). An x-model or wire:model case is an app holding the value, which
 * takes each change back. Then what a state can't hold (shared/test/kanban-behaviour.mjs).
 */

likeABrowser(window);
const slides = stubBoard(window);
const events = hearBoard(window);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const plain = (value) => JSON.parse(JSON.stringify(value ?? null));

afterEach(async () => {
    document.activeElement?.blur?.();
    await cleanup();
});
after(teardown);

for (const state of kanbanStates()) {
    test(state.name, async () => {
        const [sets, clicks] = [[], []];
        const { onCardClick, class: className, ...props } = KANBAN_MODELLED[state.case] ?? adapt(byName[state.case], () => null).props;
        const given = { ...props, className, ...(onCardClick ? { onCardClick: (...args) => clicks.push(['openCard', ...plain(args)]) } : {}) };
        function App() {
            const [held, set] = useState(state.model);
            return h(kit.Kanban, { ...given, value: held, onChange: (next) => (sets.push(plain(next)), set(next)) });
        }
        const { host } = await render('model' in state ? h(App) : h(kit.Kanban, given));
        await pause(20);
        for (const list of [events, slides]) list.length = 0;
        await playKanban(host.firstElementChild, state.steps, { wrap: (fn) => act(async () => fn()), wait: (ms) => untilStill(document, (part) => act(() => pause(part)), ms) });
        checkKanbanState(state, host.firstElementChild, { events: plain(events), slides: plain(slides), clicks, sets });
    });
}

const driver = (wrapped) => ({
    async mount(Name, props, provider) {
        let give;
        function App() {
            const [given, set] = useState(props);
            give = set;
            const drawn = h(kit[Name], given);
            return provider ? h(kit.NeuraKitProvider, provider, drawn) : drawn;
        }
        const { host, root } = await render(wrapped ? h(StrictMode, null, h(App)) : h(App));
        await pause(20);
        return {
            current: () => host.querySelector('.nk-kanban'),
            update: async (next) => {
                await act(async () => give(next));
                await pause(10);
            },
            unmount: () => act(async () => root.unmount()),
        };
    },
    wrap: (fn) => act(async () => fn()),
    pause: (ms) => act(() => pause(ms)),
});

for (const [name, check] of Object.entries(behaviour.CHECKS)) {
    test(`kanban: ${name}`, () => check(driver(false), window, slides));
    test(`kanban, in StrictMode: ${name}`, () => check(driver(true), window, slides));
}

test('no errors or React warnings', () => assert.deepEqual(errors, []));
