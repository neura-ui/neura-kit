import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

/**
 * What the package ships: each snippet says what rendered it, the managers' markup has the
 * roots the bundle looks for, and demo.html points at files that exist.
 */

const ROOT = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, ROOT), 'utf8');

test('every snippet names the Blade it was rendered from', () => {
    const names = readdirSync(new URL('snippets/', ROOT)).filter((name) => name.endsWith('.html'));

    assert.ok(names.length >= 10);
    for (const name of names) {
        assert.match(read(`snippets/${name}`), /^<!--\n  Rendered by Neura Kit from:\n\n  <neura::/, name);
    }
});

test("the managers' markup has one toast region and one dialog manager", async () => {
    const { GlobalRegistrator } = await import('@happy-dom/global-registrator');
    GlobalRegistrator.register();
    try {
        const template = document.createElement('template');
        template.innerHTML = read('snippets/managers.html');
        const roots = [...template.content.children];

        assert.equal(roots.filter((el) => el.matches('[x-data^="neuraToast("]')).length, 1);
        assert.equal(roots.filter((el) => el.matches('[x-on\\:dialog\\.window]')).length, 1);
    } finally {
        await GlobalRegistrator.unregister();
    }
});

test('demo.html loads the built script and the theme CSS next to it', () => {
    const demo = read('demo.html');
    const script = demo.match(/<script defer src="([^"]+)">/)?.[1];
    const css = demo.match(/<link rel="stylesheet" href="([^"]+)">/)?.[1];

    assert.equal(script, 'dist/neura-kit.global.js');
    assert.ok(existsSync(new URL(script, ROOT)), 'run the build first');
    assert.equal(css, '../theme/dist/neura-kit.css');
    assert.ok(existsSync(new URL(css, ROOT)), '@neura-kit/theme is built next to it');
});

test('the scripts are ASCII: a page that does not say its encoding runs them all the same', () => {
    const scripts = [...readdirSync(new URL('dist/', ROOT)), ...readdirSync(new URL('dist/chunks/', ROOT)).map((name) => `chunks/${name}`)].filter((name) => name.endsWith('.js'));

    assert.ok(scripts.length > 2);
    for (const name of scripts) assert.equal(/[^\x00-\x7f]/.exec(read(`dist/${name}`))?.[0], undefined, name);
});
