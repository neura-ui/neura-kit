import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanup, errors, h, kit, render, settle, teardown, Vue, wait } from './support/dom.mjs';
import { likeABrowser, play, stubLines, stubMedia } from '../../shared/test/live.mjs';
import { aiCase, aiStates, checkAiState, listen, synced } from '../../shared/test/ai.mjs';
import * as behaviour from '../../shared/test/ai-behaviour.mjs';

/**
 * The AI widgets against the Blade views as Alpine runs them (tests/fixtures/ai-states.json,
 * from tests/js/parity/ai-states.test.ts): each state drawn from its described case, motion
 * reduced or not, played (new data as new props), then checked (shared/test/ai.mjs).
 */

const media = stubMedia(window);
likeABrowser(window);
stubLines(window);
const events = listen(window);
const COMPONENTS = { 'thinking-state': kit.ThinkingState, 'web-search': kit.WebSearch, 'todo-list': kit.TodoList };
const draw = (entry, props) => h(COMPONENTS[entry.component], props, entry.slot ? { default: () => entry.slot } : undefined);
const states = aiStates();

afterEach(async () => {
    document.activeElement?.blur?.();
    await cleanup();
    media.reset();
});
after(teardown);

for (const state of states) {
    test(`ai: ${state.name}`, async () => {
        media.reset({ reduced: !!state.reduced });
        events.length = 0;
        const entry = aiCase(state.case);
        const props = Vue.shallowRef(entry.props);
        const { host } = await render(() => draw(entry, props.value));
        await wait(40);
        const mine = host.firstElementChild;
        await play(mine, state.steps, {
            wait,
            sync: async (next) => {
                props.value = synced(props.value, next);
                await settle();
            },
        });
        await wait(10);
        checkAiState(state, host.firstElementChild, { events: [...events] });
    });
}


const drive = {
    async mount(name, props) {
        const given = Vue.shallowRef(props);
        const draw = () => {
            const { className, ...rest } = given.value;
            return h(kit[name], className === undefined ? rest : { ...rest, class: className });
        };
        const { host, app } = await render(draw);
        await wait(20);
        return {
            root: host.firstElementChild,
            current: () => host.firstElementChild,
            update: async (next) => {
                given.value = next;
                await wait(10);
            },
            unmount: async () => {
                app.unmount();
                await settle();
            },
        };
    },
    click: async (el) => {
        el.click();
        await settle();
    },
    scroll: async (el, top) => {
        el.scrollTop = top;
        el.dispatchEvent(new window.Event('scroll'));
        await settle();
    },
    pause: wait,
    events: () => events,
};
const behave = (name, check) =>
    test(name, async () => {
        media.reset();
        events.length = 0;
        await check(drive);
    });

behave('a reasoning the user opened stays open as the app draws it again', behaviour.checkToggleKept);
behave('new sources reach the list; a list the user shut stays shut', behaviour.checkOnlyWhatChanged);
behave('done once: one event, one call of the latest callback, the query shown', behaviour.checkDoneOnce);
behave('taken away while playing: no timer, event or callback left', behaviour.checkTeardown);
behave('items given with a status are not played', behaviour.checkStatusesDoNotPlay);
behave('reasoning that arrives later is drawn and measured', behaviour.checkReasoningArrives);
behave('a reasoning scrolled, shut and opened again opens at its top', behaviour.checkOpensAtTop);
behave('a new list with the same done, revealed or current is drawn as a fresh one', behaviour.checkNewListPlaced);
behave('a done source with an address is a link, a tab stop; the others are not', behaviour.checkSourceLinks);

test('data the app changes in place reaches the widgets', async () => {
    // The usual stream: a reactive array pushed to, an entry's state set, not new arrays.
    media.reset();
    const sources = Vue.reactive([{ title: 'One', url: 'one.dev', state: 'loading' }]);
    const reasoning = Vue.reactive(['Reading the question']);
    const items = Vue.reactive([{ label: 'Parse', status: 'active' }, { label: 'Draft', status: 'pending' }]);
    const { host } = await render(() =>
        h('div', [h(kit.WebSearch, { query: 'kit', sources }), h(kit.ThinkingState, { reasoning, revealed: 5 }), h(kit.TodoList, { items })]),
    );
    await wait(20);
    const count = () => host.querySelector('.nk-todo .nk-roll-count').textContent.trim();
    const before = count();
    sources[0].state = 'done';
    sources.push({ title: 'Two', url: 'two.dev', state: 'pending' });
    reasoning.push('Writing the answer');
    items[0].status = 'done';
    items[1].status = 'active';
    await wait(20);
    assert.deepEqual([...host.querySelectorAll('.nk-ws-site')].map((li) => li.dataset.state), ['done', 'pending']);
    assert.match(host.querySelector('[data-slot=thinking-state]').textContent, /Writing the answer/);
    assert.notEqual(count(), before, 'the count follows the statuses');
});

test('no errors or Vue warnings', () => {
    assert.deepEqual(errors, []);
});
