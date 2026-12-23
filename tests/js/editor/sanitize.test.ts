import '../support/alpine-dom.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';

// After the page's globals: the script reads them as it loads.
const { isSafeImageSrc, isSafeUrl, sanitizeHtml, sanitizeRegion } = await import('../../../packages/laravel/resources/js/features/editor/native/sanitize.ts');
const { fromValue } = await import('../../../packages/laravel/resources/js/features/editor/native/serialize.ts');
const { applyMark, toggleMark } = await import('../../../packages/laravel/resources/js/features/editor/native/marks.ts');

const SCRIPTS = ['javascript:alert(1)', ' JavaScript:alert(1)', 'java\tscript:alert(1)', 'java\nscript:alert(1)', 'jav\ra\tscript:alert(1)', '\u0001javascript:alert(1)', '\u0000 \u001fjavascript:alert(1)', 'vbscript:x', 'data:text/html,<script>alert(1)</script>', 'blob:https://x/1', 'file:///etc/passwd'];
const ADDRESSES = ['https://neura.test/a?b=1#c', 'http://localhost:3000', 'mailto:ada@neura.test', 'tel:+33123456789', '/a', '#a', '?a', '//cdn.test/a', 'a/b:c', 'page.html'];
const html = (fragment: DocumentFragment) => {
    const host = document.createElement('div');
    host.append(fragment);
    return host.innerHTML;
};

test('an address is judged as a browser reads it, tabs and control characters aside', () => {
    for (const address of SCRIPTS) assert.equal(isSafeUrl(address), false, JSON.stringify(address));
    for (const address of ADDRESSES) assert.equal(isSafeUrl(address), true, address);
    assert.equal(isSafeUrl(''), false);
    assert.equal(isSafeImageSrc('data:image/png;base64,AA=='), true);
    assert.equal(isSafeImageSrc('blob:https://x/1'), true);
    assert.equal(isSafeImageSrc('java\tscript:alert(1)'), false);
    assert.equal(isSafeImageSrc('data:text/html;base64,AA=='), false);
});

test('a link or a picture with a script for address loses it, in HTML and in a JSON document', () => {
    for (const address of SCRIPTS) {
        const link = document.createElement('a');
        link.setAttribute('href', address);
        link.textContent = 'x';
        assert.doesNotMatch(html(sanitizeHtml(`<p>${link.outerHTML}</p>`)), /href/, JSON.stringify(address));
        const doc = {
            type: 'doc',
            content: [
                { type: 'paragraph', content: [{ type: 'text', text: 'x', marks: [{ type: 'link', attrs: { href: address } }] }] },
                ...(address.startsWith('blob:') ? [] : [{ type: 'image', attrs: { src: address, original: address, crop: '10,10,10,10', alt: '' } }]),
            ],
        };
        for (const value of [doc, JSON.stringify(doc)]) assert.doesNotMatch(html(fromValue(value, 'json')), /href|src|data-original|data-crop/, JSON.stringify(address));
    }
    for (const address of ADDRESSES) {
        const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'x', marks: [{ type: 'link', attrs: { href: address } }] }] }, { type: 'image', attrs: { src: address } }] };
        const drawn = document.createElement('div');
        drawn.append(fromValue(doc, 'json'));
        assert.equal(drawn.querySelector('a')!.getAttribute('href'), address);
        assert.equal(drawn.querySelector('img')!.getAttribute('src'), address);
    }
});

test("a script's address makes no link, whoever asks", () => {
    const root = document.createElement('div');
    root.innerHTML = '<p>Hello</p>';
    const all = () => {
        const range = document.createRange();
        range.selectNodeContents(root.querySelector('p')!);
        return range;
    };
    for (const address of SCRIPTS) {
        toggleMark(root, all(), 'link', address);
        applyMark(root, all(), 'link', address);
        assert.equal(root.innerHTML, '<p>Hello</p>', JSON.stringify(address));
    }
    toggleMark(root, all(), 'link', '/a');
    assert.equal(root.querySelector('a')!.getAttribute('href'), '/a');
});

test("a header keeps the app's HTML to the letter when nothing in it runs", () => {
    for (const region of [
        '',
        'Neura & sons',
        '<b style="color: red">Neura</b> <span data-nk-field="page"></span>',
        '<a href="https://neura.test/">site</a> <a href="">none</a> <img alt="logo" src="data:image/svg+xml;base64,AA==">',
        '<svg viewBox="0 0 20 20" aria-hidden="true"><title>Logo</title><circle cx="10" cy="10" r="8" fill="none"></circle><use href="#mark"></use></svg>',
        '<table class="w-full"><tbody><tr><td align="left">A</td></tr></tbody></table>',
        '<br/>an  unclosed <b>tag',
    ]) assert.equal(sanitizeRegion(region), region);
    assert.equal(sanitizeRegion(null), '');
});

test('a header loses what runs: scripts, handlers, addresses, what Alpine and Livewire read, SVG animations', () => {
    const gone: [string, string][] = [
        ['a <img src="x" onerror="alert(1)">', 'a <img src="x">'],
        ['a<script>alert(1)</script>', 'a'],
        ['<script>alert(1)</script><style>p{}</style><link rel="stylesheet" href="/x.css"><base href="//x">a', 'a'],
        ['<iframe srcdoc="<script>alert(1)</script>"></iframe><object data="x"></object><embed src="x">a', 'a'],
        ['<form action="//x"><input name="password"></form>a', 'a'],
        ['<span x-data="{}" x-init="alert(1)">a</span>', '<span>a</span>'],
        ['<b @click="alert(1)" :title="alert(1)" x-on:click="alert(1)">a</b>', '<b>a</b>'],
        ['<b wire:init="wipe" wire:click.prevent="wipe">a</b>', '<b>a</b>'],
        ['<a href="java\tscript:alert(1)">a</a>', '<a>a</a>'],
        ['<img src="data:text/html,x"><a href="data:image/svg+xml;base64,AA==">a</a>', '<img><a>a</a>'],
        ['<template><img src="x" onerror="alert(1)"></template><noscript><img src="x" onerror="alert(1)"></noscript>a', 'a'],
    ];
    for (const [given, kept] of gone) assert.equal(sanitizeRegion(given), kept, given);
    for (const animation of ['animate', 'set']) {
        const svg = sanitizeRegion(`<svg><a><${animation} attributeName="href" values="javascript:alert(1)" to="javascript:alert(1)"></${animation}><text>a</text></a></svg>`);
        assert.doesNotMatch(svg, /javascript|animate|<set/);
        assert.match(svg, /<text>a<\/text>/);
    }
});
