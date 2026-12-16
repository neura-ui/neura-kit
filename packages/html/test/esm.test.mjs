import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { errors, page, requests, until, warnings } from './support.mjs';

/**
 * dist/neura-kit.js, the module build, on an English page holding the snippets whose
 * features live in dist/chunks/ (the slider and the select): the bundle loads those
 * chunks, then starts Alpine once.
 */

const dom = page({ snippets: ['slider', 'select', 'accordion', 'checkbox-group'] });
after(() => dom.close());

await import('../dist/neura-kit.js');

test('the module build loads the chunks the markup needs, then starts Alpine once', async () => {
    await until(() => dom.starts() > 0);

    const slider = document.querySelector('[x-data^="neuraSlider("]');
    await until(() => window.Alpine.$data(slider)?.value === 40);

    assert.equal(dom.starts(), 1);
    assert.equal(window.t('cancel'), 'Cancel');
});

test('the checkbox group keeps its own values', async () => {
    const group = document.querySelector('[data-slot="checkbox-group"]');
    await until(() => Array.isArray(window.Alpine.$data(group)?.state));
    assert.deepEqual(window.Alpine.$data(group).state, []);
});

test('nothing is requested, nothing complains', async () => {
    await new Promise((resolve) => setTimeout(resolve, 50));
    assert.deepEqual(requests, []);
    assert.deepEqual(warnings, []);
    assert.deepEqual(errors, []);
});
