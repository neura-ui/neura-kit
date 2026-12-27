import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanup, errors, h, kit, render, settle, teardown, until, Vue, wait } from './support/dom.mjs';
import { bladeRoot, compare } from '../../shared/test/markup.mjs';
import { freeze, likeABrowser, play, stubMedia, teleported } from '../../shared/test/live.mjs';
import { navlistOptions } from '../../shared/test/described.mjs';
import { shellCases } from './support/shell.mjs';

/**
 * The app shell against the Blade views as Alpine runs them (tests/fixtures/layout-states.json,
 * from tests/js/parity/layout-states.test.ts): each state drawn on a screen of its width, with
 * the folded sidebar in storage or not, played, then compared element by element, with what
 * it left in storage. Then a page served from the server, its script run before Vue
 * hydrates, and what the shell does that the states do not show.
 */

const KEY = '_x_collapsedSidebar';
const media = stubMedia(window);
likeABrowser(window);
const { renderToString } = await import('vue/server-renderer');
const stand = () => h('svg', null, [h('path')]);
const CASES = shellCases(kit, h, stand);
const states = JSON.parse(readFileSync(new URL('../../../tests/fixtures/layout-states.json', import.meta.url), 'utf8'));
const pause = async (ms) => {
    await wait(ms);
    await settle();
};
const options = navlistOptions({ name: 'shell', component: 'navlist', props: {} });
const tips = () => [...document.body.querySelectorAll(':scope > [role=tooltip]')];
const click = async (el) => {
    el.click();
    await settle();
};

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
        const { host } = await render(CASES[state.case]);
        const mine = host.firstElementChild;
        await play(mine, state.steps, { wait: pause });
        await pause(30);
        const body = { bladeTeleported: (state.body ?? []).map(bladeRoot), teleported: teleported(document, host).map(freeze) };
        compare(bladeRoot(state.html), freeze(mine), { live: true, ...options, ...body });
        assert.equal(localStorage.getItem(KEY), state.stored, 'what it left in storage');
    });
}

test('a page served folded hydrates without a mismatch, from its first paint, on a phone and a tablet too; what is remembered stays', async () => {
    const problems = [];
    const app = () => {
        const made = Vue.createSSRApp({ render: CASES['layout: an app'] });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    assert.match(html, /<script>/, 'the runtime script is served');
    assert.doesNotMatch(html.split('<script>')[0], /\sdata-(collapsed|in-mobile|in-tablet|sidebar-open)[=\s>]/, 'the server knows no screen');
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

        const client = app();
        client.mount(host);
        await settle();
        assert.deepEqual(problems, [], `${width}: no hydration mismatch`);
        assert.equal(host.querySelector('[data-slot=layout]'), layout, 'the same element, hydrated');
        assert.deepEqual(marks(layout), hydrated, `${width}: the screen and the storage read`);
        assert.equal(localStorage.getItem(KEY), kept);
        assert.equal(host.querySelector('script') === null, true, 'the script goes once Vue runs the page');
        await click(host.querySelector(width < 768 ? '[data-slot=header] [data-slot=sidebar-toggle]' : '[data-slot=sidebar-header] [data-slot=sidebar-toggle]'));
        assert.equal(width < 768 ? layout.getAttribute('data-sidebar-open') : String(layout.hasAttribute('data-collapsed')), width < 768 ? 'true' : String(!hydrated['data-collapsed']));
        client.unmount();
        host.remove();
    }
    assert.deepEqual(errors, []);
});

test('the app shell renders on the server as Blade does, with the runtime script Blade writes, word for word', async () => {
    const fixture = JSON.parse(readFileSync(new URL('../../../tests/fixtures/markup.json', import.meta.url), 'utf8'));
    const blade = (name) => fixture.find((entry) => entry.name === name).html.match(/<script>([\s\S]*?)<\/script>/)[1];
    const served = async (name) => (await renderToString(Vue.createSSRApp({ render: CASES[name] }))).match(/<script>([\s\S]*?)<\/script>/)[1];
    for (const name of ['layout: collapsable', 'layout: default', 'layout: without a sidebar', 'layout: an app']) assert.equal(await served(name), blade(name), name);
    const html = await renderToString(Vue.createSSRApp({ render: CASES['layout: an app'] }));
    assert.equal(html.split('<script>').length, 2, 'one script, after the layout');
    assert.match(html, /<\/div><script>/);
    assert.match(html, /style="display:none;?" class="[^"]*bg-surface-overlay/, 'the overlay hidden');
    assert.doesNotMatch(html, /style=""/, 'no empty style');
});

test('a page Vue draws itself never puts the script in (Vue would run it)', async () => {
    const added = [];
    const watcher = new MutationObserver((records) => {
        for (const record of records) for (const node of record.addedNodes) if (node.nodeName === 'SCRIPT' || node.querySelector?.('script')) added.push(node);
    });
    watcher.observe(document.body, { childList: true, subtree: true });
    try {
        const { host } = await render(CASES['layout: an app']);
        await settle();
        assert.equal(host.querySelector('script') === null, true);
        assert.deepEqual(added, []);
    } finally {
        watcher.disconnect();
    }
});

test('the header layout not given collapsable still opens its drawer on a phone', async () => {
    media.reset({ width: 500 });
    const { Layout, LayoutHeader, Sidebar } = kit;
    const { host } = await render(() => h(Layout, { variant: 'with-sidebar-header' }, () => [h(LayoutHeader, null, () => 'T'), h(Sidebar, null, () => h('a', { href: '#x' }, 'X'))]));
    const layout = host.firstElementChild;
    assert.equal(layout.getAttribute('data-in-mobile'), 'true');
    await click(host.querySelector('[data-slot=sidebar-toggle]'));
    assert.equal(layout.getAttribute('data-sidebar-open'), 'true');
    await pause(30);
    assert.equal(host.querySelector('.bg-surface-overlay').style.display, '', 'the overlay shows');
    await click(host.querySelector('.bg-surface-overlay'));
    assert.equal(layout.hasAttribute('data-sidebar-open'), false);
    localStorage.setItem(KEY, 'true');
    media.resize(1280);
    await settle();
    await click(host.querySelector('[data-slot=sidebar-toggle]'));
    assert.equal(layout.hasAttribute('data-collapsed'), false, 'it never folds');
});

test('a sidebar that cannot fold does not fold on a touch screen', async () => {
    media.reset({ width: 1280, coarse: true });
    const { Layout, Sidebar } = kit;
    const { host } = await render(() => h(Layout, { collapsable: true }, () => h(Sidebar, { collapsable: false }, () => h('p', 'Menu'))));
    await click(host.querySelector('p'));
    assert.equal(host.firstElementChild.hasAttribute('data-collapsed'), false);
    assert.equal(localStorage.getItem(KEY), 'false');
});

test('a mouse click in a sidebar that folds does not fold it; a tap does', async () => {
    media.reset({ width: 1280 });
    const { Layout, Sidebar } = kit;
    const { host } = await render(() => h(Layout, { collapsable: true }, () => h(Sidebar, null, () => h('p', 'Menu'))));
    await click(host.querySelector('p'));
    assert.equal(host.firstElementChild.hasAttribute('data-collapsed'), false, 'a mouse');
    await cleanup();
    media.reset({ width: 1280, coarse: true });
    const tapped = await render(() => h(Layout, { collapsable: true }, () => h(Sidebar, null, () => h('p', 'Menu'))));
    await click(tapped.host.querySelector('p'));
    assert.equal(tapped.host.firstElementChild.getAttribute('data-collapsed'), 'true', 'a finger');
});

test('a finger on a link or a control of the sidebar does only what it does: the sidebar stays as it is', async () => {
    media.reset({ width: 900, coarse: true });
    const { Layout, Sidebar } = kit;
    const { host } = await render(() => h(Layout, { collapsable: true }, () => h(Sidebar, null, () => [h('a', { href: '#x' }, 'X'), h('button', { type: 'button' }, 'B')])));
    for (const el of ['[data-slot=sidebar] a', '[data-slot=sidebar] button']) await click(host.querySelector(el));
    assert.equal(host.firstElementChild.getAttribute('data-collapsed'), 'true');
});

test('Escape shuts the drawer, on a phone; the toggles say what they opened', async () => {
    media.reset({ width: 500 });
    const { host } = await render(CASES['layout: an app']);
    const layout = host.firstElementChild;
    const toggle = host.querySelector('[data-slot=header] [data-slot=sidebar-toggle]');
    // jsdom lays nothing out: this one is the button in sight.
    Object.defineProperty(toggle, 'offsetParent', { value: layout });
    const escape = async () => (window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape' })), settle());
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');
    await escape();
    assert.ok(document.activeElement !== toggle, 'nothing to shut: the focus stays where it is');
    await click(toggle);
    assert.equal(toggle.getAttribute('aria-expanded'), 'true');
    await escape();
    assert.equal(layout.hasAttribute('data-sidebar-open'), false);
    assert.ok(document.activeElement === toggle, 'the focus is back on its button');
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');
});

test('the overlay fades in and out with the x-transition classes of Blade’s', async () => {
    media.reset({ width: 500 });
    const { host } = await render(CASES['layout: an app, sidebar only']);
    const overlay = host.querySelector('.bg-surface-overlay');
    const seen = [];
    const watch = new MutationObserver((records) => seen.push(...records.map((r) => r.oldValue)));
    watch.observe(overlay, { attributes: true, attributeFilter: ['class'], attributeOldValue: true });
    await click(host.querySelector('[data-slot=header] [data-slot=sidebar-toggle]'));
    assert.ok(await until(() => overlay.className === 'fixed inset-0 bg-surface-overlay z-40 md:hidden', 2000), 'shown');
    await click(overlay);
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
        const { host } = await render(() => h(Layout, { variant: 'without-sidebar', collapsable: true }, () => 'Hi'));
        const marks = [...host.firstElementChild.attributes].map((a) => a.name).filter((n) => /^data-(collapsed|in-mobile|in-tablet|sidebar-open)$/.test(n));
        assert.deepEqual(marks, [], `${width}px`);
        await cleanup();
    }    // A layout that loses its sidebar after mount lets its marks go.
    media.reset({ width: 500 });
    const variant = Vue.ref('with-sidebar-only');
    const { host } = await render(() => h(Layout, { variant: variant.value, collapsable: true }, () => 'Hi'));
    assert.equal(host.firstElementChild.getAttribute('data-in-mobile'), 'true');
    variant.value = 'without-sidebar';
    await settle();
    assert.equal(host.firstElementChild.hasAttribute('data-in-mobile'), false, 'after losing its sidebar');
});

test('brand and actions as text: the sidebar’s row and the header’s boxes; a blank brand draws no row', async () => {
    const { Sidebar, LayoutHeader } = kit;
    let { host } = await render(() => h(Sidebar, { brand: 'Acme' }, () => 'Menu'));
    assert.equal(host.querySelector('[data-slot=sidebar-brand]').textContent.trim(), 'Acme');
    await cleanup();
    ({ host } = await render(() => h(LayoutHeader, { brand: 'Acme', actions: 'Go', brandProps: { class: 'font-bold' } }, () => 'Title')));
    assert.equal(host.querySelector('[data-slot=header-brand]').textContent.trim(), 'Acme');
    assert.match(host.querySelector('[data-slot=header-brand]').className, /font-bold/);
    assert.equal(host.querySelector('[data-slot=header-actions]').textContent.trim(), 'Go');
    await cleanup();
    for (const brand of ['', '   ', undefined]) {
        ({ host } = await render(() => h(Sidebar, { brand }, () => 'Menu')));
        assert.equal(host.querySelector('[data-slot=sidebar-header]') === null, true, JSON.stringify(brand));
        await cleanup();
    }
    ({ host } = await render(() => h(Sidebar, { brand: 'Prop' }, { brand: () => h('b', 'Slot'), default: () => 'Menu' })));
    assert.equal(host.querySelector('[data-slot=sidebar-brand]').textContent.trim(), 'Slot', 'the slot wins, as in Blade');
});

test('a click in a teleport from the sidebar is not the sidebar’s; a popover trigger’s link leaves the drawer open', async () => {
    media.reset({ width: 500 });
    const { Layout, Sidebar, Popover, PopoverTrigger, PopoverOverlay, useLayout } = kit;
    const away = document.createElement('div');
    away.id = 'away';
    document.body.append(away);
    let shell = null;
    const Probe = Vue.defineComponent({
        setup() {
            shell = useLayout();
            return () => null;
        },
    });
    const stay = (event) => event.preventDefault();
    window.addEventListener('click', stay, true);
    try {
        const { host } = await render(() =>
            h(Layout, { collapsable: true }, () => [
                h(Probe),
                h(Sidebar, null, () => [
                    h(Popover, null, () => [h(PopoverTrigger, null, () => h('a', { href: '#p', id: 'p' }, 'P')), h(PopoverOverlay, null, () => 'Card')]),
                    h(Vue.Teleport, { to: '#away' }, [h('a', { href: '#far', id: 'far' }, 'Far')]),
                    h('a', { href: '#near', id: 'near' }, 'Near'),
                ]),
            ]),
        );
        const root = host.firstElementChild;
        assert.equal(shell.state.value.isMobile, true);
        shell.toggle();
        await settle();
        assert.equal(root.getAttribute('data-sidebar-open'), 'true');
        await click(document.querySelector('#p'));
        assert.equal(root.getAttribute('data-sidebar-open'), 'true', 'a popover trigger’s link');
        await click(document.querySelector('#far'));
        assert.equal(root.getAttribute('data-sidebar-open'), 'true', 'a link in a teleport');
        await click(document.querySelector('#near'));
        assert.equal(root.hasAttribute('data-sidebar-open'), false, 'a link of its own');
    } finally {
        window.removeEventListener('click', stay, true);
        away.remove();
    }
});

test('useLayout is null outside a layout; a toggle outside one does nothing but its own onClick', async () => {
    const { useLayout, SidebarToggle } = kit;
    let seen = 'unset';
    const Probe = Vue.defineComponent({
        setup() {
            seen = useLayout();
            return () => null;
        },
    });
    const clicked = [];
    const { host } = await render(() => h('div', null, [h(Probe), h(SidebarToggle, { onClick: () => clicked.push(1) })]));
    assert.equal(seen, null);
    await click(host.querySelector('button'));
    assert.deepEqual(clicked, [1]);
});

test('scroll to active: a link the list marks once it knows the page is brought into view, once', async () => {
    const { Layout, Sidebar, Navlist, NavlistItem } = kit;
    const proto = window.HTMLElement.prototype;
    const saved = Object.fromEntries(['scrollTop', 'scrollHeight', 'clientHeight', 'getBoundingClientRect'].map((name) => [name, Object.getOwnPropertyDescriptor(proto, name)]));
    const computed = window.getComputedStyle;
    const scrolled = [];
    const content = (el) => el.getAttribute('data-slot') === 'sidebar-content';
    const box = (top, height) => ({ top, bottom: top + height, left: 0, right: 0, width: 0, height, x: 0, y: top, toJSON() {} });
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
        const { host } = await render(() =>
            h(Layout, { collapsable: true }, () => h(Sidebar, { scrollToActive: true }, () => h(Navlist, null, () => Array.from({ length: 30 }, (_, i) => h(NavlistItem, { href: `/i${i}`, label: `Item ${i}` }))))),
        );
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
    const { host } = await render(() => h('div', null, [h(SidebarToggle), h(SidebarToggle, { mobile: true })]));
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
    const props = Vue.reactive({ collapsable: false, variant: undefined });
    const { host } = await render(() => h(Layout, props, () => 'Hi'));
    const layout = host.firstElementChild;
    assert.equal(layout.hasAttribute('data-collapsed'), false);
    props.collapsable = true;
    await settle();
    assert.equal(layout.getAttribute('data-collapsed'), 'true');
    props.collapsable = false;
    await settle();
    assert.equal(layout.hasAttribute('data-collapsed'), false);
    props.collapsable = true;
    props.variant = 'without-sidebar';
    await settle();
    assert.equal(layout.hasAttribute('data-collapsed'), false);
    assert.equal(layout.querySelector('.bg-surface-overlay') === null, true, 'no overlay without a sidebar');
});

test('the media lists are let go on unmount', async () => {
    media.reset({ width: 1280 });
    const { Layout } = kit;
    const { app } = await render(() => h(Layout, { collapsable: true }, () => 'Hi'));
    app.unmount();
    await settle();
    media.resize(500);
    assert.deepEqual(errors, []);
});
