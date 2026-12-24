import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bladeRoot, compare } from './markup.mjs';
import { freeze } from './live.mjs';

/**
 * The filters' states: tests/fixtures/filters-states.json, from
 * tests/js/parity/filters-states.test.ts (their cases in tests/fixtures/markup.json, run by
 * Alpine), played and checked here by packages/{react,vue}/test/filters.test.mjs.
 */

export const filtersStates = () => unpackStates('filters-states');

/** A packed fixture's states (packStates()), their classes put back. */
export function unpackStates(name) {
    const { classes, states } = JSON.parse(readFileSync(new URL(`../../../tests/fixtures/${name}.json`, import.meta.url), 'utf8'));
    return states.map((state) => ({ ...state, html: state.html.replace(/class="@(\d+)"/g, (_, index) => `class="${classes[index]}"`) }));
}

/**
 * The states as the fixture holds them, a tenth of their size: each class list written once
 * (`classes`), an element pointing to it, and out of the HTML what live mode never compares:
 * Alpine's own attributes, its templates, the inside of an icon, the spaces between elements.
 */
export function packStates(states) {
    const classes = [];
    const places = new Map();
    const pack = (root) => {
        for (const el of [...root.querySelectorAll('template')]) el.remove();
        for (const el of [root, ...root.querySelectorAll('*')]) {
            if (el.tagName.toLowerCase() === 'svg') el.innerHTML = '<path></path>';
            for (const { name } of [...el.attributes]) if (/^(x-|@|:)/.test(name) || (el.tagName.toLowerCase() === 'svg' && !['class', 'data-slot', 'style'].includes(name))) el.removeAttribute(name);
            const value = el.getAttribute('class');
            if (!value) continue;
            const list = value.split(/\s+/).filter(Boolean).join(' ');
            if (!places.has(list)) places.set(list, classes.push(list) - 1);
            el.setAttribute('class', `@${places.get(list)}`);
        }
        return root.outerHTML.replace(/<!--[^]*?-->/g, '').replace(/>\s+/g, '>').replace(/\s+</g, '<');
    };
    return { states: states.map(({ html, ...state }) => ({ ...state, html: pack(html) })), classes };
}

// The bar's parts, the same in Blade and in the packages: its chips, in order, then the Add
// button and its menu, then Clear all.
const chip = (n) => `:scope > div:nth-of-type(${n})`;
const part = (n, k) => `${chip(n)} > div:nth-of-type(${k})`;
export const OPERATOR = (n) => `${part(n, 2)} > button`;
export const operator = (n, k) => `${part(n, 2)} > div > button:nth-of-type(${k})`;
export const VALUE = (n) => `${part(n, 3)} > button`;
export const FIELD = (n) => `${part(n, 3)} > input`;
/** What a chip's value menu holds for its field, the `f`th drawn there. */
const editor = (n, f) => `${part(n, 3)} > div > div:nth-of-type(${f})`;
export const valueOption = (n, f, k) => `${editor(n, f)} > div button:nth-of-type(${k})`;
export const valueSearch = (n, f) => `${editor(n, f)} > input`;
export const tagRemove = (n, f, k) => `${editor(n, f)} > div > div:nth-of-type(${k}) > button`;
export const REMOVE = (n) => `${chip(n)} > button`;
export const ADD = ':scope > div.relative > button';
const MENU = ':scope > div.relative > div';
export const FIELDS_SEARCH = `${MENU} > div:nth-of-type(1) > input`;
export const field = (k) => `${MENU} > div:nth-of-type(1) > button:nth-of-type(${k})`;
/** The options of the `d`th field that has some. */
const drill = (d) => `${MENU} > div:nth-of-type(${d + 1})`;
export const BACK = (d) => `${drill(d)} > div:nth-of-type(1) > button`;
export const optionSearch = (d) => `${drill(d)} > input`;
export const option = (d, k) => `${drill(d)} > div:nth-of-type(2) > button:nth-of-type(${k})`;
export const CLEAR = ':scope > button';

const type = (text, on) => ({ type: text, on });
const press = (key, on = 'focused') => ({ key, on });
const REST = { wait: 100 };
const go = (...steps) => steps.flatMap((step) => [step, REST]);
const ALL = 'filters: fields';
const SOME = 'filters: some filters, a name';
const ODD = 'filters: operators, no option search';
const ONE = 'filters: one of each field';
const LONE = 'filters: one of its only field';
const GONE = 'filters: a field no longer there, a value no longer there';

/**
 * [name, case, steps, extra]. `focusFix`: where the packages put the focus, where Blade loses
 * it to the page or leaves it on a field that is not shown (its own, recorded as `focus`; a
 * page laid out would not even give it, and has the focus on the body). `model`: the app's
 * filters (x-model). `manual`: frames by hand. `shut`: Blade's menu stays open where the
 * packages' is shut (the last field's, with one filter a field: its x-show goes with it).
 */
export const FILTERS = [
    ['at rest, no fields', 'filters: default', []],
    ['at rest, no filter', ALL, []],
    ['some filters: at rest', SOME, []],
    ['disabled: at rest', 'filters: disabled', []],
    ['operators, no option search: at rest', ODD, []],
    ['a field no longer there: at rest', GONE, []],
    ['one of each field: at rest', ONE, []],
    ['no search, no clear, its label: at rest', 'filters: no search, no clear, its label', []],
    ['rounded full, no shadow, color: at rest', 'filters: rounded full, no shadow, color', []],
    ['square, a large shadow, no color: at rest', 'filters: square, a large shadow, no color', []],
    ['odd look: at rest', 'filters: odd look', []],
    ...['xs', 'sm', 'md', 'lg', 'xl'].map((size) => [`size ${size}: at rest`, `filters: size ${size}`, []]),
    ...['default', 'solid', 'card', 'minimal'].map((variant) => [`variant ${variant}: at rest`, `filters: variant ${variant}`, []]),

    ['the Add menu opened', ALL, go({ click: ADD })],
    ['the Add menu opened, a frame in', ALL, [{ click: ADD }, { tick: 1 }], { manual: true }],
    ['the Add menu opened, two frames in', ALL, [{ click: ADD }, { tick: 2 }], { manual: true }],
    ['the Add menu shut, a frame out', ALL, [{ click: ADD }, { tick: true }, REST, { click: ADD }, { tick: 1 }], { manual: true }],
    ['the Add menu opened twice', ALL, go({ click: ADD }, { click: ADD })],
    ['the Add menu shut from outside', ALL, go({ click: ADD }, { outside: true })],
    ['the Add menu shut with Escape', ALL, go({ click: ADD }, press('Escape')), { focusFix: 'button Filter' }],
    ['the fields searched', ALL, go({ click: ADD }, type('zip', FIELDS_SEARCH))],
    ['the fields searched, nothing', ALL, go({ click: ADD }, type('zzz', FIELDS_SEARCH))],
    ['the fields searched, nothing, Enter', ALL, go({ click: ADD }, type('zzz', FIELDS_SEARCH), press('ArrowDown', FIELDS_SEARCH), press('Enter', FIELDS_SEARCH))],
    ['the fields, down and round', ALL, go({ click: ADD }, press('ArrowUp', FIELDS_SEARCH), press('ArrowDown', FIELDS_SEARCH), press('ArrowDown', FIELDS_SEARCH))],
    ['a field hovered', ALL, go({ click: ADD }, { mouseenter: field(3) })],
    ['a field with options', ALL, go({ click: ADD }, { click: field(1) }), { focusFix: 'input Search...' }],
    ['a field with options, by Enter', ALL, go({ click: ADD }, type('prio', FIELDS_SEARCH), press('Enter', FIELDS_SEARCH))],
    ['its options searched', ALL, go({ click: ADD }, { click: field(1) }, type('in', optionSearch(1))), { focusFix: 'input Search...' }],
    ['its options searched, back', ALL, go({ click: ADD }, type('stat', FIELDS_SEARCH), { click: field(1) }, type('in', optionSearch(1)), { click: BACK(1) }), { focusFix: 'input Filter...' }],
    ['its options, shut with Escape', ALL, go({ click: ADD }, { click: field(1) }, press('Escape', optionSearch(1))), { focusFix: 'button Filter' }],
    ['an option picked', ALL, go({ click: ADD }, { click: field(1) }, { click: option(1, 2) }), { focusFix: 'button Filter' }],
    ['a box ticked', ALL, go({ click: ADD }, { click: field(2) }, { click: option(2, 1) })],
    ['boxes ticked, one off', ALL, go({ click: ADD }, { click: field(2) }, { click: option(2, 1) }, { click: option(2, 3) }, { click: option(2, 1) })],
    ['boxes ticked, shut, opened again', ALL, go({ click: ADD }, { click: field(2) }, { click: option(2, 1) }, { outside: true }, { click: ADD }, { click: field(2) })],
    ['a text field added', ALL, go({ click: ADD }, { click: field(3) })],
    ['a text field added, typed in', ALL, go({ click: ADD }, { click: field(3) }, type('Ada', FIELD(1)))],
    ['a number field added', ALL, go({ click: ADD }, { click: field(4) })],
    ['a tags field added', ALL, go({ click: ADD }, { click: field(5) })],
    ['a second tags field added', ALL, go({ click: ADD }, { click: field(6) }), { focusFix: 'input Add a value... (chip)' }],
    ['a select with no options added', ODD, go({ click: ADD }, { click: field(3) }), { focusFix: 'button Select' }],
    ['no search: its options, by a click', ODD, go({ click: ADD }, { click: field(1) }), { focusFix: 'button Free' }],
    ['no fields search: opened', 'filters: no search, no clear, its label', go({ click: ADD })],
    ['no fields search: options and back', 'filters: no search, no clear, its label', go({ click: ADD }, { click: field(2) }, { click: BACK(2) }), { focusFix: 'button Priority' }],

    ["an operator's menu", SOME, go({ click: OPERATOR(1) })],
    ["an operator's menu, twice", SOME, go({ click: OPERATOR(1) }, { click: OPERATOR(1) })],
    ["an operator's menu, then another's", SOME, go({ click: OPERATOR(1) }, { click: OPERATOR(2) })],
    ["an operator's menu, shut from outside", SOME, go({ click: OPERATOR(1) }, { outside: true })],
    ["an operator's menu, shut with Escape", SOME, go({ focus: OPERATOR(1) }, { click: OPERATOR(1) }, press('Escape', OPERATOR(1)))],
    ['an operator picked', SOME, go({ click: OPERATOR(1) }, { click: operator(1, 2) }), { focusFix: 'button is not' }],
    ['is empty picked', SOME, go({ click: OPERATOR(2) }, { click: operator(2, 5) }), { focusFix: 'button is empty' }],
    ['is empty picked for a text', SOME, go({ click: OPERATOR(3) }, { click: operator(3, 6) }), { focusFix: 'button is empty' }],
    ['is empty picked, then not', SOME, go({ click: OPERATOR(3) }, { click: operator(3, 6) }, { click: OPERATOR(3) }, { click: operator(3, 1) }), { focusFix: 'button contains' }],
    ["a value's menu", SOME, go({ click: VALUE(1) })],
    ["a value's menu, searched", SOME, go({ click: VALUE(1) }, type('in', valueSearch(1, 1)))],
    ['a value picked', SOME, go({ click: VALUE(1) }, { click: valueOption(1, 1, 2) }), { focusFix: 'button Inactive' }],
    ['boxes of a value', SOME, go({ click: VALUE(2) }, { click: valueOption(2, 2, 2) }, { click: valueOption(2, 2, 1) })],
    ['every box of a value off', SOME, go({ click: VALUE(2) }, { click: valueOption(2, 2, 1) }, { click: valueOption(2, 2, 3) })],
    ["a value's menu, then the Add menu", SOME, go({ click: VALUE(1) }, { click: ADD })],
    ['a text typed', SOME, go(type('grace', FIELD(3)))],
    ['a text emptied', SOME, go(type('', FIELD(3)))],
    ['a text, Enter leaves its field', SOME, go({ focus: FIELD(3) }, press('Enter', FIELD(3)))],
    ['a number typed', SOME, go(type('21', FIELD(4)))],
    ["the tags' menu", SOME, go({ click: VALUE(5) })],
    ['a tag typed, Enter', SOME, go({ click: VALUE(5) }, type('69', valueSearch(5, 3)), press('Enter', valueSearch(5, 3)))],
    ['a tag typed, a comma', SOME, go({ click: VALUE(5) }, type(' 69 ', valueSearch(5, 3)), press(',', valueSearch(5, 3)))],
    ['a tag typed twice, one it has', SOME, go({ click: VALUE(5) }, type('75', valueSearch(5, 3)), press(';', valueSearch(5, 3)))],
    ['tags pasted', SOME, go({ click: VALUE(5) }, { paste: '1, 2;3\n\n75 , 1', on: valueSearch(5, 3) })],
    ['the last tag taken off, Backspace', SOME, go({ click: VALUE(5) }, press('Backspace', valueSearch(5, 3)))],
    ['two tags left, Backspace', SOME, go({ click: VALUE(5) }, press('Backspace', valueSearch(5, 3)), press('Backspace', valueSearch(5, 3)))],
    ['a tag taken off', SOME, go({ click: VALUE(5) }, { focus: tagRemove(5, 3, 2) }, { click: tagRemove(5, 3, 2) }), { focusFix: 'button Remove 13' }],

    ['a filter removed', SOME, go({ focus: REMOVE(2) }, { click: REMOVE(2) }), { focusFix: 'button Remove Full_Name filter' }],
    ['the last filter removed', SOME, go({ focus: REMOVE(5) }, { click: REMOVE(5) }), { focusFix: 'button Remove Age filter' }],
    ['the only filter removed', ONE, go({ focus: REMOVE(1) }, { click: REMOVE(1) }), { focusFix: 'button Filter' }],
    ['all cleared', SOME, go({ focus: CLEAR }, { click: CLEAR }), { focusFix: 'button Filter' }],
    ['disabled: every button pressed', 'filters: disabled', go({ click: ADD }, { click: OPERATOR(1) }, { click: VALUE(1) }, { click: REMOVE(1) }, { click: CLEAR })],
    ['a field no longer there: its menus', GONE, go({ click: OPERATOR(1) }, { click: VALUE(1) })],
    ['a field no longer there: removed', GONE, go({ focus: REMOVE(1) }, { click: REMOVE(1) }), { focusFix: 'button Remove Status filter' }],
    ['one of each field: the menu', ONE, go({ click: ADD })],
    ['one of each field: the last one', ONE, go({ click: ADD }, { click: field(2) }, { click: option(2, 1) }, { outside: true }), { shut: true }],
    ['its only field: a box, shut, the filter removed', LONE, go({ click: ADD }, { click: field(1) }, { click: option(1, 1) }, { outside: true }, { click: REMOVE(1) }), { shut: true, focusFix: 'button Filter' }],

    ["the app's filters: at rest", SOME, [], { model: [{ id: 'f9', field: 'full_name', operator: 'is', values: ['eve'] }] }],
    ["the app's filters: one picked", ALL, go({ click: ADD }, { click: field(1) }, { click: option(1, 1) }), { model: [], focusFix: 'button Filter' }],
    ["the app's filters: typed in", ALL, go(type('adam', FIELD(1))), { model: [{ id: 'f9', field: 'full_name', operator: 'is', values: ['eve'] }] }],
    ["the app's filters: changed by it", ALL, go({ sync: [{ id: 'f8', field: 'age', operator: 'at_most', values: ['3'] }, { id: 'f7', field: 'status' }] }), { model: [{ id: 'f9', field: 'full_name', operator: 'is', values: ['eve'] }] }],
    ["the app's filters: emptied by it", ALL, go({ sync: [] }), { model: [{ id: 'f9', field: 'full_name', operator: 'is', values: ['eve'] }] }],
].map(([name, given, steps, extra = {}]) => ({ name: `filters: ${name}`, case: given, steps, ...extra }));

/** Where the focus is: null for the page, else what the element says; "hidden" when it is not shown. */
export function filtersFocus(root) {
    const el = root.ownerDocument.activeElement;
    if (!el || el === root.ownerDocument.body) return null;
    if (!root.contains(el)) return 'outside';
    let hidden = false;
    for (let node = el; node && node !== root; node = node.parentElement) if (node.style.display === 'none') hidden = true;
    const id = el.getAttribute('data-filter-input') ?? el.getAttribute('data-filter-tags');
    // The name of a button: its text less what only measures it.
    const copy = el.cloneNode(true);
    for (const ghost of copy.querySelectorAll('[aria-hidden=true], template')) ghost.remove();
    const name = el.getAttribute('aria-label') || copy.textContent.trim() || `${el.placeholder ?? ''}${id ? ' (chip)' : ''}`;
    return `${el.tagName.toLowerCase()} ${name}${hidden ? ', hidden' : ''}`;
}

/** What the page hears: the view's event, and any `input` that gets out of the bar. */
export function listenFilters(window) {
    const heard = [];
    window.document.addEventListener('filters-changed', (event) => heard.push(['filters-changed', JSON.parse(JSON.stringify(event.detail))]));
    window.document.addEventListener('input', () => heard.push(['input']));
    return heard;
}

/** The ids made by the bar (random in Blade), named by the order its chips have them in, then the events. */
export function namedIds(root, ...lists) {
    const names = new Map();
    const name = (id) => {
        if (/^f\d$/.test(id) || !id) return id;
        if (!names.has(id)) names.set(id, `made ${names.size + 1}`);
        return names.get(id);
    };
    const inputs = [...root.querySelectorAll('[data-filter-input], [data-filter-tags]')];
    for (const attribute of ['data-filter-input', 'data-filter-tags']) for (const el of inputs) if (el.hasAttribute(attribute)) el.setAttribute(attribute, name(el.getAttribute(attribute)));
    const rename = (value) => (Array.isArray(value) ? value.map(rename) : value && typeof value === 'object' ? { ...value, ...(value.filters ? { filters: rename(value.filters) } : {}), ...('id' in value ? { id: name(value.id) } : {}) } : value);
    for (const el of root.querySelectorAll('input[type=hidden]')) el.setAttribute('value', JSON.stringify(rename(JSON.parse(el.value || '[]'))));
    return lists.map(rename);
}

/** What was caught of a bar, its made ids named. */
export function caughtFilters(root, heard, model) {
    const frozen = freeze(root);
    const [events, app] = namedIds(frozen, heard, model ?? null);
    return { html: frozen, heard: events, model: app, focus: filtersFocus(root) };
}

/** Blade's buttons say `aria-disabled` whatever they are: "true" for Add, "false" for Clear all. */
const saysDisabled = (name, value, el) => (name === 'aria-disabled' ? String(el.disabled) : value);

/** The state against what the component drew: element by element, what it sent, the app's filters and the focus. */
export function checkFiltersState(state, root, heard, model) {
    const mine = caughtFilters(root, heard, model);
    const blade = bladeRoot(state.html);
    if (state.shut) {
        // Blade's fault: the menu is still open, on the field's options, though its button is gone.
        const [list, ...drills] = blade.querySelector(MENU).children;
        assert.notEqual(blade.querySelector(MENU).style.display, 'none', 'open in Blade');
        assert.ok(drills.some((drill) => drill.style.display !== 'none'), 'on its options');
        blade.querySelector(MENU).style.display = 'none';
        for (const drill of drills) drill.style.display = 'none';
        list.style.removeProperty('display');
        for (const button of list.querySelectorAll('button')) button.classList.remove('bg-hover');
        for (const box of drills.flatMap((drill) => [...drill.querySelectorAll('[data-checked]')])) {
            box.removeAttribute('data-checked');
            box.firstElementChild.style.display = 'none';
        }
    }
    compare(blade, mine.html, { live: true, bladeFix: saysDisabled });
    assert.deepEqual(mine.heard, state.heard, 'the events sent');
    if ('model' in state) assert.deepEqual(mine.model, state.app, "the app's filters");
    assert.equal(mine.focus, state.focusFix === undefined ? state.focus : state.focusFix, 'where the focus is');
}
