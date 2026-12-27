import assert from 'node:assert/strict';
import { PHONE_FIELD, PHONE_SEARCH, PHONE_TRIGGER } from './phones.mjs';

/**
 * The phone input beyond its states: what the app does to it, a value or an option it changes,
 * the field taken away (tests/js/parity/phone-states.test.ts checks Blade's own). `drive` is the package's: mount(props) gives the field (an app holding its props:
 * `update` gives new ones), play(el, steps), pause(ms).
 */

const field = (root) => root.querySelector(PHONE_FIELD);
const hidden = (root) => root.querySelector('input[type=hidden]');
const flag = (root) => root.querySelector(`${PHONE_TRIGGER} span`).textContent;
const names = (root) => [...root.querySelectorAll('.overflow-y-auto button')].map((button) => button.children[1].textContent);
const OPEN = [{ click: PHONE_TRIGGER }, { wait: 300 }];

/** Each key is formatted as it comes: no frame shows it unformatted. */
export async function checkPhoneFormatsAtOnce(drive) {
    const phone = await drive.mount({ defaultCountry: 'FR' });
    const tel = field(phone.current());
    const seen = [];
    await drive.play(phone.current(), [{ type: '6 12', on: PHONE_FIELD }]);
    await drive.input(tel, '6 123', () => seen.push(tel.value));
    assert.deepEqual(seen, ['6 12 3'], 'formatted before the event is over');
    await phone.unmount();
}

/** `placeholder` shows; without one, the country's example. */
export async function checkPhonePlaceholder(drive) {
    const phone = await drive.mount({ placeholder: 'Your number' });
    assert.equal(field(phone.current()).getAttribute('placeholder'), 'Your number');
    await phone.update({});
    assert.equal(field(phone.current()).getAttribute('placeholder'), '(201) 555-0123', 'without it, the example');
    await phone.unmount();
}

/** The app emptying its number empties the field; a number it gives shows the country of its area code. */
export async function checkPhoneAppNumber(drive) {
    const phone = await drive.mount({ value: '+33612345678', name: 'phone' });
    const root = phone.current();
    assert.equal(field(root).value, '6 12 34 56 78');
    await phone.update({ value: '', name: 'phone' });
    assert.equal(field(root).value, '');
    assert.equal(hidden(root).value, '');
    assert.equal(flag(root), '🇫🇷', 'its country kept');
    await phone.update({ value: '+12015550123', name: 'phone' });
    assert.equal(flag(root), '🇺🇸', 'France is not +1: 201 is not an area code of Canada');
    await phone.update({ value: '', name: 'phone' });
    const us = await drive.mount({ value: '', defaultCountry: 'US' });
    await us.update({ value: '+12015550123', defaultCountry: 'US' });
    assert.equal(flag(us.current()), '🇺🇸', 'the United States kept for +1');
    assert.equal(field(us.current()).value, '(201) 555-0123');
    await us.unmount();
    await phone.unmount();
}

/** [the country shown, the app's number, what the form sends, the flag]: a number is the app's until another is typed. */
export const SAVED = [
    ['US', '+262692123456', '+262692123456', '🏳️'],
    ['FR', '+224 621 00 00 00', '+224 621 00 00 00', '🏳️'],
    ['FR', '0612345678', '+33612345678', '🇫🇷'],
    ['FR', '0033612345678', '+33612345678', '🇫🇷'],
    ['FR', '3949', '3949', '🇫🇷'],
    ['FR', '33612345678', '33612345678', '🇫🇷'],
    ['FR', '+14155550100', '+14155550100', '🇺🇸'],
    ['FR', '+14165550100', '+14165550100', '🇨🇦'],
    ['US', '+14165550100', '+14165550100', '🇨🇦'],
    ['CA', '+14155550100', '+14155550100', '🇺🇸'],
    ['CA', '+18005550100', '+18005550100', '🇨🇦'],
    ['US', '+18005550100', '+18005550100', '🇺🇸'],
    ['US', '1 415 555 0100', '+14155550100', '🇺🇸'],
    ['GB', '07911 123456', '+447911123456', '🇬🇧'],
    ['IT', '0612345678', '+390612345678', '🇮🇹'],
    ['HU', '06 20 123 4567', '+36201234567', '🇭🇺'],
    ['RU', '8 (912) 345-67-89', '+79123456789', '🇷🇺'],
    ['RU', '8123456789', '+78123456789', '🇷🇺'],
    ['ES', '912345678', '+34912345678', '🇪🇸'],
    ['PL', '0512345678', '0512345678', '🇵🇱'],
    ['FR', '+44 (0)7911 123456', '+447911123456', '🇬🇧'],
    ['FR', 'tel:+33612345678', '+33612345678', '🇫🇷'],
];

/**
 * What a visitor does in the field, key by key, the caret where it is after each: | is the caret.
 * [the country, the field before, the keys, the field after, the number sent]. + and 00 name a country,
 * even before the number that is there; a digit goes, or comes, where the caret is.
 */
export const TYPED = [
    ['US', '(201) |555-0123', ['Backspace', 'Backspace'], '(20|5) 550-123', '+1205550123'],
    ['US', '(|201) 555-0123', ['Delete', 'Delete'], '(|155) 501-23', '+115550123'],
    ['US', '(201|) 555-0123', ['Delete', 'Delete'], '(201) |550-123', '+1201550123'],
    ['US', '(|201) 555-012', ['9'], '(9|20) 155-5012', '+19201555012'],
    ['FR', '6 12| 34 56 78', ['Backspace', 'Backspace'], '6| 34 56 78', '+336345678'],
    ['FR', '|6 12 34 56 78', ['+', '3', '3'], '|6 12 34 56 78', '+33612345678'],
    ['FR', '|6 12 34 56 78', ['+', '4', '4'], '|6123 45678', '+44612345678'],
    ['FR', '|', [...'0612345678'], '6 12 34 56 78|', '+33612345678'],
    ['FR', '|', [...'0033612345678'], '6 12 34 56 78|', '+33612345678'],
    ['DE', '|', [...'0033612345678'], '6 12 34 56 78|', '+33612345678'],
];

/** [the country, what is pasted, the number sent, the flag] */
export const PASTED = [
    ['FR', '0033 6 12 34 56 78', '+33612345678', '🇫🇷'],
    ['DE', '0049 30 901820', '+4930901820', '🇩🇪'],
    ['US', 'tel:+33612345678', '+33612345678', '🇫🇷'],
    ['US', '(+33) 6 12 34 56 78', '+33612345678', '🇫🇷'],
    ['US', '\u202a+33 6 12 34 56 78\u202c', '+33612345678', '🇫🇷'],
    ['FR', '+44 (0)7911 123456', '+447911123456', '🇬🇧'],
    ['FR', '0', '', '🇫🇷'],
];

/** One key in a field, as a browser does it: the value and the caret, then `input`. */
export function press(field, key) {
    const [from, to] = [field.selectionStart, field.selectionEnd];
    const [before, after] = key === 'Backspace' ? [from === to ? from - 1 : from, to] : key === 'Delete' ? [from, from === to ? to + 1 : to] : [from, to];
    const text = key.length === 1 ? key : '';
    if (before < 0 || after > field.value.length) return;
    field.value = field.value.slice(0, before) + text + field.value.slice(after);
    field.setSelectionRange(before + text.length, before + text.length);
    const inputType = { Backspace: 'deleteContentBackward', Delete: 'deleteContentForward' }[key] ?? 'insertText';
    field.dispatchEvent(new window.InputEvent('input', { bubbles: true, inputType }));
}

/** Plays TYPED in a field: `open(country, value)` gives it, `does(fn)` runs a key and lets it be drawn, `sent()` the number. */
export async function checkTyped({ open, does, sent, close }) {
    for (const [country, before, keys, after, number] of TYPED) {
        const field = await open(country, before.replace('|', ''));
        await does(() => field.focus());
        field.setSelectionRange(before.indexOf('|'), before.indexOf('|'));
        for (const key of keys) await does(() => press(field, key));
        const at = field.selectionStart;
        assert.deepEqual([`${field.value.slice(0, at)}|${field.value.slice(at)}`, sent()], [after, number], `${country} ${before} ${keys.join(' ')}`);
        await close();
    }
}

/** What is typed goes where the caret is. */
export async function checkPhoneTyped(drive) {
    let phone;
    await checkTyped({
        async open(country, value) {
            phone = await drive.mount({ name: 'phone', defaultCountry: country });
            if (value) await drive.play(phone.current(), [{ type: value, on: PHONE_FIELD }]);
            return field(phone.current());
        },
        does: (fn) => drive.act(fn),
        sent: () => hidden(phone.current()).value,
        close: () => phone.unmount(),
    });
    for (const [country, text, number, shown] of PASTED) {
        phone = await drive.mount({ name: 'phone', defaultCountry: country });
        await drive.play(phone.current(), [{ type: text, on: PHONE_FIELD }]);
        assert.deepEqual([hidden(phone.current()).value, flag(phone.current())], [number, shown], `${country} ${text}`);
        await phone.unmount();
    }
}

/** The app's number is not changed by being shown; written as dialled inside its country, it is sent as from abroad. */
export async function checkPhoneSaved(drive) {
    for (const [country, value, sent, shown] of SAVED) {
        const changes = [];
        const props = { name: 'phone', defaultCountry: country, value, onChange: (full) => changes.push(full) };
        const phone = await drive.mount(props);
        const root = phone.current();
        const read = () => [hidden(root).value, flag(root), changes.length];
        assert.deepEqual(read(), [sent, shown, 0], `${value}, ${country}`);
        await drive.play(root, [{ focus: PHONE_FIELD }, { blur: PHONE_FIELD }, { wait: 20 }]);
        assert.deepEqual(read(), [sent, shown, 0], `${value}, ${country}, the field left`);
        await phone.unmount();
    }
}

/** The countries offered change: a number of one that goes stays, one of a new one is read. */
export async function checkPhoneSavedCountries(drive) {
    const props = { name: 'phone', value: '+4915112345678', preferredCountries: [], defaultCountry: 'FR' };
    const phone = await drive.mount({ ...props, onlyCountries: ['FR', 'DE'] });
    const root = phone.current();
    assert.deepEqual([flag(root), hidden(root).value], ['🇩🇪', '+4915112345678']);
    await phone.update({ ...props, onlyCountries: ['FR'] });
    assert.deepEqual([flag(root), hidden(root).value, field(root).value], ['🏳️', '+4915112345678', '+4915112345678']);
    await phone.update({ ...props, onlyCountries: ['FR', 'DE', 'BE'] });
    assert.deepEqual([flag(root), hidden(root).value, field(root).value], ['🇩🇪', '+4915112345678', '151 12345678']);
    await phone.unmount();
}

/** A search of spaces is no search: every country, the preferred first. */
export async function checkPhoneBlankSearch(drive) {
    const phone = await drive.mount({});
    const root = phone.current();
    await drive.play(root, [...OPEN, { type: '  ', on: PHONE_SEARCH }]);
    const shown = names(root);
    assert.deepEqual(shown.slice(0, 5), ['United States', 'United Kingdom', 'France', 'Germany', 'Canada']);
    assert.equal(shown.length, 69);
    await phone.unmount();
}

/** A new search starts its highlight at the top; the arrows over no country leave it be. */
export async function checkPhoneHighlight(drive) {
    const changes = [];
    const phone = await drive.mount({ onChange: (full) => changes.push(full) });
    const root = phone.current();
    const down = { key: 'ArrowDown', on: PHONE_SEARCH };
    await drive.play(root, [...OPEN, down, down, down, down, down, down, down, { type: 'germ', on: PHONE_SEARCH }]);
    assert.ok(root.querySelector('.overflow-y-auto > button').classList.contains('bg-primary-50'), 'Germany highlighted');
    await drive.play(root, [{ key: 'Enter', on: PHONE_SEARCH }, { wait: 300 }]);
    assert.equal(flag(root), '🇩🇪');
    await drive.play(root, [...OPEN, { type: 'zzz', on: PHONE_SEARCH }, down, { type: '', on: PHONE_SEARCH }, down]);
    const highlighted = [...root.querySelectorAll('.overflow-y-auto button')].findIndex((button) => button.classList.contains('bg-primary-50'));
    assert.equal(highlighted, 1, 'the second, after one arrow');
    await phone.unmount();
}

/** New countries to offer: the list and the country follow. */
export async function checkPhoneNewCountries(drive) {
    const phone = await drive.mount({ onlyCountries: ['FR', 'BE'], preferredCountries: [], defaultCountry: 'FR' });
    const root = phone.current();
    await drive.play(root, OPEN);
    assert.deepEqual(names(root), ['Belgium', 'France']);
    await phone.update({ onlyCountries: ['FR', 'BE', 'CH'], preferredCountries: [], defaultCountry: 'FR' });
    assert.deepEqual(names(root), ['Belgium', 'France', 'Switzerland']);
    assert.equal(flag(root), '🇫🇷');
    await phone.unmount();
}

/** Taken away: a click on the page after it does nothing, and nothing is left listening. */
export async function checkPhoneUnmount(drive) {
    const added = [];
    const removed = [];
    const add = document.addEventListener;
    const remove = document.removeEventListener;
    document.addEventListener = function (type, fn, options) {
        if (type === 'click') added.push(fn);
        return add.call(this, type, fn, options);
    };
    document.removeEventListener = function (type, fn, options) {
        if (type === 'click') removed.push(fn);
        return remove.call(this, type, fn, options);
    };
    try {
        const phone = await drive.mount({});
        await drive.play(phone.current(), OPEN);
        await phone.unmount();
        document.body.click();
    } finally {
        document.addEventListener = add;
        document.removeEventListener = remove;
    }
    assert.ok(added.length >= 1);
    assert.ok(added.every((fn) => removed.includes(fn)), 'each listener taken off');
}
