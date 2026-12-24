import assert from 'node:assert/strict';
import { AUTOCOMPLETE_CLEAR, AUTOCOMPLETE_FIELD, autocompleteOption } from './autocompletes.mjs';

/**
 * The autocomplete where the components leave Blade on purpose (each a fault of its script,
 * which tests/js/parity/autocomplete-states.test.ts shows in Blade), and what the app does to
 * it. `drive` is the package's: mount(props) gives the autocomplete (an app holding its props,
 * `options` its [value, label] pairs: `update` gives new ones), play(el, steps), pause(ms).
 */

const CITIES = [['par', 'Paris'], ['lyo', 'Lyon'], ['mar', 'Marseille']];
const field = (root) => root.querySelector(AUTOCOMPLETE_FIELD);
const hidden = (root) => root.querySelector('input[type=hidden]');
const listed = (root) => [...root.querySelectorAll('[role=listbox] > li')].map((li) => li.dataset.label);
/** The list shown: the popup in the page, not display none. */
const open = (root) => root.querySelector('[role=listbox], .px-4.py-8')?.parentElement.style.display !== 'none' && root.querySelector('[role=listbox], .px-4.py-8') !== null;
const type = (text) => ({ type: text, on: AUTOCOMPLETE_FIELD });
const FOCUS = { focus: AUTOCOMPLETE_FIELD };
const BLUR = { blur: AUTOCOMPLETE_FIELD };
const FILTERED = { wait: 350 };
const pick = (n) => [{ down: autocompleteOption(n) }, { up: autocompleteOption(n) }];

/** Its options follow the slot: one added later is offered. */
export async function checkAutocompleteNewOptions(drive) {
    const ac = await drive.mount({ options: CITIES.slice(0, 1) });
    await ac.update({ options: CITIES });
    await drive.play(ac.current(), [FOCUS, type('ly'), FILTERED]);
    assert.deepEqual(listed(ac.current()), ['Lyon'], 'the option added later');
    await ac.update({ options: [...CITIES, ['lys', 'Lys']] });
    assert.deepEqual(listed(ac.current()), ['Lyon', 'Lys'], 'the open list follows too');
    await ac.unmount();
}

/** The app's value is followed: its label in the field, nothing for none. */
export async function checkAutocompleteAppValue(drive) {
    const ac = await drive.mount({ value: 'par', name: 'city', options: CITIES });
    const root = ac.current();
    assert.equal(field(root).value, 'Paris');
    assert.equal(hidden(root).value, 'par');
    await ac.update({ value: 'lyo', name: 'city', options: CITIES });
    assert.equal(field(root).value, 'Lyon');
    assert.equal(hidden(root).value, 'lyo');
    await ac.update({ value: null, name: 'city', options: CITIES });
    assert.equal(field(root).value, '');
    assert.equal(hidden(root).value, '');
    await ac.unmount();
}

/** Only a pick or a clear reaches the app: not the value it read, not what is typed. */
export async function checkAutocompleteTellsOnlyPicks(drive) {
    const changes = [];
    const ac = await drive.mount({ value: 'par', options: CITIES, onChange: (value) => changes.push(value) });
    const root = ac.current();
    await drive.play(root, [FOCUS, type('ly'), FILTERED]);
    assert.deepEqual(changes, [], 'nothing at load, nothing typed');
    await drive.play(root, [...pick(1), { wait: 50 }]);
    assert.deepEqual(changes, ['lyo']);
    await drive.play(root, [{ click: AUTOCOMPLETE_CLEAR }, { wait: 20 }]);
    assert.deepEqual(changes, ['lyo', null]);
    await ac.unmount();
}

/** Back in the field within the blur's 250 ms: what was typed and the list are kept. */
export async function checkAutocompleteRefocus(drive) {
    const ac = await drive.mount({ options: CITIES });
    const root = ac.current();
    await drive.play(root, [FOCUS, type('pa'), FILTERED, BLUR, { wait: 50 }, FOCUS, { wait: 300 }]);
    assert.equal(field(root).value, 'pa', 'the text kept');
    assert.ok(open(root), 'the list kept');
    await ac.unmount();
}

/** A blur drops the debounce: the list does not open once the field has left. */
export async function checkAutocompleteBlurDropsWait(drive) {
    const ac = await drive.mount({ options: CITIES });
    const root = ac.current();
    await drive.play(root, [FOCUS, type('pa'), { wait: 50 }, BLUR, { wait: 400 }]);
    assert.ok(!open(root), 'no list');
    assert.equal(field(root).value, '', 'the text gone with the blur');
    await ac.unmount();
}

/** Escape shuts the list when it found nothing. */
export async function checkAutocompleteEscapeNothing(drive) {
    const ac = await drive.mount({ options: CITIES });
    const root = ac.current();
    await drive.play(root, [FOCUS, type('zz'), FILTERED]);
    assert.ok(open(root), 'the "no results" list');
    await drive.play(root, [{ key: 'Escape', on: AUTOCOMPLETE_FIELD }, { wait: 300 }]);
    assert.ok(!open(root), 'shut');
    await ac.unmount();
}

/** The highlight walks into view, in the list the autocomplete draws. */
export async function checkAutocompleteScroll(drive, window) {
    const many = Array.from({ length: 14 }, (_, i) => [`c${i + 1}`, `City ${i + 1}`]);
    const ac = await drive.mount({ options: many, debounce: 0 });
    const root = ac.current();
    const scrolled = [];
    const was = window.Element.prototype.scrollIntoView;
    window.Element.prototype.scrollIntoView = function (options) {
        scrolled.push([this.dataset.optionIndex, this.closest('[role=listbox]') !== null, options?.block]);
    };
    const down = { key: 'ArrowDown', on: AUTOCOMPLETE_FIELD };
    await drive.play(root, [FOCUS, type('city'), { wait: 50 }, down, down, down, { wait: 20 }]);
    window.Element.prototype.scrollIntoView = was;
    assert.deepEqual(scrolled.at(-1), ['2', true, 'nearest']);
    await ac.unmount();
}

/** Taken away with its timers running: nothing runs after, nothing is told. */
export async function checkAutocompleteUnmount(drive) {
    const changes = [];
    const ac = await drive.mount({ options: CITIES, onChange: (value) => changes.push(value) });
    await drive.play(ac.current(), [FOCUS, type('pa'), { wait: 20 }, BLUR]);
    await ac.unmount();
    await drive.pause(400);
    const again = await drive.mount({ options: CITIES, onChange: (value) => changes.push(value) });
    await drive.play(again.current(), [FOCUS, type('pa'), FILTERED, ...pick(1)]);
    await again.unmount();
    await drive.pause(50);
    assert.deepEqual(changes, ['par'], 'the pick, nothing after');
}
