import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import type { UserConfig } from 'vite';
import { transformCss } from '../../../packages/laravel/resources/js/vite/css-transform.ts';
import { configureOptimizeDeps } from '../../../packages/laravel/resources/js/vite/optimize.ts';

/**
 * Where the Vite plugin looks for the kit. A wrong address says nothing: Tailwind takes a
 * `@source` that matches no file, and the script is cut in other chunks.
 */

const ROOT = new URL('../../../', import.meta.url).pathname;
const VENDOR = '../../vendor/neura-ui/neura-kit/';
const css = (code: string) => transformCss(code, '@theme { --radius-md: 1px; }')!.code;

test("the CSS the plugin adds names the kit's files where they are", () => {
    const named = [...css("@import 'tailwindcss';\n@source '../views';\n").matchAll(/neura-ui\/neura-kit\/([^'*]+)/g)].map(([, path]) => path);

    assert.deepEqual(named.sort(), ['packages/laravel/resources/css/app.css', 'packages/laravel/resources/views/']);
    for (const path of named) assert.ok(existsSync(ROOT + path), path);
});

test('the addresses of 3.x are followed to packages/laravel, once', () => {
    const lines = [`@source '${VENDOR}src/**/*.php';`, `@source '${VENDOR}resources/views/**/*.blade.php';`];
    const code = css(`@import 'tailwindcss';\n${lines.join('\n')}\n@source './vendor/other/resources/x.css';\n`);

    assert.deepEqual(code.match(/@source.*/g), [`@source '${VENDOR}packages/laravel/src/**/*.php';`, `@source '${VENDOR}packages/laravel/resources/views/**/*.blade.php';`, "@source './vendor/other/resources/x.css';"]);
    assert.equal(transformCss(code, '@theme { --radius-md: 1px; }'), null, 'nothing more to change');
});

test('the script is cut in the named chunks', () => {
    const config: UserConfig = {};
    configureOptimizeDeps(config);
    const output = config.build!.rollupOptions!.output as { manualChunks: (id: string) => string | undefined };
    const chunk = (file: string) => {
        assert.ok(existsSync(`${ROOT}packages/laravel/resources/js/${file}`), file);
        return output.manualChunks(`/app/vendor/neura-ui/neura-kit/packages/laravel/resources/js/${file}`);
    };

    assert.equal(chunk('features/editor/index.ts'), 'neura-editor');
    assert.equal(chunk('features/flow/index.ts'), 'neura-flow');
    assert.equal(chunk('features/forms/slider/index.ts'), 'neura-forms');
    assert.equal(chunk('features/overlays/breadcrumbs/index.ts'), 'neura-overlays');
    assert.equal(chunk('features/data/sheets/index.ts'), 'neura-office');
    assert.equal(chunk('features/data/tree.ts'), 'neura-widgets');
    assert.equal(chunk('app.ts'), undefined);
});
