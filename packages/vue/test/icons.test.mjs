import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElementBlock, createElementVNode, h, inject, openBlock } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { Alert, Badge, Button, ContextMenuItem, DropdownItem, Input, ThemeSwitcher } from '../dist/index.js';

/**
 * Icons as the icon sets write them. Heroicons' are functions without props, and Vue hands
 * those a class, a style and listeners only: the data-slot the styles place an icon by has to
 * be written on what they draw. Lucide's are functions too, that pass on what they are given.
 */
const Hero = () => (openBlock(), createElementBlock('svg', { 'aria-hidden': 'true', 'data-slot': 'icon' }, [createElementVNode('path', { d: 'M1 1' })]));
const Lucide = (props) => h('svg', { ...props, class: ['lucide', props.class] }, [h('path', { d: 'M1 1' })]);
const Component = { render: () => h('svg', { 'data-slot': 'icon' }) };
const ICONS = { Hero, Lucide, Component };

const svgs = (html) => [...html.matchAll(/<svg[^>]*>/g)].map(([tag]) => tag);
const slot = (tag) => /data-slot="([^"]*)"/.exec(tag)?.[1];

for (const [name, icon] of Object.entries(ICONS)) {
    test(`${name}: a field's icons keep the slots that place them, by prop, by element or by slot`, async () => {
        const ways = {
            prop: h(Input, { leftIcon: icon, rightIcon: icon }),
            element: h(Input, { leftIcon: h(icon), rightIcon: h(icon) }),
            slot: h(Input, null, { leftIcon: () => h(icon), rightIcon: () => h(icon) }),
        };
        for (const [way, field] of Object.entries(ways)) assert.deepEqual(svgs(await renderToString(field)).map(slot), ['left-icon', 'input-option'], way);
    });

    test(`${name}: a button's icon has its slot and its classes, once`, async () => {
        for (const props of [{ icon }, { icon: h(icon, { class: 'mine' }) }]) {
            const [tag] = svgs(await renderToString(h(Button, props, () => 'Save')));
            assert.equal(slot(tag), 'left-icon');
            assert.equal(tag.match(/size-4/g)?.length, 1, tag);
            assert.equal(tag.includes('mine'), props.icon !== icon);
        }
        assert.equal(slot(svgs(await renderToString(h(Badge, { icon }, () => 'New')))[0]), 'badge-icon');
    });
}

test('a function that draws with slots or what is provided still does', async () => {
    const Themed = (_, { slots }) => h('svg', { 'data-theme': inject('theme', 'none') }, slots.default?.());
    const out = await renderToString(h({ setup: () => () => h(Input, null, { leftIcon: () => h(Themed, null, () => h('path', { d: 'M2 2' })) }) }));
    assert.match(out, /<svg data-theme="none"[^>]*data-slot="left-icon"[^>]*><path d="M2 2"/);
});

// As in React. The view declares `icon` and never reads it: Blade draws one all the same.
test('an alert takes false for no icon', async () => {
    const said = [];
    const warn = console.warn;
    console.warn = (...line) => said.push(line.join(' '));
    try {
        assert.equal(svgs(await renderToString(h(Alert, { icon: false }, () => 'Saved'))).length, 0);
        assert.equal(svgs(await renderToString(h(Alert, null, () => 'Saved'))).length, 1);
    } finally {
        console.warn = warn;
    }
    assert.deepEqual(said, []);
});

/** The classes Blade gives a menu's icon, and the size its view writes where they hold none. */
for (const [name, icon] of Object.entries(ICONS)) {
    test(`${name}: an icon marked "icon", as Heroicons mark theirs, has its classes and its size`, async () => {
        const [entry] = svgs(await renderToString(h(ContextMenuItem, { label: 'Copy', icon })));
        assert.equal(slot(entry), 'icon');
        assert.equal(entry.match(/size-4/g)?.length, 1, entry);

        const size = (tag) => [/ width="(\d+)"/.exec(tag)?.[1], / height="(\d+)"/.exec(tag)?.[1]].join();
        const drawn = async (node) => svgs(await renderToString(node)).map(size);
        assert.deepEqual(await drawn(h(DropdownItem, { icon }, () => 'Edit')), ['20,20']);
        assert.deepEqual(await drawn(h(Badge, { icon }, () => 'New')), ['16,16']);
        assert.deepEqual(await drawn(h(Input, { prefixIcon: icon, rightIcon: icon })), ['24,24', '24,24']);
        for (const [iconVariant, size] of [['mini', '20,20'], ['micro', '16,16'], ['unknown', '24,24']]) assert.deepEqual([...new Set(await drawn(h(ThemeSwitcher, { darkIcon: icon, lightIcon: icon, iconVariant })))], [size]);
        assert.deepEqual(await drawn(h(DropdownItem, { icon: h('svg', { width: 12, height: 12 }) }, () => 'Edit')), ['12,12']);
    });
}
