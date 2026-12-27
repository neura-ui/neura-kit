import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { StrictMode, useState } from 'react';
import { errors, act, cleanup, h, kit, render, teardown } from './support/dom.mjs';
import { likeABrowser } from '../../shared/test/live.mjs';
import { untilStill } from '../../shared/test/still.mjs';
import { byName } from '../../shared/test/markup.mjs';
import { adapt } from '../../shared/test/described.mjs';
import { KANBAN_MODELLED, checkKanbanState, hearBoard, kanbanStates, keyEvent, playKanban, stubBoard } from '../../shared/test/kanban.mjs';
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

test('kanban: a card drawn by the app', async () => {
    const places = [];
    const value = [{ title: 'A', cards: [{ id: 1, title: 'One', price: 12 }] }, { title: 'B', cards: [] }];
    const renderCard = (card, place) => (places.push([card.id, place.column.title, place.columnIndex, place.cardIndex]), h('div', null, h('b', null, `${card.price} EUR`), h('input')));
    const { host } = await render(h(kit.Kanban, { defaultValue: value, renderCard }));
    await act(() => pause(20));
    const card = () => host.querySelector('[data-kb-card]');
    assert.equal(card().querySelector('b').textContent, '12 EUR');
    assert.equal(card().querySelector('.nk-kanban-card-top, .nk-kanban-row'), null);
    assert.deepEqual(places.at(-1), [1, 'A', 0, 0]);
    // What is typed in it is its own; from the card, it moves.
    assert.equal(keyEvent(card().querySelector('input'), 'ArrowRight').defaultPrevented, false);
    await act(async () => void keyEvent(card(), 'ArrowRight'));
    await act(() => pause(30));
    assert.deepEqual(places.at(-1), [1, 'B', 1, 0]);
    assert.equal(card().closest('.nk-kanban-col').querySelector('.nk-kanban-title').textContent, 'B');
});

test('no errors or React warnings', () => assert.deepEqual(errors, []));
