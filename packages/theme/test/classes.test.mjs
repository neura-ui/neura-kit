// The short classes of a plain HTML page (scripts/build-classes.mjs) and the icons
// (scripts/build-icons.mjs): the committed sheets are what the generators write today, their names
// are free, and the compiled sheet has them all. Run `npm run classes` after a component's
// classes change.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const path = (name) => fileURLToPath(new URL(name, import.meta.url));
const read = (name) => readFileSync(path(name), 'utf8');
const generated = JSON.parse(execFileSync(process.execPath, ['--import', path('../../../tests/js/support/resolve-ts.mjs'), '--input-type=module', '-e', `
    import { names, sheet } from ${JSON.stringify(new URL('../scripts/build-classes.mjs', import.meta.url).href)};
    process.stdout.write(JSON.stringify({ sheet: sheet(), names: names() }));
`], { maxBuffer: 1 << 26 }));
const classesIn = (css) => new Set([...css.matchAll(/\.((?:\\.|[\w-])+)/g)].map(([, name]) => name.replace(/\\/g, '')));

test('classes.css is what the components\' classes give', () => {
    assert.equal(read('../../laravel/resources/css/classes.css'), generated.sheet, 'run `npm run classes -w packages/theme`');
});

test('a short class takes no name the kit or Tailwind has', () => {
    const taken = classesIn(read('../dist/neura-kit.css'));
    assert.deepEqual(generated.names.filter((name) => taken.has(name)), []);
    assert.deepEqual(generated.names.filter((name) => ['container', 'grid', 'table', 'hidden', 'block', 'flex'].includes(name)), []);
});

test('html.css has every short class, neura-kit.css none', () => {
    const compiled = classesIn(read('../dist/html.css'));
    assert.deepEqual(generated.names.filter((name) => !compiled.has(name)), []);
    assert.ok(generated.names.length > 500);
});

test('the names a page relies on', () => {
    for (const name of ['btn', 'btn-primary', 'btn-danger-outline', 'btn-lg', 'btn-square', 'badge-success-soft', 'card', 'alert-info', 'callout-warning', 'input', 'textarea', 'select', 'checkbox', 'radio', 'switch', 'field', 'label', 'avatar', 'progress', 'spinner', 'breadcrumbs', 'accordion', 'tbl', 'btn-group', 'navlist-item', 'timeline-item']) {
        assert.ok(generated.names.includes(name), name);
    }
});

test('utilities win over the short classes, which are in the components layer', () => {
    assert.match(generated.sheet, /^\/\*[^]*?\*\/\n@layer components \{\n[^]*\n\}\n$/);
});

test('icons.css has an image for each of its names, and icons.css in dist is the same', () => {
    const icons = read('../src/icons.css');
    const [list] = /^(?:\.icon-[\w-]+,?)+(?=\{)/m.exec(icons);
    for (const name of list.split(',')) assert.ok(icons.includes(`${name}{--nk-icon:url("data:image/svg+xml,%3Csvg `), name);
    assert.equal(read('../dist/icons.css'), icons);
    if (!existsSync(path('../../../vendor/wireui/heroicons'))) return;
    const count = execFileSync('ls', [path('../../../vendor/wireui/heroicons/src/views/components/outline')], { encoding: 'utf8' }).trim().split('\n').length;
    assert.ok(list.split(',').length >= count);
});
