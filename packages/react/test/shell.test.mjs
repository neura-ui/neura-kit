import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { act, cleanup, errors, h, kit, render, teardown, until, wait } from './support/dom.mjs';
import { bladeRoot, compare } from '../../shared/test/markup.mjs';
import { freeze, likeABrowser, play, stubMedia, teleported } from '../../shared/test/live.mjs';
import { navlistOptions } from '../../shared/test/described.mjs';
import { shellCases } from './support/shell.mjs';
import { shellPage } from './support/hydrated-trail.mjs';

/**
 * The app shell against the Blade views as Alpine runs them (tests/fixtures/layout-states.json,
 * from tests/js/parity/layout-states.test.ts): each state drawn on a screen of its width, with
 * the folded sidebar in storage or not, played, then compared element by element, with what
 * it left in storage. Then a page served from the server, its script run before React
 * hydrates, and what the shell does that the states do not show.
 */

const KEY = '_x_collapsedSidebar';
const media = stubMedia(window);
likeABrowser(window);
const stand = () => h('svg', null, h('path'));
const CASES = shellCases(kit, h, stand);
const states = JSON.parse(readFileSync(new URL('../../../tests/fixtures/layout-states.json', import.meta.url), 'utf8'));
const pause = (ms) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));
const options = navlistOptions({ name: 'shell', component: 'navlist', props: {} });
const tips = () => [...document.body.querySelectorAll(':scope > [role=tooltip]')];

afterEach(async () => {
    await cleanup();
    for (const tip of tips()) tip.remove();
    localStorage.clear();
    media.reset();
});
after(teardown);

for (const state of states) {
    test(`shell: ${state.name.replace(/^shell(, )?:?\s*/, '')}`, async () => {
        if (state.storage !== undefined) localStorage.setItem(KEY, state.storage);
        media.reset({ width: state.width, coarse: !!state.coarse });
        const { host } = await render(CASES[state.case]());
        const mine = host.firstElementChild;
        await play(mine, state.steps, { wrap: (fn) => act(fn), wait: pause });
        await pause(30);
        const body = { bladeTeleported: (state.body ?? []).map(bladeRoot), teleported: teleported(document, host).map(freeze) };
        compare(bladeRoot(state.html), freeze(mine), { live: true, ...options, ...body });
        assert.equal(localStorage.getItem(KEY), state.stored, 'what it left in storage');
    });
}

test('a page served folded hydrates without a mismatch, from its first paint, on a phone and a tablet too; what is remembered stays', async () => {
    // The server's HTML from a process with no page, as a real server has none.
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'shell'], { encoding: 'utf8' });
    assert.match(html, /<script>/, 'the runtime script is served');
    assert.doesNotMatch(html.split('<script>')[0], /\sdata-(collapsed|in-mobile|in-tablet|sidebar-open)[=\s>]/, 'the server knows no screen');
    const { hydrateRoot } = await import('react-dom/client');
    const marks = (el) => Object.fromEntries([...el.attributes].filter((a) => /^data-(collapsed|in-mobile|in-tablet|sidebar-open)$/.test(a.name)).map((a) => [a.name, a.value]));

    for (const { width, stored, script, hydrated, after: kept } of [
        { width: 1280, stored: 'true', script: { 'data-collapsed': 'true' }, hydrated: { 'data-collapsed': 'true' }, after: 'true' },
        { width: 1280, stored: 'false', script: {}, hydrated: {}, after: 'false' },
        { width: 500, stored: 'true', script: { 'data-in-mobile': 'true' }, hydrated: { 'data-in-mobile': 'true' }, after: 'true' },
        { width: 900, stored: null, script: { 'data-in-tablet': 'true', 'data-collapsed': 'true' }, hydrated: { 'data-in-tablet': 'true', 'data-collapsed': 'true' }, after: 'false' },
    ]) {
        localStorage.clear();
        if (stored !== null) localStorage.setItem(KEY, stored);
        media.reset({ width });
        const host = document.createElement('div');
        host.innerHTML = html;
        document.body.appendChild(host);
        // As a browser reads the page: the script runs before any framework.
        for (const el of host.querySelectorAll('script')) new Function(el.textContent)();
        const layout = host.querySelector('[data-slot=layout]');
        assert.deepEqual(marks(layout), script, `${width}: the script's marks`);

        const recovered = [];
        let root;
        await act(async () => {
            root = hydrateRoot(host, await shellPage(h, kit), { onRecoverableError: (error) => recovered.push(String(error)) });
        });
        assert.deepEqual(recovered, [], `${width}: no hydration mismatch`);
        assert.equal(host.querySelector('[data-slot=layout]'), layout, 'the same element, hydrated');
        assert.deepEqual(marks(layout), hydrated, `${width}: the screen and the storage read`);
        assert.equal(localStorage.getItem(KEY), kept);
        assert.equal(host.querySelector('script') === null, true, 'the script goes once React runs the page');
        // Hydrated, it runs: the toggle folds or opens.
        await act(async () => host.querySelector(width < 768 ? '[data-slot=header] [data-slot=sidebar-toggle]' : '[data-slot=sidebar-header] [data-slot=sidebar-toggle]').click());
        assert.equal(width < 768 ? layout.getAttribute('data-sidebar-open') : String(layout.hasAttribute('data-collapsed')), width < 768 ? 'true' : String(!hydrated['data-collapsed']));
        await act(async () => root.unmount());
        host.remove();
    }
    assert.deepEqual(errors, []);
});

test('the header layout not given collapsable still opens its drawer on a phone', async () => {
    media.reset({ width: 500 });
    const { Layout, LayoutHeader, Sidebar } = kit;
    const { host } = await render(h(Layout, { variant: 'with-sidebar-header' }, h(LayoutHeader, null, 'T'), h(Sidebar, null, h('a', { href: '#x' }, 'X'))));
    const layout = host.firstElementChild;
    assert.equal(layout.getAttribute('data-in-mobile'), 'true');
    await act(async () => host.querySelector('[data-slot=sidebar-toggle]').click());
    assert.equal(layout.getAttribute('data-sidebar-open'), 'true');
    await pause(30);
    assert.equal(host.querySelector('.bg-surface-overlay').style.display, '', 'the overlay shows');
    await act(async () => host.querySelector('.bg-surface-overlay').click());
    assert.equal(layout.hasAttribute('data-sidebar-open'), false);
    // It never folds: no data-collapsed, whatever the storage says.
    localStorage.setItem(KEY, 'true');
    media.resize(1280);
    await pause(10);
    await act(async () => host.querySelector('[data-slot=sidebar-toggle]').click());
    assert.equal(layout.hasAttribute('data-collapsed'), false);
});

test('a sidebar that cannot fold does not fold on a touch screen', async () => {
    media.reset({ width: 1280, coarse: true });
    const { Layout, Sidebar } = kit;
    const { host } = await render(h(Layout, { collapsable: true }, h(Sidebar, { collapsable: false }, h('p', null, 'Menu'))));
    await act(async () => host.querySelector('p').click());
    assert.equal(host.firstElementChild.hasAttribute('data-collapsed'), false);
    assert.equal(localStorage.getItem(KEY), 'false');
});

test('a mouse click in a sidebar that folds does not fold it; a tap does', async () => {
    media.reset({ width: 1280 });
    const { Layout, Sidebar } = kit;
    const { host } = await render(h(Layout, { collapsable: true }, h(Sidebar, null, h('p', null, 'Menu'))));
    await act(async () => host.querySelector('p').click());
    assert.equal(host.firstElementChild.hasAttribute('data-collapsed'), false, 'a mouse');
    await cleanup();
    media.reset({ width: 1280, coarse: true });
    const tapped = await render(h(Layout, { collapsable: true }, h(Sidebar, null, h('p', null, 'Menu'))));
    await act(async () => tapped.host.querySelector('p').click());
    assert.equal(tapped.host.firstElementChild.getAttribute('data-collapsed'), 'true', 'a finger');
});

test('a finger on a link or a control of the sidebar does only what it does: the sidebar stays as it is', async () => {
    media.reset({ width: 900, coarse: true });
    const { Layout, Sidebar } = kit;
    const { host } = await render(h(Layout, { collapsable: true }, h(Sidebar, null, h('a', { href: '#x' }, 'X'), h('button', { type: 'button' }, 'B'))));
    for (const el of ['[data-slot=sidebar] a', '[data-slot=sidebar] button']) await act(async () => host.querySelector(el).click());
    assert.equal(host.firstElementChild.getAttribute('data-collapsed'), 'true');
});

test('Escape shuts the drawer, on a phone; the toggles say what they opened', async () => {
    media.reset({ width: 500 });
    const { host } = await render(CASES['layout: an app']());
    const layout = host.firstElementChild;
    const toggle = host.querySelector('[data-slot=header] [data-slot=sidebar-toggle]');
    // jsdom lays nothing out: this one is the button in sight.
    Object.defineProperty(toggle, 'offsetParent', { value: layout });
    const escape = () => act(async () => window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape' })));
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');
    await escape();
    assert.ok(document.activeElement !== toggle, 'nothing to shut: the focus stays where it is');
    await act(async () => toggle.click());
    assert.equal(toggle.getAttribute('aria-expanded'), 'true');
    await escape();
    assert.equal(layout.hasAttribute('data-sidebar-open'), false);
    assert.ok(document.activeElement === toggle, 'the focus is back on its button');
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');
});

test('the overlay fades in and out with the x-transition classes of Blade’s', async () => {
    media.reset({ width: 500 });
    const { host } = await render(CASES['layout: an app, sidebar only']());
    const overlay = host.querySelector('.bg-surface-overlay');
    const seen = [];
    const watch = new MutationObserver((records) => seen.push(...records.map((r) => r.oldValue)));
    watch.observe(overlay, { attributes: true, attributeFilter: ['class'], attributeOldValue: true });
    await act(async () => host.querySelector('[data-slot=header] [data-slot=sidebar-toggle]').click());
    assert.ok(await until(() => overlay.className === 'fixed inset-0 bg-surface-overlay z-40 md:hidden', 2000), 'shown');
    await act(async () => overlay.click());
    assert.ok(await until(() => overlay.style.display === 'none' && overlay.className === 'fixed inset-0 bg-surface-overlay z-40 md:hidden', 2000), 'hidden, at rest');
    watch.disconnect();
    const set = (text) => [...new Set(text.split(/\s+/).filter(Boolean))].sort().join(' ');
    const base = 'fixed inset-0 bg-surface-overlay z-40 md:hidden';
    const classes = [...seen, overlay.getAttribute('class')].map(set);
    for (const stage of ['transition-opacity duration-standard ease-enter opacity-0', 'transition-opacity duration-standard ease-enter opacity-100', 'transition-opacity duration-fast ease-standard opacity-100', 'transition-opacity duration-fast ease-standard opacity-0'])
        assert.ok(classes.includes(set(`${stage} ${base}`)), `${stage} (seen: ${classes.join(' | ')})`);
    assert.equal(set(overlay.getAttribute('class')), set(base), 'at rest');
    assert.equal(overlay.style.display, 'none', 'hidden again');
});

test('a layout without a sidebar keeps no marks of the screen or the rail', async () => {
    const { Layout } = kit;
    localStorage.setItem(KEY, 'true');
    for (const width of [500, 900, 1280]) {
        media.reset({ width });
        const { host } = await render(h(Layout, { variant: 'without-sidebar', collapsable: true }, 'Hi'));
        const marks = [...host.firstElementChild.attributes].map((a) => a.name).filter((n) => /^data-(collapsed|in-mobile|in-tablet|sidebar-open)$/.test(n));
        assert.deepEqual(marks, [], `${width}px`);
        await cleanup();
    }    // A layout that loses its sidebar after mount lets its marks go.
    media.reset({ width: 500 });
    const { host, rerender } = await render(h(Layout, { collapsable: true }, 'Hi'));
    assert.equal(host.firstElementChild.getAttribute('data-in-mobile'), 'true');
    await rerender(h(Layout, { variant: 'without-sidebar', collapsable: true }, 'Hi'));
    assert.equal(host.firstElementChild.hasAttribute('data-in-mobile'), false, 'after losing its sidebar');
});

test('a blank brand draws no brand row, as Blade’s filled()', async () => {
    const { Sidebar } = kit;
    for (const brand of ['', '   ', null, false, undefined]) {
        const { host } = await render(h(Sidebar, { brand }, 'Menu'));
        assert.equal(host.querySelector('[data-slot=sidebar-header]') === null, true, JSON.stringify(brand));
        await cleanup();
    }
    const { host } = await render(h(Sidebar, { brand: 0 }, 'Menu'));
    assert.equal(host.querySelector('[data-slot=sidebar-brand]').textContent, '0', '0 is a brand (filled(0) is true)');
});

test('a click in a portal from the sidebar is not the sidebar’s; a popover trigger’s link leaves the drawer open', async () => {
    media.reset({ width: 500 });
    const { Layout, Sidebar, Popover, PopoverTrigger, PopoverOverlay, useLayout } = kit;
    const { createPortal } = await import('react-dom');
    const away = document.createElement('div');
    document.body.append(away);
    let shell = null;
    function Probe() {
        shell = useLayout();
        return null;
    }
    const stay = (event) => event.preventDefault();
    window.addEventListener('click', stay, true);
    try {
        const { host } = await render(
            h(Layout, { collapsable: true },
                h(Probe),
                h(Sidebar, null,
                    h(Popover, null, h(PopoverTrigger, null, h('a', { href: '#p', id: 'p' }, 'P')), h(PopoverOverlay, null, 'Card')),
                    createPortal(h('a', { href: '#far', id: 'far' }, 'Far'), away),
                    h('a', { href: '#near', id: 'near' }, 'Near'),
                ),
            ),
        );
        const root = host.firstElementChild;
        assert.equal(shell.isMobile, true);
        await act(async () => shell.toggle());
        assert.equal(root.getAttribute('data-sidebar-open'), 'true');
        await act(async () => document.querySelector('#p').click());
        assert.equal(root.getAttribute('data-sidebar-open'), 'true', 'a popover trigger’s link');
        await act(async () => document.querySelector('#far').click());
        assert.equal(root.getAttribute('data-sidebar-open'), 'true', 'a link in a portal');
        await act(async () => document.querySelector('#near').click());
        assert.equal(root.hasAttribute('data-sidebar-open'), false, 'a link of its own');
    } finally {
        window.removeEventListener('click', stay, true);
        away.remove();
    }
});

test('useLayout is null outside a layout; a toggle outside one does nothing', async () => {
    const { useLayout, SidebarToggle } = kit;
    let seen = 'unset';
    function Probe() {
        seen = useLayout();
        return null;
    }
    const clicked = [];
    const { host } = await render(h('div', null, h(Probe), h(SidebarToggle, { onClick: () => clicked.push(1) })));
    assert.equal(seen, null);
    await act(async () => host.querySelector('button').click());
    assert.deepEqual(clicked, [1], 'its own onClick still runs');
});

test('scroll to active: a link the list marks once it knows the page is brought into view, once, under StrictMode', async () => {
    const { Layout, Sidebar, Navlist, NavlistItem } = kit;
    const proto = window.HTMLElement.prototype;
    const saved = Object.fromEntries(['scrollTop', 'scrollHeight', 'clientHeight', 'getBoundingClientRect'].map((name) => [name, Object.getOwnPropertyDescriptor(proto, name)]));
    const computed = window.getComputedStyle;
    const scrolled = [];
    const content = (el) => el.getAttribute('data-slot') === 'sidebar-content';
    const box = (top, height) => ({ top, bottom: top + height, left: 0, right: 0, width: 0, height, x: 0, y: top, toJSON() {} });
    // A content column 400px tall showing 2000px, from 100px down; links 36px apart.
    Object.defineProperty(proto, 'scrollTop', { configurable: true, get: () => 0, set(value) { scrolled.push([this.getAttribute('data-slot'), value]); } });
    Object.defineProperty(proto, 'scrollHeight', { configurable: true, get() { return content(this) ? 2000 : 0; } });
    Object.defineProperty(proto, 'clientHeight', { configurable: true, get() { return content(this) ? 400 : 0; } });
    Object.defineProperty(proto, 'getBoundingClientRect', {
        configurable: true,
        value() {
            if (content(this)) return box(100, 400);
            const links = [...(this.closest('nav')?.querySelectorAll('a') ?? [])];
            return links.includes(this) ? box(100 + 36 * links.indexOf(this), 32) : box(0, 0);
        },
    });
    window.getComputedStyle = (el) => (content(el) ? { overflowY: 'auto' } : computed(el));
    window.history.replaceState(null, '', '/i25');
    try {
        const items = Array.from({ length: 30 }, (_, i) => h(NavlistItem, { key: i, href: `/i${i}`, label: `Item ${i}` }));
        const { host } = await render(h(Layout, { collapsable: true }, h(Sidebar, { scrollToActive: true }, h(Navlist, null, items))));
        await pause(30);
        assert.equal(host.querySelector('[data-active-link]')?.getAttribute('href'), '/i25', 'the list marked the page after mount');
        assert.deepEqual(scrolled.filter(([slot]) => slot === 'sidebar-content'), [['sidebar-content', 25 * 36 - 20]]);
    } finally {
        window.getComputedStyle = computed;
        window.history.replaceState(null, '', '/');
        for (const [name, descriptor] of Object.entries(saved)) {
            if (descriptor) Object.defineProperty(proto, name, descriptor);
            else delete proto[name];
        }
    }
});

test('the toggles draw the views’ icons, exactly', async () => {
    const { SidebarToggle } = kit;
    const { host } = await render(h('div', null, h(SidebarToggle), h(SidebarToggle, { mobile: true })));
    const [outline, micro] = host.querySelectorAll('svg');
    assert.equal(outline.querySelector('path').getAttribute('d'), 'M14.25 9.75L16.5 12L14.25 14.25M9.75 14.25L7.5 12L9.75 9.75M6 20.25H18C19.2426 20.25 20.25 19.2426 20.25 18V6C20.25 4.75736 19.2426 3.75 18 3.75H6C4.75736 3.75 3.75 4.75736 3.75 6V18C3.75 19.2426 4.75736 20.25 6 20.25Z');
    assert.equal(outline.getAttribute('data-slot'), 'icon');
    assert.equal(outline.hasAttribute('aria-hidden'), false, 'as the view: no aria-hidden');
    assert.match(micro.querySelector('path').getAttribute('d'), /^M2 3\.75C2 3\.33579/);
    assert.equal(micro.querySelector('path').getAttribute('fill-rule'), 'evenodd');
    assert.equal(micro.getAttribute('viewBox'), '0 0 16 16');
    for (const button of host.querySelectorAll('button')) assert.equal(button.getAttribute('aria-label'), 'Toggle sidebar');
});

test('collapsable given after mount, then taken back: the rail comes and goes with the state kept', async () => {
    const { Layout } = kit;
    localStorage.setItem(KEY, 'true');
    const { host, rerender } = await render(h(Layout, { collapsable: false }, 'Hi'));
    const layout = host.firstElementChild;
    assert.equal(layout.hasAttribute('data-collapsed'), false);
    await rerender(h(Layout, { collapsable: true }, 'Hi'));
    assert.equal(layout.getAttribute('data-collapsed'), 'true');
    await rerender(h(Layout, { collapsable: false }, 'Hi'));
    assert.equal(layout.hasAttribute('data-collapsed'), false);
    await rerender(h(Layout, { variant: 'without-sidebar', collapsable: true }, 'Hi'));
    assert.equal(layout.hasAttribute('data-collapsed'), false);
    assert.equal(layout.querySelector('.bg-surface-overlay') === null, true, 'no overlay without a sidebar');
});

test('the media lists are let go on unmount', async () => {
    media.reset({ width: 1280 });
    const { Layout } = kit;
    const { root } = await render(h(Layout, { collapsable: true }, 'Hi'));
    await act(async () => root.unmount());
    await wait(0);
    media.resize(500);
    assert.deepEqual(errors, []);
});
