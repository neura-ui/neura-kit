import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { bundle, errors, page, requests, until, warnings } from './support.mjs';

/**
 * dist/neura-kit.global.js, the one-file build, run as a classic script on a French page
 * holding the tabs and slider snippets: it starts Alpine once, adds the toast region and
 * the dialog manager, speaks French without a request, and the components work.
 */

const dom = page({ lang: 'fr', snippets: ['tabs', 'slider'] });
after(() => dom.close());

(0, eval)(bundle('neura-kit.global.js'));

test('the bundle starts Alpine once, with the managers the page lacked', async () => {
    await until(() => dom.starts() > 0);
    await new Promise((resolve) => setTimeout(resolve, 50));

    assert.equal(dom.starts(), 1);
    assert.equal(document.querySelectorAll('[x-data^="neuraToast("]').length, 1, 'toast region added');
    assert.equal(document.querySelectorAll('[x-on\\:dialog\\.window]').length, 1, 'dialog manager added');
});

test('the snippets work: tabs start on the first panel, the slider holds its value', async () => {
    const panels = [...document.querySelectorAll('[role="tabpanel"]')];
    await until(() => panels.length === 2 && panels[1].style.display === 'none');
    assert.notEqual(panels[0].style.display, 'none');

    const slider = document.querySelector('[x-data^="neuraSlider("]');
    await until(() => window.Alpine.$data(slider)?.value !== undefined);
    assert.equal(window.Alpine.$data(slider).value, 40);
});

test('French strings come with the bundle, and nothing is requested', () => {
    assert.equal(window.t('cancel'), 'Annuler');
    assert.equal(document.documentElement.lang, 'fr');
    assert.deepEqual(requests, []);
});

test('NeuraKit.toast() shows a toast in the region the bundle added', async () => {
    window.NeuraKit.toast('Enregistré').success();
    const region = document.querySelector('[x-data^="neuraToast("]');

    await until(() => window.Alpine.$data(region).toasts.length === 1);
    assert.equal(window.Alpine.$data(region).toasts[0].content ?? window.Alpine.$data(region).toasts[0].message, 'Enregistré');
});

test('the page stays quiet', () => {
    assert.deepEqual(warnings, []);
    assert.deepEqual(errors, []);
});
