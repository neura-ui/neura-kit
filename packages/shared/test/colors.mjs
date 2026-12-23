import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bladeRoot, compare } from './markup.mjs';
import { freeze } from './live.mjs';

/**
 * The color picker's states: tests/fixtures/color-states.json, from
 * tests/js/parity/color-states.test.ts (its cases in tests/fixtures/markup.json, run by
 * Alpine), played and checked here by packages/{react,vue}/test/color-picker.test.mjs.
 */

export const colorStates = () => JSON.parse(readFileSync(new URL('../../../tests/fixtures/color-states.json', import.meta.url), 'utf8'));

export const COLOR_FIELD = 'input[data-slot=control]';
export const COLOR_TOGGLE = '[data-slot=input-actions] > button';
export const COLOR_SEARCH = '.mb-2.pb-2 input';
export const COLOR_CLEAR = '.border-t button';
export const swatch = (title) => `.grid-cols-6 > button[title="${title}"]`;

const type = (text, on = COLOR_FIELD) => ({ type: text, on });
const OPEN = { click: COLOR_TOGGLE };
const SETTLED = { wait: 300 };

/** [name, case, steps, extra]: `manual` frames by hand; `model`, the app's value (wire:model). */
export const COLORS = [
    ['at rest', 'color picker: default', []],
    ['a token, a name: at rest', 'color picker: a token, a name', []],
    ['hex, label, hint, left icon: at rest', 'color picker: hex, label, hint, left icon', []],
    ['rgb: at rest', 'color picker: rgb', []],
    ['a value it cannot read: at rest', 'color picker: a value it cannot read', []],
    ['own colors: at rest', 'color picker: own colors', []],
    ['focused: the palette opens', 'color picker: default', [{ focus: COLOR_FIELD }, SETTLED]],
    ['the field clicked', 'color picker: default', [{ click: COLOR_FIELD }, SETTLED]],
    ['the swatch button', 'color picker: a token, a name', [OPEN, SETTLED]],
    ['the swatch button, twice', 'color picker: default', [OPEN, SETTLED, OPEN, SETTLED]],
    ['opened, a frame in', 'color picker: default', [OPEN, { tick: 1 }], { manual: true }],
    ['opened, two frames in', 'color picker: default', [OPEN, { tick: 2 }], { manual: true }],
    ['shut, a frame out', 'color picker: default', [OPEN, { tick: true }, SETTLED, OPEN, { tick: 1 }], { manual: true }],
    ['Escape in the field', 'color picker: default', [{ focus: COLOR_FIELD }, SETTLED, { key: 'Escape', on: COLOR_FIELD }, SETTLED]],
    ['a click outside', 'color picker: default', [OPEN, SETTLED, { outside: true }, SETTLED]],
    ['a token typed', 'color picker: a token, a name', [type('blue-500')]],
    ['a prefixed token typed', 'color picker: default', [type('bg-violet-600')]],
    ['a hex typed', 'color picker: a token, a name', [type('#10b981')]],
    ['a hex typed, no #', 'color picker: default', [type('10B981')]],
    ['an rgb() typed', 'color picker: a token, a name', [type('rgb(1, 2, 3)')]],
    ['an rgba() typed', 'color picker: default', [type('rgba(300, 20, 3, .5)')]],
    ['text it cannot read typed', 'color picker: a token, a name', [type('nope')]],
    ['a trailing space typed', 'color picker: a token, a name', [type('red-500 ')]],
    ['emptied', 'color picker: a token, a name', [type('')]],
    ['searched', 'color picker: default', [OPEN, SETTLED, type('blue', COLOR_SEARCH)]],
    ['searched by hex', 'color picker: default', [OPEN, SETTLED, type('#ef', COLOR_SEARCH)]],
    ['searched, nothing', 'color picker: default', [OPEN, SETTLED, type('zzz', COLOR_SEARCH)]],
    ['Escape in the search', 'color picker: default', [OPEN, SETTLED, type('red', COLOR_SEARCH), { key: 'Escape', on: COLOR_SEARCH }, SETTLED]],
    ['a swatch picked', 'color picker: a token, a name', [OPEN, SETTLED, { click: swatch('green-500 #22c55e') }, SETTLED]],
    ['a swatch picked after a search', 'color picker: a token, a name', [OPEN, SETTLED, type('teal', COLOR_SEARCH), { click: swatch('teal-500 #14b8a6') }, SETTLED, OPEN, SETTLED]],
    ['Effacer', 'color picker: a token, a name', [OPEN, SETTLED, { click: COLOR_CLEAR }, SETTLED]],
    ['own colors: one picked', 'color picker: own colors', [OPEN, SETTLED, { click: swatch('ink #111111') }, SETTLED]],
    ['own colors: a token of its own typed', 'color picker: own colors', [type('brand-500')]],
    ['popup to the right, opened', 'color picker: popup right, small, menu', [OPEN, SETTLED]],
    ['wire: at rest', 'color picker: wire:model', [], { model: 'red-500' }],
    ['wire: the app sets a hex', 'color picker: wire:model', [{ sync: { value: '#3b82f6' } }], { model: 'red-500' }],
    ['wire: the app sets a token', 'color picker: wire:model', [{ sync: { value: 'green-500' } }], { model: '' }],
    ['wire: the app empties it', 'color picker: wire:model', [{ sync: { value: '' } }], { model: 'red-500' }],
    ['wire: a swatch picked, the app has it back', 'color picker: wire:model', [OPEN, SETTLED, { click: swatch('pink-400 #f472b6') }, SETTLED], { model: 'red-500' }],
    ['wire: typed', 'color picker: wire:model', [type('amber-300'), type('#123456')], { model: null }],
].map(([name, kase, steps, extra = {}]) => ({ name: `color: ${name}`, case: kase, steps, ...extra }));

/** Where the focus is: the field, the search, a swatch button, or nothing. */
export function colorFocus(root) {
    const el = root.ownerDocument.activeElement;
    if (!el || el === root.ownerDocument.body) return null;
    if (el.matches(COLOR_FIELD)) return 'the field';
    if (el.matches(COLOR_SEARCH)) return 'the search';
    return el.tagName.toLowerCase();
}

/**
 * What the page heard: each input and change event that reached the window, from the field
 * ("field"), the search ("search") or the hidden input ("hidden"); "|" before each gesture.
 */
export function listenColors(window) {
    const heard = [];
    const where = (el) => (el?.matches?.(COLOR_FIELD) ? 'field' : el?.matches?.(COLOR_SEARCH) ? 'search' : el?.type === 'hidden' ? 'hidden' : el?.tagName?.toLowerCase());
    for (const name of ['input', 'change']) window.addEventListener(name, (event) => heard.push(`${name}@${where(event.target)}`));
    return heard;
}

/**
 * Blade's script sends a change twice (syncHidden() twice, and $wire.set): within a gesture,
 * the second of two in a row goes. The components send it once.
 */
export function once(list, sent) {
    const out = [];
    let gesture = [];
    const flush = () => {
        const kept = [];
        for (let i = 0; i < gesture.length; i++) {
            const pair = sent(gesture, i);
            if (pair && kept.length >= pair && JSON.stringify(kept.slice(-pair)) === JSON.stringify(gesture.slice(i, i + pair))) {
                i += pair - 1;
                continue;
            }
            kept.push(gesture[i]);
        }
        out.push(...kept);
        gesture = [];
    };
    for (const item of list) {
        if (item === '|') {
            flush();
            out.push(item);
        } else gesture.push(item);
    }
    flush();
    return out;
}

/** Blade's heard, a change sent once: its hidden input's input and change, twice in a row. */
export const heardOnce = (heard) => once(heard, (list, i) => (list[i] === 'input@hidden' && list[i + 1] === 'change@hidden' ? 2 : 0));
/** Blade's $wire.set calls, sent once: the same value twice in a row. */
export const changesOnce = (changes) => once(changes, () => 1);

/**
 * The state against what the component drew, where the focus is, what the page heard and what
 * the app was told (`changes`, for wire:model: its onChange or v-model). The hidden input holds
 * the hex from the start (Blade's, until a change, nothing).
 */
export function checkColorState(state, mine, caught) {
    const blade = bladeRoot(state.html);
    const hidden = blade.querySelector('input[type=hidden]');
    if (hidden) hidden.setAttribute('value', state.hex ?? '');
    compare(blade, freeze(mine), { live: true });
    assert.equal(caught.focus, state.focus, 'the focus');
    assert.deepEqual(caught.heard, heardOnce(state.heard), 'what the page heard');
    if (state.changes) assert.deepEqual(caught.changes, changesOnce(state.changes), 'what the app was told');
}
