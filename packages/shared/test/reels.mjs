import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bladeRoot, byName, compare } from './markup.mjs';
import { freeze } from './live.mjs';

/**
 * The date reel's states, for the packages' tests: tests/fixtures/reel-states.json, from
 * tests/js/parity/reel-states.test.ts, each drawn from its described case, played and checked
 * here.
 */

export const reelStates = () => JSON.parse(readFileSync(new URL('../../../tests/fixtures/reel-states.json', import.meta.url), 'utf8'));

/** A described case's props, the value it starts with as the packages' defaultValue. */
export function reelCase(name) {
    const entry = byName[name];
    const props = { ...entry.props };
    if ('value' in props) {
        props.defaultValue = props.value;
        delete props.value;
    }
    return { entry, props };
}

/** The page's ears: the reel's events, as the recorder hears them. */
export function listenReels(window) {
    const events = [];
    for (const name of ['date-reel-change', 'date-reel-confirm']) window.document.addEventListener(name, (event) => events.push(`${name}: ${JSON.stringify(event.detail)}`));
    return events;
}

/** Where the focus is: its class, and which reel. */
export function focusName(document) {
    const el = document.activeElement;
    if (!el || el === document.body) return null;
    const which = el.getAttribute('data-reel');
    return `${el.className}${which ? `[${which}]` : ''}`;
}

/**
 * The reels' entries no one sees (opacity 0: past an end, behind the lens, round the back of
 * the drum) set down alike: what they hold is whatever a frame left there, which the frames'
 * timing decides.
 */
export function quietReels(root) {
    for (const node of root.querySelectorAll('.nk-reel-item')) {
        if (parseFloat(node.style.opacity) !== 0) continue;
        node.textContent = '';
        node.removeAttribute('data-label');
        node.setAttribute('style', 'opacity: 0;');
    }
    // A drawn item's attributes in one order: whether it got its label or its place first
    // depends on how many frames the spin took, so on how fast the machine ran it.
    for (const node of root.querySelectorAll('.nk-reel-item, .nk-reel-lens-text')) {
        const attributes = [...node.attributes].map((a) => [a.name, a.value]).sort(([a], [b]) => (a < b ? -1 : 1));
        for (const [name] of attributes) node.removeAttribute(name);
        for (const [name, value] of attributes) node.setAttribute(name, value);
    }
    return root;
}

/** The state against what the component drew (`mine`): element by element, the events and the focus. */
export function checkReelState(state, mine, events) {
    compare(bladeRoot(state.html), quietReels(freeze(mine)), { live: true });
    assert.deepEqual(events, state.events, 'the events sent');
    assert.equal(focusName(mine.ownerDocument), state.focused, 'where the focus is');
}
