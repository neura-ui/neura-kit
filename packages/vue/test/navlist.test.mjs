import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';

import { Vue, cleanup, click, errors, h, kit, render, settle, teardown, wait } from './support/dom.mjs';

// After the page globals: Vue's DOM runtime reads the document once, when first loaded.
const { renderToString } = await import('vue/server-renderer');

/**
 * The navigation list's behaviour that the frozen states (markup and live) do not show: the
 * current page found once mounted or from `currentUrl`, the group folding and unfolding, and
 * the collapsed sidebar's tooltips (their delay, the skip window, and that they go with their
 * item, which the view's do not).
 */

const { Navlist, NavlistGroup, NavlistItem } = kit;
const { ref } = Vue;
afterEach(cleanup);

const stand = () => h('svg', null, [h('path')]);
const marks = (host) => [...host.querySelectorAll('[data-slot=navlist-item]')].map((item) => [item.getAttribute('data-active-link'), item.getAttribute('aria-current')]);
const tips = () => [...document.body.querySelectorAll(':scope > [role=tooltip]')];
const mouse = (type, el) => el.dispatchEvent(new window.MouseEvent(type, { bubbles: false, cancelable: true, relatedTarget: null }));
const enter = async (el) => (mouse('mouseenter', el), settle());
const leave = async (el) => (mouse('mouseleave', el), settle());
const sidebar = (collapsed, extra = {}, slot = 'sidebar') => () =>
    h('div', collapsed ? { 'data-collapsed': '' } : null, [
        h('div', { 'data-slot': slot }, [h(Navlist, extra, () => [h(NavlistItem, { href: '/inbox', label: 'Inbox', icon: stand() }), h(NavlistItem, { href: '/drafts', label: 'Drafts', icon: stand() })])]),
    ]);
const boxes = (host) => [...host.querySelectorAll('div.inline-flex')];

test('navlist: an item without `active` follows the page address once mounted; `active` wins either way', async () => {
    window.history.replaceState(null, '', '/orders/7?tab=2');
    try {
        const { host } = await render(() =>
            h(Navlist, null, () => [
                h(NavlistItem, { href: '/orders/7', label: 'This order' }),
                h(NavlistItem, { href: '/orders', activePattern: '/orders/*', label: 'Orders' }),
                h(NavlistItem, { href: '/orders', label: 'Orders only' }),
                h(NavlistItem, { href: '/orders/7', active: false, label: 'Not marked' }),
                h(NavlistItem, { href: '/x', active: true, label: 'Marked' }),
                h(NavlistItem, { label: 'No address' }),
            ]),
        );
        const on = ['', 'page'];
        const off = [null, null];
        assert.deepEqual(marks(host), [on, on, off, off, on, off]);
    } finally {
        window.history.replaceState(null, '', '/');
    }
});

test('navlist: with `currentUrl`, the server\'s HTML marks the current page; an item\'s own wins over the list\'s', async () => {
    const list = (props) => h(Navlist, props, () => [h(NavlistItem, { href: '/b', label: 'B' }), h(NavlistItem, { href: '/b', currentUrl: 'https://app.test/a', label: 'B elsewhere' }), h(NavlistItem, { href: '/a', label: 'A' })]);
    const host = document.createElement('div');
    host.innerHTML = await renderToString(list({ currentUrl: 'https://app.test/b/' }));
    assert.deepEqual(marks(host), [['', 'page'], [null, null], [null, null]]);

    host.innerHTML = await renderToString(list({}));
    assert.doesNotMatch(host.innerHTML, /data-active-link=/, 'the server knows no address');

    // Followed when it changes (a router's navigation).
    const page = ref('https://app.test/b');
    const { host: mounted } = await render(() => list({ currentUrl: page.value }));
    page.value = 'https://app.test/a';
    await settle();
    assert.deepEqual(marks(mounted), [[null, null], [null, null], ['', 'page']]);
});

test('navlist: `active` null works the page out, as the view\'s null default does', async () => {
    const host = document.createElement('div');
    host.innerHTML = await renderToString(h(Navlist, { currentUrl: 'https://app.test/a' }, () => [h(NavlistItem, { href: '/a', label: 'A', active: null })]));
    assert.equal(marks(host).length, 1);
    assert.equal(marks(host)[0][1], 'page');
});

test('navlist group: the label folds and unfolds its items, and the chevron turns', async () => {
    const { host } = await render(() => h(NavlistGroup, { label: 'Mail', collapsable: true }, () => [h(NavlistItem, { href: '/inbox', label: 'Inbox' })]));
    const button = host.querySelector('button');
    const list = host.querySelector('ul');
    const chevron = button.querySelector('svg');
    assert.equal(button.getAttribute('aria-expanded'), 'true');
    assert.match(chevron.getAttribute('class'), /\brotate-90\b/);
    assert.equal(host.firstElementChild.getAttribute('aria-labelledby'), button.id);
    // The kit draws the chevron: Heroicons' chevron-right, as <neura::icon> draws it.
    assert.equal(chevron.querySelector('path').getAttribute('d'), 'M8.25 4.5L15.75 12L8.25 19.5');
    assert.equal(chevron.getAttribute('data-slot'), 'icon');
    assert.equal(chevron.hasAttribute('aria-hidden'), false, 'as Blade draws it');

    await click(button);
    await wait(350);
    assert.equal(button.getAttribute('aria-expanded'), 'false');
    assert.match(chevron.getAttribute('class'), /\brotate-0\b/);
    assert.equal(list.style.display, 'none');

    await click(button);
    await wait(350);
    assert.equal(button.getAttribute('aria-expanded'), 'true');
    assert.match(chevron.getAttribute('class'), /\brotate-90\b/);
    assert.notEqual(list.style.display, 'none');

    // Folded and gone before the slide ends: nothing left running.
    await click(button);
    await cleanup();
    await wait(350);
});

test('navlist group: `collapsable` given after mount folds from then on; taken away, the items show again', async () => {
    const foldable = ref(false);
    const { host } = await render(() => h(NavlistGroup, { label: 'Mail', collapsable: foldable.value }, () => [h(NavlistItem, { href: '/inbox', label: 'Inbox' })]));
    foldable.value = true;
    await settle();
    const list = host.querySelector('ul');
    await click(host.querySelector('button'));
    await wait(350);
    assert.equal(list.style.display, 'none');

    foldable.value = false;
    await settle();
    assert.equal(host.querySelector('button') === null, true);
    assert.equal(list.hidden, false);
    assert.equal(list.style.display, '');
    foldable.value = true;
    await settle();
    assert.equal(host.querySelector('button').getAttribute('aria-expanded'), 'true', 'open again');
});

test('navlist: the badge is out of the tab order (Blade\'s is a tab stop, in an aria-hidden span)', async () => {
    const { host } = await render(() => h(Navlist, null, () => [h(NavlistItem, { href: '/inbox', label: 'Inbox', badge: 12 })]));
    const badge = host.querySelector('[data-slot=badge]');
    assert.equal(badge.getAttribute('tabindex'), '-1');
    assert.equal(badge.closest('[aria-hidden=true]') !== null, true);
    assert.equal(host.querySelector('a').getAttribute('aria-label'), 'Inbox (12)');
});

test('navlist group: without `collapsable`, a label and no button; without a label, no name; a label slot', async () => {
    const { host } = await render(() =>
        h('div', null, [
            h(NavlistGroup, { label: 'Mail' }, () => [h(NavlistItem, { href: '/a', label: 'A' })]),
            h(NavlistGroup, { collapsable: true }, () => [h(NavlistItem, { href: '/b', label: 'B' })]),
            h(NavlistGroup, null, { label: () => [h('b', null, 'Bold')], default: () => [h(NavlistItem, { href: '/c', label: 'C' })] }),
        ]),
    );
    const [labelled, bare, slotted] = host.querySelectorAll('[data-slot=navlist-group]');
    assert.equal(labelled.querySelector('button') === null, true);
    assert.equal(labelled.getAttribute('aria-labelledby'), labelled.querySelector('span[id]').id);
    assert.equal(bare.querySelector('button') === null, true);
    assert.equal(bare.hasAttribute('aria-labelledby'), false);
    assert.notEqual(labelled.querySelector('span[id]').id, '', 'an id of its own');
    assert.equal(slotted.querySelector('span[id] > b')?.textContent, 'Bold');
});

test('navlist: in a collapsed sidebar, an icon shows its label after the delay, at once within the skip window, and goes once left', async () => {
    const { host } = await render(sidebar(true));
    const [inbox, drafts] = boxes(host);

    await enter(inbox);
    await wait(100);
    assert.equal(tips().length, 0, 'not before the delay');
    await wait(200);
    assert.equal(tips().length, 1);
    const [tip] = tips();
    assert.equal(tip.textContent, 'Inbox');
    assert.equal(tip.getAttribute('data-side'), 'right');
    assert.match(tip.className, /\bnk-menu-to\b/);

    await leave(inbox);
    assert.match(tip.className, /\bnk-menu-leaving\b.*\bnk-menu-out\b/);
    assert.doesNotMatch(tip.className, /\bnk-menu-to\b/);
    await enter(drafts);
    await wait(20);
    const shown = tips().filter((el) => el.textContent === 'Drafts');
    assert.equal(shown.length, 1, 'at once, within the skip window');
    assert.equal(shown[0].hasAttribute('data-instant'), true);
    await wait(150);
    assert.equal(tip.isConnected, false, 'the first one gone');

    await leave(drafts);
    await wait(150);
    assert.equal(tips().length, 0);
});

test('navlist: an open sidebar shows no tooltip; the sidebar is read on each hover', async () => {
    const { host } = await render(sidebar(false));
    const [inbox] = boxes(host);
    await enter(inbox);
    await wait(300);
    assert.equal(tips().length, 0);
    await leave(inbox);

    // Collapsed during the delay of a hover begun in an open sidebar: no tooltip, as in Blade.
    await enter(inbox);
    await wait(50);
    host.firstElementChild.setAttribute('data-collapsed', '');
    await wait(300);
    assert.equal(tips().length, 0);
    await leave(inbox);

    await enter(inbox);
    await wait(300);
    assert.equal(tips().length, 1);
    await leave(inbox);
    await wait(150);
});

test('navlist: a tooltip with no room on the right of its icon goes on its left, as in Blade', async () => {
    const { host } = await render(sidebar(true));
    const [inbox] = boxes(host);
    const width = window.innerWidth;
    inbox.getBoundingClientRect = () => ({ left: width - 30, right: width - 6, top: 100, bottom: 124, width: 24, height: 24, x: width - 30, y: 100 });
    await enter(inbox);
    await wait(300);
    const [tip] = tips();
    assert.equal(tip.dataset.side, 'left');
    // Its own width is 0 here: left = the icon's left - 0 - 8.
    assert.equal(tip.style.left, `${width - 38}px`);
    assert.equal(tip.style.top, '112px');
    await leave(inbox);
    await wait(150);
});

test('navlist: a tooltip goes with its item, and one on its delay never comes (the view\'s stay)', async () => {
    const shown = await render(sidebar(true));
    await enter(boxes(shown.host)[0]);
    await wait(300);
    assert.equal(tips().length, 1);
    await cleanup();
    assert.equal(tips().length, 0);

    const waiting = await render(sidebar(true));
    await enter(boxes(waiting.host)[0]);
    await wait(100);
    await cleanup();
    await wait(300);
    assert.equal(tips().length, 0);
    // The skip window shuts as the tooltip goes.
    await wait(350);
    assert.equal(window.NeuraKitTooltipWarm.warm, false);
});

test('navlist: in the page beside a collapsed sidebar, a list is as it always is: no tooltip', async () => {
    const { host } = await render(sidebar(true, {}, 'main'));
    await enter(boxes(host)[0]);
    await wait(300);
    assert.equal(tips().length, 0);
    await leave(boxes(host)[0]);
});

test('navlist: `collapsible` false, no tooltip box; the list\'s name is Navigation unless given', async () => {
    const { host } = await render(() => h('div', { 'data-collapsed': '' }, [h(Navlist, { collapsible: false, label: 'Main' }, () => [h(NavlistItem, { href: '/a', label: 'A', icon: stand() })])]));
    assert.equal(boxes(host).length, 0);
    assert.equal(host.querySelector('nav').getAttribute('aria-label'), 'Main');
    await cleanup();
    const { host: plain } = await render(() => h(Navlist, null, () => [h(NavlistItem, { href: '/a', label: 'A', icon: stand(), collapsible: false })]));
    assert.equal(boxes(plain).length, 0, 'an item\'s own');
    assert.equal(plain.querySelector('nav').getAttribute('aria-label'), 'Navigation');
});

test('navlist: an icon slot, sized and hidden from assistive technology', async () => {
    const { host } = await render(() => h(Navlist, null, () => [h(NavlistItem, { href: '/a', label: 'A', size: 'lg' }, { icon: () => [h('svg', { class: 'mine' }, [h('path')])] })]));
    const icon = host.querySelector('svg');
    assert.match(icon.getAttribute('class'), /\bmine\b/);
    assert.equal(icon.getAttribute('data-slot'), 'icon');
    assert.equal(icon.getAttribute('aria-hidden'), 'true');
});

test('no errors or Vue warnings', () => {
    assert.deepEqual(errors, []);
});

after(teardown);
