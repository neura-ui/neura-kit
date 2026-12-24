import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { NAMES, componentOf } from '../src/components/names.ts';

/**
 * The classes the script draws a component for are free: no other class of the kit has their
 * name, or an element styled with it would become a component.
 */

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const mounted = Object.entries(NAMES).flatMap(([name, options]) => [name, ...options.split(' ').filter(Boolean).map((option) => `${name}-${option}`)]);
const has = (css, name) => new RegExp(`\\.${name}(?![\\w-])`).test(css);

test('no class is both drawn by CSS alone and by the script', () => {
    const css = read('../../laravel/resources/css/classes.css');

    assert.ok(has(css, 'btn-primary'));
    assert.deepEqual(mounted.filter((name) => has(css, name)), []);
});

test("the kit's own CSS has none of them, but the diagram's root", () => {
    const css = read('../../theme/dist/neura-kit.css');

    // A diagram once drawn has the class `flow`; it is known, and not drawn again.
    assert.deepEqual(mounted.filter((name) => has(css, name)), ['flow']);
});

test('the markup of the snippets has none of them', () => {
    const folder = new URL('../snippets/', import.meta.url);

    for (const file of readdirSync(folder)) {
        const classes = [...readFileSync(new URL(file, folder), 'utf8').matchAll(/class="([^"]*)"/g)].flatMap(([, list]) => list.split(/\s+/));
        assert.deepEqual(classes.filter((name) => mounted.includes(name)), [], file);
    }
});

test('every name has its component, and every component its name', () => {
    const registry = [...read('../src/components/registry.ts').matchAll(/^ {4}'?([\w-]+)'?: \{ load/gm)].map(([, name]) => name);

    assert.deepEqual(registry.toSorted(), Object.keys(NAMES).toSorted());
});

test('an option listed with a component stands for it on its own', () => {
    assert.equal(componentOf('tabs-pills'), 'tabs');
    assert.equal(componentOf('calendar-range'), 'calendar');
    assert.equal(componentOf('tabs-list'), 'tabs-list');
    assert.equal(componentOf('btn-primary'), undefined);
    assert.equal(componentOf('tabs-unheard-of'), undefined);
});
