import assert from 'node:assert/strict';
import { ADD, CLEAR, FIELD, FIELDS_SEARCH, OPERATOR, REMOVE, VALUE, field, filtersFocus, operator, optionSearch, valueOption, valueSearch } from './filter-bars.mjs';

/**
 * The filters' behaviour that the Blade states cannot show (the app's side: its value, its
 * props, a page around the bar), for React and Vue alike: `drive` mounts a bar, plays gestures
 * on it, updates and unmounts it.
 */

const FIELDS = [
    { key: 'status', label: 'Status', options: [{ value: 'open', label: 'Open' }, { value: 'closed', label: 'Closed' }] },
    { key: 'team', label: 'Team', type: 'multiselect', options: [{ value: 1, label: 'One' }, { value: '1', label: 'One text' }, { value: 2, label: 'Two' }] },
    { key: 'title', label: 'Title', type: 'text' },
    { key: 'zip', label: 'Zip', type: 'tags' },
];
const REST = { wait: 100 };
const $ = (root, selector) => root.querySelector(selector);
const chips = (root) => [...root.querySelectorAll('.divide-x')];
const shown = (el) => el.style.display !== 'none';
const menu = (root) => $(root, ':scope > div.relative > div');
const held = (root) => JSON.parse($(root, ':scope > input[type=hidden]').value);
const press = (key, on = 'focused') => ({ key, on });

/** Each gesture told once, the event and the app alike, each a copy of its own. */
export async function checkFiltersChanges(drive) {
    const heard = [];
    const events = [];
    const hear = (event) => events.push(event.detail.filters);
    window.document.addEventListener('filters-changed', hear);
    const bar = await drive.mount({ fields: FIELDS, name: 'filters', defaultValue: [{ id: 'f1', field: 'status', values: ['open'] }], onChange: (...args) => heard.push(args) });
    const root = bar.current();
    assert.deepEqual(heard, [], 'nothing heard at mount');
    await bar.play([{ click: OPERATOR(1) }, REST, { click: operator(1, 2) }, REST]);
    await bar.play([{ click: VALUE(1) }, REST, { click: valueOption(1, 1, 2) }, REST]);
    assert.deepEqual(heard, [
        [[{ id: 'f1', field: 'status', operator: 'is_not', values: ['open'] }]],
        [[{ id: 'f1', field: 'status', operator: 'is_not', values: ['closed'] }]],
    ]);
    assert.deepEqual(events, heard.map(([filters]) => filters), 'the event says the same');
    events[1][0].values.push('mine');
    assert.deepEqual(heard[1][0][0].values, ['closed'], 'the app has its own copy');
    heard[1][0][0].values.push('mine');
    await bar.play([{ click: REMOVE(1) }, REST]);
    assert.deepEqual(heard[2], [[]]);
    assert.deepEqual(held(root), [], 'the hidden field follows');
    await bar.play([{ click: ADD }, REST, { click: field(3) }, REST, { type: 'a', on: FIELD(1) }]);
    assert.equal(heard.length, 5);
    assert.match(heard[4][0][0].id, /^f[0-9a-z]{8}$/);
    assert.deepEqual({ ...heard[4][0][0], id: '' }, { id: '', field: 'title', operator: 'contains', values: ['a'] });
    window.document.removeEventListener('filters-changed', hear);
}

/** The app's value reaches the bar, never heard back; its own handed back is no news; null leaves it. */
export async function checkFiltersAppValue(drive) {
    const heard = [];
    const onChange = (filters) => heard.push(filters);
    const props = { fields: FIELDS, name: 'filters' };
    const bar = await drive.mount({ ...props, value: [{ id: 'f1', field: 'status', operator: 'is', values: ['open'] }], onChange });
    await bar.update({ ...props, value: [{ id: 'f1', field: 'status', operator: 'is', values: ['closed'] }, { id: 7, field: 'title', values: 'x' }], onChange });
    assert.deepEqual(held(bar.current()), [{ id: 'f1', field: 'status', operator: 'is', values: ['closed'] }, { id: 7, field: 'title', operator: 'contains', values: ['x'] }], 'its operator and a lone value filled in, a number kept for an id');
    assert.deepEqual(heard, []);
    await bar.play([{ type: 'xy', on: FIELD(2) }]);
    const input = $(bar.current(), FIELD(2));
    await bar.update({ ...props, value: heard[0], onChange });
    assert.equal($(bar.current(), FIELD(2)), input, 'the same field, its own value handed back');
    assert.equal(input.value, 'xy');
    await bar.update({ ...props, value: null, onChange });
    assert.equal(chips(bar.current()).length, 2, 'null leaves the bar as it is, as the view does');
    await bar.update({ ...props, value: [], onChange });
    assert.equal(chips(bar.current()).length, 0);
    assert.equal(heard.length, 1, 'nothing heard back');
}

/** Filters without ids: made once, the same while the app hands them back, ids or not; two of one id told apart. */
export async function checkFiltersIds(drive) {
    const heard = [];
    const onChange = (filters) => heard.push(filters);
    const props = { fields: FIELDS, name: 'filters' };
    const bare = [{ field: 'title', values: ['x'] }, { field: 'status' }];
    const bar = await drive.mount({ ...props, value: bare, onChange });
    const made = held(bar.current()).map(({ id }) => id);
    assert.equal(new Set(made).size, 2);
    const input = $(bar.current(), FIELD(1));
    input.focus();
    await bar.update({ ...props, value: JSON.parse(JSON.stringify(bare)), onChange });
    assert.deepEqual(held(bar.current()).map(({ id }) => id), made, 'the same value again');
    await bar.play([{ type: 'xy', on: FIELD(1) }]);
    // An app that keeps no ids hands each change back without them.
    await bar.update({ ...props, value: heard[0].map(({ id: _id, ...filter }) => filter), onChange });
    assert.deepEqual(held(bar.current()).map(({ id }) => id), made, 'their ids kept');
    assert.equal($(bar.current(), FIELD(1)), input);
    assert.equal(input.ownerDocument.activeElement, input, 'and the focus where it was');
    await bar.update({ ...props, value: [{ id: 'f1', field: 'title', values: ['a'] }, { id: 'f1', field: 'title', values: ['b'] }], onChange });
    const ids = held(bar.current()).map(({ id }) => id);
    assert.equal(ids[0], 'f1');
    assert.notEqual(ids[1], 'f1');
    await bar.play([{ click: REMOVE(2) }, REST]);
    assert.deepEqual(held(bar.current()), [{ id: 'f1', field: 'title', operator: 'contains', values: ['a'] }], 'one removed, not both');
}

/** What the app changes besides: fields, words, rules, with a menu open on them. */
export async function checkFiltersNewProps(drive) {
    const value = [{ id: 'f1', field: 'status', values: ['open'] }];
    const bar = await drive.mount({ fields: FIELDS, defaultValue: value });
    await bar.play([{ click: ADD }, REST, { click: field(1) }, REST]);
    await bar.update({ fields: FIELDS.slice(1), defaultValue: value });
    const root = bar.current();
    const steps = () => [...menu(root).children].map(shown);
    assert.deepEqual(steps(), [true, false], 'the field drawn is gone: back to the fields');
    assert.equal($(root, `${CHIP} span:not([style]):last-child`).textContent, 'status', 'its filter stays, by its key');
    await bar.update({ fields: [{ ...FIELDS[0], label: 'State' }], defaultValue: value, disabled: true });
    assert.equal(shown(menu(root)), false, 'disabled: the menu shuts');
    assert.equal($(root, REMOVE(1)).disabled, true);
    assert.equal($(root, REMOVE(1)).getAttribute('aria-label'), 'Remove State filter');
    await bar.update({ fields: [], defaultValue: value });
    assert.equal(shown($(root, ':scope > div.relative')), false, 'no field: nothing to add');
}
const CHIP = ':scope > .divide-x > div:nth-of-type(1)';

/** Escape shuts what is open and stops there; with nothing open it goes on. The app's own ear is kept. */
export async function checkFiltersEscape(drive) {
    const page = [];
    const mine = [];
    const hear = (event) => page.push(event.key);
    window.document.addEventListener('keydown', hear);
    const bar = await drive.mount({ fields: FIELDS, defaultValue: [{ id: 'f1', field: 'zip', values: ['a'] }], onKeyDown: (event) => mine.push(event.key) });
    const root = bar.current();
    await bar.play([{ click: VALUE(1) }, REST, { focus: valueSearch(1, 3) }, press('Escape'), REST]);
    assert.deepEqual([page, mine], [[], ['Escape']]);
    assert.equal(filtersFocus(root), 'button a', "back on the value's button");
    await bar.play([press('Escape'), REST]);
    assert.deepEqual([page, mine], [['Escape'], ['Escape', 'Escape']], 'nothing open: a modal around hears it');
    // The focus outside what is open: the menu shuts, the focus stays.
    await bar.play([{ click: OPERATOR(1) }, REST, { focus: REMOVE(1) }, press('Escape'), REST]);
    assert.equal(filtersFocus(root), 'button Remove Zip filter');
    assert.equal(shown($(root, OPERATOR(1)).nextElementSibling), false);
    window.document.removeEventListener('keydown', hear);
}

/** A composition's keys (an accent, a syllable) are not answers. */
export async function checkFiltersComposing(drive) {
    const heard = [];
    const bar = await drive.mount({ fields: FIELDS, defaultValue: [{ id: 'f1', field: 'zip' }, { id: 'f2', field: 'title', values: ['a'] }], onChange: (filters) => heard.push(filters) });
    const enter = (on) => ({ key: 'Enter', on, composing: true });
    await bar.play([{ click: VALUE(1) }, REST, { type: 'ni', on: valueSearch(1, 3) }, enter(valueSearch(1, 3))]);
    assert.equal($(bar.current(), valueSearch(1, 3)).value, 'ni', 'still being written');
    await bar.play([{ outside: true }, REST, { focus: FIELD(2) }, enter(FIELD(2))]);
    assert.equal(filtersFocus(bar.current()), 'input  (chip)');
    await bar.play([{ click: ADD }, REST, enter(FIELDS_SEARCH)]);
    assert.deepEqual(heard, []);
    await bar.play([press('Enter', FIELDS_SEARCH), REST]);
    assert.equal(filtersFocus(bar.current()), 'input Search...', 'an Enter of its own chooses the field');
}

/** Boxes whose values are alike (1 and '1') are told apart; a tag given twice is drawn twice. */
export async function checkFiltersAlike(drive) {
    const heard = [];
    const bar = await drive.mount({ fields: FIELDS, defaultValue: [{ id: 'f1', field: 'team', values: [1] }, { id: 'f2', field: 'zip', values: ['a', 'a', 1, '1'] }], onChange: (filters) => heard.push(filters[0].values) });
    await bar.play([{ click: VALUE(1) }, REST, { click: valueOption(1, 2, 2) }, { click: valueOption(1, 2, 1) }]);
    assert.deepEqual(heard, [[1, '1'], ['1']]);
    assert.equal(bar.current().querySelectorAll('[data-filter-tags=f2] + div > div').length, 4);
}

/** What the app puts in the Add button's place opens the menu, and has the focus back. */
export async function checkFiltersTrigger(drive) {
    const bar = await drive.mount({ fields: FIELDS, trigger: 'Narrow down' });
    const root = bar.current();
    const TRIGGER = ':scope > div.relative > div:nth-of-type(1) > button';
    assert.equal($(root, TRIGGER).textContent, 'Narrow down');
    const panel = root.querySelector(':scope > div.relative > div:nth-of-type(2)');
    assert.equal(shown(panel), false);
    await bar.play([{ click: TRIGGER }, REST]);
    assert.equal(shown(panel), true);
    assert.equal(filtersFocus(root), 'input Filter...');
    await bar.play([press('Escape'), REST]);
    assert.equal(shown(panel), false);
    assert.equal(filtersFocus(root), 'button Narrow down');
}

/** One menu at a time, on a page with two bars as well; their made ids are not the same (in one app: useId's rule). */
export async function checkFiltersTwo(drive) {
    const props = { fields: FIELDS, name: 'filters', defaultValue: [{ field: 'title' }] };
    const [one, two] = await drive.pair(props);
    assert.notEqual(held(one.current())[0].id, held(two.current())[0].id);
    await one.play([{ click: ADD }, REST]);
    await two.play([{ click: ADD }, REST]);
    assert.deepEqual([shown(menu(one.current())), shown(menu(two.current()))], [false, true]);
}

/** The words of another language, those the view writes in English aside. */
export async function checkFiltersFrench(drive, fr) {
    const bar = await drive.mount({ fields: FIELDS, defaultValue: [{ id: 'f1', field: 'status' }, { id: 'f2', field: 'team', values: [1, 2] }, { id: 'f3', field: 'zip', operator: 'not_empty' }] }, fr);
    const root = bar.current();
    const text = (selector) => {
        const copy = $(root, selector).cloneNode(true);
        for (const ghost of copy.querySelectorAll('[aria-hidden=true]')) ghost.remove();
        return copy.textContent.trim();
    };
    assert.deepEqual([text(ADD), text(CLEAR), text(OPERATOR(1)), text(VALUE(1)), text(OPERATOR(2)), text(VALUE(2)), text(OPERATOR(3))], ['Filtrer', 'Tout effacer', 'est', 'Sélectionner', 'est parmi', '2 sélectionné(s)', "n'est pas vide"]);
    assert.deepEqual([FIELDS_SEARCH, optionSearch(1), valueSearch(3, 3)].map((selector) => $(root, selector).placeholder), ['Filtrer...', 'Rechercher...', 'Ajouter une valeur...']);
    assert.equal(menu(root).querySelector('div.px-2').textContent.trim(), 'aucun résultat trouvé');
    assert.equal($(root, REMOVE(1)).getAttribute('aria-label'), 'Remove Status filter', 'in English, as in the view');
}

/** Taken away with a menu open: its ears on the page go, and nothing comes after. */
export async function checkFiltersUnmount(drive) {
    const ears = new Map();
    const { addEventListener: add, removeEventListener: remove } = document;
    const count = (type, by) => ears.set(type, (ears.get(type) ?? 0) + by);
    document.addEventListener = function (type, ...rest) {
        if (type === 'click') count(type, 1);
        return add.call(this, type, ...rest);
    };
    document.removeEventListener = function (type, ...rest) {
        if (type === 'click') count(type, -1);
        return remove.call(this, type, ...rest);
    };
    const heard = [];
    try {
        const bar = await drive.mount({ fields: FIELDS, defaultValue: [{ id: 'f1', field: 'status' }], onChange: (filters) => heard.push(filters) });
        assert.equal(ears.get('click'), 2);
        const root = bar.current();
        const remove1 = $(root, REMOVE(1));
        await bar.play([{ click: ADD }]);
        await bar.unmount();
        remove1.click();
        window.document.body.click();
        await drive.pause(150);
        assert.equal(ears.get('click'), 0);
        assert.deepEqual(heard, []);
        assert.equal(window.document.activeElement, window.document.body);
    } finally {
        document.addEventListener = add;
        document.removeEventListener = remove;
    }
}

/** A number written badly reads '' at each key ("1e", then "1e-"): each is sent, as the view sends it. */
export async function checkFiltersBadNumber(drive) {
    const heard = [];
    const bar = await drive.mount({ fields: [{ key: 'age', type: 'number' }], defaultValue: [{ id: 'f1', field: 'age', values: ['1'] }], onChange: ([filter]) => heard.push(filter.values) });
    await bar.play([{ type: '', on: FIELD(1) }, { type: '', on: FIELD(1) }, { type: '15', on: FIELD(1) }]);
    assert.deepEqual(heard, [[''], [''], ['15']]);
}

export const FILTERS_BEHAVIOUR = {
    'a number written badly': checkFiltersBadNumber,
    'each change told once, a copy': checkFiltersChanges,
    "the app's value and its changes": checkFiltersAppValue,
    'ids made once': checkFiltersIds,
    'new fields and settings': checkFiltersNewProps,
    'Escape stops where it shuts something': checkFiltersEscape,
    "a composition's keys": checkFiltersComposing,
    'values alike': checkFiltersAlike,
    "the app's own trigger": checkFiltersTrigger,
    'one menu open, two bars': checkFiltersTwo,
    'in French': checkFiltersFrench,
    'taken away': checkFiltersUnmount,
};

