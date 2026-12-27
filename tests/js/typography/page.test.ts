import { after, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

/** `NeuraKit.fonts`: the fonts of a page already built, changed from a script. */

GlobalRegistrator.register({ url: 'http://localhost/' });
const { createFonts } = await import('../../../packages/laravel/resources/js/features/system/fonts.ts');
const { onFonts, textScale, textWeight } = await import('../../../packages/laravel/resources/js/shared/fonts.ts');

const sheet = () => document.head.querySelector('style[data-neura-fonts="page"]')?.textContent ?? null;
const link = () => document.head.querySelector('link[data-neura-fonts="page"]')?.getAttribute('href') ?? null;

beforeEach(() => {
    document.head.innerHTML = '';
});
after(() => GlobalRegistrator.unregister());

test('a preset, then settings over it, in one sheet; reset takes it away', () => {
    const fonts = createFonts();
    assert.ok(fonts.presets.includes('geist'));

    fonts.use('geist').set({ heading: 'newsreader', sizes: { ui: '1rem' } });
    assert.match(sheet()!, /--font-sans: "Geist Variable"/);
    assert.match(sheet()!, /--font-heading: "Newsreader Variable"/);
    fonts.set({ sizes: { sm: '2rem' }, heading: undefined });
    assert.match(sheet()!, /--text-ui: 1rem[\s\S]*--text-sm: 2rem/);
    assert.doesNotMatch(sheet()!, /Newsreader/, 'taken back out');
    assert.equal(document.head.querySelectorAll('style').length, 1);
    assert.equal(link(), null, 'no other host asked for anything');

    fonts.set({ load: 'bunny' });
    assert.match(link()!, /family=geist:/);
    fonts.reset();
    assert.deepEqual([sheet(), link(), fonts.settings], [null, null, {}]);
});

test('a preset over another takes back what it does not name', () => {
    const fonts = createFonts().use('editorial');
    fonts.use('neura');
    assert.match(sheet()!, /--font-mono: ui-monospace[\s\S]*--font-heading: initial;[\s\S]*--nk-page-tracking: normal;/);
});

test('a refused setting changes nothing', () => {
    const fonts = createFonts().use('inter');
    const before = sheet();
    assert.throws(() => fonts.set({ sans: '</style><script>' }), /typography\.sans/);
    assert.equal(sheet(), before);
    assert.deepEqual(fonts.settings, { preset: 'inter' });
});

test('the text a canvas draws hears of it, and reads the scale and the weights', () => {
    let heard = 0;
    const stop = onFonts(() => heard++);
    const fonts = createFonts().set({ scale: 1.25, weights: { medium: 450 } });
    assert.equal(heard, 1);
    assert.equal(textScale(), 1.25);
    assert.deepEqual([textWeight(500), textWeight(560), textWeight(600)], [450, 510, 600]);

    stop();
    fonts.reset();
    assert.equal(heard, 1);
    assert.equal(textScale(), 1);
});
