import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { errors, page } from './support.mjs';

/**
 * What a page hears on the element with the id of a component that holds a value: each change
 * once, as `input` and `change` with the value, wherever the component has put that id (its own
 * element, or the field inside), and so do the elements around it. The functions it names with
 * `data-on-input` and `data-on-change` are called as often, with the value.
 */

/** Each component, what is done in it, and what it holds then. */
const typed = (words) => (root) => type(root.querySelector('textarea, input:not([type=hidden], [type=file])'), words);
const FIELDS = {
    composer: ['<div class="composer" id="composer" name="composer"></div>', typed('Hello'), 'Hello'],
    'mention-input': ['<div class="mention-input" id="mention" name="mention"><script type="application/json">[{ "id": 1, "name": "Ada" }]</script></div>', typed('Hello'), 'Hello'],
    'a password': ['<input class="input-revealable" id="secret" name="secret" type="password">', typed('hunter2'), 'hunter2'],
    'a field to clear': ['<input class="input-clearable" id="city" name="city" value="Par">', typed('Paris'), 'Paris'],
    'number-field': ['<input class="number-field" id="amount" name="amount" value="2">', (root) => (typed('12')(root), root.querySelector('input').blur()), 12],
    'phone-input': ['<input class="phone-input" id="phone" name="phone" data-default-country="FR">', typed('0612345678'), '+33612345678'],
    'emoji-picker': ['<input class="emoji-picker" id="mood" name="mood">', typed('Hello'), 'Hello'],
    otp: ['<input class="otp" id="code" name="code" maxlength="4">', typed('1234'), '1234'],
    slider: ['<input class="slider" id="volume" name="volume" type="range" value="20">', typed('40'), 40],
    rating: ['<input class="rating" id="stars" name="stars" value="2">', (root) => root.querySelector('[role=slider]').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })), 3],
    'select-menu': ['<select class="select-menu" id="agent" name="agent"><option value="7" selected>Bond</option><option value="8">Eight</option></select>', async () => (await press($('agent')), press([...document.querySelectorAll('[role=option]')].find((one) => /Eight/.test(one.textContent)))), '8'],
    'date-picker': ['<input class="date-picker" id="start" name="start" value="2026-12-24">', () => press(document.querySelector('[data-date="2026-12-15"]')), '2026-12-15'],
    'tags-input': ['<input class="tags-input" id="labels" name="labels">', (root) => { typed('new')(root); root.querySelector('input:not([type=hidden])').dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); }, ['new']],
};
/** The same with the functions the page names. */
const naming = (html) => html.replace(' id="', ' data-on-input="named.input" data-on-change="named.change" id="');

const $ = (id) => document.getElementById(id);
const wait = (ms = 40) => new Promise((resolve) => setTimeout(resolve, ms));
const press = async (element) => {
    element.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
    await wait();
};
/** As a browser: `input` at each change, `change` when the field is left. */
const type = (field, value) => {
    field.focus();
    field.value = value;
    field.dispatchEvent(new window.InputEvent('input', { bubbles: true, composed: true, inputType: 'insertText', data: value.at(-1) }));
    field.dispatchEvent(new window.Event('change', { bubbles: true }));
};
/** What the functions named by the page were called with. */
const called = [];
let env;

before(async () => {
    env = page();
    document.body.innerHTML = `<form id="form">${Object.values(FIELDS).map(([html]) => `<div class="room">${naming(html)}</div>`).join('')}</form>
        <div class="tabs" id="tabs" data-on-input="named.input" data-on-change="named.change"><div class="tab" title="One">1</div><div class="tab" title="Two">2</div></div>`;
    window.named = { input: (...args) => called.push(['input', ...args]), change: (...args) => called.push(['change', ...args]) };
    window.NeuraKitHTML = await import(new URL('../dist/neura-kit.js', import.meta.url));
    await window.NeuraKit.ready;
    await wait(100);
});
after(() => env.close());

test('the functions named are not called for what a component holds at first', () => assert.deepEqual([...called], []));

for (const [name, [html, act, value]] of Object.entries(FIELDS)) {
    test(`${name}: a change is heard once, with its value`, async () => {
        const id = html.match(/id="([^"]+)"/)[1];
        const heard = [];
        const said = (where) => (event) => heard.length < 40 && heard.push([where, event.type, event.detail]);
        for (const type of ['input', 'change']) for (const [where, at] of [['element', $(id)], ['form', $('form')]]) at.addEventListener(type, said(where));
        called.length = 0;
        await act([...document.querySelectorAll('.room')][Object.keys(FIELDS).indexOf(name)]);
        await wait(60);
        assert.deepEqual(heard, ['input', 'change'].flatMap((type) => ['element', 'form'].map((where) => [where, type, value])));
        assert.deepEqual([...called], [['input', value], ['change', value]], 'the functions named too');
        assert.deepEqual(NeuraKit.get(id).value, value);
        const field = html.match(/name="([^"]+)"/)[1];
        const sent = new window.FormData($('form'));
        assert.equal(sent.get(field) ?? sent.get(`${field}[]`), String(value), 'the form sends it');
    });
}

test('tabs: the one chosen is told to the functions named', async () => {
    called.length = 0;
    await press($('tabs').querySelectorAll('[role=tab]')[1]);
    assert.deepEqual(called.map(([type]) => type), ['input', 'change']);
    assert.equal(called[1][1], NeuraKit.get('tabs').value);
});

test('a listener added to the element before it is drawn hears each change once too', async () => {
    const heard = [];
    const room = document.createElement('div');
    room.innerHTML = '<input class="input-revealable" id="other" type="password">';
    for (const type of ['input', 'change']) room.firstElementChild.addEventListener(type, (event) => heard.push([event.type, event.detail]));
    document.body.append(room);
    await wait(80);
    typed('hunter2')(room);
    await wait();
    typed('hunter23')(room);
    await wait();
    assert.deepEqual(heard, ['hunter2', 'hunter23'].flatMap((value) => ['input', 'change'].map((type) => [type, value])));
});

test('no error', () => assert.deepEqual(errors, []));
