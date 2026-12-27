import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Livewire's Alpine comes with its plugins. Without Livewire, the app's Alpine has what
 * packages/laravel/resources/js/alpine.ts registers, what `neura-kit:install-deps` installs and what the
 * README's npm line lists. All three must be exactly the plugins the views use.
 */

const ROOT = new URL('../../../', import.meta.url).pathname;

/** How a view uses each plugin, by the directive or magic it brings. */
const USES: Record<string, RegExp> = {
    anchor: /x-anchor[.=\s]/,
    collapse: /x-collapse\b/,
    focus: /x-trap[.=\s]|\$focus\./,
    intersect: /x-intersect[.:=\s]/,
    persist: /\$persist\(/,
    mask: /x-mask[.:=\s]/,
    sort: /x-sort[.:=\s]/,
    resize: /x-resize[.=\s]/,
    morph: /Alpine\.morph\(/,
};

function files(dir: string, extension: string): string[] {
    return readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile() && entry.name.endsWith(extension))
        .map((entry) => join(entry.parentPath, entry.name));
}

function used(): Map<string, string> {
    const sources = [...files(join(ROOT, 'packages/laravel/resources/views'), '.blade.php'), ...files(join(ROOT, 'packages/laravel/resources/js/features'), '.ts')];
    const found = new Map<string, string>();

    for (const file of sources) {
        const text = readFileSync(file, 'utf8');
        for (const [plugin, pattern] of Object.entries(USES)) {
            if (!found.has(plugin) && pattern.test(text)) found.set(plugin, file.slice(ROOT.length));
        }
    }

    return found;
}

const needed = [...used().keys()].sort();

test('the views use Alpine plugins, and the list is what it was checked against', () => {
    // A new plugin in a view fails here first: add it to the three lists below.
    assert.deepEqual(needed, ['anchor', 'collapse', 'focus', 'intersect', 'persist']);
});

test('packages/laravel/resources/js/alpine.ts registers exactly those plugins', () => {
    const source = readFileSync(join(ROOT, 'packages/laravel/resources/js/alpine.ts'), 'utf8');
    const imported = [...source.matchAll(/^import \w+ from '@alpinejs\/([\w-]+)';$/gm)].map((m) => m[1]).sort();
    const registered = source.match(/Alpine\.plugin\(\[([^\]]*)\]\)/)?.[1].split(',').map((name) => name.trim()).sort();

    assert.deepEqual(imported, needed);
    assert.deepEqual(registered, needed);
});

test('neura-kit:install-deps installs Alpine and those plugins', () => {
    const source = readFileSync(join(ROOT, 'packages/laravel/src/Console/InstallDependenciesCommand.php'), 'utf8');
    const list = source.match(/const ALPINE = \[([^\]]*)\]/)?.[1] ?? '';
    const packages = [...list.matchAll(/'([^']+)'/g)].map((m) => m[1]);

    assert.deepEqual(packages, ['alpinejs', ...needed.map((name) => `@alpinejs/${name}`)]);
});

test("the README's install line lists Alpine and those plugins", () => {
    const readme = readFileSync(join(ROOT, 'README.md'), 'utf8');
    const line = readme.split('\n').find((text) => text.startsWith('npm install alpinejs'));

    assert.equal(line, `npm install alpinejs ${needed.map((name) => `@alpinejs/${name}`).join(' ')}`);
});
