import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bladeRoot, compare } from './markup.mjs';
import { freeze } from './live.mjs';

/**
 * The phone input's states: tests/fixtures/phone-states.json, from
 * tests/js/parity/phone-states.test.ts (its cases in tests/fixtures/markup.json, run by
 * Alpine), played and checked here by packages/{react,vue}/test/phone-input.test.mjs.
 */

export const phoneStates = () => JSON.parse(readFileSync(new URL('../../../tests/fixtures/phone-states.json', import.meta.url), 'utf8'));

export const PHONE_TRIGGER = 'button[data-menu-trigger]';
export const PHONE_FIELD = 'input[type=tel]';
export const PHONE_SEARCH = '.p-2.border-b input';
export const preferredCountry = (n) => `.overflow-y-auto > div > button:nth-of-type(${n})`;
export const listedCountry = (n) => `.overflow-y-auto > button:nth-of-type(${n})`;

const type = (text, on = PHONE_FIELD) => ({ type: text, on });
const key = (name, on = PHONE_SEARCH) => ({ key: name, on });
const OPEN = { click: PHONE_TRIGGER };
const SETTLED = { wait: 300 };
const FOCUS = { focus: PHONE_FIELD };
const BLUR = { blur: PHONE_FIELD };

/** [name, case, steps, extra]: `manual` frames by hand; `model`, the app's number (wire:model). */
export const PHONES = [
    ['at rest', 'phone input: default', []],
    ['France, a name: at rest', 'phone input: a name, France', []],
    ['no flag, no dial code, no search: at rest', 'phone input: no flag, no dial code, no search', []],
    ['some countries: at rest', 'phone input: some countries', []],
    ['one left out, its default: at rest', 'phone input: one left out, its default', []],
    ['its placeholder: at rest', 'phone input: placeholders, its attributes', []],
    ['disabled, invalid, sizes: at rest', 'phone input: disabled, invalid, sizes', []],
    ['typed', 'phone input: default', [type('2015550123')]],
    ['typed in parts', 'phone input: default', [type('201'), type('(2015')]],
    ['letters typed', 'phone input: default', [type('abc')]],
    ['France: a leading 0 typed', 'phone input: a name, France', [type('0612345678')]],
    ['no format: typed', 'phone input: no format, no check on blur', [type('2015550123')]],
    ['blur: too short', 'phone input: default', [FOCUS, type('201'), BLUR, SETTLED]],
    ['blur: a number', 'phone input: a name, France', [FOCUS, type('612345678'), BLUR, SETTLED]],
    ['blur: too long', 'phone input: default', [FOCUS, type('201555012345'), BLUR, SETTLED]],
    ['blur: not a number of the country', 'phone input: default', [FOCUS, type('1015550123'), BLUR, SETTLED]],
    ['blur, a frame in', 'phone input: default', [FOCUS, type('201'), BLUR, { tick: 1 }], { manual: true }],
    ['blur, two frames in', 'phone input: default', [FOCUS, type('201'), BLUR, { tick: 2 }], { manual: true }],
    ['blur, then emptied and blurred', 'phone input: default', [FOCUS, type('201'), BLUR, SETTLED, FOCUS, type(''), BLUR, SETTLED]],
    ['blur with nothing typed', 'phone input: default', [FOCUS, BLUR, SETTLED]],
    ['no check on blur', 'phone input: no format, no check on blur', [FOCUS, type('201'), BLUR, SETTLED]],
    ['opened', 'phone input: default', [OPEN, SETTLED]],
    ['opened, a frame in', 'phone input: default', [OPEN, { tick: 1 }], { manual: true }],
    ['opened, two frames in', 'phone input: default', [OPEN, { tick: 2 }], { manual: true }],
    ['opened twice', 'phone input: default', [OPEN, SETTLED, OPEN, SETTLED]],
    ['a click outside', 'phone input: default', [OPEN, SETTLED, { outside: true }, SETTLED]],
    ['Escape in the search', 'phone input: default', [OPEN, SETTLED, key('Escape'), SETTLED]],
    ['searched', 'phone input: default', [OPEN, SETTLED, type('fr', PHONE_SEARCH)]],
    ['searched by dial code', 'phone input: default', [OPEN, SETTLED, type('44', PHONE_SEARCH)]],
    ['searched, nothing', 'phone input: default', [OPEN, SETTLED, type('zzz', PHONE_SEARCH), SETTLED]],
    ['searched, nothing, then cleared', 'phone input: default', [OPEN, SETTLED, type('zzz', PHONE_SEARCH), SETTLED, type('', PHONE_SEARCH), SETTLED]],
    ['searched, spaces', 'phone input: default', [OPEN, SETTLED, type('  ', PHONE_SEARCH), key('ArrowDown')]],
    ['the arrows, then searched: the top again', 'phone input: default', [OPEN, SETTLED, key('ArrowDown'), key('ArrowDown'), type('ger', PHONE_SEARCH)]],
    ['the arrows over no country', 'phone input: default', [OPEN, SETTLED, type('zzz', PHONE_SEARCH), key('ArrowDown'), key('ArrowUp'), type('', PHONE_SEARCH), key('ArrowDown'), SETTLED]],
    ['the arrows down', 'phone input: default', [OPEN, SETTLED, key('ArrowDown'), key('ArrowDown')]],
    ['the arrow up from the top', 'phone input: default', [OPEN, SETTLED, key('ArrowUp')]],
    ['the arrows, then Enter', 'phone input: default', [OPEN, SETTLED, key('ArrowDown'), key('ArrowDown'), key('Enter'), SETTLED]],
    ['searched, then Enter', 'phone input: default', [OPEN, SETTLED, type('germ', PHONE_SEARCH), key('Enter'), SETTLED]],
    ['hovered', 'phone input: default', [OPEN, SETTLED, { mouseenter: listedCountry(3) }]],
    ['a preferred country picked', 'phone input: default', [OPEN, SETTLED, { click: preferredCountry(3) }, SETTLED]],
    ['a country of the list picked', 'phone input: a name, France', [OPEN, SETTLED, { click: listedCountry(1) }, SETTLED]],
    ['typed, then another country', 'phone input: a name, France', [type('0612345678'), OPEN, SETTLED, { click: preferredCountry(2) }, SETTLED]],
    ['typed, blurred, then another country', 'phone input: default', [FOCUS, type('2015550123'), BLUR, SETTLED, OPEN, SETTLED, { click: preferredCountry(3) }, SETTLED]],
    ['no search: opened', 'phone input: no flag, no dial code, no search', [OPEN, SETTLED]],
    ['some countries: opened', 'phone input: some countries', [OPEN, SETTLED]],
    ['no preferred countries: opened', 'phone input: no preferred countries', [OPEN, SETTLED, key('ArrowDown')]],
    ['disabled: its button', 'phone input: disabled, invalid, sizes', [OPEN, SETTLED]],
    ['wire: at rest', 'phone input: wire:model', [], { model: '+33612345678' }],
    ['wire: the app sets a number', 'phone input: wire:model', [{ sync: { value: '+447911123456' } }], { model: '' }],
    ['wire: the app sets the same digits', 'phone input: wire:model', [{ sync: { value: '+33 6 12 34 56 78' } }], { model: '+33612345678' }],
    ['wire: the app sets a number with no dial code', 'phone input: wire:model', [{ sync: { value: '0612345678' } }], { model: '' }],
    ['wire: the app empties it', 'phone input: wire:model', [{ sync: { value: '' } }], { model: '+33612345678' }],
    ['wire: the app empties it with null', 'phone input: wire:model', [{ sync: { value: null } }], { model: '+33612345678' }],
    ['wire: the app empties it, the same number typed', 'phone input: wire:model', [{ sync: { value: '' } }, type('612345678')], { model: '+33612345678' }],
    ['wire: the app sets a +1 number, the United States picked', 'phone input: wire:model', [{ sync: { value: '+12015550123' } }], { model: '' }],
    ['wire: a dial code not listed', 'phone input: wire:model', [], { model: '+262692123456' }],
    ['wire: a dial code not listed, the field left', 'phone input: wire:model', [FOCUS, BLUR, SETTLED], { model: '+262692123456' }],
    ['wire: a dial code not listed, corrected', 'phone input: wire:model', [type('+26269212345')], { model: '+262692123456' }],
    ['wire: a dial code not listed, then a number of the country', 'phone input: wire:model', [type(''), type('2015550123')], { model: '+262692123456' }],
    ['wire: a dial code not listed, another country picked', 'phone input: wire:model', [OPEN, SETTLED, { click: preferredCountry(2) }, SETTLED], { model: '+262692123456' }],
    ['wire: a number as dialled in the country', 'phone input: wire:model', [], { model: '1 (201) 555-0123' }],
    ['wire: a short number, the field left', 'phone input: wire:model', [FOCUS, BLUR, SETTLED], { model: '3949' }],
    ['wire: a Canadian number, France picked before', 'phone input: wire:model', [{ sync: { value: '+33612345678' } }, { sync: { value: '+14165550123' } }], { model: '' }],
    ['typed with its dial code', 'phone input: default', [type('+'), type('+3'), type('+33'), type('0612345678')]],
    ['pasted with its dial code', 'phone input: default', [type('+44 (0)7911 123456')]],
    ['wire: typed', 'phone input: wire:model', [type('2015550123')], { model: '' }],
    ['wire: typed, blurred, another country', 'phone input: wire:model', [FOCUS, type('2015550123'), BLUR, SETTLED, OPEN, SETTLED, { click: preferredCountry(2) }, SETTLED], { model: '' }],
].map(([name, kase, steps, extra = {}]) => ({ name: `phone: ${name}`, case: kase, steps, ...extra }));

/** Where the focus is: the number field, the search, the country button, or nothing. */
export function phoneFocus(root) {
    const el = root.ownerDocument.activeElement;
    if (!el || el === root.ownerDocument.body) return null;
    if (el.matches(PHONE_FIELD)) return 'the field';
    if (el.matches(PHONE_SEARCH)) return 'the search';
    if (el.matches(PHONE_TRIGGER)) return 'the country button';
    return el.tagName.toLowerCase();
}

/** The state against what the component drew, where the focus is and what the app was told (wire:model). */
export function checkPhoneState(state, mine, caught) {
    compare(bladeRoot(state.html), freeze(mine), { live: true });
    assert.equal(caught.focus, state.focus, 'the focus');
    if (state.changes) assert.deepEqual(caught.changes, state.changes, 'what the app was told');
}
