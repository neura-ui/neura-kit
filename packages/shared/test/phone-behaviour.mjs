import assert from 'node:assert/strict';
import { PHONE_FIELD, PHONE_SEARCH, PHONE_TRIGGER } from './phones.mjs';

/**
 * The phone input where the components leave Blade on purpose (each a fault of the view or
 * its script, which tests/js/parity/phone-states.test.ts shows in Blade), and what the app does
 * to it. `drive` is the package's: mount(props) gives the field (an app holding its props:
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

/** `placeholder` shows, where Blade's script always puts the country's example. */
export async function checkPhonePlaceholder(drive) {
    const phone = await drive.mount({ placeholder: 'Your number' });
    assert.equal(field(phone.current()).getAttribute('placeholder'), 'Your number');
    await phone.update({});
    assert.equal(field(phone.current()).getAttribute('placeholder'), '(201) 555-0123', 'without it, the example');
    await phone.unmount();
}

/** The app emptying its number empties the field; a number it gives keeps the country picked when it shares its dial code. */
export async function checkPhoneAppNumber(drive) {
    const phone = await drive.mount({ value: '+33612345678', name: 'phone' });
    const root = phone.current();
    assert.equal(field(root).value, '6 12 34 56 78');
    await phone.update({ value: '', name: 'phone' });
    assert.equal(field(root).value, '');
    assert.equal(hidden(root).value, '');
    assert.equal(flag(root), '🇫🇷', 'its country kept');
    await phone.update({ value: '+12015550123', name: 'phone' });
    assert.equal(flag(root), '🇨🇦', 'France is not +1: the first by name');
    await phone.update({ value: '', name: 'phone' });
    const us = await drive.mount({ value: '', defaultCountry: 'US' });
    await us.update({ value: '+12015550123', defaultCountry: 'US' });
    assert.equal(flag(us.current()), '🇺🇸', 'the United States kept for +1');
    assert.equal(field(us.current()).value, '(201) 555-0123');
    await us.unmount();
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
