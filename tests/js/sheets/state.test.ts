import { start } from '../support/alpine-dom.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const { register } = await import('../../../packages/laravel/resources/js/features/office/alpine.ts');
const { steady } = await import('../../../packages/laravel/resources/js/features/office/held.ts');

test('a value that went through PHP is the same value', () => {
    assert.equal(steady({ b: 1, a: { d: [{ y: 1, x: 2 }], c: {} } }), steady({ a: { c: [], d: [{ x: 2, y: 1 }] }, b: 1 }));
    assert.equal(steady({ a: null, b: 0 }), steady({ b: 0 }));
    assert.notEqual(steady([1, 2]), steady([2, 1]));
    assert.notEqual(steady({ a: '' }), steady({ a: 0 }));
    assert.equal(steady(undefined), 'null');
});

test('what an earlier visit left drawn goes before it is drawn again, not the field of the form', () => {
    register('neuraDrawn', 'drawn-change', (root: HTMLElement, value: unknown) => {
        root.append(document.createElement('main'));
        return { load() {}, save: () => value, flush() {}, destroy() {} };
    });
    document.body.innerHTML = '<div x-data="neuraDrawn({ state: [1] })"><input type="hidden" name="book" data-value value="old"><main>before</main><footer></footer></div>';
    start();

    const root = document.body.firstElementChild!;
    assert.deepEqual([...root.children].map((child) => child.tagName), ['INPUT', 'MAIN']);
    assert.equal(root.querySelector('main')!.textContent, '');
    assert.equal(root.querySelector('input')!.value, '[1]');
});
