import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Every text of the kit takes its size, weight and family from the standard
 * (resources/css/typography.css): a value written by hand would not follow the font settings.
 */

const packages = fileURLToPath(new URL('../../../packages/', import.meta.url));

/** Names the document of an editor sets for its own text (a page, a cell, a slide), which is its author's, not the page's. */
const DOCUMENT = /(^|,\s*)\.nk-(page|history-sheet|history-legend|sheets-cell|deck-slide|deck-table)\b/;

function files(folder: string, ending: RegExp): string[] {
    return readdirSync(join(packages, folder), { recursive: true, encoding: 'utf8' })
        .filter((file) => ending.test(file))
        .map((file) => join(folder, file));
}

const read = (file: string): string => readFileSync(join(packages, file), 'utf8');

test('no style sheet writes a size, a weight or a family of its own', () => {
    const own: string[] = [];

    for (const file of files('laravel/resources/css', /\.css$/).filter((file) => !file.endsWith('/typography.css'))) {
        for (const [, selector, body] of read(file).replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
            if (DOCUMENT.test(selector!.trim())) continue;
            for (const [declaration] of body!.matchAll(/(?<![\w-])(font-size:\s*[\d.]+(px|rem|pt)|font-weight:\s*(\d|bold)|font:[^;]*\d(px|rem)|--(reel-size|[\w-]*font[\w-]*):\s*[\d.]+(px|rem)|font-family:(?!\s*(var\(|inherit|'Courier New'))[^;]*)[^;]*/g)) {
                own.push(`${file}: ${selector!.trim().replace(/\s+/g, ' ')} { ${declaration} }`);
            }
        }
    }

    assert.deepEqual(own, []);
});

test('no component writes a size, a weight or a family of its own', () => {
    const own: string[] = [];
    const sources = ['laravel/resources/views', 'laravel/src', 'laravel/resources/js', 'shared/src', 'react/src', 'vue/src'];

    for (const file of sources.flatMap((folder) => files(folder, /\.(php|tsx?)$/))) {
        read(file).split('\n').forEach((line, number) => {
            // text-[…] and font-[…] with a value, not a variable; and `font-base`, which is no class.
            const found = line.match(/(?<![\w-])(text-\[(length:)?[\d.]+(px|rem)\]|font-\[(\d|['"]|family)[^\]]*\]|font-base(?![\w-]))/);
            if (found) own.push(`${file}:${number + 1}: ${found[0]}`);
        });
    }

    assert.deepEqual(own, []);
});

test('every heading takes the family of the headings', () => {
    const own: string[] = [];

    for (const file of files('laravel/resources/views', /\.php$/).filter((file) => !file.includes('/editor/'))) {
        // Both forms the views use: class="…" and @class([…]).
        for (const [tag] of read(file).matchAll(/<h[1-6]\b[\s\S]*?(class="[^"]*"|@class\(\[[\s\S]*?\]\))/g)) {
            if (!tag.includes('font-heading')) own.push(`${file}: ${tag.replace(/\s+/g, ' ').slice(0, 90)}`);
        }
    }

    assert.deepEqual(own, []);
});
