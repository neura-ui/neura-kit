import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { bladeRoot, byName, compare } from './markup.mjs';
import { freeze } from './live.mjs';

/**
 * The rule builder's states, for the packages' tests: tests/fixtures/rule-states.json.gz, from
 * tests/js/parity/rule-states.test.ts, each drawn from its described case, played and checked
 * here.
 */

export const ruleStates = () => JSON.parse(gunzipSync(readFileSync(new URL('../../../tests/fixtures/rule-states.json.gz', import.meta.url))).toString());

/** A described case's props, the value it starts with as the packages' defaultValue. */
export function ruleCase(name) {
    const entry = byName[name];
    const props = { ...entry.props };
    if ('value' in props) {
        props.defaultValue = props.value;
        delete props.value;
    }
    return { entry, props };
}

/** The page's ears: the builder's event, as the recorder hears it. */
export function listenRules(window) {
    const events = [];
    window.document.addEventListener('rule-builder-changed', (event) => events.push(`rule-builder-changed: ${JSON.stringify(event.detail)}`));
    return events;
}

// An id the builder made: Math.random() in Blade, useId() in the components. The cases' own
// ids have dashes (rule-1), so they are never taken for one.
const MADE = /("id"|&quot;id&quot;):("|&quot;)([rga])([0-9a-z]{1,8})(?="|&quot;)/g;
const HAS_MADE = new RegExp(MADE.source);

/**
 * The builder's ids, named by the order they are first met in (r#1, g#1, r#2...): in the
 * attributes of `root` (a frozen copy: the hidden input's JSON), then in the events.
 */
export function canonicalIds(root, events) {
    const names = new Map();
    const counts = { r: 0, g: 0, a: 0 };
    const rename = (text) =>
        text.replace(MADE, (_, key, quote, prefix, rest) => {
            const id = prefix + rest;
            if (!names.has(id)) names.set(id, `${prefix}#${++counts[prefix]}`);
            return `${key}:${quote}${names.get(id)}`;
        });
    for (const el of [root, ...root.querySelectorAll('*')]) for (const { name, value } of [...el.attributes]) if (HAS_MADE.test(value)) el.setAttribute(name, rename(value));
    return events.map(rename);
}

/** The state against what the component drew (`mine`): element by element, the events and the focus. */
export function checkRuleState(state, mine, events) {
    const frozen = freeze(mine);
    const heard = canonicalIds(frozen, events);
    compare(bladeRoot(state.html), frozen, { live: true, svg: 'exact' });
    assert.deepEqual(heard, state.events, 'the events sent');
    const document = mine.ownerDocument;
    const focused = document.activeElement && document.activeElement !== document.body ? document.activeElement.className : null;
    assert.equal(focused, state.focused, 'where the focus is');
}
