import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { livewireInstalled, transformJs } from '../../../packages/laravel/resources/js/vite/js-transform.ts';

/**
 * The Vite plugin puts the kit's runtime first in the app's resources/js/app.js: app.ts
 * when the app has Livewire (Livewire starts Alpine), standalone.ts when it does not (the
 * app starts Alpine, after the kit).
 */

const roots: string[] = [];

function app(files: string[]): string {
    const root = mkdtempSync(join(tmpdir(), 'neura-kit-app-'));
    roots.push(root);
    for (const file of files) {
        mkdirSync(join(root, file, '..'), { recursive: true });
        writeFileSync(join(root, file), '');
    }
    return root;
}

after(() => {
    for (const root of roots) rmSync(root, { recursive: true, force: true });
});

const KIT = 'vendor/neura-ui/neura-kit/packages/laravel/resources/js';

test('Livewire installed means vendor/livewire/livewire exists', () => {
    assert.equal(livewireInstalled(app(['vendor/livewire/livewire/composer.json'])), true);
    assert.equal(livewireInstalled(app([`${KIT}/app.ts`])), false);
});

test('with Livewire, app.js imports the Livewire entry; without, the standalone one', () => {
    const root = app([`${KIT}/app.ts`, `${KIT}/standalone.ts`]);

    assert.equal(
        transformJs("import Alpine from 'alpinejs';\n", { livewire: true, root })?.code,
        "import '../../vendor/neura-ui/neura-kit/packages/laravel/resources/js/app.ts';\nimport Alpine from 'alpinejs';\n",
    );
    assert.equal(
        transformJs("import Alpine from 'alpinejs';\n", { livewire: false, root })?.code,
        "import '../../vendor/neura-ui/neura-kit/packages/laravel/resources/js/standalone.ts';\nimport Alpine from 'alpinejs';\n",
    );
});

test('the kit goes right after bootstrap, before the code that starts Alpine', () => {
    const root = app([`${KIT}/standalone.ts`]);
    const code = "import './bootstrap';\nimport Alpine from 'alpinejs';\nAlpine.start();\n";

    assert.equal(
        transformJs(code, { livewire: false, root })?.code,
        "import './bootstrap';\nimport '../../vendor/neura-ui/neura-kit/packages/laravel/resources/js/standalone.ts';\nimport Alpine from 'alpinejs';\nAlpine.start();\n",
    );
});

test('a kit checked out next to the app wins over vendor/, and a bare specifier is the last resort', () => {
    const local = app(['neura-kit/packages/laravel/resources/js/standalone.ts', `${KIT}/standalone.ts`]);
    assert.match(transformJs('', { livewire: false, root: local })!.code, /^import '\.\.\/\.\.\/neura-kit\/packages\/laravel\/resources\/js\/standalone\.ts';/);

    const none = app([]);
    assert.match(transformJs('', { livewire: true, root: none })!.code, /^import 'neura-ui\/neura-kit\/packages\/laravel\/resources\/js\/app\.ts';/);
});

test('an app.js that already imports either entry is left alone', () => {
    const root = app([`${KIT}/app.ts`]);

    assert.equal(transformJs("import '../../vendor/neura-ui/neura-kit/packages/laravel/resources/js/app.ts';\n", { livewire: false, root }), null);
    assert.equal(transformJs("import '../../vendor/neura-ui/neura-kit/packages/laravel/resources/js/standalone.ts';\n", { livewire: true, root }), null);
    assert.notEqual(transformJs("import Alpine from '../../vendor/neura-ui/neura-kit/packages/laravel/resources/js/alpine.ts';\n", { livewire: false, root }), null);
});
