import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { Button, NeuraKitProvider } from '../dist/index.js';

/**
 * <Button> against tests/fixtures/button-styles.json, the classes the Blade view renders:
 * the button's own and its left icon's, for the same props and config.
 */
const fixture = JSON.parse(readFileSync(new URL('../../../tests/fixtures/button-styles.json', import.meta.url), 'utf8'));

const camel = (name) => name.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
const decode = (text) => text.replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, '&');

for (const entry of fixture) {
    test(`button: ${entry.name}`, () => {
        const props = {};
        for (const [key, value] of Object.entries(entry.props ?? {})) {
            const name = key === 'class' ? 'className' : camel(key);
            // An icon is an element in React; the name only matters to Blade's icon set.
            props[name] = name === 'icon' || name === 'iconAfter' ? h('svg', { 'data-name': value }) : value;
        }
        const slot = entry.slot ?? 'Save';
        const html = renderToStaticMarkup(
            h(NeuraKitProvider, { config: { style: entry.style, components: { button: entry.config ?? {} } } },
                h(Button, props, slot === '' ? null : slot)),
        );

        assert.equal(decode(/^<button[^>]*?\sclass="([^"]*)"/.exec(html)[1]), entry.class);
        const icon = /<svg[^>]*data-slot="left-icon"[^>]*>/.exec(html) ?? /<svg[^>]*class="[^"]*"[^>]*data-slot="left-icon"[^>]*>/.exec(html);
        assert.equal(icon ? decode(/\sclass="([^"]*)"/.exec(icon[0])[1]) : null, entry.iconClass);
        assert.equal(/<span class="inline-flex items-center">/.test(html), slot !== '', 'label wrapper');
    });
}

test('a link, a div and the loading state', () => {
    const link = renderToStaticMarkup(h(Button, { href: '/docs' }, 'Docs'));
    assert.match(link, /^<a [^>]*href="\/docs"/);
    assert.doesNotMatch(link, /role="button"/);
    assert.match(renderToStaticMarkup(h(Button, { as: 'a' }, 'Go')), /^<a [^>]*role="button"/);
    assert.match(renderToStaticMarkup(h(Button, { as: 'div' }, 'Box')), /^<div /);

    const busy = renderToStaticMarkup(h(Button, { loading: true, disabled: true }, 'Save'));
    assert.match(busy, /aria-busy="true"/);
    assert.match(busy, /aria-disabled="true"/);
    assert.match(busy, /disabled=""/);
    assert.match(busy, /<div class="absolute inset-0 hidden items-center justify-center" data-loading="true">/);
    assert.match(renderToStaticMarkup(h(Button, null, 'Save')), /type="button"/);
    assert.match(renderToStaticMarkup(h(Button, { type: 'submit' }, 'Save')), /type="submit"/);
});
