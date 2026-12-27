import { after, test } from 'node:test';
import assert from 'node:assert/strict';

/**
 * Alpine started before the kit's Alpine timing module was even evaluated, as in the dev
 * server's native modules: `alpine:init` has been and gone. The kit registers straight
 * away from then on, so components added later still find their factories.
 */

const dom = await import('../support/alpine-dom.ts');

after(() => dom.teardown());

test('features that arrive after Alpine started register at once', async () => {
    document.body.innerHTML = '<div x-data="{ ready: true }"></div>';
    dom.start();
    await dom.settle();

    const { hasAlpineStarted, onAlpineInit } = await import('../../../packages/laravel/resources/js/runtime/alpine.ts');
    assert.equal(hasAlpineStarted(), true);

    let registered = false;
    onAlpineInit(() => {
        registered = true;
        (window as any).Alpine.data('lateWidget', () => ({ label: 'late' }));
    });
    assert.equal(registered, true, 'does not wait for an alpine:init that already fired');

    const late = await dom.mount('<div x-data="lateWidget"><span x-text="label"></span></div>');
    assert.equal(late.querySelector('span')!.textContent, 'late');
});
