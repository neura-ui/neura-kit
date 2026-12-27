import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
<button data-open="notes" id="to-notes">Notes</button><button data-open="help" id="to-help">Help</button>
<div class="floating-window" id="notes" data-width="400" data-placement="top-left">
    <div class="floating-window-header">Notes</div>
    <div class="floating-window-body"><input id="line"></div>
    <div class="floating-window-footer"><button data-close id="done">Done</button></div>
</div>
<div class="floating-window" id="help" title="Help"><p id="lines">Lines</p></div>
<main id="under"><button data-open="filters" id="to-filters">Filters</button></main>
<div class="sideover" id="filters" data-mode="over" data-width="300px"><div class="sideover-header">Filters</div><div class="sideover-body"><input id="city"></div></div>
<div class="sideover" id="basket" data-width="300px"><div class="sideover-header">Basket</div></div>
<div class="modal" id="rename"><div class="modal-header"><h2>Rename</h2></div><div class="modal-body"><input id="new-name"></div></div>
<div class="dialog" id="welcome" aria-label="Welcome"><p>Hello</p></div>
<div class="modal" id="told" data-on-open="told" data-on-close="told"><p>Told</p></div>
<div class="modal" id="invite">
    <div class="modal-body"><input id="mail"><p><input class="date-picker" id="until" name="until"></p></div>
    <div class="modal-footer"><button data-close id="cancel">Cancel</button></div>
</div>
<div class="kanban" id="board">
    <script type="application/json">[{ "title": "To do", "cards": [{ "id": 1, "title": "Write", "icon": "flag" }] }, { "title": "Done", "cards": [] }]</script>
</div>
<div class="kanban-colorful" id="lanes" data-max-height="320" data-on-card-move="moved">
    <div class="kanban-column" title="To do" data-color="#0ea5e9" data-limit="1">
        <div class="kanban-card" id="plan" title="Plan" data-badge="High" data-meta='["Design", "Web"]' data-assignees='["Ada Lovelace", "Sam Lee"]' data-due-date="2 Jan" data-overdue="true">Every page.</div>
        <div class="kanban-card">Write</div>
    </div>
    <div class="kanban-column" title="Done"></div>
</div>
<div class="event-calendar" id="planner" data-editable data-details data-default-date="2026-05-13" data-on-event-move="rescheduled">
    <script type="application/json">[{ "id": 1, "title": "Standup", "start": "2026-05-13 09:00", "end": "2026-05-13 09:30", "room": 4 }]</script>
</div>
<ul class="tree" id="files"><li>src<ul><li>index.js</li></ul></li><li>readme.md</li></ul>
<div class="checkbox-group" id="days" name="days" data-value="1,3"><label class="checkbox-item" data-value="1">Mon</label><label class="checkbox-item" data-value="2">Tue</label><label class="checkbox-item" data-value="3">Wed</label></div>
<input class="tags-input" id="labels" name="labels" value="new, sale">
<span class="spinner-dots mt-2" id="waits" role="status"></span>
<input class="switch-icons" type="checkbox" id="sound" name="sound" data-label="Sound" data-icon-on="check" data-icon-off="x-mark" checked>
<input class="otp" type="password" id="pin" name="pin" maxlength="4">
<div class="signature-pad" id="signed" data-name="signed"></div>
<div class="map" id="far" data-country="FR" data-land="false" data-lakes="false" data-cities="false" data-territories="apart" data-on-map-territories="far"></div>
<div class="map" id="near" data-country="FR" data-land="false" data-lakes="false" data-cities="false" data-territories></div>
<div class="map" id="picked" data-country="DE" data-land="false" data-lakes="false" data-cities="false" data-territories='[{ "name": "Rügen", "box": [13, 54.2, 13.8, 54.7] }]'></div>
<div class="map" id="none" data-country="FR" data-land="false" data-lakes="false" data-cities="false" data-territories="false"></div>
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
    window.told = () => events.push(['told']);
    window.moved = ({ fromColumn, toColumn }) => events.push(['moved', fromColumn, toColumn]);
    window.far = ({ near }) => events.push(['far', near]);
    window.rescheduled = ({ start }) => events.push(['rescheduled', start]);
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
    assert.deepEqual([$('agent').localName, $('agent').value], ['button', '007'], 'its id is on its button, which a label reaches and which holds the value');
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

test('a map brings the far territories of its country near, as its attribute and its button say', async () => {
    const buttons = (id) => [...$(id).querySelectorAll('.nk-map-control')];
    const pressed = (id) => buttons(id)[2]?.getAttribute('aria-pressed');

    assert.deepEqual(['far', 'near', 'picked', 'none'].map(pressed), ['false', 'true', 'true', undefined]);
    // Heard once, on the page as on the element; and by the function its attribute names.
    const heard = [];
    for (const at of [document, $('far')]) at.addEventListener('map-territories', (event) => heard.push([at === document, event.detail.near]));
    await press(buttons('far')[2]);
    assert.deepEqual(heard, [[false, true], [true, true]]);
    assert.equal(pressed('far'), 'true');
    NeuraKit.get('far').methods.toggleTerritories(false);
    await new Promise((resolve) => setTimeout(resolve, 30));
    assert.equal(pressed('far'), 'false');
    assert.deepEqual(events.splice(0), [['far', true], ['far', false]]);
    NeuraKit.get('none').set({ territories: true });
    await until(() => pressed('none') === 'true');
});

test('what a component sends of itself is not sent twice', () => {
    const source = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
    const registry = source('src/components/registry.ts');
    for (const name of ['map', 'network-map']) {
        const emits = [...source(`../vue/src/${name}.ts`).matchAll(/^ {8}'((?:map|network)-[a-z-]+)': \(_detail/gm)].map(([, event]) => event);
        const entry = registry.slice(registry.indexOf(`vue/src/${name}')`));
        assert.ok(emits.length > 1);
        assert.deepEqual([.../sends: \[([^\]]+)\]/.exec(entry)[1].matchAll(/'([^']+)'/g)].map(([, event]) => event), emits, name);
    }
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

test('a menu is used with the keyboard: one stop, the arrows go in, and Escape gives the focus back', async () => {
    const button = $('opens');
    const around = button.parentElement;
    const key = async (el, name) => {
        el.dispatchEvent(new window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
        await new Promise((resolve) => setTimeout(resolve, 80));
    };
    assert.deepEqual([around.getAttribute('tabindex'), around.getAttribute('role')], [null, null], 'nothing around the button to stop at');
    assert.equal(button.getAttribute('aria-haspopup'), 'menu');
    if (button.getAttribute('aria-expanded') === 'true') await key(button, 'Escape');
    assert.equal(button.getAttribute('aria-expanded'), 'false');
    button.focus();
    await key(button, 'ArrowDown');
    assert.equal(button.getAttribute('aria-expanded'), 'true');
    assert.equal(document.activeElement.id, 'edit');
    assert.equal($('edit').getAttribute('role'), 'menuitem');
    await key($('edit'), 'Escape');
    assert.equal(button.getAttribute('aria-expanded'), 'false');
    assert.equal(document.activeElement.id, 'opens');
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

/** The dialog in front, and its name for a screen reader. */
const dialogs = () => [...document.querySelectorAll('[role="dialog"]')].filter((el) => !el.closest('[inert]') && el.style.display !== 'none');
const nameOf = (el) => (el?.hasAttribute('aria-labelledby') ? document.getElementById(el.getAttribute('aria-labelledby'))?.textContent.trim() : el?.getAttribute('aria-label')) ?? null;

test('a modal is named by its header, a dialog by its aria-label', async () => {
    for (const [id, name] of [['rename', 'Rename'], ['welcome', 'Welcome']]) {
        NeuraKit.get(id).open();
        await until(() => nameOf(dialogs().at(-1)) === name);
        NeuraKit.get(id).close();
        await until(() => !dialogs().some((el) => nameOf(el) === name));
    }
});

test('a sideover pushes the page, or opens over it with data-mode="over"', async () => {
    const moved = () => ['marginLeft', 'marginRight'].map((side) => $('under').style[side]).filter((px) => px && px !== '0px');
    const open = async (id, name) => {
        NeuraKit.get(id).open();
        await until(() => dialogs().some((el) => nameOf(el) === name));
        await new Promise((resolve) => setTimeout(resolve, 60));
    };
    await open('filters', 'Filters');
    assert.deepEqual(moved(), [], 'the page stays');
    NeuraKit.get('filters').close();
    await until(() => !dialogs().length);
    await open('basket', 'Basket');
    assert.deepEqual(moved(), ['300px'], 'the page moves by its width');
    NeuraKit.get('basket').close();
    await until(() => !dialogs().length && !moved().length);
});

test('two sideovers closed in the order they were opened leave the page free', async () => {
    const held = () => document.documentElement.style.overflow;
    for (const order of [['filters', 'basket'], ['basket', 'filters']]) {
        for (const id of ['filters', 'basket']) NeuraKit.get(id).open();
        await until(() => dialogs().length === 2);
        assert.equal(held(), 'hidden');
        NeuraKit.get(order[0]).close();
        await until(() => dialogs().length === 1);
        assert.equal(held(), 'hidden');
        NeuraKit.get(order[1]).close();
        await until(() => !dialogs().length && !held());
        await until(() => !['marginLeft', 'marginRight'].some((side) => parseFloat($('under').style[side])));
    }
});

test('the functions named in data-on-open and data-on-close are called, once each', async () => {
    events.splice(0);
    NeuraKit.get('told').open();
    await until(() => NeuraKit.get('told').isOpen);
    assert.deepEqual(events.splice(0), [['told']]);
    NeuraKit.get('told').close();
    await until(() => !NeuraKit.get('told').isOpen);
    assert.deepEqual(events.splice(0), [['told']]);
});

test('a button opens a floating window; pressed again it brings it to the front, and one inside closes it', async () => {
    await press($('to-notes'));
    await until(() => $('line') && document.querySelector('.nk-window').style.left);
    const [notes, front] = [document.getElementById('notes'), () => document.querySelector('.nk-window[data-front]').getAttribute('aria-label')];
    assert.ok(notes.matches('body > .nk-window'));
    assert.deepEqual([notes.style.top, front()], ['16px', 'Notes']);
    $('line').value = 'typed';
    await press($('to-help'));
    await until(() => $('lines') && front() === 'Help');
    await press($('to-notes'));
    await until(() => front() === 'Notes');
    assert.equal(document.querySelectorAll('.nk-window').length, 2);
    await press($('done'));
    assert.deepEqual([NeuraKit.get('notes').isOpen, NeuraKit.get('help').isOpen], [false, true]);
    NeuraKit.get('help').close();
    NeuraKit.get('notes').open();
    await until(() => $('line'));
    assert.equal($('line').value, 'typed');
    NeuraKit.get('notes').close();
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

test('data is JSON or plain markup, and is JSON again', async () => {
    assert.match($('board').textContent, /Write/);
    assert.equal(JSON.parse(JSON.stringify(NeuraKit.get('board').value))[0].cards[0].icon, 'flag');

    // Written as elements: what a card says in its attributes, its words as its description.
    const lanes = $('lanes');
    const board = lanes.matches('.nk-kanban') ? lanes : lanes.querySelector('.nk-kanban');
    assert.ok(board, lanes.outerHTML.slice(0, 300));
    assert.equal(board.style.getPropertyValue('--kb-max'), '320px');
    assert.equal(lanes.querySelector('.nk-kanban-col').style.getPropertyValue('--kb-tone'), '#0ea5e9');
    assert.deepEqual([...lanes.querySelectorAll('.nk-kanban-count')].map((el) => [el.textContent, el.dataset.over]), [['2/1', 'true'], ['0', undefined]]);
    const [plan, write] = lanes.querySelectorAll('[data-kb-card]');
    assert.deepEqual([...plan.querySelectorAll('.nk-kanban-person-name, .nk-kanban-badge, .nk-kanban-chip, .nk-kanban-body')].map((el) => el.textContent), ['Ada Lovelace', 'Sam Lee', 'High', 'Design', 'Web', 'Every page.']);
    assert.equal(plan.querySelector('.nk-kanban-due').dataset.late, 'true');
    assert.equal(write.querySelector('.nk-kanban-card-title').textContent, 'Write');
    write.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', altKey: true, bubbles: true, cancelable: true }));
    await new Promise((resolve) => setTimeout(resolve, 60));
    assert.match(lanes.querySelectorAll('.nk-kanban-col')[1].textContent, /Write/);
    assert.deepEqual(events.filter(([name]) => name === 'moved'), [['moved', 0, 1]]);
    assert.match($('files').textContent, /readme\.md/);
});

test('a calendar is worked with: its events move, open, and the page is told once', async () => {
    const at = () => $('planner').querySelector('.nk-ec-bar');
    const told = [];
    $('planner').addEventListener('event-move', (event) => told.push(event.detail));
    $('planner').addEventListener('event-edit', (event) => told.push(event.detail.event.title));
    assert.equal(at().querySelectorAll('.nk-ec-grip').length, 2);
    at().dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', altKey: true, bubbles: true, cancelable: true }));
    await until(() => told.length);
    assert.deepEqual([told.length, told[0].start, told[0].event.room, told[0].previous.start], [1, '2026-05-14 09:00', 4, '2026-05-13 09:00']);
    assert.deepEqual(events.filter(([name]) => name === 'rescheduled'), [['rescheduled', '2026-05-14 09:00']]);
    await until(() => at().style.getPropertyValue('--at') === '4');
    told.pop().revert();
    await until(() => at().style.getPropertyValue('--at') === '3');
    await press(at());
    await until(() => $('planner').querySelector('.nk-ec-card'));
    await press([...$('planner').querySelectorAll('.nk-ec-card button')].find((button) => button.textContent.trim() === 'Edit'));
    assert.deepEqual(told, ['Standup']);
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

test('a page that empties an element takes away what is in it, without an error', async () => {
    const room = document.createElement('div');
    room.innerHTML = '<div class="layout" id="shell" data-variant="with-sidebar-only"><div class="sidebar">Menu</div><div class="layout-main">Page</div></div>'
        + '<input class="rating" id="gone" value="1"><div class="floating-window" id="closed">Shut</div>';
    document.body.append(room);
    await until(() => NeuraKit.get('gone') && NeuraKit.get('shell') && /Page/.test(room.textContent) && !room.querySelector('.layout-main'));
    const before = errors.length;
    room.innerHTML = '<input class="rating" id="next" value="4">';
    await until(() => NeuraKit.get('next') && !NeuraKit.get('gone'));
    assert.equal(NeuraKit.get('shell'), null);
    assert.deepEqual(errors.slice(before), []);
    room.remove();
});
