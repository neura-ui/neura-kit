import assert from 'node:assert/strict';
import { EMOJI_CLEAR, EMOJI_FIELD, EMOJI_PANEL, EMOJI_SEARCH, EMOJI_TOGGLE, RECENT_KEY, addNote, category, emoji, emojiFocus } from './emojis.mjs';

/**
 * The emoji picker's behaviour that the Blade states cannot show (the app's side: its value,
 * its props, a page around the picker), for React and Vue alike: `drive` mounts a picker,
 * plays gestures on it, updates and unmounts it.
 */

const REST = { wait: 100 };
const OPEN = { click: EMOJI_TOGGLE };
const press = (key, on = 'focused', more = {}) => ({ key, on, ...more });
const $ = (root, selector) => root.querySelector(selector);
const open = (root) => $(root, EMOJI_PANEL).style.display !== 'none';

/** Each pick and each change told once; the event says the same, and bubbles from the picker. */
export async function checkEmojiChanges(drive) {
    const heard = [];
    const hear = (event) => heard.push(['event', event.detail.emoji, event.target.hasAttribute('data-nk-emoji-picker')]);
    window.document.addEventListener('emoji-select', hear);
    const picker = await drive.mount({ defaultValue: 'Hi', name: 'message', onChange: (...args) => heard.push(['change', ...args]), onSelect: (...args) => heard.push(['select', ...args]) });
    assert.deepEqual(heard, [], 'nothing heard at mount');
    assert.equal($(picker.current(), 'input[type=hidden]').value, 'Hi', 'a form sends the value from the start');
    await picker.play([OPEN, REST, { click: emoji(1) }, REST]);
    assert.deepEqual(heard, [['change', 'Hi😀'], ['event', '😀', true], ['select', '😀']]);
    heard.length = 0;
    // A selection in the page's fields is no pick: `onSelect` is the emoji's alone.
    $(picker.current(), EMOJI_FIELD).dispatchEvent(new window.Event('select', { bubbles: true }));
    await picker.play([{ type: 'Yo', on: EMOJI_FIELD }, OPEN, REST, { click: EMOJI_CLEAR }, REST]);
    assert.deepEqual(heard, [['change', 'Yo'], ['change', '']]);
    assert.equal($(picker.current(), 'input[type=hidden]').value, '');
    window.document.removeEventListener('emoji-select', hear);
}

/** The app's value reaches the field, never heard back; its own handed back moves no caret; null empties it. */
export async function checkEmojiAppValue(drive) {
    const heard = [];
    const onChange = (value) => heard.push(value);
    const picker = await drive.mount({ value: 'Hello', onChange });
    const field = () => $(picker.current(), EMOJI_FIELD);
    assert.equal(field().value, 'Hello');
    await picker.update({ value: 'Goodbye', onChange });
    assert.equal(field().value, 'Goodbye');
    assert.deepEqual(heard, []);
    field().setSelectionRange(4, 4);
    await picker.play([OPEN, REST, { click: emoji(1) }]);
    await picker.update({ value: heard[0], onChange });
    assert.deepEqual([heard, field().value, field().selectionStart], [['Good😀bye'], 'Good😀bye', 6], 'the caret after the emoji');
    assert.equal(emojiFocus(picker.current()), 'the field');
    await picker.update({ value: null, onChange });
    assert.equal(field().value, '');
    assert.equal(heard.length, 1, 'nothing heard back');
}

/** Escape shuts the panel from anywhere in it and stops there; with nothing open it goes on. The app's own ear is kept. */
export async function checkEmojiEscape(drive) {
    const page = [];
    const mine = [];
    const hear = (event) => page.push(event.key);
    window.document.addEventListener('keydown', hear);
    const picker = await drive.mount({ onKeyDown: (event) => mine.push(event.key) });
    const root = picker.current();
    for (const from of [emoji(4), category('Food'), EMOJI_SEARCH]) {
        await picker.play([OPEN, REST, { focus: from }, press('Escape'), REST]);
        assert.equal(open(root), false, from);
        assert.equal(emojiFocus(root), 'the button', from);
    }
    assert.deepEqual([page, mine.length], [[], 3], 'a modal around stays');
    await picker.play([press('Escape'), REST]);
    assert.deepEqual([page, mine.length], [['Escape'], 4], 'nothing open: the modal hears it');
    await picker.play([OPEN, REST, press('Escape', EMOJI_SEARCH, { composing: true }), REST]);
    assert.equal(open(root), true, "a composition's Escape is its own");
    window.document.removeEventListener('keydown', hear);
}

/** A field with no caret (an email's) still hears of its emoji, and the panel shuts. */
export async function checkEmojiNoCaret(drive) {
    const proto = window.HTMLInputElement.prototype;
    const real = proto.setSelectionRange;
    proto.setSelectionRange = function (...args) {
        if (this.type === 'email') throw new Error('InvalidStateError');
        return real.apply(this, args);
    };
    const note = addNote(window.document, 'email');
    const heard = [];
    note.addEventListener('input', () => heard.push(note.value));
    try {
        const picker = await drive.mount({ variant: 'button', for: 'note', onSelect: (picked) => heard.push(picked) });
        await picker.play([OPEN, REST, { click: emoji(1) }, REST]);
        assert.equal(heard.length, 2);
        assert.match(heard[0], /😀/);
        assert.equal(heard[1], '😀');
        assert.equal(open(picker.current()), false);
        assert.equal(emojiFocus(picker.current()), 'the note');
    } finally {
        proto.setSelectionRange = real;
        note.remove();
    }
}

/** A browser that refuses its storage (private mode, quota): the picker works, the last pick in its recent ones. */
export async function checkEmojiNoStorage(drive) {
    // As a browser that blocks a page's data: reading `localStorage` itself throws.
    const real = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    let asked = 0;
    try {
        Object.defineProperty(globalThis, 'localStorage', {
            configurable: true,
            get() {
                asked++;
                throw new Error('SecurityError');
            },
        });
        const picker = await drive.mount({ closeOnSelect: false });
        const root = picker.current();
        assert.equal($(root, category('Recent')).style.display, 'none');
        await picker.play([OPEN, REST, { click: emoji(1) }, { click: emoji(2) }, REST, { click: category('Recent') }, REST]);
        assert.equal($(root, EMOJI_FIELD).value, '😀😃');
        assert.equal($(root, category('Recent')).style.display, '');
        assert.deepEqual([...root.querySelectorAll('.grid-cols-8 > button')].map((el) => el.textContent), ['😃']);
        assert.ok(asked >= 3, 'it was asked, and refused');
    } finally {
        Object.defineProperty(globalThis, 'localStorage', real);
    }
}

/** The recent ones shown, one picked there: it goes first, and the focus stays in the panel. */
export async function checkEmojiRecentPicked(drive) {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(['🐶', '😀', '❤️']));
    const picker = await drive.mount({ variant: 'button', closeOnSelect: false });
    const root = picker.current();
    await picker.play([OPEN, REST, { click: category('Recent') }, { focus: emoji(3) }, { click: emoji(3) }, REST]);
    assert.deepEqual([...root.querySelectorAll('.grid-cols-8 > button')].map((el) => el.textContent), ['❤️', '🐶', '😀']);
    assert.ok($(root, EMOJI_PANEL).contains(window.document.activeElement), 'not on the page');
    // Another picker of the page keeps them as it drew them, and adds to what the browser has.
    assert.equal(window.localStorage.getItem(RECENT_KEY), JSON.stringify(['❤️', '🐶', '😀']));
}

/** Its settings changed while open: disabled, it shuts, and stays shut once it is not. */
export async function checkEmojiDisabled(drive) {
    const picker = await drive.mount({ label: 'Message' });
    const root = picker.current();
    await picker.play([OPEN, REST]);
    await picker.update({ label: 'Reply', disabled: true });
    assert.equal(open(root), false);
    assert.equal($(root, EMOJI_TOGGLE).getAttribute('aria-expanded'), 'false');
    assert.equal($(root, EMOJI_FIELD).disabled, true);
    assert.equal($(root, 'label').textContent, 'Reply');
    await picker.update({ label: 'Reply' });
    assert.equal(open(root), false);
    await picker.play([OPEN, REST]);
    assert.equal(open(root), true);
}

/** One panel open at a time, two pickers on the page. */
export async function checkEmojiTwo(drive) {
    const [one, two] = [await drive.mount({}), await drive.mount({ variant: 'button' })];
    await one.play([OPEN, REST]);
    await two.play([OPEN, REST]);
    assert.deepEqual([open(one.current()), open(two.current())], [false, true]);
}

/** The words of another language, given by the app: the kit's own files have none of them. */
export async function checkEmojiFrench(drive, fr) {
    const messages = { ...fr, 'Pick an emoji': 'Choisir un emoji', 'Emoji picker': 'Emojis', 'Search emoji…': 'Chercher un emoji…', Recent: 'Récents', 'No emoji found': 'Aucun emoji', 'No selection': 'Rien de choisi', Clear: 'Effacer' };
    const picker = await drive.mount({}, messages);
    const root = picker.current();
    assert.deepEqual(
        [$(root, EMOJI_TOGGLE).getAttribute('aria-label'), $(root, EMOJI_PANEL).getAttribute('aria-label'), $(root, EMOJI_SEARCH).placeholder, $(root, '.border-b > button').title, $(root, '.py-8').textContent, $(root, '.border-t span').textContent, $(root, EMOJI_CLEAR).textContent],
        ['Choisir un emoji', 'Emojis', 'Chercher un emoji…', 'Récents', 'Aucun emoji', 'Rien de choisi', 'Effacer'],
    );
    assert.equal($(root, EMOJI_FIELD).placeholder, 'Type or pick an emoji…', "the view's own, in English: `placeholder` replaces it");
    assert.equal($(root, emoji(1)).title, 'grinning', 'the names are data, in English');
}

/** Taken away while open: its ear on the page goes, and nothing comes after. */
export async function checkEmojiUnmount(drive) {
    let ears = 0;
    const { addEventListener: add, removeEventListener: remove } = document;
    document.addEventListener = function (type, fn, capture) {
        if (type === 'click' && capture === true) ears++;
        return add.call(this, type, fn, capture);
    };
    document.removeEventListener = function (type, fn, capture) {
        if (type === 'click' && capture === true) ears--;
        return remove.call(this, type, fn, capture);
    };
    const heard = [];
    try {
        const picker = await drive.mount({ onChange: (value) => heard.push(value), onSelect: (picked) => heard.push(picked) });
        assert.equal(ears, 1);
        const [first, field] = [$(picker.current(), emoji(1)), $(picker.current(), EMOJI_FIELD)];
        await picker.play([OPEN]);
        await picker.unmount();
        first.click();
        field.dispatchEvent(new window.Event('input', { bubbles: true }));
        window.document.body.click();
        await drive.pause(150);
        assert.equal(ears, 0);
        assert.deepEqual(heard, []);
        assert.equal(window.document.activeElement, window.document.body);
    } finally {
        document.addEventListener = add;
        document.removeEventListener = remove;
    }
}

export const EMOJI_BEHAVIOUR = {
    'each change and each pick told once': checkEmojiChanges,
    "the app's value and its changes": checkEmojiAppValue,
    'Escape from anywhere in the panel': checkEmojiEscape,
    'a field with no caret': checkEmojiNoCaret,
    'storage refused': checkEmojiNoStorage,
    'a recent one picked, the panel open': checkEmojiRecentPicked,
    'disabled while open': checkEmojiDisabled,
    'one panel open, two pickers': checkEmojiTwo,
    "in the app's French": checkEmojiFrench,
    'taken away': checkEmojiUnmount,
};
