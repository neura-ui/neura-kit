import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { bundle, page, warnings } from './support.mjs';

/** A page that already loads Alpine gets a warning: the bundle brings its own. */

const dom = page({ snippets: [] });
after(() => dom.close());

window.Alpine = { start() {} };
(0, eval)(bundle('neura-kit.global.js'));

test('the bundle warns when the page already has Alpine', () => {
    assert.match(warnings[0] ?? '', /already loads Alpine/);
});
