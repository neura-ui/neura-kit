import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { bundle, page, until } from './support.mjs';

/** A page that placed snippets/managers.html itself keeps its own: the bundle adds no second one. */

const dom = page({ snippets: ['managers'] });
after(() => dom.close());

(0, eval)(bundle('neura-kit.global.js'));

test('the managers the page placed are the only ones', async () => {
    await until(() => dom.starts() > 0);

    assert.equal(document.querySelectorAll('[x-data^="neuraToast("]').length, 1);
    assert.equal(document.querySelectorAll('[x-on\\:dialog\\.window]').length, 1);
});
