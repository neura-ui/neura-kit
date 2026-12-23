import assert from 'node:assert/strict';
import { bladeRoot, compare } from './markup.mjs';
import { freeze } from './live.mjs';
import { unpackStates } from './filter-bars.mjs';

/**
 * The emoji picker's states: tests/fixtures/emoji-states.json, from
 * tests/js/parity/emoji-states.test.ts (its cases in tests/fixtures/markup.json, run by
 * Alpine), played and checked here by packages/{react,vue}/test/emoji-picker.test.mjs.
 */

export const emojiStates = () => unpackStates('emoji-states');

export const EMOJI_FIELD = 'input[data-slot=control]';
export const EMOJI_TOGGLE = 'button[aria-expanded]';
export const EMOJI_PANEL = '[role=dialog]';
export const EMOJI_SEARCH = '[role=dialog] input';
export const EMOJI_CLEAR = '.border-t button';
export const NOTE = '#note';
export const emoji = (n) => `.grid-cols-8 > button:nth-of-type(${n})`;
export const category = (title) => `.border-b > button[title="${title}"]`;
export const RECENT_KEY = 'neura.emoji-picker.recent';

const type = (text, on = EMOJI_FIELD) => ({ type: text, on });
const REST = { wait: 100 };
const go = (...steps) => steps.flatMap((step) => [step, REST]);
const OPEN = { click: EMOJI_TOGGLE };
const DEFAULT = 'emoji picker: default';
const HELLO = 'emoji picker: a value, a name';
const STAYS = 'emoji picker: stays open';
const BUTTON = 'emoji picker: button';
const WIRE = 'emoji picker: wire:model';
const RECENT = JSON.stringify(['🐶', '😀', '❤️']);

/**
 * [name, case, steps, extra]. `recent`: what the browser kept. `caret`: the selection, in the
 * field (or in the note). `note`: another field of the page, an element's name. `model`: the
 * app's value (wire:model). `manual`: frames by hand. `focusFix`: where the packages put the
 * focus, where Blade leaves it on what is hidden (a page laid out has it on the body).
 */
export const EMOJIS = [
    ['at rest', DEFAULT, []],
    ['a value, a name: at rest', HELLO, []],
    ['label, hint, placeholder: at rest', 'emoji picker: label, hint, placeholder', []],
    ['disabled: at rest', 'emoji picker: disabled', []],
    ['its attributes: at rest', 'emoji picker: its attributes', []],
    ['button: at rest', BUTTON, []],
    ['button, a name: at rest', 'emoji picker: button, a name, no label', []],
    ['button, disabled: at rest', 'emoji picker: button, disabled', []],
    ['recent ones kept: at rest', DEFAULT, [], { recent: RECENT }],

    ['opened', DEFAULT, go(OPEN)],
    ['opened, to the right, on top', 'emoji picker: to the right, on top', go(OPEN)],
    ['opened, a frame in', DEFAULT, [OPEN, { tick: 1 }], { manual: true }],
    ['opened, two frames in', DEFAULT, [OPEN, { tick: 2 }], { manual: true }],
    ['shut, a frame out', DEFAULT, [OPEN, { tick: true }, REST, OPEN, { tick: 1 }], { manual: true }],
    ['opened twice', HELLO, go(OPEN, { focus: EMOJI_TOGGLE }, OPEN)],
    ['Escape in the search', DEFAULT, go(OPEN, { key: 'Escape', on: EMOJI_SEARCH }), { focusFix: 'the button' }],
    ['Escape in the field', DEFAULT, go(OPEN, { focus: EMOJI_FIELD }, { key: 'Escape', on: EMOJI_FIELD })],
    ['a click outside', DEFAULT, go(OPEN, { outside: true })],
    ['disabled: the button pressed', 'emoji picker: disabled', go(OPEN)],

    ['searched', DEFAULT, go(OPEN, type('  HEART ', EMOJI_SEARCH))],
    ['searched by keyword', DEFAULT, go(OPEN, type('lol', EMOJI_SEARCH))],
    ['searched, too many', DEFAULT, go(OPEN, type('a', EMOJI_SEARCH))],
    ['searched, nothing', DEFAULT, go(OPEN, type('zzz', EMOJI_SEARCH))],
    ['searched, an emoji', DEFAULT, go(OPEN, type('🍕', EMOJI_SEARCH))],
    ['searched, a category', DEFAULT, go(OPEN, type('zzz', EMOJI_SEARCH), { click: category('Food') })],
    ['searched, shut, opened', DEFAULT, go(OPEN, type('pizza', EMOJI_SEARCH), { outside: true }, OPEN)],
    ['a category', DEFAULT, go(OPEN, { click: category('Hearts') })],
    ['the recent ones', DEFAULT, go(OPEN, { click: category('Recent') }), { recent: RECENT }],
    ['the recent ones, one it does not know', DEFAULT, go(OPEN, { click: category('Recent') }), { recent: JSON.stringify(['🐶', 4, '⟡', null]) }],
    ['the recent ones, unreadable', DEFAULT, go(OPEN), { recent: '{"no' }],
    ['the recent ones, not a list', DEFAULT, go(OPEN), { recent: '{"a":1}' }],

    ['one picked', DEFAULT, go(OPEN, { click: emoji(3) })],
    ['one picked at the caret', HELLO, go(OPEN, { click: emoji(1) }), { caret: [2, 2] }],
    ['one picked over a selection', HELLO, go(OPEN, { click: emoji(1) }), { caret: [1, 4] }],
    ['one found, picked', HELLO, go(OPEN, type('pizza', EMOJI_SEARCH), { click: emoji(1) }), { caret: [5, 5] }],
    ['one picked, then the recent ones', DEFAULT, go(OPEN, { click: emoji(2) }, OPEN, { click: category('Recent') }), { recent: RECENT }],
    ['stays open: two picked', STAYS, go(OPEN, { click: emoji(1) }, { click: emoji(2) }), { caret: [5, 5] }],
    ['typed', HELLO, go(type('Hey'))],
    ['typed, one picked', DEFAULT, go(type('Hey'), OPEN, { click: emoji(1) }), { caret: [0, 0] }],
    ['cleared', STAYS, go(OPEN, { focus: EMOJI_CLEAR }, { click: EMOJI_CLEAR })],
    ['cleared with nothing in', DEFAULT, go(OPEN, { focus: EMOJI_CLEAR }, { click: EMOJI_CLEAR })],

    ['button: opened', BUTTON, go(OPEN)],
    ['button: one picked', 'emoji picker: button, a name, no label', go(OPEN, { focus: emoji(2) }, { click: emoji(2) }), { focusFix: 'the button' }],
    ['button, stays open: two picked', 'emoji picker: button, stays open', go(OPEN, { click: emoji(1) }, { focus: emoji(2) }, { click: emoji(2) })],
    ['for another field: one picked at its caret', 'emoji picker: button for another field', go(OPEN, { click: emoji(1) }), { note: 'textarea', caret: [2, 3] }],
    ['for another field: from its own field', 'emoji picker: field for another field', go(OPEN, { click: emoji(1) }), { note: 'input', caret: [4, 4] }],
    ['for a field that is not there', 'emoji picker: button for another field', go(OPEN, { focus: emoji(1) }, { click: emoji(1) }), { focusFix: 'the button' }],
    ['for what is not a field', 'emoji picker: field for another field', go(OPEN, { click: emoji(1) }), { note: 'div', caret: [5, 5] }],

    ['wire: at rest', WIRE, [], { model: 'Hello' }],
    ['wire: the app sets it', WIRE, go({ sync: { value: 'Bye' } }), { model: 'Hello' }],
    ['wire: the app empties it', WIRE, go({ sync: { value: '' } }), { model: 'Hello' }],
    ['wire: one picked, the app has it back', WIRE, go(OPEN, { click: emoji(1) }), { model: 'Hello', caret: [5, 5] }],
    ['wire: typed', WIRE, go(type('Hey'), type('Hey!')), { model: null }],
].map(([name, given, steps, extra = {}]) => ({ name: `emojis: ${name}`, case: given, steps, ...extra }));

/** Another field of the page, for `for="note"`: "Hi you" in it. */
export function addNote(document, tag) {
    if (!tag) return null;
    const el = document.createElement(tag === 'email' ? 'input' : tag);
    if (tag === 'email') el.type = 'email';
    el.id = 'note';
    if (tag === 'div') el.textContent = 'Hi you';
    else el.value = 'Hi you';
    document.body.appendChild(el);
    return el;
}

/** The state's caret, in the note or in the picker's own field. */
export function placeCaret(state, root, note) {
    const el = note && note.tagName !== 'DIV' ? note : root.querySelector(EMOJI_FIELD);
    if (state.caret) el.setSelectionRange(...state.caret);
}

/** Where the focus is: null for the page; "hidden" when it is not shown. */
export function emojiFocus(root) {
    const el = root.ownerDocument.activeElement;
    if (!el || el === root.ownerDocument.body) return null;
    if (el.id === 'note') return 'the note';
    const name = el.matches(EMOJI_FIELD) ? 'the field' : el.matches(EMOJI_SEARCH) ? 'the search' : el.matches(EMOJI_TOGGLE) ? 'the button' : `${el.tagName.toLowerCase()} ${el.textContent.trim()}`;
    const panel = el.closest(EMOJI_PANEL);
    return panel?.style.display === 'none' ? `${name}, hidden` : name;
}

/** What the page hears ("|" before each gesture): each `input`, by its field, and each `emoji-select`. */
export function listenEmojis(window) {
    const heard = [];
    const where = (el) => (el.id === 'note' ? 'note' : el.matches(EMOJI_FIELD) ? 'field' : el.type === 'hidden' ? 'hidden' : 'search');
    window.addEventListener('input', (event) => heard.push(`input@${where(event.target)}`));
    window.addEventListener('emoji-select', (event) => heard.push(`select ${event.detail.emoji}`));
    return heard;
}

/** Blade's own, each sent once a gesture (its last): its hidden input's `input`, its event and $wire.set go out twice. */
export function heardOnce(heard) {
    return heard.filter((item, i) => {
        if (item === '|') return true;
        const end = heard.indexOf('|', i);
        return !heard.slice(i + 1, end < 0 ? undefined : end).includes(item);
    });
}

/** What was caught of a picker: its element, where the focus is, what its fields hold and where their carets are. */
export function caughtEmojis(root, note, heard) {
    const held = (el) => (el && 'value' in el ? { value: el.value, caret: el.type === 'email' ? null : [el.selectionStart, el.selectionEnd] } : null);
    return { html: freeze(root), focus: emojiFocus(root), field: held(root.querySelector(EMOJI_FIELD)), note: held(note), heard: [...heard], kept: root.ownerDocument.defaultView.localStorage.getItem(RECENT_KEY) };
}

/**
 * The state against what the component drew, held, sent and kept, and what the app was told
 * (`changes`). The hidden input holds the value from the start (Blade's, until a change, nothing).
 */
export function checkEmojiState(state, mine, changes) {
    const blade = bladeRoot(state.html);
    const hidden = blade.querySelector('input[type=hidden]');
    if (hidden) hidden.setAttribute('value', state.value);
    compare(blade, mine.html, { live: true });
    assert.equal(mine.focus, state.focusFix ?? state.focus, 'where the focus is');
    assert.deepEqual(mine.field, state.field, 'the field');
    assert.deepEqual(mine.note, state.note_, 'the other field');
    assert.deepEqual(mine.heard, heardOnce(state.heard), 'what the page heard');
    assert.equal(mine.kept, state.kept, 'the recent ones kept');
    if (state.changes) assert.deepEqual(changes, heardOnce(state.changes).filter((change) => change !== '|'), 'what the app was told');
}
