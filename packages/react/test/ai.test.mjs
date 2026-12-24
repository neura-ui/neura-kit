import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { act, cleanup, errors, h, kit, render, teardown } from './support/dom.mjs';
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
const react = ({ class: className, ...props }) => (className === undefined ? props : { ...props, className });
const draw = (entry, props) => h(COMPONENTS[entry.component], react(props), entry.slot ?? undefined);
// Time passes outside act(), as for the button groups: a timer's render is drawn at once.
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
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
        let props = entry.props;
        const { host, rerender } = await render(draw(entry, props));
        await pause(40);
        const mine = host.firstElementChild;
        await play(mine, state.steps, {
            wrap: (fn) => act(fn),
            wait: pause,
            sync: async (next) => {
                props = synced(props, next);
                await rerender(draw(entry, props));
            },
        });
        await pause(10);
        checkAiState(state, host.firstElementChild, { events: [...events] });
    });
}


const drive = {
    async mount(name, props) {
        const draw = (given) => h(kit[name], given);
        const { host, root, rerender } = await render(draw(props));
        await pause(20);
        return {
            root: host.firstElementChild,
            current: () => host.firstElementChild,
            update: async (next) => {
                await rerender(draw(next));
                await act(() => pause(10));
            },
            unmount: () => act(async () => root.unmount()),
        };
    },
    click: (el) => act(async () => el.click()),
    scroll: (el, top) =>
        act(async () => {
            el.scrollTop = top;
            el.dispatchEvent(new window.Event('scroll'));
        }),
    pause: (ms) => act(() => pause(ms)),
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

test('no errors or React warnings', () => {
    assert.deepEqual(errors, []);
});
