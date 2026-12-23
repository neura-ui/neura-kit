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

/** A described case's entry: its props (JS names) and its slot. */
export const dataCase = (name) => byName[name];

/** The state against what the component drew (`mine`): element by element, what was copied, the focus and the tree's scroll. */
export function checkDataState(state, mine, { events }) {
    // The tree's id: Str::random(8) in Blade (frozen), useId() in the components.
    compare(bladeRoot(state.html), bladeIcons(freeze(mine)), { live: true, svg: 'exact', ids: /^tree-[\w-]+$/ });
    assert.deepEqual(events, state.events, 'what went to the clipboard, the events sent');
    const document = mine.ownerDocument;
    const focused = document.activeElement && document.activeElement !== document.body ? document.activeElement.className : null;
    assert.equal(focused, state.focused, 'where the focus is');
    assert.equal(mine.querySelector('.nk-json-tree')?.scrollTop ?? null, state.scrolled, "the tree's scroll");
}

// The tree's code and plain file icons, which the components draw on purpose and Blade does not
// (its nested x-if draws the image icon only): set aside before the compare (data-behaviour.mjs checks them).
const CODE_ICON = 'M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4';
const FILE_ICON = 'M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z';
function bladeIcons(root) {
    for (const path of root.querySelectorAll('[role=treeitem] > div > svg > path')) {
        const d = path.getAttribute('d');
        if (d === CODE_ICON || d === FILE_ICON) path.parentElement.remove();
    }
    return root;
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
