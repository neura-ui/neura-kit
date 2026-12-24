import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { neuraKitPlugin } from '../../../packages/laravel/resources/js/vite/plugin.ts';
import type { NeuraKitTypography } from '../../../packages/laravel/resources/js/core/typography.ts';

/** `neuraKit({ typography })` in vite.config.js: what the app's sheet becomes. */

const APP = "@import 'tailwindcss';\n@source '../views';\n\n@theme {\n    --font-sans: 'Instrument Sans', sans-serif;\n}\n";

async function sheet(typography: NeuraKitTypography | undefined, installed: string[] = []): Promise<{ css: string; warnings: string[] }> {
    const root = mkdtempSync(join(tmpdir(), 'neura-kit-fonts-'));
    const warn = mock.method(console, 'warn', () => {});

    try {
        for (const name of installed) {
            mkdirSync(join(root, 'node_modules', name), { recursive: true });
            writeFileSync(join(root, 'node_modules', name, 'package.json'), '{}');
        }
        const plugin = neuraKitPlugin({ typography, livewire: false }) as any;
        await plugin.configResolved({ root });

        return { css: plugin.transform(APP, '/app/resources/css/app.css')?.code ?? APP, warnings: warn.mock.calls.map(({ arguments: [text] }) => String(text)) };
    } finally {
        warn.mock.restore();
        rmSync(root, { recursive: true, force: true });
    }
}

test('without settings, no font is named, linked or asked for', async () => {
    const { css, warnings } = await sheet(undefined);
    assert.doesNotMatch(css, /fontsource|Variable|--text-|font-face/);
    assert.deepEqual(warnings, []);
});

test("a preset wins over the family a new app's own sheet names", async () => {
    const { css } = await sheet({ preset: 'geist' });
    assert.ok(css.lastIndexOf('--font-sans: "Geist Variable"') > css.lastIndexOf("--font-sans: 'Instrument Sans', sans-serif"));
});

test('the files are imported at the top of the sheet, before any rule', async () => {
    const { css, warnings } = await sheet({ preset: 'editorial', load: 'files' }, ['@fontsource-variable/inter', '@fontsource-variable/newsreader', '@fontsource-variable/jetbrains-mono']);
    const imports = [...css.matchAll(/@import '([^']+)'/g)].map(([, name]) => name);

    assert.deepEqual(imports.slice(0, 4), ['@fontsource-variable/inter', '@fontsource-variable/jetbrains-mono', '@fontsource-variable/newsreader', 'tailwindcss']);
    assert.ok(css.lastIndexOf('@fontsource-variable') < css.indexOf('@theme'), 'an @import after a rule is dropped');
    assert.match(css, /font-family: "Inter Fallback"/);
    assert.deepEqual(warnings, []);
});

test('a package that is missing is named with its command, and the build goes on', async () => {
    const { css, warnings } = await sheet({ preset: 'geist', load: 'files' }, ['@fontsource-variable/geist']);
    assert.match(css, /@import '@fontsource-variable\/geist';/);
    assert.doesNotMatch(css, /@import '@fontsource-variable\/geist-mono'/);
    assert.equal(warnings.length, 1);
    assert.match(warnings[0]!, /npm install @fontsource-variable\/geist-mono$/);
});
