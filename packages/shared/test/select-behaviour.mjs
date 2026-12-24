import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classesOnPage } from './classes.mjs';
import { SELECT_ACTION, SELECT_CONTROL, SELECT_SEARCH, SELECT_TRASH, selectFocus, selectOption } from './selects.mjs';

/**
 * What the select does in a page, the same in React and Vue: what its app hears, the options
 * and props its app changes, and the faults of the Blade view it does not have (each pinned in
 * tests/js/parity/select-states.test.ts or tests/Feature/SelectViewTest.php). `drive` mounts a
 * select (`options` as [value, label, props]) or an `element` built with drive.make.
 */

const fr = JSON.parse(readFileSync(new URL('../../laravel/resources/lang/fr.json', import.meta.url), 'utf8'));
const COUNTRIES = [['us', 'United States'], ['uk', 'United Kingdom'], ['fr', 'France'], ['de', 'Germany'], ['it', 'Italy'], ['es', 'Spain']];
const NUMBERS = Array.from({ length: 12 }, (_, i) => [i + 1, `City ${i + 1}`]);
const OPEN = [{ focus: SELECT_CONTROL }, { click: SELECT_CONTROL }, { wait: 120 }];
const SETTLED = { wait: 200 };
const key = (name, on = SELECT_CONTROL) => ({ key: name, on });
const pick = (n) => [{ mouseenter: selectOption(n) }, { down: selectOption(n) }, { up: selectOption(n) }];

const one = (root, selector) => root.querySelector(selector);
const label = (root) => one(root, '.nk-select-value > .sr-only').textContent;
const spoken = (root) => one(root, '.nk-select-faces > .sr-only').textContent;
const reel = (root) => one(root, '.nk-select-reel .is-current').textContent;
const chips = (root) => [...root.querySelectorAll('.nk-multi-slot:not([data-leaving]) .nk-multi-label')].map((el) => el.textContent);
const posted = (root) => one(root, 'input[type=hidden]').value;
const popup = (root) => one(root, '[data-side]');
const shown = (root) => popup(root).style.display !== 'none' && one(root, SELECT_CONTROL).getAttribute('aria-expanded') === 'true';
const options = (root) => [...one(root, '[role=listbox]').children];
const visible = (root) => options(root).filter((el) => el.style.display !== 'none').map((el) => el.dataset.value);
const active = (root) => options(root).filter((el) => el.classList.contains('bg-active')).map((el) => el.dataset.value);
const chosen = (root) => options(root).filter((el) => el.hasAttribute('data-selected')).map((el) => el.dataset.value);

/** What scrolls while `run` runs: the options brought into view. */
async function scrolls(window, run) {
    const proto = window.Element.prototype;
    const was = proto.scrollIntoView;
    const seen = [];
    proto.scrollIntoView = function (how) {
        seen.push([this.dataset.value, how?.block]);
    };
    await run();
    proto.scrollIntoView = was;
    return seen;
}

async function tells(drive) {
    const heard = [];
    const select = await drive.mount({ name: 'city', options: NUMBERS, defaultValue: 2, onChange: (value) => heard.push(value) });
    const root = select.current();
    assert.deepEqual(heard, [], 'nothing at load');
    await drive.play(root, [...OPEN, ...pick(3), SETTLED]);
    assert.deepEqual(heard, [3], 'a pick with the mouse: the number it was given');
    await drive.play(root, [...OPEN, key('ArrowDown'), key('Enter'), SETTLED]);
    assert.deepEqual(heard, [3, 4], 'with the keys too, where Blade sends the text');
    await drive.play(root, [...OPEN, { mouseenter: selectOption(6) }, { wait: 40 }, { key: 'Enter', on: 'focused' }, SETTLED]);
    assert.deepEqual(heard, [3, 4, 6], 'and from the list');
    await drive.play(root, [...OPEN, ...pick(6), SETTLED]);
    assert.deepEqual(heard, [3, 4, 6], 'the one already chosen: nothing changed');
    assert.equal(posted(root), '6');
    assert.equal(label(root), 'City 6');
}

/** A table's filter: an option of value "" ("All"), clearable. Named by its slot: the state "the empty option picked". */
async function empties(drive) {
    const heard = [];
    const select = await drive.mount({ name: 'status', placeholder: 'Status', clearable: true, options: [['', 'All'], ['open', 'Open now']], onChange: (value) => heard.push(value) });
    const root = select.current();
    await drive.play(root, [...OPEN, ...pick(2), SETTLED]);
    assert.deepEqual([heard, label(root), posted(root)], [['open'], 'Open now', 'open']);
    await drive.play(root, [...OPEN, ...pick(1), SETTLED]);
    assert.deepEqual([heard, label(root), posted(root)], [['open', ''], 'Status', ''], 'the empty string it was given, and the placeholder again, as Blade');
    await drive.play(root, [...OPEN, ...pick(2), SETTLED, { click: SELECT_TRASH, detail: 1 }, SETTLED]);
    assert.deepEqual([heard.slice(2), label(root), posted(root)], [['open', null], 'Status', ''], 'the trash: null');
}

async function tellsSeveral(drive) {
    const heard = [];
    const given = [1];
    const select = await drive.mount({ name: 'cities', multiple: true, clearable: true, options: NUMBERS, defaultValue: given, onChange: (value) => heard.push(value) });
    const root = select.current();
    await drive.play(root, [...OPEN, ...pick(3), SETTLED, key('ArrowDown'), key('Enter'), SETTLED]);
    assert.deepEqual(heard, [[1, 3], [1, 3, 4]]);
    assert.deepEqual(given, [1], "the app's list left alone");
    assert.equal(posted(root), '1,3,4');
    assert.equal(spoken(root), 'City 1, City 3, City 4');
    await drive.play(root, [{ click: SELECT_TRASH, detail: 1 }, SETTLED, { finish: 'all' }, SETTLED, { click: SELECT_TRASH, detail: 1 }]);
    assert.deepEqual(heard.slice(2), [[]], 'emptied once');
    assert.equal(posted(root), '');
    assert.equal(one(root, '.nk-multi').childElementCount, 0);
    assert.equal(one(root, '.nk-multi').style.display, 'none');
}

async function follows(drive) {
    const heard = [];
    const props = { options: COUNTRIES, name: 'c', onChange: (value) => heard.push(value) };
    const select = await drive.mount({ ...props, value: 'fr' });
    const root = select.current();
    assert.equal(label(root), 'France');
    await select.update({ ...props, value: 'it' });
    await drive.play(root, [{ finish: 'all' }, SETTLED]);
    assert.deepEqual([label(root), reel(root), posted(root), chosen(root)], ['Italy', 'Italy', 'it', ['it']]);
    await select.update({ ...props, value: 'zz' });
    await drive.play(root, [{ finish: 'all' }, SETTLED]);
    assert.deepEqual([label(root), posted(root)], ['Select', 'zz'], 'a value it does not offer: the placeholder, posted all the same');
    await select.update({ ...props, value: null });
    await drive.play(root, [{ finish: 'all' }, SETTLED]);
    assert.deepEqual([label(root), posted(root)], ['Select', '']);
    assert.deepEqual(heard, [], 'the app is not told of its own changes');
}

async function sameList(drive, window) {
    const props = { options: COUNTRIES, multiple: true };
    const select = await drive.mount({ ...props, value: ['us', 'fr'] });
    const root = select.current();
    await drive.pause(50);
    const before = window.NEURA_KIT_MOTION.calls.length;
    await select.update({ ...props, value: ['us', 'fr'] });
    await drive.pause(50);
    assert.equal(window.NEURA_KIT_MOTION.calls.length, before, 'the same choices in a new list: nothing moves');
    assert.deepEqual(chips(root), ['United States', 'France']);
}

async function newOptions(drive) {
    const select = await drive.mount({ options: COUNTRIES, defaultValue: 'jp', placeholder: 'Pick' });
    const root = select.current();
    assert.equal(label(root), 'Pick');
    await select.update({ options: [...COUNTRIES, ['jp', 'Japan']], placeholder: 'Pick' });
    await drive.play(root, [{ finish: 'all' }, SETTLED]);
    assert.deepEqual([label(root), reel(root)], ['Japan', 'Japan'], 'its option came');
    await select.update({ options: [['jp', 'Nippon'], ...COUNTRIES.slice(3)], placeholder: 'Pick' });
    await drive.play(root, [{ finish: 'all' }, SETTLED, ...OPEN]);
    assert.deepEqual([label(root), reel(root)], ['Nippon', 'Nippon'], 'renamed');
    assert.deepEqual(options(root).map((el) => el.id.replace(/^.*(?=option-)/, '')), ['option-0', 'option-1', 'option-2', 'option-3']);
    await drive.play(root, [key('ArrowDown'), key('Enter'), SETTLED]);
    assert.equal(label(root), 'Germany', 'the arrows walk the list as it is now');
}

async function newProps(drive) {
    const props = { options: COUNTRIES };
    const select = await drive.mount({ ...props, placeholder: 'Pick' });
    const root = select.current();
    await select.update({ ...props, placeholder: 'Choose' });
    assert.deepEqual([label(root), reel(root)], ['Choose', 'Choose']);
    await drive.play(root, OPEN);
    assert.ok(shown(root));
    await select.update({ ...props, placeholder: 'Choose', disabled: true });
    await drive.play(root, [SETTLED]);
    assert.ok(!shown(root), 'disabled: the list shuts');
    await drive.play(root, [{ click: SELECT_CONTROL }, SETTLED]);
    assert.ok(!shown(root));
    await select.update({ ...props, multiple: true, defaultValue: ['us'], maxVisible: 1 });
    await drive.play(root, [...OPEN, ...pick(1), ...pick(2), ...pick(3), SETTLED, { finish: 'all' }, SETTLED]);
    assert.deepEqual([chips(root), one(root, '.nk-multi-count').textContent], [['United States'], '+2'], 'several from now on');
    await select.update({ ...props, multiple: true, maxVisible: 3 });
    assert.deepEqual(chips(root), ['United States', 'United Kingdom', 'France'], 'more chips');
}

async function searchKept(drive) {
    const heard = [];
    const select = await drive.mount({ options: COUNTRIES, multiple: true, searchable: true, onChange: (value) => heard.push(value) });
    const root = select.current();
    await drive.play(root, [...OPEN, { type: 'an', on: SELECT_SEARCH }, SETTLED]);
    assert.deepEqual(visible(root), ['fr', 'de']);
    await drive.play(root, [key('Enter', SELECT_SEARCH), SETTLED]);
    assert.deepEqual(visible(root), ['fr', 'de'], 'the search kept');
    await drive.play(root, [key('ArrowDown', SELECT_SEARCH), key('Enter', SELECT_SEARCH), SETTLED]);
    assert.deepEqual(heard, [['fr'], ['fr', 'de']], 'the keys pick what the list shows (Blade: an option it hides)');
    assert.deepEqual(active(root), ['de']);
}

async function leftOption(drive, window) {
    const select = await drive.mount({ options: COUNTRIES, multiple: true, searchable: true });
    const root = select.current();
    await drive.play(root, [...OPEN, ...pick(2), SETTLED]);
    assert.equal(selectFocus(root), 'option uk');
    await drive.play(root, [{ mouseleave: selectOption(2) }]);
    assert.equal(window.document.activeElement, one(root, SELECT_SEARCH), 'back in the search field (Blade: on nothing)');
}

async function scrolled(drive, window) {
    const select = await drive.mount({ options: NUMBERS, defaultValue: 9 });
    const root = select.current();
    assert.deepEqual(await scrolls(window, () => drive.play(root, OPEN)), [['9', 'nearest']], 'the chosen one, as it opens');
    assert.deepEqual(await scrolls(window, () => drive.play(root, [key('ArrowDown'), key('ArrowDown')])), [['10', 'nearest'], ['11', 'nearest']], 'the highlight, as the arrows walk it');
}

async function icons(drive) {
    const select = await drive.mount({ options: COUNTRIES, icon: drive.icon(), clearable: true, class: 'w-40' });
    const root = select.current();
    const chevron = `[data-slot=trigger] > ${SELECT_CONTROL} + [data-slot=icon]`;
    await drive.play(root, [{ click: chevron, detail: 1 }, { wait: 120 }]);
    assert.ok(shown(root), 'a press on the chevrons opens (Blade: nothing, they lie over the button)');
    assert.equal(selectFocus(root), 'control');
    await drive.play(root, [{ click: chevron, detail: 1 }, SETTLED]);
    assert.ok(!shown(root), 'and shuts');
    await drive.play(root, [{ click: '[data-slot=trigger] > [data-slot=icon]:first-child', detail: 1 }, { wait: 120 }]);
    assert.ok(shown(root), 'its own icon too');
    await drive.play(root, [{ outside: true }, SETTLED, { click: SELECT_TRASH, detail: 1 }, SETTLED]);
    assert.ok(!shown(root), 'the trash opens nothing');
    await select.update({ options: COUNTRIES, icon: drive.icon(), clearable: true, disabled: true, defaultValue: 'fr' });
    await drive.play(root, [{ click: chevron, detail: 1 }, SETTLED]);
    assert.ok(!shown(root), 'disabled');
}

async function lockedTrash(drive) {
    const heard = [];
    const select = await drive.mount({ options: COUNTRIES, defaultValue: 'fr', disabled: true, clearable: true, name: 'c', onChange: (value) => heard.push(value) });
    await drive.play(select.current(), [{ click: SELECT_TRASH, detail: 1 }, SETTLED]);
    assert.deepEqual([heard, posted(select.current())], [[], 'fr'], 'a disabled select is not emptied');
}

async function escapes(drive, window) {
    const heard = [];
    const listen = (event) => heard.push(event.key);
    window.addEventListener('keydown', listen);
    const select = await drive.mount({ options: COUNTRIES });
    const root = select.current();
    await drive.play(root, [...OPEN, key('Escape'), SETTLED]);
    assert.ok(!shown(root));
    assert.deepEqual(heard, [], 'the press shut the list: a modal around it does not hear it');
    await drive.play(root, [key('Escape')]);
    assert.deepEqual(heard, ['Escape'], 'the next one is not the select’s');
    window.removeEventListener('keydown', listen);
}

async function ids(drive, window) {
    const { make, kit, h } = drive;
    const countries = () => COUNTRIES.map(([value, text]) => make(kit.SelectOption, { value, label: text }));
    const select = await drive.mount({}, { element: () => h('div', null, make(kit.Select, { id: 'a' }, { default: countries() }), make(kit.Select, { id: 'b', searchable: true }, { default: countries() })) });
    const [a, b] = select.current().children;
    const all = [...select.current().querySelectorAll('[data-slot=option]')].map((el) => el.id);
    assert.equal(new Set(all).size, 12, 'one id each on the page');
    await drive.play(a, [...OPEN, key('ArrowDown'), key('ArrowDown')]);
    const named = one(a, SELECT_CONTROL).getAttribute('aria-activedescendant');
    assert.equal(window.document.getElementById(named), options(a)[1]);
    await drive.play(b, [...OPEN, { type: 'spa', on: SELECT_SEARCH }, SETTLED]);
    assert.deepEqual(options(b).map((el) => el.id !== ''), [false, false, false, false, false, true], 'none on the ones the search hides');
    assert.equal(window.document.getElementById(one(b, SELECT_SEARCH).getAttribute('aria-activedescendant')), options(b)[5]);
}

async function nested(drive) {
    const { make, kit } = drive;
    const heard = [];
    const inner = () => make(kit.Select, { onChange: (value) => heard.push(value) }, { default: [make(kit.SelectOption, { value: 'x', label: 'X' }), make(kit.SelectOption, { value: 'y', label: 'Y' })] });
    const select = await drive.mount({}, {
        element: () =>
            make(kit.Select, { class: 'outer' }, {
                default: COUNTRIES.map(([value, text]) => make(kit.SelectOption, { value, label: text })),
                action: [make(kit.SelectAction, { panel: 'role' })],
                panels: [make(kit.SelectPanel, { name: 'role' }, { default: [inner()] })],
            }),
    });
    const outer = select.current();
    const small = one(outer, '[data-slot=select-panel]').querySelector('.relative:has([data-slot=select-control])').parentElement.parentElement;
    await drive.play(outer, [...OPEN, key('ArrowUp')]);
    assert.deepEqual(active(outer), ['es'], "the last of its own (Blade: the panel's select's last)");
    await drive.play(outer, [{ click: SELECT_ACTION }, SETTLED]);
    await drive.play(small, [...OPEN, ...pick(2), SETTLED]);
    assert.deepEqual(heard, ['y']);
    assert.ok(shown(outer), 'the outer one still open');
    assert.equal(label(outer), 'Select');
    assert.equal(label(small), 'Y');
}

async function optionAttributes(drive) {
    const clicked = [];
    const select = await drive.mount({ options: [['a', 'A', { class: 'font-bold', 'data-test': 'a', title: 'First', onClick: () => clicked.push('a') }]] });
    const root = select.current();
    const [option] = options(root);
    assert.deepEqual([option.classList.contains('font-bold'), option.dataset.test, option.title], [true, 'a', 'First'], 'they reach the option (Blade drops them)');
    await drive.play(root, [...OPEN, ...pick(1), SETTLED]);
    assert.deepEqual(clicked, ['a']);
    assert.equal(label(root), 'A');
}

async function inPlace(drive) {
    const { make, kit, h } = drive;
    const at = (config, props = {}) => drive.provide(config, make(kit.Select, props, { default: [make(kit.SelectOption, { value: 'a', label: 'A' })] }));
    const button = async (element) => {
        const select = await drive.mount({}, { element });
        const found = select.host.querySelector(SELECT_CONTROL) ?? document.querySelector(SELECT_CONTROL);
        const look = [found.className, found.ownerDocument.querySelector('[data-slot=option]').className];
        await select.unmount();
        return look;
    };
    const plain = await button(() => at({}));
    const large = await button(() => at({}, { size: 'xl' }));
    assert.notDeepEqual(plain, large);
    assert.deepEqual(await button(() => at({ config: { components: { select: { size: 'xl' } } } })), large, "the config's size (Blade never reads it)");
    const modal = await button(() => h('div', null, make(kit.Modal, { open: true, inline: true, size: 'xl' }, { default: [at({})] })));
    assert.deepEqual(modal, plain, "a modal's size is the modal's (Blade: the select's too)");
}

async function searchHeard(drive) {
    const { make, kit, h } = drive;
    const heard = [];
    const select = await drive.mount({}, {
        element: () => h('form', { onInput: (event) => heard.push(event.type), onChange: (event) => heard.push(event.type) }, make(kit.Select, { searchable: true, name: 'c' }, { default: COUNTRIES.map(([value, text]) => make(kit.SelectOption, { value, label: text })) })),
    });
    const root = select.current().firstElementChild;
    await drive.play(root, [...OPEN, { type: 'fr', on: SELECT_SEARCH }, SETTLED]);
    assert.deepEqual(heard, [], 'the search is not an input of the form around it');
    assert.deepEqual(visible(root), ['fr']);
}

async function actionDisabled(drive) {
    const { make, kit } = drive;
    const pressed = [];
    const select = await drive.mount({}, { element: () => make(kit.Select, {}, { action: [make(kit.SelectAction, { disabled: true, label: 'Add' }), make(kit.SelectAction, { label: 'More', onClick: () => pressed.push('more') })] }) });
    const [add, more] = select.current().querySelectorAll(SELECT_ACTION);
    assert.deepEqual([add.disabled, more.disabled], [true, false], "its own `disabled` kept (Blade's binding takes it off)");
    await drive.play(select.current(), [{ click: `${SELECT_ACTION}[title=More]` }]);
    assert.deepEqual(pressed, ['more']);
}

async function width(drive, window) {
    const select = await drive.mount({ options: COUNTRIES, placeholder: 'Pick', style: { maxWidth: '320px' } });
    const root = select.current();
    assert.equal(root.style.getPropertyValue('--select-popup-w'), '100%');
    assert.equal(root.style.maxWidth, '320px', "the app's style kept");
    const box = root.querySelector('.relative');
    Object.defineProperty(box, 'offsetWidth', { value: 240, configurable: true });
    await drive.play(root, OPEN);
    assert.equal(root.style.getPropertyValue('--select-popup-w'), '240px', 'as wide as the control');
    Object.defineProperty(box, 'offsetWidth', { value: 200, configurable: true });
    await drive.play(root, [{ resizeWindow: true }]);
    assert.equal(root.style.getPropertyValue('--select-popup-w'), '200px', 'and as it is resized');
}

async function french(drive) {
    const { make, kit } = drive;
    const select = await drive.mount({}, {
        element: () =>
            drive.provide({ locale: 'fr', messages: fr }, make(kit.Select, { searchable: true, multiple: true }, { default: [make(kit.SelectOption, { value: 'a', label: 'A' })], panels: [make(kit.SelectPanel, { name: 'p' })] })),
    });
    const root = select.host.querySelector('[data-slot=trigger]').closest('.relative.\\[--popup-round\\:var\\(--radius-box\\)\\]') ?? select.host.firstElementChild;
    assert.equal(one(root, '.nk-select-value > .sr-only').textContent, 'Sélectionner');
    assert.equal(one(root, SELECT_SEARCH).placeholder, 'Search...', "the view's own English word");
    assert.equal(one(root, '[data-slot=select-list] button.right-3').getAttribute('aria-label'), 'Effacer la recherche');
    assert.equal(one(root, '[data-slot=select-panel-back]').title, 'Retour');
    await drive.play(root, [...OPEN, { type: 'zz', on: SELECT_SEARCH }, SETTLED]);
    assert.equal(one(root, '[data-slot=select-list] [data-slot=text]').textContent, 'aucun résultat trouvé');
}

/** The list and its panels change places within a frame: the popup is never empty between them. */
async function swaps(drive) {
    const { make, kit } = drive;
    const select = await drive.mount({}, {
        element: () => make(kit.Select, {}, {
            default: COUNTRIES.map(([value, text]) => make(kit.SelectOption, { value, label: text })),
            action: [make(kit.SelectAction, { panel: 'add', label: 'Add' })],
            panels: [make(kit.SelectPanel, { name: 'add', heading: 'Add' }, { default: 'Here' })],
        }),
    });
    const root = select.current();
    const both = () => ['[data-slot=select-list]', '[data-slot=select-panel]'].map((part) => one(root, part).style.display !== 'none');
    await drive.play(root, OPEN);
    assert.deepEqual(both(), [true, false]);
    for (const [step, then] of [[{ click: SELECT_ACTION }, [false, true]], [{ click: '[data-slot=select-panel-back]' }, [true, false]]]) {
        await drive.play(root, [step]);
        assert.ok(both().includes(true), 'what goes stays until the other shows');
        await drive.play(root, [SETTLED]);
        assert.deepEqual(both(), then);
    }
}

/** Every class it writes has a rule in the compiled sheet (@neura-kit/theme). */
async function classes(drive) {
    const { make, kit, h } = drive;
    const list = () => COUNTRIES.map(([value, text]) => make(kit.SelectOption, { value, label: text, suffix: '1' }, { suffix: [make(kit.SelectOptionAction, { panel: 'add', label: 'Edit' })] }));
    const select = await drive.mount({}, {
        element: () => h('div', null, ...[
            ...['xs', 'sm', 'md', 'lg', 'xl'].map((size) => ({ size })), { invalid: true, clearable: true }, { disabled: true }, { searchable: true, clearable: true }, { multiple: true, defaultValue: ['us', 'uk', 'fr', 'de'], clearable: true },
        ].map((props, key) => make(kit.Select, { key, ...props }, { default: list(), action: [make(kit.SelectAction, { panel: 'add', label: 'Add' })], panels: [make(kit.SelectPanel, { name: 'add', heading: 'Add' }), make(kit.SelectPanel, { name: 'bare' })] }))),
    });
    for (const root of select.current().children) await drive.play(root, [{ click: SELECT_CONTROL }, { wait: 60 }, { mouseenter: selectOption(2) }]);
    const { written, missing } = classesOnPage();
    assert.ok(written.size > 100, `${written.size} classes seen`);
    assert.deepEqual(missing.filter((name) => !NO_RULE.has(name)), []);
}

/** Written by the Blade views too, with no rule in the kit's sheet. */
const NO_RULE = new Set(['nk-multi-more']);

async function unmounts(drive, window) {
    const count = new Map();
    const spied = [];
    for (const target of [window, window.document]) {
        for (const [name, by] of [['addEventListener', 1], ['removeEventListener', -1]]) {
            const was = target[name];
            spied.push([target, name, was]);
            target[name] = function (type, ...rest) {
                if (['click', 'resize'].includes(type)) count.set(type, (count.get(type) ?? 0) + by);
                return was.call(this, type, ...rest);
            };
        }
    }
    const heard = [];
    const select = await drive.mount({ options: COUNTRIES, multiple: true, searchable: true, onChange: (value) => heard.push(value) });
    const root = select.current();
    await drive.play(root, [...OPEN, ...pick(2), { mouseenter: selectOption(3) }]);
    await select.unmount();
    await drive.pause(300);
    for (const [target, name, was] of spied) target[name] = was;
    for (const [type, left] of count) assert.equal(left, 0, `${type}: every listener taken off`);
    assert.deepEqual(heard, [['uk']]);
    window.document.body.click();
    window.NEURA_KIT_MOTION.finish('all');
    await drive.pause(20);
}

export const SELECT_CHECKS = [
    ['a pick told once, as its option was given', tells],
    ['an option with an empty value', empties],
    ['several: each change told', tellsSeveral],
    ["the app's value followed", follows],
    ['the same choices in a new list move nothing', sameList],
    ['options that come, go and are renamed', newOptions],
    ['a placeholder, a lock, several choices, more chips', newProps],
    ['several: the search kept by a pick', searchKept],
    ['several: the pointer leaves the option it clicked', leftOption],
    ['the chosen option and the highlight scrolled into view', scrolled],
    ['a press on its icons', icons],
    ['a disabled one keeps its value', lockedTrash],
    ['Escape kept from what is around', escapes],
    ['ids of its own', ids],
    ['a select in a panel', nested],
    ["an option's attributes", optionAttributes],
    ["the config's size, in a modal", inPlace],
    ['its search kept from the form', searchHeard],
    ["an action's own disabled", actionDisabled],
    ['as wide as its control', width],
    ['French', french],
    ['the list and a panel change places', swaps],
    ['every class has a rule', classes],
    ['taken away', unmounts],
];
