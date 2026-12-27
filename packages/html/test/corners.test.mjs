import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { errors, page, until } from './support.mjs';

/** The float buttons, the resizable sidebar, the spreadsheet and the deck, by their classes alone. */

const HTML = `
<div class="layout" id="shell" data-collapsable><div class="sidebar" data-resizable data-width="280" data-min-width="220" data-max-width="400">Menu</div><div class="layout-main">Page</div></div>
<button class="float-button float-button-danger float-button-bottom-left" id="inbox" data-icon="inbox" data-label="Inbox" data-badge="3" data-contained onclick="void 0"></button>
<a class="float-button" id="files" href="/files" data-icon="folder">Files</a>
<div class="float-button-menu" id="create" data-label="Create" data-direction="up">
    <script type="application/json">[{ "label": "Document", "icon": "pencil" }, { "label": "Folder", "href": "#folder" }]</script>
    <button class="float-button-item" id="import" data-icon="inbox">Import</button>
</div>
<div class="float-button-group" id="tools" data-label="Tools" data-position="top-right">
    <button class="float-button-back-to-top" id="up" data-after="200" data-progress></button>
    <button class="float-button" id="chat" data-icon="inbox" data-label="Chat"></button>
</div>
<form id="form">
    <div class="sheets mt-4" id="budget" name="budget" title="Budget" data-debounce="20" data-on-title-change="heard">
        <script type="application/json">{ "data": [["Desk", 240], ["Lamp", 60]] }</script>
    </div>
    <div class="slides" id="deck" name="deck" title="Launch" data-debounce="20" data-strip="false" readonly>
        <script type="application/json">[{ "title": "Launch", "subtitle": "May" }]</script>
    </div>
</form>`;

const $ = (id) => document.getElementById(id);
const events = [];
let env;

before(async () => {
    env = page({ lang: 'fr' });
    document.body.innerHTML = HTML;
    window.heard = (value) => events.push(value);
    // On the elements as they are written.
    for (const id of ['inbox', 'import']) $(id).addEventListener('click', () => events.push(id));
    window.NeuraKitHTML = await import(new URL('../dist/neura-kit.js', import.meta.url));
    await window.NeuraKit.ready;
    await until(() => document.querySelector('.nk-sheets-stage') && document.querySelector('.nk-slides-body'));
});
after(() => env.close());

const wait = (ms = 30) => new Promise((resolve) => setTimeout(resolve, ms));
const press = async (element) => {
    element.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
    await wait();
};

test('a float button has its place, its look and what it does from the element', async () => {
    const inbox = $('inbox').closest('[data-slot="float-button"]');
    assert.deepEqual([inbox.dataset.position, 'contained' in inbox.dataset], ['bottom-left', true]);
    const button = inbox.querySelector('button');
    assert.equal(button.getAttribute('aria-label'), 'Inbox, 3');
    // Without the style sheet of the icons, its drawing is the class itself.
    assert.ok(button.querySelector('svg, i.icon-inbox'));
    assert.equal(button.getAttribute('onclick'), 'void 0');
    await press(button);
    assert.deepEqual(events.splice(0), ['inbox']);
    const files = $('files').closest('[data-slot="float-button"]').querySelector('a');
    assert.deepEqual([files.getAttribute('href'), files.textContent.trim()], ['/files', 'Files']);
});

test('its menu has the actions written as data and as elements', async () => {
    const menu = $('create');
    const trigger = menu.querySelector('[aria-haspopup="menu"]');
    const names = () => [...menu.querySelectorAll('[role="menuitem"]')].map((one) => one.textContent.trim());
    assert.deepEqual(names(), ['Document', 'Folder', 'Import']);
    const heard = [];
    for (const type of ['open', 'close', 'select']) menu.addEventListener(type, (event) => heard.push([type, event.detail?.label]));
    await press(trigger);
    assert.ok(menu.hasAttribute('data-open'));
    await press(menu.querySelector('[role="menuitem"]'));
    assert.deepEqual(heard.map(([type]) => type).sort(), ['close', 'open', 'select']);
    assert.equal(heard.find(([type]) => type === 'select')[1], 'Document');
    await press(trigger);
    await press($('import'));
    assert.deepEqual(events.splice(0), ['import']);
    assert.ok(!menu.hasAttribute('data-open'));
    NeuraKit.get('create').open();
    await until(() => menu.hasAttribute('data-open'));
    NeuraKit.get('create').close();
    await until(() => !menu.hasAttribute('data-open'));
});

test('a group gives its corner to its buttons; back to top is said in the page\'s language', () => {
    const tools = $('tools');
    assert.deepEqual([tools.getAttribute('role'), tools.getAttribute('aria-label'), tools.dataset.position], ['group', 'Tools', 'top-right']);
    const inside = [...tools.querySelectorAll('[data-slot="float-button"]')];
    assert.deepEqual(inside.map((one) => one.dataset.position), ['top-right', 'top-right']);
    assert.equal(inside[0].style.display, 'none');
    assert.match(inside[0].querySelector('button').getAttribute('aria-label'), /haut/);
    assert.ok(inside[0].querySelector('.nk-fab-ring'));
});

test('a resizable sidebar has its edge, its width and its limits', async () => {
    const edge = document.querySelector('.nk-sidebar-resizer');
    assert.deepEqual(['aria-valuemin', 'aria-valuemax', 'aria-valuenow'].map((name) => edge.getAttribute(name)), ['220', '400', '280']);
    const event = new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true });
    edge.dispatchEvent(event);
    await wait();
    assert.equal(document.documentElement.style.getPropertyValue('--nk-sidebar-size'), '296px');
    assert.equal(edge.getAttribute('aria-valuenow'), '296');
});

test('a spreadsheet is drawn from its data, in the page\'s language, told and sent with its form', async () => {
    const budget = $('budget');
    const text = (name) => budget.querySelector(`[data-cell="${name}"]`)?.textContent;
    assert.deepEqual([text('A1'), text('B2'), budget.classList.contains('mt-4')], ['Desk', '60', true]);
    assert.equal(budget.querySelector('.nk-doc-menu').textContent, 'Fichier');
    const heard = [];
    budget.addEventListener('change', (event) => heard.push(event.detail));
    const field = budget.querySelector('.nk-sheets-input');
    field.focus();
    field.value = 'Table';
    field.dispatchEvent(new window.Event('input', { bubbles: true }));
    field.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    await until(() => heard.length);
    assert.equal(heard.length, 1, 'once');
    assert.match(JSON.stringify(NeuraKit.get('budget').value), /Table/);
    assert.match(new window.FormData($('form')).get('budget'), /Table/);

    NeuraKit.get('budget').value = { data: [['Chair']] };
    await until(() => text('A1') === 'Chair');
    assert.match(new window.FormData($('form')).get('budget'), /Chair/);

    const name = budget.querySelector('input.nk-doc-name');
    name.focus();
    name.value = 'Costs';
    name.dispatchEvent(new window.Event('input', { bubbles: true }));
    name.blur();
    await wait();
    assert.deepEqual(events.splice(0), ['Costs']);
});

test('a deck to read, without its strip', () => {
    const deck = $('deck');
    assert.equal(deck.getAttribute('aria-label'), 'Launch');
    assert.ok(deck.hasAttribute('data-no-strip'));
    assert.match(deck.querySelector('.nk-slides-room').textContent, /Launch/);
    assert.equal(deck.querySelector('input.nk-doc-name'), null);
});

test('no error', () => assert.deepEqual(errors, []));
