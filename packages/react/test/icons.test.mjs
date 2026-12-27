import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Badge, DropdownItem, Input, ThemeSwitcher } from '../dist/index.js';

/** An icon as Heroicons write them: no width or height, and a data-slot of its own. */
const Hero = (props) => h('svg', { 'aria-hidden': 'true', 'data-slot': 'icon', ...props }, h('path', { d: 'M1 1' }));

const sizes = (node) => [...renderToStaticMarkup(node).matchAll(/<svg[^>]*>/g)].map(([tag]) => [/ width="(\d+)"/.exec(tag)?.[1], / height="(\d+)"/.exec(tag)?.[1]].join());

test('an icon has the size its Blade view writes where the classes hold none', () => {
    const icon = h(Hero);

    assert.deepEqual(sizes(h(DropdownItem, { icon }, 'Edit')), ['20,20']);
    assert.deepEqual(sizes(h(Badge, { icon }, 'New')), ['16,16']);
    assert.deepEqual(sizes(h(Badge, { icon, iconVariant: 'mini' }, 'New')), ['20,20']);
    assert.deepEqual(sizes(h(Input, { prefixIcon: icon, rightIcon: icon })), ['24,24', '24,24']);
    assert.deepEqual(sizes(h(ThemeSwitcher, { darkIcon: icon, lightIcon: icon })).slice(0, 2), ['20,20', '20,20']);
});

test("the theme switcher's icons take the size of their variant", () => {
    const icon = h(Hero);

    for (const [iconVariant, size] of [['mini', '20,20'], ['micro', '16,16'], ['unknown', '24,24']]) {
        assert.deepEqual([...new Set(sizes(h(ThemeSwitcher, { darkIcon: icon, lightIcon: icon, iconVariant })))], [size]);
    }
});

test('an icon that has a size keeps it', () => {
    assert.deepEqual(sizes(h(DropdownItem, { icon: h(Hero, { width: 12, height: 12 }) }, 'Edit')), ['12,12']);
});
