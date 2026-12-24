import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Vue, errors, cleanup, h, kit, render, settle, teardown } from './support/dom.mjs';
import { likeABrowser } from '../../shared/test/live.mjs';
import { untilStill } from '../../shared/test/still.mjs';
import { byName } from '../../shared/test/markup.mjs';
import { adapt } from '../../shared/test/described.mjs';
import { KANBAN_MODELLED, checkKanbanState, hearBoard, kanbanStates, playKanban, stubBoard } from '../../shared/test/kanban.mjs';
import * as behaviour from '../../shared/test/kanban-behaviour.mjs';

/**
 * The kanban against the Blade view as Alpine runs it (tests/fixtures/kanban-states.json, from
 * tests/js/parity/kanban-states.test.ts): each state drawn from its case, played, then checked
 * (shared/test/kanban.mjs). An x-model or wire:model case is an app holding the v-model, which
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
        const { onCardClick, ...props } = KANBAN_MODELLED[state.case] ?? adapt(byName[state.case], () => null).props;
        const given = { ...props, ...(onCardClick ? { onCardClick: (...args) => clicks.push(['openCard', ...plain(args)]) } : {}) };
        // A deep ref, as an app's: its columns reach the board as Vue's proxies.
        const model = Vue.ref(state.model);
        const draw = () => h(kit.Kanban, { ...given, modelValue: model.value, 'onUpdate:modelValue': (next) => (sets.push(plain(next)), (model.value = next)) });
        const { host } = await render('model' in state ? draw : () => h(kit.Kanban, given));
        await pause(20);
        for (const list of [events, slides]) list.length = 0;
        await playKanban(host.firstElementChild, state.steps, {
            wrap: async (fn) => {
                fn();
                await settle();
            },
            wait: (ms) => untilStill(document, pause, ms),
        });
        checkKanbanState(state, host.firstElementChild, { events: plain(events), slides: plain(slides), clicks, sets });
    });
}

/** The behaviour checks' props, as Vue takes them: the value as v-model. */
const vue = ({ value, onChange, ...rest }) => ({ ...rest, ...(value === undefined ? {} : { modelValue: value }), ...(onChange ? { 'onUpdate:modelValue': onChange } : {}) });
const drive = {
    async mount(Name, props, provider) {
        const given = Vue.shallowRef(props);
        const draw = () => h(kit[Name], vue(given.value));
        const { host, app } = await render(() => (provider ? h(kit.NeuraKitProvider, provider, draw) : draw()));
        await pause(20);
        return {
            current: () => host.querySelector('.nk-kanban'),
            update: async (next) => {
                given.value = next;
                await settle();
                await pause(10);
            },
            unmount: async () => app.unmount(),
        };
    },
    wrap: async (fn) => {
        fn();
        await settle();
    },
    pause,
};

for (const [name, check] of Object.entries(behaviour.CHECKS)) test(`kanban: ${name}`, () => check(drive, window, slides));

test('kanban: columns the app changes in place, in a deep ref', async () => {
    const board = Vue.ref([{ title: 'A', cards: [{ title: 'One' }] }, { title: 'B', cards: [] }]);
    const { host } = await render(() => h(kit.Kanban, { modelValue: board.value, 'onUpdate:modelValue': (next) => (board.value = next) }));
    await pause(20);
    const titles = () => behaviour.titles(host.firstElementChild);
    board.value[0].cards.push({ title: 'Two' });
    await settle();
    assert.deepEqual(titles(), ['One,Two', '']);
    const one = host.querySelector('[data-kb-card]');
    await playKanban(host.firstElementChild, [{ move: [0, 1], way: 'on' }], { wait: pause });
    assert.deepEqual(titles(), ['One', 'Two']);
    board.value[0].cards[0].title = 'First';
    await settle();
    assert.deepEqual(titles(), ['First', 'Two']);
    assert.equal(host.querySelector('[data-kb-card]'), one, 'the same card, without an id, is the same element');
});

test('no errors or Vue warnings', () => assert.deepEqual(errors, []));
