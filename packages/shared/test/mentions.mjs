import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bladeRoot, byName, compare } from './markup.mjs';
import { freeze } from './live.mjs';

/**
 * The mention input's states, for the packages' tests: tests/fixtures/mention-states.json, from
 * tests/js/parity/mention-states.test.ts, each drawn from its described case, played and
 * checked here.
 */

export const mentionStates = () => JSON.parse(readFileSync(new URL('../../../tests/fixtures/mention-states.json', import.meta.url), 'utf8'));

/** A described case's props, the text it starts with as the packages' defaultValue. */
export function mentionCase(name) {
    const entry = byName[name];
    const props = { ...entry.props };
    if ('value' in props) {
        props.defaultValue = props.value;
        delete props.value;
    }
    return { entry, props };
}

/** The page's ears: the mention input's events, as the recorder hears them. */
export function listenMentions(window) {
    const events = [];
    for (const name of ['mention-add', 'mention-submit']) window.document.addEventListener(name, (event) => events.push(`${name}: ${JSON.stringify(event.detail)}`));
    return events;
}

/** Where the caret is in the field, and whether the field has the focus. */
export function mentionCaret(root) {
    const field = root.querySelector('.nk-mention-input');
    return { at: [field.selectionStart, field.selectionEnd], focused: root.ownerDocument.activeElement === field };
}

/** The state against what the component drew (`mine`): element by element, the events, the caret. */
export function checkMentionState(state, mine, events) {
    compare(bladeRoot(state.html), freeze(mine), { live: true });
    assert.deepEqual(events, state.events, 'the events sent');
    assert.deepEqual(mentionCaret(mine), state.caret, 'the caret');
}
