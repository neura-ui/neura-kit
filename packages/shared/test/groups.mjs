import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bladeRoot, compare } from './markup.mjs';
import { freeze, motionParts, teleported } from './live.mjs';
import { focusedName } from './actions.mjs';

/**
 * The button groups' cases and states, for the packages' tests: what the static walk and the
 * replay of tests/fixtures/group-states.json hold the components to, and where they part
 * from the views on purpose.
 */

/**
 * The static walk's and the replay's options: the svgs the views inline compared path for
 * path; the Livewire method names the views write for their scripts (`data-method`) are
 * Blade's, the components take callbacks.
 */
export function groupOptions(name = '') {
    const options = { svg: 'exact', bladeOnly: { any: ['data-method'] } };
    // What the button group's script writes once it runs, the components as they mount: the
    // root's radius and inset, each digit of a counter in its place, a text counter's width.
    if (name.startsWith('button group')) return { ...options, ownStyle: ['--nk-group-radius', '--nk-group-inset', 'transform', 'opacity', 'visibility', 'filter', 'width'] };
    if (!name.startsWith('expanding group')) return options;

    // What the expanding group's script writes once it runs, the components before the page
    // is painted: each item's width, its tab stop, that it is measured, and which is open
    // (the item at rest, where the server drew another).
    return { ...options, ownOnly: ['tabindex', 'data-ready'], ownStyle: ['width'], ...EBG_REST[name] };
}

const EBG_REST = {
    // The server opens every item with no id; the script, the first enabled one.
    'expanding group: items without ids': { restExpect: { 'root > button.nk-ebg-item[1]': { 'data-expanded': null } } },
    // The server opens no item of the slot; the script, the first enabled one.
    'expanding group: items in the slot': { ownAt: { 'root > button.nk-ebg-item[0]': ['data-expanded'] } },
};

export const groupStates = (cases) => JSON.parse(readFileSync(new URL('../../../tests/fixtures/group-states.json', import.meta.url), 'utf8')).filter((state) => cases[state.case]);

/**
 * Where the packages part from the views on purpose.
 * - 'done': an expanding group's item done while another still shows its check: the other
 *   goes back at rest at once. The view's script clears the other's timer and its check stays
 *   for good.
 */
export const GROUP_PARTS = {
    'ebg: done, another done before it is back': { part: 'done', back: ['Pin'] },
};

/** The view's frozen DOM with the departure applied: the named items at rest. */
function departed(state) {
    const blade = bladeRoot(state.html);
    const part = GROUP_PARTS[state.name];
    if (part?.part !== 'done') return blade;
    for (const label of part.back) {
        const button = blade.querySelector(`[data-ebg-item][aria-label="${label}"]`);
        assert.equal(button.getAttribute('data-state'), 'done', `Blade leaves ${label} done`);
        button.setAttribute('data-state', 'idle');
        for (const glyph of button.querySelectorAll('[data-glyph]')) glyph.toggleAttribute('data-on', glyph.getAttribute('data-glyph') === 'icon');
        for (const word of button.querySelectorAll('[data-word]')) word.toggleAttribute('data-on', word.getAttribute('data-word') === 'rest');
    }

    return blade;
}

/**
 * The state against what the component drew (`mine`, in `host`): element by element, what it
 * put in the body, what was animated and how it stands, what was called, the events sent and
 * where the focus is.
 */
export function checkGroupState(state, mine, host, { record, calls, events }) {
    const document = host.ownerDocument;
    compare(departed(state), freeze(mine), { live: true, svg: 'exact', bladeOnly: { any: ['data-method'] }, bladeTeleported: (state.body ?? []).map(bladeRoot), teleported: teleported(document, host).map(freeze) });
    assert.deepEqual(motionParts(record), motionParts(state.motion), 'what was animated, and how it stands');
    assert.deepEqual(calls, state.calls, 'what was called');
    assert.deepEqual(events, state.events, 'the events sent');
    const bare = (name) => (name === null || name === undefined ? null : name.replace(/\s+/g, ''));
    assert.equal(bare(focusedName(document)), bare(state.focused), 'where the focus is');
}
