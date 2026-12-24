import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bladeRoot, compare } from './markup.mjs';
import { freeze } from './live.mjs';

/**
 * The select's cases and states: the cases MarkupFixturesTest draws (selects() by props,
 * selectSlots() by hand, built here for both packages), and tests/fixtures/select-states.json,
 * from tests/js/parity/select-states.test.ts (its cases run by Alpine), played and checked by
 * packages/{react,vue}/test/select.test.mjs.
 */

export const selectStates = () => JSON.parse(readFileSync(new URL('../../../tests/fixtures/select-states.json', import.meta.url), 'utf8'));

export const SELECT_CONTROL = '[data-slot=select-control]';
export const SELECT_SEARCH = '[data-slot=select-list] input[data-control-id=input]';
export const SELECT_SEARCH_CLEAR = '[data-slot=select-list] button.right-3';
export const SELECT_TRASH = '[data-slot=select-clear]';
export const SELECT_ACTION = '[data-slot=select-action]';
export const SELECT_BACK = (name) => `[data-panel=${name}] [data-slot=select-panel-back]`;
export const selectOption = (n) => `[role=listbox] > [data-slot=option]:nth-of-type(${n})`;
export const selectOptionAction = (n, button = 1) => `${selectOption(n)} [data-slot=option-action]:nth-of-type(${button})`;

/* ------------------------------------------------------------------- cases */

/** The trash's class, with nothing chosen: x-bind:class on an svg, which happy-dom drops as it parses Blade's markup. */
export const TRASH_IDLE = 'col-span-1 row-start-1 text-fg-muted hover:text-neutral-700 dark:hover:text-neutral-300 size-[1.15rem]! col-start-4 cursor-pointer transition-colors opacity-50';

/**
 * What a case allows before Alpine runs. The chips are drawn by the view's script (the live
 * states hold them), the search field's text is its x-model's. Once the page runs, what a value
 * chooses shows, which Blade's markup leaves to Alpine: the button's text is the label, no
 * longer muted; with several choices the options chosen show their tick; with none chosen the
 * trash is dimmed. `row`: the control beside its actions.
 */
export function selectOptions(props = {}, children = [], { row = false } = {}) {
    const values = [props.value ?? []].flat().map(String);
    const options = { drawnInto: '.nk-multi', restExpect: {} };
    if (props.searchable) options.restOnly = ['value'];
    const field = `root > div[${props.name ? 1 : 0}]`;
    const trigger = `${field} > div.relative[0]${row ? ' > div.flex[0] > div.relative[0]' : ''} > div.relative[0]`;
    if (props.clearable && !values.length) options.restExpect[`${trigger} > svg.col-span-1[${props.icon ? 3 : 2}]`] = { class: TRASH_IDLE };
    if (values.length) options.bladeFix = (name, value, el) => (name === 'class' && el.matches('.nk-select-value') ? value.replace('text-fg-muted', 'text-fg') : value);
    if (!props.multiple) {
        const chosen = children.find(([, given]) => String(given.value) === values[0]);
        if (chosen) options.restExpect[`${trigger} > button.border[${props.icon ? 1 : 0}] > span.nk-select-value[0] > span.nk-select-reel[1] > span.nk-select-chip[0]`] = { '#text': chosen[1].label };
        return options;
    }
    const list = `${field} > div.nk-menu-motion[1] > div.min-w-0[0] > ul.grid[${props.searchable ? 1 : 0}]`;
    children.forEach(([, given], index) => {
        if (values.includes(String(given.value))) options.restExpect[`${list} > li.[${index}] > div.flex[0] > span.flex[0] > span.flex[0]`] = { style: null };
    });

    return options;
}

/** A case PHP describes, as a package takes it: where Blade writes `value`, its defaultValue. */
export function selectCase(entry, icon) {
    const { value, ...props } = entry.props;
    if (value !== undefined) props.defaultValue = value;
    for (const key of ['icon', 'iconAfter']) if (key in props) props[key] = props[key] ? icon(props[key]) : null;
    const options = selectOptions(entry.props, entry.slot ?? []);
    // An option named by its slot: the view escapes what Blade had escaped (select-views faults,
    // tests/Feature/SelectViewTest.php); the packages show the text.
    if (entry.name === 'select: an option named by its slot') options.expect = { 'root > div[0] > div.nk-menu-motion[1] > div.min-w-0[0] > ul.grid[0] > li.[0] > div.flex[0] > span.text-start[0]': { '#text': "Fish & chips, l'été" } };

    return { props, options };
}

/**
 * The cases written by hand (named slots, bindings): `make(component, props, slots)` builds an
 * element of the package, a slot being a list of elements or a text.
 */
export function selectSlotCases(C, make, h, icon) {
    const people = () => [['ada', 'Ada'], ['bob', 'Bob'], ['cyd', 'Cyd']].map(([value, label]) => make(C.SelectOption, { value, label }));
    const invite = () => [make(C.SelectAction, { panel: 'invite', label: 'Invite' }), make(C.SelectAction, { icon: icon('trash'), label: 'Remove', 'data-test': 'remove' })];
    const panels = () => [
        make(C.SelectPanel, { name: 'invite', heading: 'Invite a member' }, { default: [h('input', { type: 'email', name: 'email' }), h('button', { type: 'button' }, 'Send')] }),
        make(C.SelectPanel, { name: 'edit', class: 'w-60' }, { default: [h('p', null, 'Edit')] }),
        make(C.SelectPanel, { name: 'bare', back: false }, { default: [h('p', null, 'Bare')] }),
    ];
    const rows = () => [
        make(C.SelectOption, { value: 'ada', label: 'Ada' }, { prefix: [h('i', null, 'A')], suffix: [make(C.SelectOptionAction, { panel: 'edit', label: 'Edit' })] }),
        make(C.SelectOption, { value: 'bob', label: 'Bob', prefix: 'B', suffix: '12' }),
        make(C.SelectOption, { value: 'cyd', label: 'Cyd' }, { suffix: [make(C.SelectOptionAction, { panel: 'bare', icon: icon('trash') }), make(C.SelectOptionAction, { icon: null }, { default: 'More' })] }),
    ];

    return {
        'select: actions and panels': (props = {}) => make(C.Select, { name: 'member', ...props }, { default: people(), action: invite(), panels: panels() }),
        'select: searchable, actions and panels': (props = {}) => make(C.Select, { name: 'member', searchable: true, defaultValue: 'bob', ...props }, { default: people(), action: invite(), panels: panels() }),
        'select: actions, disabled': (props = {}) => make(C.Select, { disabled: true, ...props }, { default: people(), action: [make(C.SelectAction, { panel: 'invite' }, { default: 'Invite' })] }),
        'select: prefixes, suffixes and their panels': (props = {}) => make(C.Select, props, { default: rows(), panels: panels() }),
        'select: several, prefixes, suffixes and their panels': (props = {}) => make(C.Select, { multiple: true, ...props }, { default: rows(), panels: panels() }),
        'select: x-model': (props = {}) => make(C.Select, { name: 'member', ...props }, { default: people() }),
        'select: several, x-model': (props = {}) => make(C.Select, { name: 'member', multiple: true, clearable: true, ...props }, { default: people() }),
        'select: wire:model': (props = {}) => make(C.Select, { name: 'member', placeholder: 'Pick', ...props }, { default: people() }),
    };
}
export const selectSlotOptions = (name) => (name === 'select: searchable, actions and panels' ? selectOptions({ name: 'member', searchable: true, value: 'bob' }, [['select.option', { value: 'bob', label: 'Bob' }]], { row: true }) : selectOptions({ name: 'member', clearable: name === 'select: several, x-model', multiple: name.startsWith('select: several') }));

/* ------------------------------------------------------------------ states */

const key = (name, on = SELECT_CONTROL) => ({ key: name, on });
const find = (name) => ({ key: name, on: SELECT_SEARCH });
const type = (text) => ({ type: text, on: SELECT_SEARCH });
const OPEN = [{ focus: SELECT_CONTROL }, { click: SELECT_CONTROL }, { wait: 120 }];
const SETTLED = { wait: 250 };
/** An option pressed with the mouse: over it, down (the focus goes there), up. */
const pick = (n) => [{ mouseenter: selectOption(n) }, { down: selectOption(n) }, { up: selectOption(n) }];
/** The trash is an svg: a click dispatched on it (it has no click() of its own). */
const TRASH = { click: SELECT_TRASH, detail: 1 };
const DONE = { finish: 'all' };

/**
 * [name, case, steps, extra]. `model`: the app's value (x-model). `focus`: where the packages
 * leave the focus where Blade loses it, or leaves it on what it hid (its faults, pinned in
 * select-states.test.ts). Animations run to their end with `finish`.
 */
export const SELECTS = [
    ['at rest', 'select: default', []],
    ['a value: at rest', 'select: a name, a value, clearable', []],
    ['a value it does not offer: at rest', 'select: a value it does not offer', []],
    ['numbers: at rest', 'select: numbers', []],
    ['several: at rest', 'select: several, a name', []],
    ['several, none: at rest', 'select: several, none', []],
    ['several, one value: at rest', 'select: several, one value', []],
    ['four chips: at rest', 'select: several, four chips', []],
    ['one chip at least: at rest', 'select: several, no chip less than one', []],
    ['disabled, clearable: at rest', 'select: disabled, an icon, clearable', []],
    ['several, disabled: at rest', 'select: several, disabled', []],
    ['invalid, large: at rest', 'select: invalid, large, another icon after', []],
    ['its attributes: at rest', 'select: its attributes', []],
    ['options by value, by slot, an empty one: at rest', 'select: options by value, by slot, with an icon, an empty one', []],
    ['no options: at rest', 'select: no options', []],
    ['small: at rest', 'select: size sm', []],

    ['opened', 'select: default', OPEN],
    ['opened, with a value', 'select: a name, a value, clearable', OPEN],
    ['opened, several', 'select: several, a name', OPEN],
    ['opened, searchable', 'select: searchable, a name', OPEN],
    ['opened, searchable with a value', 'select: searchable, a value, its own words', OPEN],
    ['opened, searchable, several', 'select: several, searchable', OPEN],
    ['opened, no options', 'select: no options', OPEN],
    ['opened, no options, searchable', 'select: no options, searchable', OPEN],
    ['opened, invalid, large', 'select: invalid, large, another icon after', OPEN],
    ['opened, a disabled one', 'select: disabled, an icon, clearable', [{ click: SELECT_CONTROL }, SETTLED]],
    ['opened, then shut by its button', 'select: default', [...OPEN, { click: SELECT_CONTROL }, SETTLED]],
    ['opened, then a click elsewhere', 'select: default', [...OPEN, { outside: true }, SETTLED]],
    ['opened, then Escape', 'select: default', [...OPEN, key('Escape'), SETTLED]],
    ['opened with ArrowDown', 'select: default', [{ focus: SELECT_CONTROL }, key('ArrowDown'), SETTLED]],
    ['opened with ArrowUp, a value', 'select: a name, a value, clearable', [{ focus: SELECT_CONTROL }, key('ArrowUp'), SETTLED]],
    ['opened with Enter', 'select: default', [{ focus: SELECT_CONTROL }, key('Enter'), SETTLED]],
    ['Enter twice: shut, none highlighted', 'select: default', [{ focus: SELECT_CONTROL }, key('Enter'), SETTLED, key('Enter'), SETTLED]],
    ['a key that does nothing', 'select: default', [...OPEN, key('Home'), key('a')]],

    ['the arrows down', 'select: default', [...OPEN, key('ArrowDown'), key('ArrowDown')]],
    ['the arrow up from none', 'select: default', [...OPEN, key('ArrowUp')]],
    ['the arrows down past the last', 'select: default', [...OPEN, ...Array.from({ length: 7 }, () => key('ArrowDown'))]],
    ['the arrow down from the value', 'select: a name, a value, clearable', [...OPEN, key('ArrowDown')]],
    ['the arrows, then Enter', 'select: default', [...OPEN, key('ArrowDown'), key('ArrowDown'), key('Enter'), SETTLED]],
    ['the arrows, then Enter: the label rolled', 'select: a name, a value, clearable', [...OPEN, key('ArrowDown'), key('Enter'), SETTLED, DONE, SETTLED]],
    ['the arrows, then Enter: rolled up', 'select: a name, a value, clearable', [...OPEN, key('ArrowUp'), key('Enter'), SETTLED]],
    ['hovered', 'select: default', [...OPEN, { mouseenter: selectOption(3) }, { wait: 50 }]],
    ['hovered, then the arrows in the list', 'select: default', [...OPEN, { mouseenter: selectOption(3) }, { wait: 50 }, { key: 'ArrowDown', on: 'focused' }, { key: 'ArrowDown', on: 'focused' }]],
    ['hovered, then the arrows up past the first', 'select: default', [...OPEN, { mouseenter: selectOption(1) }, { wait: 50 }, { key: 'ArrowUp', on: 'focused' }]],
    ['hovered, then Enter in the list', 'select: default', [...OPEN, { mouseenter: selectOption(4) }, { wait: 50 }, { key: 'Enter', on: 'focused' }, SETTLED], { focus: 'control' }],
    ['hovered, then Escape in the list', 'select: default', [...OPEN, { mouseenter: selectOption(4) }, { wait: 50 }, { key: 'Escape', on: 'focused' }, SETTLED], { focus: 'control' }],
    ['hovered, then left', 'select: default', [...OPEN, { mouseenter: selectOption(3) }, { wait: 50 }, { mouseleave: selectOption(3) }]],

    ['picked', 'select: default', [...OPEN, ...pick(2), SETTLED], { focus: 'control' }],
    ['picked, the label rolled', 'select: default', [...OPEN, ...pick(2), SETTLED, DONE, SETTLED], { focus: 'control' }],
    ['picked, the one already chosen', 'select: a name, a value, clearable', [...OPEN, ...pick(3), SETTLED], { focus: 'control' }],
    ['picked, numbers', 'select: numbers', [...OPEN, ...pick(3), SETTLED], { focus: 'control' }],
    ['picked, then opened again', 'select: default', [...OPEN, ...pick(4), SETTLED, ...OPEN]],
    ['picked twice, as it rolls', 'select: default', [...OPEN, ...pick(4), SETTLED, ...OPEN, ...pick(1), SETTLED], { focus: 'control' }],
    ['the empty option picked', 'select: options by value, by slot, with an icon, an empty one', [...OPEN, ...pick(2), SETTLED, DONE, SETTLED, ...OPEN, ...pick(1), SETTLED, DONE, SETTLED], { focus: 'control' }],
    ['the trash', 'select: a name, a value, clearable', [TRASH, SETTLED]],
    ['the trash, the list open', 'select: a name, a value, clearable', [...OPEN, TRASH, SETTLED]],
    ['the trash with nothing chosen', 'select: searchable, a name', [TRASH, SETTLED]],
    ['the trash, then picked', 'select: a name, a value, clearable', [TRASH, SETTLED, DONE, SETTLED, ...OPEN, ...pick(6), SETTLED], { focus: 'control' }],

    ['searched', 'select: searchable, a name', [...OPEN, type('1'), SETTLED]],
    ['searched by value', 'select: searchable, a value, its own words', [...OPEN, type('US'), SETTLED]],
    ['searched, with spaces', 'select: searchable, a name', [...OPEN, type('  city 2 '), SETTLED]],
    ['searched, nothing', 'select: searchable, a name', [...OPEN, type('zz'), SETTLED]],
    ['searched, then emptied', 'select: searchable, a name', [...OPEN, type('1'), SETTLED, type(''), SETTLED]],
    ['searched, only spaces', 'select: searchable, a name', [...OPEN, type('   '), SETTLED]],
    ['searched, then its cross', 'select: searchable, a name', [...OPEN, type('1'), SETTLED, { click: SELECT_SEARCH_CLEAR }, SETTLED]],
    ['searched, then Escape', 'select: searchable, a name', [...OPEN, type('1'), SETTLED, find('Escape'), SETTLED]],
    ['searched, Escape twice', 'select: searchable, a name', [...OPEN, type('1'), SETTLED, find('Escape'), SETTLED, find('Escape'), SETTLED], { focus: 'control' }],
    ['searched, the arrows', 'select: searchable, a name', [...OPEN, type('1'), SETTLED, find('ArrowDown'), find('ArrowDown')]],
    ['searched, the arrows past the last', 'select: searchable, a name', [...OPEN, type('1'), SETTLED, ...Array.from({ length: 4 }, () => find('ArrowDown'))]],
    ['searched, the arrows, then Enter', 'select: searchable, a name', [...OPEN, type('1'), SETTLED, find('ArrowDown'), find('Enter'), SETTLED], { focus: 'control' }],
    ['searched, then picked', 'select: searchable, a name', [...OPEN, type('2'), SETTLED, ...pick(12), SETTLED, DONE, SETTLED], { focus: 'control' }],
    ['searched, then hovered', 'select: searchable, a name', [...OPEN, type('1'), SETTLED, { mouseenter: selectOption(11) }, { wait: 50 }]],
    ['searchable: Enter on the first', 'select: searchable, a name', [...OPEN, find('Enter'), SETTLED], { focus: 'control' }],
    ['searched, a click elsewhere, opened again', 'select: searchable, a name', [...OPEN, type('1'), SETTLED, { outside: true }, SETTLED, ...OPEN]],

    ['several: one more', 'select: several, none', [...OPEN, ...pick(2), SETTLED]],
    ['several: one more, at rest', 'select: several, none', [...OPEN, ...pick(2), SETTLED, DONE, SETTLED]],
    ['several: three picked', 'select: several, none', [...OPEN, ...pick(4), SETTLED, ...pick(2), SETTLED, ...pick(1), SETTLED]],
    ['several: three picked, at rest', 'select: several, none', [...OPEN, ...pick(4), SETTLED, ...pick(2), SETTLED, ...pick(1), SETTLED, DONE, SETTLED]],
    ['several: one more past the chips', 'select: several, a name', [...OPEN, ...pick(5), SETTLED, DONE, SETTLED]],
    ['several: one taken off', 'select: several, a name', [...OPEN, ...pick(1), SETTLED]],
    ['several: one taken off, at rest', 'select: several, a name', [...OPEN, ...pick(1), SETTLED, DONE, SETTLED]],
    ['several: one taken off, picked again as it goes', 'select: several, a name', [...OPEN, ...pick(1), SETTLED, ...pick(1), SETTLED]],
    ['several: the last taken off', 'select: several, one value', [...OPEN, ...pick(5), SETTLED]],
    ['several: the last taken off, at rest', 'select: several, one value', [...OPEN, ...pick(5), SETTLED, DONE, SETTLED]],
    ['several: the arrows, then Enter', 'select: several, none', [...OPEN, key('ArrowDown'), key('Enter'), key('ArrowDown'), key('Enter'), SETTLED]],
    ['several: the trash', 'select: several, a name', [TRASH, SETTLED]],
    ['several: the trash, at rest', 'select: several, a name', [TRASH, SETTLED, DONE, SETTLED]],
    ['several, searchable: Enter', 'select: several, searchable', [...OPEN, find('ArrowDown'), find('Enter'), SETTLED]],

    ['a panel from its button', 'select: actions and panels', [{ focus: SELECT_ACTION }, { click: SELECT_ACTION }, SETTLED], { focus: 'input[name=email]' }],
    ['a panel from its button, the list open', 'select: actions and panels', [...OPEN, { focus: SELECT_ACTION }, { click: SELECT_ACTION }, SETTLED], { focus: 'input[name=email]' }],
    ['a panel, its button again', 'select: actions and panels', [{ focus: SELECT_ACTION }, { click: SELECT_ACTION }, SETTLED, { focus: SELECT_ACTION }, { click: SELECT_ACTION }, SETTLED]],
    ['a panel, then back', 'select: actions and panels', [{ click: SELECT_ACTION }, SETTLED, { focus: SELECT_BACK('invite') }, { click: SELECT_BACK('invite') }, SETTLED], { focus: 'control' }],
    ['a panel, then back to the search', 'select: searchable, actions and panels', [{ click: SELECT_ACTION }, SETTLED, { focus: SELECT_BACK('invite') }, { click: SELECT_BACK('invite') }, SETTLED]],
    ['a panel, then Escape', 'select: actions and panels', [{ click: SELECT_ACTION }, SETTLED, { focus: 'input[name=email]' }, { key: 'Escape', on: 'focused' }, SETTLED], { focus: 'control' }],
    ['a panel, Escape twice', 'select: searchable, actions and panels', [{ click: SELECT_ACTION }, SETTLED, { focus: 'input[name=email]' }, { key: 'Escape', on: 'focused' }, SETTLED, find('Escape'), SETTLED], { focus: 'control' }],
    ['a panel, a click elsewhere', 'select: actions and panels', [{ focus: SELECT_ACTION }, { click: SELECT_ACTION }, SETTLED, { focus: SELECT_ACTION }, { outside: true }, SETTLED]],
    ['searched, then a panel', 'select: searchable, actions and panels', [...OPEN, type('cy'), SETTLED, { focus: SELECT_ACTION }, { click: SELECT_ACTION }, SETTLED], { focus: 'input[name=email]' }],
    ["a row's panel", 'select: prefixes, suffixes and their panels', [...OPEN, { mouseenter: selectOption(1) }, { wait: 50 }, { focus: selectOptionAction(1) }, { click: selectOptionAction(1) }, SETTLED], { focus: 'back' }],
    ["a row's panel, no back", 'select: prefixes, suffixes and their panels', [...OPEN, { mouseenter: selectOption(3) }, { wait: 50 }, { focus: selectOptionAction(3) }, { click: selectOptionAction(3) }, SETTLED], { focus: 'control' }],
    ["a row's button with no panel picks", 'select: prefixes, suffixes and their panels', [...OPEN, { focus: selectOptionAction(3, 2) }, { click: selectOptionAction(3, 2) }, SETTLED], { focus: 'control' }],
    ["several: a row's panel", 'select: several, prefixes, suffixes and their panels', [...OPEN, ...pick(2), SETTLED, DONE, SETTLED, { focus: selectOptionAction(1) }, { click: selectOptionAction(1) }, SETTLED], { focus: 'back' }],
    ['a disabled one: its action', 'select: actions, disabled', [{ click: SELECT_ACTION }, SETTLED]],

    ['x-model: at rest', 'select: x-model', [], { model: 'bob' }],
    ['x-model: picked', 'select: x-model', [...OPEN, ...pick(3), SETTLED], { model: 'bob', focus: 'control' }],
    ['x-model: set by the app', 'select: x-model', [{ sync: 'cyd' }, SETTLED], { model: 'ada' }],
    ['x-model: set by the app, rolled', 'select: x-model', [{ sync: 'ada' }, SETTLED, DONE, SETTLED], { model: 'cyd' }],
    ['x-model: emptied by the app', 'select: x-model', [{ sync: { value: null } }, SETTLED, DONE, SETTLED], { model: 'cyd' }],
    ['several, x-model: at rest', 'select: several, x-model', [], { model: ['bob', 'ada'] }],
    ['several, x-model: picked', 'select: several, x-model', [...OPEN, ...pick(3), SETTLED], { model: ['bob'] }],
    ['several, x-model: set by the app', 'select: several, x-model', [{ sync: ['cyd', 'ada', 'bob'] }, SETTLED, DONE, SETTLED], { model: ['bob'] }],
    ['several, x-model: the trash', 'select: several, x-model', [TRASH, SETTLED], { model: ['bob', 'ada'] }],
].map(([name, kase, steps, extra = {}]) => ({ name: `select: ${name}`, case: kase, steps, ...extra }));

/** A `sync` step's value: { value: null } stands for null, which play() would not see. */
export const selectSynced = (next) => (next && typeof next === 'object' && 'value' in next ? next.value : next);

/** Where the focus is: the button, the search field, an option (which), a panel's back button… or nothing. */
export function selectFocus(root) {
    const active = root.ownerDocument.activeElement;
    if (!active || active === root.ownerDocument.body || !root.contains(active)) return null;
    if (active.matches(SELECT_CONTROL)) return 'control';
    if (active.matches(SELECT_SEARCH)) return 'search';
    if (active.matches('[data-slot=select-panel-back]')) return 'back';
    if (active.matches('[data-slot=option]')) return `option ${active.dataset.value}`;
    if (active.dataset.slot) return active.dataset.slot;
    return `${active.tagName.toLowerCase()}[name=${active.getAttribute('name')}]`;
}

/**
 * The ids: the select's own (Alpine's $id in Blade, useId() in the packages), compared from
 * `option-` on; an option a search hides has none.
 */
const IDS = /^(?:.*-)?(?=option-\d+$)/;

export const plain = (value) => JSON.parse(JSON.stringify(value));

/** One state of a component, against Blade's: the markup in live mode, the focus, the motion, the app's value. */
export function checkSelectState(state, mine, caught) {
    const blade = bladeRoot(state.html);
    compare(blade, freeze(mine), { live: true, ids: IDS });
    assert.equal(caught.focus, state.focus ?? state.bladeFocus, 'the focus');
    // The popup's own motion (menu-morph) is the kit's runtime, which no recording loads: the browser holds it.
    const own = (motion) => motion.filter((entry) => entry.on !== 'div.nk-menu-motion');
    assert.deepEqual(own(plain(caught.motion)), own(state.motion), "what moved (the label's roll, the chips)");
    if ('value' in state) assert.deepEqual(caught.value, state.value, "the app's value");
}
