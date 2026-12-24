import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mergeNeuraConfig } from '../../../packages/laravel/resources/js/core/config.ts';
import { FONT_FAMILIES, FONT_PRESETS, FONT_SIZES } from '../../../packages/laravel/resources/js/core/font-presets.ts';
import { generateFontCSS, generateThemeCSS } from '../../../packages/laravel/resources/js/core/theme.ts';
import { typographyCSS, typographyFamilies, typographyLink, typographyPackages, typographyVars } from '../../../packages/laravel/resources/js/core/typography.ts';

/** resources/js/core/typography.ts gives what Services/FontService gives, setting for setting. */

const { cases, refused } = JSON.parse(readFileSync(new URL('../../fixtures/typography.json', import.meta.url), 'utf8'));

test('the same style sheet as Laravel, for every setting', () => {
    for (const { settings, css, link } of cases) {
        assert.equal(typographyCSS(settings), css, JSON.stringify(settings));
        assert.equal(typographyLink(settings), link, JSON.stringify(settings));
    }
});

test('what Laravel refuses is refused', () => {
    for (const settings of refused) assert.throws(() => typographyCSS(settings), /^Error: \[neura-kit\] typography\./, JSON.stringify(settings));
});

test('the theme takes the settings, and a family written out wins over them', () => {
    const plain = generateThemeCSS({});
    assert.match(plain, /^@theme \{\n {2}--font-sans: 'Instrument Sans', ui-sans-serif, system-ui, sans-serif;\n\n/, "the kit's look, as it was");

    assert.equal(generateFontCSS({}), '');

    const css = generateFontCSS({ typography: { preset: 'editorial', scale: 1.1 }, font: { mono: "'Mine', monospace" } });
    assert.match(css, /--font-sans: "Inter Variable"/);
    assert.match(css, /--font-heading: "Newsreader Variable"/);
    assert.match(css, /--text-ui: 0\.8938rem;/);
    assert.doesNotMatch(css, /--font-mono/, 'the one of `font` stays');
    assert.doesNotMatch(generateFontCSS({ typography: { preset: 'neura' } }), /initial|mono|tracking/, "the app's own stay");
    assert.equal(generateFontCSS({ typography: { scale: 1 } }), '', 'nothing to change');
    assert.match(typographyCSS({ scale: 1 }), /--text-ui: 0\.8125rem;/, 'but over another scale, back to 100%');
});

test("the plugin's settings lie over those of neura-kit.config.js", () => {
    const { typography } = mergeNeuraConfig({ typography: { preset: 'geist', sizes: { ui: '1rem' } } }, { typography: { scale: 0.9, sizes: { sm: '2rem' } } });
    assert.deepEqual(typography, { preset: 'geist', scale: 0.9, sizes: { ui: '1rem', sm: '2rem' } });
    assert.equal('typography' in mergeNeuraConfig({}, {}), false);
});

test('the packages to install are those of the families in use', () => {
    assert.deepEqual(typographyPackages({ preset: 'editorial', load: 'files' }), ['@fontsource-variable/inter', '@fontsource-variable/jetbrains-mono', '@fontsource-variable/newsreader']);
    assert.deepEqual(typographyPackages({ preset: 'editorial' }), [], 'nothing asked for');
    assert.deepEqual(typographyFamilies({ sans: "'Brand'", mono: 'system' }), []);
});

test('a preset names families the kit knows, and the four sizes of its own are in the sheet', () => {
    for (const [name, preset] of Object.entries(FONT_PRESETS)) {
        for (const role of ['sans', 'heading', 'mono'] as const) {
            const family = (preset as Record<string, string>)[role];
            assert.ok(family === undefined || family === 'system' || family in FONT_FAMILIES, `${name}: ${family}`);
        }
        assert.ok(typographyVars({ preset: name as keyof typeof FONT_PRESETS })['--font-sans'], name);
    }

    const sheet = readFileSync(new URL('../../../packages/laravel/resources/css/typography.css', import.meta.url), 'utf8');
    for (const size of ['micro', 'mini', 'ui', 'lead'] as const) assert.ok(sheet.includes(`--text-${size}: ${FONT_SIZES[size]}rem;`), size);
});
