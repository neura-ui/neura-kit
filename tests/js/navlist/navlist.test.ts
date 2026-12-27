import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { laravelUrl, navlistActive, navlistItemClass, navlistItemLabel } from '../../../packages/shared/src/navlist.ts';

/**
 * The navigation list's current-page test, held to Laravel: url($href) for each link under
 * two roots, and whether <neura::navlist.item> came out active for each page, link and
 * pattern, rendered by PHP (url()->current() of a request to the page): the answers in
 * tests/fixtures/navlist-urls.json, from tests/Feature/NavlistUrlParityTest.php.
 */

const { urls: URLS, active: ACTIVE } = JSON.parse(readFileSync(new URL('../../fixtures/navlist-urls.json', import.meta.url), 'utf8')) as {
    urls: Record<string, Record<string, string>>;
    // [page, href, activePattern, active]
    active: Array<[string, string, string | null, boolean]>;
};

test('laravelUrl: url($href) as Laravel writes it, under each root', () => {
    for (const [root, table] of Object.entries(URLS)) for (const [href, url] of Object.entries(table)) assert.equal(laravelUrl(href, root), url, `${root} ${JSON.stringify(href)}`);
});

test('navlistActive: the item the view marks active, for each page, link and pattern', () => {
    for (const [page, href, pattern, active] of ACTIVE) assert.equal(navlistActive(href, pattern, page), active, `${page} ${href} ${pattern}`);
});

test('navlistActive: a page given as a path, the same answers against the same paths', () => {
    assert.equal(navlistActive('/orders', null, '/orders/'), true);
    assert.equal(navlistActive('/orders', null, '/orders?page=2'), true);
    assert.equal(navlistActive('/', null, '/'), true);
    assert.equal(navlistActive('/orders/7', '/orders/*', '/orders'), true);
    assert.equal(navlistActive('/a', null, '/b'), false);
    assert.equal(navlistActive('#', null, '/'), false);
});

test('navlistItemLabel: the badge in brackets, only when PHP would print it', () => {
    assert.equal(navlistItemLabel('Inbox', 3), 'Inbox (3)');
    assert.equal(navlistItemLabel('Inbox', '0'), 'Inbox');
    assert.equal(navlistItemLabel('Inbox', 0), 'Inbox');
    assert.equal(navlistItemLabel('Inbox', ''), 'Inbox');
    assert.equal(navlistItemLabel(null, 2), ' (2)');
});

test('navlistItemClass: an unknown colour styles the item as neutral; rail without a colour', () => {
    const neutral = navlistItemClass({}).className;
    assert.equal(navlistItemClass({ color: 'pink' }).className, neutral);
    assert.equal(navlistItemClass({ color: '' }).className, neutral);
    assert.match(navlistItemClass({ variant: 'rail' }).className, /relative z-0/);
    assert.doesNotMatch(navlistItemClass({ variant: 'rail', color: 'primary' }).className, /relative z-0/);
    assert.match(navlistItemClass({}, { components: { navlist: { size: 'lg', variant: 'rail' } } }).className, /relative z-0/);
    assert.equal(navlistItemClass({}, { components: { navlist: { size: 'lg' } } }).text, 'text-lg');
});
