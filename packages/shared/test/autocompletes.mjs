import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bladeRoot, compare } from './markup.mjs';
import { freeze } from './live.mjs';

/**
 * The autocomplete's states: tests/fixtures/autocomplete-states.json, from
 * tests/js/parity/autocomplete-states.test.ts (its cases in tests/fixtures/markup.json, run by
 * Alpine), played and checked here by packages/{react,vue}/test/autocomplete.test.mjs.
 */

export const autocompleteStates = () => JSON.parse(readFileSync(new URL('../../../tests/fixtures/autocomplete-states.json', import.meta.url), 'utf8'));

export const AUTOCOMPLETE_FIELD = 'input[data-control-id=input]';
/** The autocomplete's own clear button (the view draws it whether `clearable` or not). */
export const AUTOCOMPLETE_CLEAR = 'button.right-3';
/** The field's clear button (<neura::input clearable>). */
export const AUTOCOMPLETE_FIELD_CLEAR = '[data-slot=input-option]';
export const autocompleteOption = (n) => `[role=listbox] > li:nth-of-type(${n})`;

const type = (text) => ({ type: text, on: AUTOCOMPLETE_FIELD });
const key = (name) => ({ key: name, on: AUTOCOMPLETE_FIELD });
const FOCUS = { focus: AUTOCOMPLETE_FIELD };
const BLUR = { blur: AUTOCOMPLETE_FIELD };
// The view's debounce (300 ms) gone by; its blur's 250 ms.
const FILTERED = { wait: 350 };
const SETTLED = { wait: 300 };
/** An option picked with the mouse: pressed (the field loses the focus), then let go. */
const pick = (n) => [{ down: autocompleteOption(n) }, { up: autocompleteOption(n) }];
const ARROWS = (n, name = 'ArrowDown') => Array.from({ length: n }, () => key(name));

/** [name, case, steps, extra]: `model`, the app's value (x-model or wire:model). */
export const AUTOCOMPLETES = [
    ['at rest', 'autocomplete: default', []],
    ['a name, clearable: at rest', 'autocomplete: a name, clearable', []],
    ['disabled, icons, small: at rest', 'autocomplete: disabled, icons, small', []],
    ['invalid, placeholder, label, large: at rest', 'autocomplete: invalid, placeholder, label, large', []],
    ['its attributes: at rest', 'autocomplete: its attributes', []],
    ['no options: at rest', 'autocomplete: no options', []],
    ['focused', 'autocomplete: default', [FOCUS, { wait: 50 }]],
    ['typed, before the wait', 'autocomplete: default', [FOCUS, type('pa'), { wait: 100 }]],
    ['typed', 'autocomplete: default', [FOCUS, type('pa'), FILTERED]],
    ['typed, several', 'autocomplete: default', [FOCUS, type('a'), FILTERED]],
    ['typed, matched by a value', 'autocomplete: default', [FOCUS, type('NIC'), FILTERED]],
    ['typed, with spaces', 'autocomplete: default', [FOCUS, type(' lyon '), FILTERED]],
    ['typed, nothing', 'autocomplete: default', [FOCUS, type('zz'), FILTERED]],
    ['typed, then emptied', 'autocomplete: default', [FOCUS, type('pa'), FILTERED, type(''), { wait: 50 }]],
    ['typed again within the wait', 'autocomplete: default', [FOCUS, type('p'), { wait: 100 }, type('ly'), FILTERED]],
    ['typed, nothing, then more', 'autocomplete: default', [FOCUS, type('zz'), FILTERED, type('zzz'), { wait: 100 }]],
    ['two letters: one typed', 'autocomplete: two letters, no wait', [FOCUS, type('p'), { wait: 50 }]],
    ['two letters: two typed', 'autocomplete: two letters, no wait', [FOCUS, type('pa'), { wait: 50 }]],
    ['two letters: ArrowDown with one', 'autocomplete: two letters, no wait', [FOCUS, type('p'), { wait: 50 }, key('ArrowDown'), { wait: 50 }]],
    ['no options: typed', 'autocomplete: no options', [FOCUS, type('pa'), FILTERED]],
    ['many options: typed', 'autocomplete: many options', [FOCUS, type('city'), { wait: 50 }]],
    ['many options: the arrows to the end', 'autocomplete: many options', [FOCUS, type('city'), { wait: 50 }, ...ARROWS(14), { wait: 50 }]],
    ['the arrows down', 'autocomplete: default', [FOCUS, type('a'), FILTERED, ...ARROWS(2)]],
    ['the arrow up from none', 'autocomplete: default', [FOCUS, type('a'), FILTERED, key('ArrowUp')]],
    ['the arrows down past the last', 'autocomplete: default', [FOCUS, type('a'), FILTERED, ...ARROWS(3)]],
    ['the arrow up past the first', 'autocomplete: default', [FOCUS, type('a'), FILTERED, key('ArrowDown'), key('ArrowUp')]],
    ['the arrows, then typed', 'autocomplete: default', [FOCUS, type('a'), FILTERED, ...ARROWS(2), type('ar'), FILTERED]],
    ['the arrows, then Enter', 'autocomplete: default', [FOCUS, type('a'), FILTERED, ...ARROWS(2), key('Enter'), SETTLED]],
    ['Enter with none highlighted', 'autocomplete: default', [FOCUS, type('a'), FILTERED, key('Enter'), { wait: 50 }]],
    ['Escape', 'autocomplete: default', [FOCUS, type('a'), FILTERED, key('Escape'), { wait: 50 }]],
    ['Escape, then ArrowDown', 'autocomplete: default', [FOCUS, type('a'), FILTERED, key('Escape'), { wait: 50 }, key('ArrowDown'), { wait: 50 }]],
    ['ArrowDown within the wait', 'autocomplete: default', [FOCUS, type('pa'), key('ArrowDown'), FILTERED]],
    ['hovered', 'autocomplete: default', [FOCUS, type('a'), FILTERED, { mouseenter: autocompleteOption(2) }]],
    ['hovered, then ArrowDown', 'autocomplete: default', [FOCUS, type('a'), FILTERED, { mouseenter: autocompleteOption(1) }, key('ArrowDown')]],
    ['picked', 'autocomplete: default', [FOCUS, type('a'), FILTERED, ...pick(2), SETTLED]],
    ['picked, a moment in', 'autocomplete: default', [FOCUS, type('a'), FILTERED, ...pick(2), { wait: 50 }]],
    ['picked, the field again', 'autocomplete: default', [FOCUS, type('pa'), FILTERED, ...pick(1), SETTLED, FOCUS, { wait: 50 }]],
    ['picked, then ArrowDown', 'autocomplete: default', [FOCUS, type('pa'), FILTERED, ...pick(1), SETTLED, FOCUS, key('ArrowDown'), { wait: 50 }]],
    ['picked, edited and blurred', 'autocomplete: default', [FOCUS, type('pa'), FILTERED, ...pick(1), SETTLED, FOCUS, type('Ly'), FILTERED, BLUR, SETTLED]],
    ['picked, another picked', 'autocomplete: default', [FOCUS, type('pa'), FILTERED, ...pick(1), SETTLED, FOCUS, type('ly'), FILTERED, ...pick(1), SETTLED]],
    ['typed and blurred', 'autocomplete: default', [FOCUS, type('pa'), FILTERED, BLUR, SETTLED]],
    ['typed and blurred, a moment in', 'autocomplete: default', [FOCUS, type('pa'), FILTERED, BLUR, { wait: 50 }]],
    ['picked with the keys and blurred', 'autocomplete: default', [FOCUS, type('a'), FILTERED, key('ArrowDown'), key('Enter'), SETTLED, BLUR, SETTLED]],
    ['its own clear button, after a pick', 'autocomplete: a name, clearable', [FOCUS, type('pa'), FILTERED, ...pick(1), SETTLED, { click: AUTOCOMPLETE_CLEAR }, { wait: 50 }]],
    ['its own clear button, typed', 'autocomplete: a name, clearable', [FOCUS, type('pa'), FILTERED, { click: AUTOCOMPLETE_CLEAR }, { wait: 50 }]],
    ["the field's clear button, typed", 'autocomplete: a name, clearable', [FOCUS, type('pa'), FILTERED, { click: AUTOCOMPLETE_FIELD_CLEAR }, { wait: 50 }]],
    ["the field's clear button, after a pick", 'autocomplete: a name, clearable', [FOCUS, type('pa'), FILTERED, ...pick(1), SETTLED, { click: AUTOCOMPLETE_FIELD_CLEAR }, { wait: 50 }]],
    ["the field's clear button, after a pick, blurred", 'autocomplete: a name, clearable', [FOCUS, type('pa'), FILTERED, ...pick(1), SETTLED, { click: AUTOCOMPLETE_FIELD_CLEAR }, FOCUS, BLUR, SETTLED]],
    ['not clearable: its own clear button', 'autocomplete: default', [FOCUS, type('pa'), FILTERED, ...pick(1), SETTLED, { click: AUTOCOMPLETE_CLEAR }, { wait: 50 }]],
    ['x-model: at rest', 'autocomplete: x-model', [], { model: 'lyo' }],
    ['x-model: a value it does not offer', 'autocomplete: x-model', [], { model: 'zzz' }],
    ['x-model: picked', 'autocomplete: x-model', [FOCUS, type('ma'), FILTERED, ...pick(1), SETTLED], { model: 'lyo' }],
    ['x-model: cleared', 'autocomplete: x-model', [{ click: AUTOCOMPLETE_CLEAR }, { wait: 50 }], { model: 'lyo' }],
    ['wire: at rest', 'autocomplete: wire:model', [], { model: 'mar' }],
    ['wire: picked', 'autocomplete: wire:model', [FOCUS, type('pa'), FILTERED, ...pick(1), SETTLED], { model: null }],
    ['wire: picked with the keys', 'autocomplete: wire:model', [FOCUS, type('a'), FILTERED, key('ArrowDown'), key('Enter'), SETTLED], { model: 'mar' }],
    ['wire: cleared', 'autocomplete: wire:model', [{ click: AUTOCOMPLETE_CLEAR }, { wait: 50 }], { model: 'mar' }],
].map(([name, kase, steps, extra = {}]) => ({ name: `autocomplete: ${name}`, case: kase, steps, ...extra }));

/** Where the focus is: the field, an option, or nothing. */
export function autocompleteFocus(root) {
    const active = root.ownerDocument.activeElement;
    if (!active || active === root.ownerDocument.body || !root.contains(active)) return null;
    return active.matches(AUTOCOMPLETE_FIELD) ? 'field' : active.tagName.toLowerCase();
}

/**
 * One state of a component, against Blade's: the markup in live mode, the focus, the app's
 * value and what it was told (`sets`: the values the script sends on a pick or a clear).
 */
export function checkAutocompleteState(state, mine, caught) {
    // The field's aria-invalid: the packages' input tells a screen reader it is invalid too.
    compare(bladeRoot(state.html), freeze(mine), { live: true, ownOnly: ['aria-invalid'] });
    assert.equal(caught.focus, state.focus, 'the focus');
    if (state.sets) assert.deepEqual(caught.sets, autocompleteSets(state), 'what the app was told');
    if ('value' in state) assert.deepEqual(caught.value, state.value, "the app's value");
}

/**
 * What the packages tell the app: Blade's sets but the first when it is the value it read at
 * load, which Blade's $watch sends back to $wire (the packages send nothing at load).
 */
export const autocompleteSets = (state) => (state.model != null && state.sets.length && state.sets[0] === state.model ? state.sets.slice(1) : state.sets);
