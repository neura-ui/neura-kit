import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bladeRoot, byName, compare } from './markup.mjs';
import { freeze } from './live.mjs';

/**
 * The form widgets' states, for the packages' tests: tests/fixtures/form-states.json, from
 * tests/js/parity/form-states.test.ts, each drawn from its described case, played and checked
 * here.
 */

export const formStates = () => JSON.parse(readFileSync(new URL('../../../tests/fixtures/form-states.json', import.meta.url), 'utf8'));

/** A described case's props, the value it starts with as the packages' defaultValue. */
export function formCase(name) {
    const entry = byName[name];
    const props = { ...entry.props };
    if ('value' in props) {
        props.defaultValue = props.value;
        delete props.value;
    }
    return { entry, props };
}

/** The page's ears: the time dial's events, as the recorder hears them. */
export function listen(window) {
    const events = [];
    for (const name of ['time-dial-change', 'time-dial-home']) window.document.addEventListener(name, (event) => events.push(`${name}: ${JSON.stringify(event.detail)}`));
    return events;
}

/** The state against what the component drew (`mine`): element by element, the events, the input's text and the focus. */
export function checkFormState(state, mine, events) {
    // The number field's id: md5(uniqid()) in Blade (frozen), useId() in the components.
    compare(bladeRoot(state.html), freeze(mine), { live: true, svg: 'exact', ids: /nk-num-[0-9a-f]{8}/g });
    assert.deepEqual(events, state.events, 'the events sent');
    assert.equal(mine.querySelector('.nk-num-input')?.value ?? null, state.typed, "what the input holds");
    const document = mine.ownerDocument;
    const focused = document.activeElement && document.activeElement !== document.body ? document.activeElement.className : null;
    assert.equal(focused, state.focused, 'where the focus is');
}
