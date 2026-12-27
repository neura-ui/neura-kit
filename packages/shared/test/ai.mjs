import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bladeRoot, byName, compare } from './markup.mjs';
import { freeze } from './live.mjs';

/**
 * The AI widgets' states, for the packages' tests: tests/fixtures/ai-states.json, from
 * tests/js/parity/ai-states.test.ts, each drawn from its described case, played and checked
 * here.
 */

export const aiStates = () => JSON.parse(readFileSync(new URL('../../../tests/fixtures/ai-states.json', import.meta.url), 'utf8'));

/** A described case's entry: its props (JS names) and its slot. */
export const aiCase = (name) => byName[name];

/** The props of a new render that changes `next`: the props of the same name, `steps` the thinking state's reasoning. */
export function synced(props, next) {
    const out = { ...props };
    for (const [name, value] of Object.entries(next)) out[name === 'steps' ? 'reasoning' : name] = value;
    return out;
}

/** The state the component is held to: the view's. */
export function expected(state) {
    return { html: bladeRoot(state.html), events: state.events };
}

/** The state against what the component drew (`mine`): element by element, the events sent and the focus. */
export function checkAiState(state, mine, { events }) {
    const want = expected(state);
    compare(want.html, freeze(mine), { live: true, svg: 'exact' });
    assert.deepEqual(events, want.events, 'the events sent, the pages opened');
    const document = mine.ownerDocument;
    const focused = document.activeElement && document.activeElement !== document.body ? document.activeElement.className : null;
    assert.equal(focused, state.focused, 'where the focus is');
}

/** What the page heard: the widgets' events, and the sources opened in a new tab. */
export function listen(window) {
    const events = [];
    for (const name of ['web-search-done', 'todo-list-done']) window.document.addEventListener(name, (event) => events.push(`${name}: ${JSON.stringify(event.detail)}`));
    window.open = (...args) => {
        events.push(`open: ${args.join(' | ')}`);
        return null;
    };
    return events;
}
