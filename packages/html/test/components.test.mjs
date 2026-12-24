import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { errors, page, until } from './support.mjs';

/** The components a page asks for by their classes, drawn by the built modules. */

const HTML = `
<form id="form">
    <input class="date-picker" id="start" name="start" value="2026-12-24" min="2026-12-01" onclick="heard('click')">
    <input class="date-picker date-picker-range" id="stay" name="stay" value="2026-12-24/2026-12-28">
    <select class="select select-searchable" id="agent" name="agent"><option value="">Choose</option><option value="007" selected>Bond</option><option value="8">Eight</option></select>
    <input class="slider slider-lg" type="range" id="volume" name="volume" min="0" max="100" value="40" data-on-change="heard">
</form>
<div class="tabs tabs-pills mt-4" id="tabs">
    <div class="tab" title="Account">Name <button class="btn-primary" id="inside">Save</button></div>
    <div class="tab" title="Password"><div><input class="rating" id="stars" name="stars" value="3"></div></div>
</div>
<div class="dropdown" id="menu">
    <button type="button" class="btn-outline" id="opens">Options</button>
    <a class="dropdown-item" id="edit" href="#edit"><i class="icon-pencil"></i> Edit</a>
</div>
<button data-open="invite" id="invites">Invite</button>
<div class="modal" id="invite">
    <div class="modal-body"><input id="mail"><p><input class="date-picker" id="until" name="until"></p></div>
    <div class="modal-footer"><button data-close id="cancel">Cancel</button></div>
</div>
<div class="kanban" id="board">
    <script type="application/json">[{ "title": "To do", "cards": [{ "id": 1, "title": "Write", "icon": "flag" }] }, { "title": "Done", "cards": [] }]</script>
</div>
<ul class="tree" id="files"><li>src<ul><li>index.js</li></ul></li><li>readme.md</li></ul>
<div class="checkbox-group" id="days" name="days" data-value="1,3"><label class="checkbox-item" data-value="1">Mon</label><label class="checkbox-item" data-value="2">Tue</label><label class="checkbox-item" data-value="3">Wed</label></div>
<input class="tags-input" id="labels" name="labels" value="new, sale">
<span class="spinner-dots mt-2" id="waits" role="status"></span>
<input class="switch-icons" type="checkbox" id="sound" name="sound" data-label="Sound" data-icon-on="check" data-icon-off="x-mark" checked>
<input class="otp" type="password" id="pin" name="pin" maxlength="4">
<div class="signature-pad" id="signed" data-name="signed"></div>
<div class="toast-top-left" data-max-toasts="2"></div>
<div class="toast" id="theirs">A toast of the page</div>
<div class="calendar" data-neura="off" id="mine">Mine</div>
<div class="popover-overlay" id="alone">Alone</div>
<div class="tabs" x-data="{}" id="blade">Blade</div>`;

const $ = (id) => document.getElementById(id);
const events = [];
let env;

before(async () => {
    env = page();
    document.body.innerHTML = HTML;
    window.heard = (value) => events.push(['heard', value]);
    // Before the script, on the elements as they are written.
    for (const id of ['start', 'agent', 'volume', 'invite', 'tabs']) for (const type of ['change', 'open', 'close']) $(id).addEventListener(type, (event) => events.push([id, type, event.detail]));
    $('edit').addEventListener('click', (event) => (event.preventDefault(), events.push(['edit'])));
    $('inside').addEventListener('click', () => events.push(['inside']));
    window.kept = $('inside');
    window.written = $('start');
    window.NeuraKitHTML = await import(new URL('../dist/neura-kit.js', import.meta.url));
    await window.NeuraKit.ready;
});

after(() => env.close());

const press = async (element) => {
    element.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
    await new Promise((resolve) => setTimeout(resolve, 30));
};
const fields = () => Object.fromEntries([...document.querySelectorAll('#form input[name], #form select[name]')].map(({ name, value }) => [name, value]));

test('a class is a component, with its options from the classes and attributes', () => {
    assert.ok($('start').querySelector('[data-date="2026-12-24"]') ?? document.querySelector('[data-date="2026-12-24"]'));
    assert.equal(NeuraKit.get('start').value, '2026-12-24');
    assert.deepEqual(NeuraKit.get('stay').value, { start: '2026-12-24', end: '2026-12-28' });
    assert.equal(NeuraKit.get('agent').value, '007', 'as it is written, not a number');
    assert.equal(NeuraKit.get('volume').value, 40);
    assert.ok($('tabs').classList.contains('mt-4'), 'a class that is not an option stays');
    assert.ok(!$('tabs').classList.contains('tabs'));
});

test('the choices of a group are ticked by their values', () => {
    const boxes = [...$('days').querySelectorAll('input[type="checkbox"]')];

    assert.deepEqual(boxes.map(({ value, checked }) => [value, checked]), [['1', true], ['2', false], ['3', true]]);
    assert.deepEqual(NeuraKit.get('days').value, ['1', '3']);
});

test('tags have a field for each, and follow what a script gives them', async () => {
    const drawn = () => new Promise((resolve) => setTimeout(resolve));
    const sent = () => [...document.querySelectorAll('input[name="labels[]"]')].map(({ value }) => value);

    assert.deepEqual(sent(), ['new', 'sale']);
    assert.deepEqual([...document.querySelectorAll('.flex-wrap > div > span')].map((span) => span.textContent).filter((text) => /new|sale/.test(text)), ['new', 'sale'], 'as many as it draws');
    NeuraKit.get('labels').value = ['sale'];
    await drawn();
    assert.deepEqual(sent(), ['sale']);
    NeuraKit.get('labels').value = [];
    await drawn();
    assert.deepEqual(sent(), []);
});

test('the spinners and the switch CSS cannot draw', () => {
    assert.equal($('waits').querySelectorAll('span').length, 3);
    assert.ok($('waits').classList.contains('mt-2'));
    assert.equal(document.querySelector('input[name="sound"]').value, '1');
    assert.equal(NeuraKit.get('sound').value, true);
});

test('a code written as a password is hidden', () => {
    assert.deepEqual([...$('pin').querySelectorAll('[data-slot="otp-input"]')].map(({ type }) => type), Array(4).fill('password'));
});

test('an empty toast element places the toasts, one with a text is left alone', () => {
    const region = document.querySelector('.nk-toast');

    assert.equal(document.querySelectorAll('.nk-toast').length, 1);
    assert.equal(region.dataset.position, 'top-left');
    assert.equal(region.dataset.edge, 'top');
    assert.match(region.getAttribute('x-data'), /"maxToasts":2/);
    assert.equal(document.querySelector('.toast-top-left'), null);
    assert.equal($('theirs').textContent, 'A toast of the page');
});

test('forms send the values', () => {
    const sent = fields();

    assert.equal(sent.start, '2026-12-24');
    assert.equal(sent.agent, '007');
    assert.equal(sent.volume, '40');
});

test('ids are unique, whatever the components make', () => {
    assert.ok($('signed')?.querySelector('canvas, svg'), 'the id written is on the component');
    const ids = [...document.querySelectorAll('[id]')].map(({ id }) => id);

    assert.deepEqual(ids.filter((id, index) => ids.indexOf(id) !== index), []);
});

test("the author's elements are the same ones, with their listeners", async () => {
    assert.equal($('inside'), window.kept);
    await press($('inside'));
    assert.deepEqual(events.splice(0), [['inside']]);
});

test('tabs come from their panels, and a component deep in one is drawn', async () => {
    const [, second] = $('tabs').querySelectorAll('[role="tab"]');
    assert.equal(second.textContent.trim(), 'Password');
    await press(second);
    assert.equal(second.getAttribute('aria-selected'), 'true');
    assert.equal(NeuraKit.get('stars').value, 3);
    assert.deepEqual(events.splice(0), [['tabs', 'change', 'tab-2']]);
});

test('a menu item keeps its icon, its link and its listener, called once', async () => {
    await press($('opens'));
    const item = $('edit');
    assert.equal(item.localName, 'a');
    assert.equal(item.getAttribute('href'), '#edit');
    await press(item);
    assert.deepEqual(events.splice(0), [['edit']]);
    assert.equal(window.location.hash, '', 'preventDefault() on the element written stops the link');
});

test('an inline handler is on the element drawn, and no longer on the one written: it runs once', () => {
    assert.ok($('start').getAttribute('onclick'));
    assert.equal(window.written.getAttribute('onclick'), null);
});

test('a button opens a modal, one inside closes it, and what was typed stays', async () => {
    assert.equal($('mail'), null);
    NeuraKit.get('until').value = '2027-01-15';
    await press($('invites'));
    await until(() => $('mail'));
    $('mail').value = 'ada@example.com';
    assert.equal(document.querySelector('input[name="until"]').value, '2027-01-15', 'set before it was drawn');
    assert.equal(NeuraKit.get('invite').isOpen, true);
    await press($('cancel'));
    assert.equal(NeuraKit.get('invite').isOpen, false);
    assert.deepEqual(events.splice(0).map(([id, type]) => [id, type]), [['invite', 'open'], ['invite', 'close']]);
    NeuraKit.get('invite').open();
    await until(() => $('mail'));
    assert.equal($('mail').value, 'ada@example.com');
    NeuraKit.get('#invite').close();
    events.length = 0;
});

test('a script sets and reads the value, and hears the changes', async () => {
    $('start').value = '2026-12-30';
    await new Promise((resolve) => setTimeout(resolve, 30));
    assert.equal(fields().start, '2026-12-30');
    assert.deepEqual(events.splice(0), [], 'setting a value is not a change of the visitor');
    NeuraKit.get('agent').set({ disabled: true });
    await until(() => document.querySelector('#agent [disabled], #agent[disabled], #agent [aria-disabled="true"]'));
});

test('data is JSON or plain markup, and is JSON again', () => {
    assert.match($('board').textContent, /Write/);
    assert.equal(JSON.parse(JSON.stringify(NeuraKit.get('board').value))[0].cards[0].icon, 'flag');
    assert.match($('files').textContent, /readme\.md/);
});

test('what is not ours stays as it is', () => {
    assert.equal($('mine').className, 'calendar');
    assert.equal($('blade').className, 'tabs');
});

test('one that cannot be drawn says so and stays, and the others are drawn', () => {
    assert.equal($('alone').textContent, 'Alone');
    assert.equal(errors.filter((error) => error.includes('class="popover-overlay"')).length, 1, 'said once');
});

test('an element added later is drawn, and one taken away is let go', async () => {
    const card = document.createElement('div');
    card.innerHTML = '<p><input class="rating" id="late" value="2"></p>';
    document.body.append(card);
    await until(() => NeuraKit.get('late'));
    assert.equal(NeuraKit.get('late').value, 2);
    card.remove();
    await until(() => !NeuraKit.get('late'));
});
