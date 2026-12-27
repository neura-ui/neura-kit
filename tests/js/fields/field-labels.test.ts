import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

/** A field's label names its control for a screen reader (resources/js/shared/field-labels.ts). */
GlobalRegistrator.register({ url: 'http://localhost/' });
const { linkField, linkFields, unlinkFields } = await import('../../../packages/laravel/resources/js/shared/field-labels.ts');

afterEach(() => (document.body.innerHTML = ''));

const field = (label: string, control: string) => `<div data-slot="field">${label}${control}</div>`;
const label = (text: string, more = '') => `<div data-slot="label" ${more}>${text}</div>`;
const draw = (html: string) => {
    document.body.innerHTML = html;
    linkFields();
};
const get = (selector: string) => document.querySelector(selector) as HTMLElement;
/** Its name, as aria-labelledby gives it. */
const nameOf = (el: Element) => el.getAttribute('aria-labelledby')?.split(' ').map((id) => document.getElementById(id)?.textContent ?? `no #${id}`).join(' ') ?? null;

test('a label names the control beside it, and keeps its own id', () => {
    draw(field(label('Email'), '<input>') + field(label('Bio', 'id="bio"'), '<textarea></textarea>') + field(label('News'), '<button role="switch"></button>'));
    assert.deepEqual([nameOf(get('input')), nameOf(get('textarea')), nameOf(get('[role=switch]'))], ['Email', 'Bio', 'News']);
    assert.equal(get('textarea').getAttribute('aria-labelledby'), 'bio');
    assert.equal(get('input').id, '', 'it needs none');
});

test('a select is read with its label and the value chosen', () => {
    draw(field(label('Plan'), '<button data-slot="select-control">Pro</button>'));
    assert.equal(nameOf(get('button')), 'Plan Pro');
});

test('what the app has named is left as it is', () => {
    draw(
        field(label('Email'), '<input id="a" aria-label="Work email">') +
        field(label('Email'), '<label for="b">Home email</label><input id="b">') +
        '<p id="told">Told</p>' + field(label('Email'), '<input id="c" aria-labelledby="told">') +
        field('<label data-slot="label" for="d">Email</label>', '<input id="d">'),
    );
    assert.deepEqual(['a', 'b', 'd'].map((id) => get(`#${id}`).hasAttribute('aria-labelledby')), [false, false, false]);
    assert.equal(nameOf(get('#c')), 'Told');
});

test('a name that leads nowhere any more is replaced', () => {
    draw(field(label('Email'), '<input aria-labelledby="gone">'));
    assert.equal(nameOf(get('input')), 'Email');
});

test('a field drawn again is named again, once', () => {
    draw(field(label('Email'), '<input>'));
    const first = get('input').getAttribute('aria-labelledby');
    linkFields();
    assert.equal(get('input').getAttribute('aria-labelledby'), first, 'nothing changes the second time');

    draw(field(label('Plan'), '<button data-slot="select-control">Pro</button><input x-bind:placeholder="hint">'));
    linkFields();
    assert.equal(nameOf(get('input')), null, 'nor for the search of a list, once its button has a name');
    draw(field(label('Email'), '<input>'));

    // Livewire's morph takes the attribute away: it is not in the server's answer.
    get('input').removeAttribute('aria-labelledby');
    linkField(get('[data-slot=field]'));
    assert.equal(nameOf(get('input')), 'Email');
});

test('no id of its own is on the page while Livewire compares it with its answer, and each comes back', () => {
    draw(field(label('Plan'), '<button data-slot="select-control">Pro</button>') + field(label('Bio', 'id="nk-label-app"'), '<textarea id="nk-control-app"></textarea>'));
    const [button, name] = [get('button'), get('[data-slot=label]')];
    const before = [button.id, name.id, button.getAttribute('aria-labelledby')];
    unlinkFields();
    assert.deepEqual([button.id, name.id, get('textarea').id], ['', '', 'nk-control-app'], 'only those it gave');
    button.removeAttribute('aria-labelledby');
    linkFields();
    assert.deepEqual([button.id, name.id, button.getAttribute('aria-labelledby')], before);
    assert.equal(nameOf(get('textarea')), 'Bio');
});

test('several controls, a field in a field, and what is not one', () => {
    draw(
        field(label('Period'), '<input id="from"><input id="to"><input id="search" placeholder="Search"><input id="filter" x-bind:placeholder="hint">') +
        field(label('Address'), field(label('City'), '<input id="city">')) +
        field(label(' '), '<input id="blank">') + field(label('Token'), '<input type="hidden" id="token"><input id="code">'),
    );
    assert.deepEqual(['from', 'to', 'search', 'filter', 'city', 'blank', 'token', 'code'].map((id) => nameOf(get(`#${id}`))), ['Period', 'Period', null, null, 'City', null, null, 'Token']);
});
