import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { errors, page, until } from './support.mjs';

/** What a visitor has put in a field stays: a window shut, an element taken away and put back, a form set back. */

const PHONE = (id) => `<input class="phone-input" id="${id}" name="${id}" data-default-country="FR">`;
const HTML = `
<div class="modal" id="deep"><div class="modal-body"><form>${PHONE('in-a-form')}</form></div></div>
<div class="modal" id="near">${PHONE('in-the-modal')}</div>
<div id="home"><div id="box"><p>Kept</p><form>${PHONE('boxed')}</form></div></div>
<div id="alone">${PHONE('single')}</div>
<form id="order">
    <input class="number-field" id="seats" name="seats" value="2">
    <input class="date-picker" id="day" name="day" value="2026-01-02">
    <input class="tags-input" id="tags" name="tags">
    <div class="tabs"><div class="tab" title="A"><input id="own" name="own" value="mine"></div></div>
</form>
<div class="checkbox-group" id="days" name="days">
    <input type="checkbox" class="checkbox-item" value="mon" data-label="Monday">
    <input type="checkbox" class="checkbox-item" value="tue" data-label="Tuesday">
</div>
<div class="radio-group" id="plan" name="plan">
    <input type="radio" class="radio-item" value="solo" data-label="Solo">
    <input type="radio" class="radio-item" value="team" data-label="Team">
</div>
<input class="phone-input" id="before" data-default-country="FR">
<select class="select-menu" id="size"><option value="s" selected>Small</option><option value="l">Large</option></select>
<select class="select-menu" id="untouched"><option value="s">Small</option><option value="l">Large</option></select>
<div class="calendar" id="calendar"></div>`;

const $ = (id) => document.getElementById(id);
const value = (id) => NeuraKit.get(id)?.value;
const wait = (ms = 40) => new Promise((resolve) => setTimeout(resolve, ms));
const posted = (form) => Object.fromEntries(new FormData(form));
let env;

before(async () => {
    env = page({ lang: 'en' });
    document.body.innerHTML = HTML;
    // A script of the page, before the components are drawn.
    $('before').value = '+33612345678';
    $('size').value = 'l';
    $('calendar').value = '2026-03-04';
    await import(new URL('../dist/neura-kit.js', import.meta.url));
    await NeuraKit.ready;
    await until(() => value('seats') !== undefined);
});
after(() => env.close());

test('a value put in an element before it is drawn is the one it starts with', () => {
    assert.deepEqual([value('before'), value('size'), value('untouched'), value('calendar')], ['+33612345678', 'l', undefined, '2026-03-04']);
});

for (const [modal, id] of [['deep', 'in-a-form'], ['near', 'in-the-modal']]) {
    test(`a field ${id.replaceAll('-', ' ')} is there each time it opens, with what it holds`, async () => {
        for (const turn of [1, 2, 3]) {
            NeuraKit.get(modal).open();
            await until(() => $(id));
            if (turn === 1) {
                $(id).value = '612345678';
                $(id).dispatchEvent(new window.Event('input', { bubbles: true }));
                await wait();
            }
            assert.deepEqual([value(id), document.querySelector(`input[type="hidden"][name="${id}"]`).value, $(id).value], ['+33612345678', '+33612345678', '6 12 34 56 78'], `opened ${turn}`);
            NeuraKit.get(modal).close();
            await until(() => !$(id));
            await wait();
        }
    });
}

test('taken away and put back, alone or with what it is in, a component is drawn again and answers', async () => {
    for (const [id, taken] of [['boxed', $('box')], ['single', NeuraKit.get('single').el]]) {
        const place = taken.parentNode;
        NeuraKit.get(id).value = '+33612345678';
        for (const turn of [1, 2]) {
            taken.remove();
            await wait();
            assert.equal($(id), null, `${id} is away, ${turn}`);
            place.append(taken);
            await until(() => $(id));
            await until(() => $(id).value === '6 12 34 56 78');
            assert.equal(value(id), '+33612345678', `${id} is back, ${turn}`);
            NeuraKit.get(id).value = '+33700000000';
            await wait();
            assert.equal($(id).value, '7 00 00 00 00');
            NeuraKit.get(id).value = '+33612345678';
            await wait();
        }
    }
    assert.equal($('box').textContent.trim().startsWith('Kept'), true);
});

test('a form set back gives its components what they were written with', async () => {
    const form = $('order');
    const first = posted(form);
    Object.assign(NeuraKit.get('seats'), { value: 9 });
    NeuraKit.get('day').value = '2026-05-06';
    NeuraKit.get('tags').value = ['a', 'b'];
    $('own').value = 'changed';
    await wait();
    assert.equal(posted(form).seats, '9');
    form.reset();
    await wait();
    assert.deepEqual(posted(form), first);
    assert.deepEqual([value('seats'), value('day'), value('tags'), $('own').value], [2, '2026-01-02', [], 'mine']);

    // Refused by the page, nothing moves.
    NeuraKit.get('seats').value = 9;
    await wait();
    form.addEventListener('reset', (event) => event.preventDefault(), { once: true });
    form.reset();
    await wait();
    assert.equal(posted(form).seats, '9');
});

test('a group says each choice once, with its value', async () => {
    const said = [];
    NeuraKit.get('days').el.addEventListener('change', (event) => said.push(event.detail));
    for (const box of NeuraKit.get('days').el.querySelectorAll('input[type="checkbox"]')) {
        box.click();
        await wait();
    }
    assert.deepEqual(said, [['mon'], ['mon', 'tue']]);
    NeuraKit.get('plan').el.addEventListener('input', (event) => said.push(event.detail));
    NeuraKit.get('plan').el.querySelector('input[value="team"]').click();
    await wait();
    assert.equal(said.at(-1), 'team');
    assert.equal(said.length, 3);
    assert.deepEqual(errors, []);
});
