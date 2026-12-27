import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bladeRoot, byName, compare } from './markup.mjs';
import { freeze } from './live.mjs';

/**
 * The data widgets' states, for the packages' tests: tests/fixtures/data-states.json, from
 * tests/js/parity/data-states.test.ts, each drawn from its described case, played and checked
 * here.
 */

export const dataStates = () => JSON.parse(readFileSync(new URL('../../../tests/fixtures/data-states.json', import.meta.url), 'utf8'));

/** The tree's id, from useId(): Blade writes none, as a random one made Livewire put a new tree in its place at each render. */
const TREE_ID = { ownAt: { root: ['id'] } };

/** A described case's entry: its props (JS names) and its slot. */
export const dataCase = (name) => byName[name];

/** The state against what the component drew (`mine`): element by element, what was copied, the focus and the tree's scroll. */
export function checkDataState(state, mine, { events }) {
    compare(bladeRoot(state.html), freeze(mine), { live: true, svg: 'exact', ...(state.case.startsWith('tree') ? TREE_ID : {}) });
    assert.deepEqual(events, state.events, 'what went to the clipboard, the events sent');
    const document = mine.ownerDocument;
    const focused = document.activeElement && document.activeElement !== document.body ? document.activeElement.className : null;
    assert.equal(focused, state.focused, 'where the focus is');
    assert.equal(mine.querySelector('.nk-json-tree')?.scrollTop ?? null, state.scrolled, "the tree's scroll");
}

/** What went to the clipboard; `fail(true)` makes it refuse. */
export function clipboard(window) {
    const events = [];
    for (const name of ['activity-rings-day', 'activity-rings-focus', 'tree:select', 'tree:move']) window.document.addEventListener(name, (event) => events.push(`${name}: ${JSON.stringify(event.detail)}`));
    let failing = false;
    Object.defineProperty(window.navigator, 'clipboard', {
        configurable: true,
        value: {
            writeText: async (text) => {
                events.push(`copy: ${text}`);
                if (failing) throw new Error('denied');
            },
        },
    });
    return { events, fail: (on) => (failing = on) };
}
