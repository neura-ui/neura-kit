import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { teardown } from '../support/alpine-dom.ts';
import { createTranslator, interpolate } from '../../../packages/laravel/resources/js/features/system/translator.ts';

const en = JSON.parse(readFileSync(new URL('../../../packages/laravel/resources/lang/en.json', import.meta.url), 'utf8'));
const fr = JSON.parse(readFileSync(new URL('../../../packages/laravel/resources/lang/fr.json', import.meta.url), 'utf8'));

// window.t, as the Alpine side runs it. Its first load fetches /neura-kit/lang/<locale>.json
// from the Laravel route: answer 404 so no request leaves the test, then hand it the messages.
(globalThis as any).fetch = async () => new Response('{}', { status: 404 });
await import('../../../packages/laravel/resources/js/features/system/translations.ts');
await new Promise((resolve) => setTimeout(resolve, 0));
after(teardown);

test('the same text as window.t for the kit strings, with and without placeholders', () => {
    window.NeuraKitTranslations!.init(fr, 'fr');
    const translator = createTranslator({ locale: 'fr', messages: fr, fallback: en });
    const cases: Array<[string, Record<string, string>?]> = [
        ['close'],
        ['closeNotification', { type: 'erreur' }],
        ['thoughtFor', { seconds: '12' }],
        ['fileDiffAria', { file: 'app.ts', unused: 'x' }],
        ['notAKitKey'],
    ];

    for (const [key, params] of cases) {
        assert.equal(translator.t(key, params), window.t!(key, params), key);
    }
    assert.equal(translator.t('closeNotification', { type: 'erreur' }), 'Fermer la notification erreur');
});

test('every key exists in both locales, with the same placeholders', () => {
    assert.deepEqual(Object.keys(fr).sort(), Object.keys(en).sort());
    const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
    for (const key of Object.keys(en)) {
        assert.deepEqual(placeholders(fr[key]), placeholders(en[key]), key);
    }
});

test('a missing key falls back to the other locale, then the default text, then the key', () => {
    const translator = createTranslator({ locale: 'fr', messages: { close: 'Fermer' }, fallback: { open: 'Open' } });

    assert.equal(translator.t('close'), 'Fermer');
    assert.equal(translator.t('open'), 'Open');
    assert.equal(translator.t('gone', {}, 'Default'), 'Default');
    assert.equal(translator.t('gone'), 'gone');
    assert.equal(translator.t('toString'), 'toString', 'not read from the prototype');
    assert.equal(translator.has('open'), true);
    assert.equal(translator.has('toString'), false);
});

test('placeholders are filled everywhere, and values go in literally', () => {
    assert.equal(interpolate('{n} of {n}', { n: 3 }), '3 of 3');
    assert.equal(interpolate('Cost: {price}', { price: '$&5' }), 'Cost: $&5', 'window.t would read $& as the match here');
});
