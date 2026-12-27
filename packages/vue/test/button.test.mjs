import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Comment, h } from 'vue';
import { renderToString } from 'vue/server-renderer';

import { Button, NeuraKitProvider } from '../dist/index.js';

/**
 * <Button> against tests/fixtures/button-styles.json, the classes the Blade view renders:
 * the button's own and its left icon's, for the same props and config.
 */
const fixture = JSON.parse(readFileSync(new URL('../../../tests/fixtures/button-styles.json', import.meta.url), 'utf8'));

const camel = (name) => name.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
const decode = (text) => text.replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const html = (vnode) => renderToString(vnode);

for (const entry of fixture) {
    test(`button: ${entry.name}`, async () => {
        const props = {};
        for (const [key, value] of Object.entries(entry.props ?? {})) {
            const name = key === 'class' ? 'class' : camel(key);
            // An icon is a vnode in Vue; the name only matters to Blade's icon set.
            props[name] = name === 'icon' || name === 'iconAfter' ? h('svg', { 'data-name': value }) : value;
        }
        const slot = entry.slot ?? 'Save';
        const out = await html(
            h(NeuraKitProvider, { config: { style: entry.style, components: { button: entry.config ?? {} } } }, () =>
                h(Button, props, slot === '' ? undefined : () => slot)),
        );

        assert.equal(decode(/^(?:<!--\[-->)?<button[^>]*?\sclass="([^"]*)"/.exec(out)[1]), entry.class);
        const icon = /<svg[^>]*data-slot="left-icon"[^>]*>/.exec(out);
        assert.equal(icon ? decode(/\sclass="([^"]*)"/.exec(icon[0])[1]) : null, entry.iconClass);
        assert.equal(/<span class="inline-flex items-center">/.test(out), slot !== '', 'label wrapper');
    });
}

test('icons from slots, props or components, and blank slots', async () => {
    const Star = { render: () => h('svg', { class: 'star' }) };
    const fromSlot = await html(h(Button, null, { default: () => 'Go', icon: () => h('svg', { id: 'a' }), 'icon-after': () => h('svg', { id: 'b' }) }));
    assert.match(fromSlot, /<svg id="a" class="size-4" data-slot="left-icon">/);
    assert.match(fromSlot, /<svg id="b" class="size-4" data-slot="right-icon">/);
    const fromComponent = await html(h(Button, { icon: Star }, () => 'Go'));
    assert.match(fromComponent, /<svg class="star size-4" data-slot="left-icon">/);
    // Only an icon: squared, no label wrapper; a false v-if leaves a comment, not a label.
    const squared = await html(h(Button, { icon: Star }, { default: () => [h(Comment, 'v-if'), ' '] }));
    assert.doesNotMatch(squared, /inline-flex items-center">/);
    assert.match(squared, /\sw-8 h-8\s/, 'square: as wide as it is tall');
});

test('a slot only counts when it renders something', async () => {
    const plain = await html(h(Button, null, () => 'Save'));
    const blankIcon = await html(h(Button, null, { default: () => 'Save', icon: () => [h(Comment, 'v-if')], 'icon-after': () => [' '] }));
    const classOf = (out) => /^(?:<!--\[-->)?<button[^>]*?\sclass="([^"]*)"/.exec(out)[1];
    assert.equal(classOf(blankIcon), classOf(plain), 'no icon padding for an icon that is not there');
    assert.doesNotMatch(blankIcon, /data-slot="(left|right)-icon"/);

    const { Spinner } = await import('../dist/index.js');
    const bare = await html(h(Spinner, null, { label: () => [h(Comment, 'v-if')] }));
    assert.match(bare, /^<div class="inline-block size-6/, 'no label wrapper for an empty label slot');
    const labelled = await html(h(Spinner, { label: 'Wait' }, { label: () => [h(Comment, 'v-if')] }));
    assert.match(labelled, /<span class="text-sm text-primary-500">Wait<\/span>/, 'the prop, when the slot is empty');
});

test('a link, a div and the loading state', async () => {
    const link = await html(h(Button, { href: '/docs' }, () => 'Docs'));
    assert.match(link, /^<a [^>]*href="\/docs"/);
    assert.doesNotMatch(link, /role="button"/);
    assert.match(await html(h(Button, { as: 'a' }, () => 'Go')), /^<a [^>]*role="button"/);
    assert.match(await html(h(Button, { as: 'div' }, () => 'Box')), /^<div /);

    const busy = await html(h(Button, { loading: true, disabled: true }, () => 'Save'));
    assert.match(busy, /aria-busy="true"/);
    assert.match(busy, /aria-disabled="true"/);
    assert.match(busy, /\sdisabled[\s>]/);
    assert.match(busy, /<div class="absolute inset-0 hidden items-center justify-center" data-loading="true">/);
    assert.match(await html(h(Button, null, () => 'Save')), /type="button"/);
    assert.match(await html(h(Button, { type: 'submit' }, () => 'Save')), /type="submit"/);
});
