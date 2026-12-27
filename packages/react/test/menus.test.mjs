import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';

import { React, act, click, cleanup, errors, fire, h, key, kit, render, teardown, until, wait } from './support/dom.mjs';
import { stubRoom } from '../../shared/test/live.mjs';

/**
 * The menus' behaviour that the frozen live states (live.test.mjs) do not show: where the
 * focus goes, the submenu's delays, the context menus' one-at-a-time rule, what they leave
 * behind, and where they part from the Blade views on purpose.
 */

const { ContextMenu, ContextMenuItem, Dropdown, DropdownItem, DropdownSubmenu } = kit;
stubRoom(window);
afterEach(cleanup);

const visible = (el) => !!el && el.style.display !== 'none';
// Open: drawn and not leaving (a panel that started to close is still drawn for its transition).
const settled = (el) => visible(el) && !el.classList.contains('nk-menu-leaving');
const active = () => document.activeElement;
// Elements compared by identity: on a failure, assert.equal would print the whole DOM graph (for minutes).
const is = (actual, expected, message) => assert.ok(actual === expected, message);
const panelOf = (root) => root.querySelector('[id^=dropdown-panel-]');
/** The one Tab stop: what the dropdown was given as its button, else the element around it. */
const buttonOf = (host) => host.querySelector('.rounded-field button') ?? host.querySelector('.rounded-field');
const mouse = (type, el, bubbles) => el.dispatchEvent(new window.MouseEvent(type, { bubbles, cancelable: true, relatedTarget: null }));
const enter = (el) => act(async () => (mouse('mouseover', el, true), mouse('mouseenter', el, false)));
const leave = (el) => act(async () => (mouse('mouseout', el, true), mouse('mouseleave', el, false)));
const focus = (el) => act(async () => el.focus());

const menu = (props = {}) =>
    h(
        Dropdown,
        { button: h('button', { type: 'button' }, 'Options'), ...props },
        h(DropdownItem, { key: 1 }, 'Rename'),
        h(DropdownItem, { key: 2, as: 'button', disabled: true }, 'Archive'),
        h(DropdownItem, { key: 3, href: '/x' }, 'Delete'),
        h(DropdownItem, { key: 4 }, 'Share'),
    );

test('a dropdown opens on a click, Enter or Space; Escape or a click outside closes it, the focus back on its button', async () => {
    const { host } = await render(menu());
    const button = buttonOf(host);
    const panel = panelOf(host);
    await click(button);
    assert.ok(await until(() => settled(panel)), 'a click opens it');
    await key(panel.querySelector('[data-slot=dropdown-item]'), 'Escape');
    assert.ok(await until(() => !visible(panel)), 'Escape closes it');
    is(active(), button, 'the focus back on the button');
    await key(button, 'Enter');
    assert.ok(await until(() => settled(panel)), 'Enter opens it');
    await act(async () => button.blur());
    await act(async () => document.body.click());
    assert.ok(await until(() => !visible(panel)), 'a click outside closes it');
    is(active(), button, 'and gives the focus back too');
    const space = new window.KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
    await fire(button, space);
    assert.ok(space.defaultPrevented, 'Space does not scroll the page');
    assert.ok(await until(() => settled(panel)), 'Space opens it');
    await click(button);
    assert.ok(await until(() => !visible(panel)), 'clicked again, it closes');
});

test('the focus going elsewhere on the page closes the dropdown and stays where it went', async () => {
    const outside = Object.assign(document.createElement('input'), { name: 'elsewhere' });
    document.body.append(outside);
    try {
        const { host } = await render(menu());
        const panel = panelOf(host);
        await click(buttonOf(host));
        assert.ok(await until(() => settled(panel)));
        await focus(panel.querySelector('[data-slot=dropdown-item]'));
        await wait(30);
        assert.ok(settled(panel), 'the focus inside keeps it open');
        await focus(outside);
        assert.ok(await until(() => !visible(panel)), 'the focus outside closes it');
        await wait(30);
        is(active(), outside, 'the focus stays where it went');
    } finally {
        outside.remove();
    }
});

test('the arrows, Home and End walk the items as $focus does: past a disabled button, without wrapping', async () => {
    const { host } = await render(menu());
    const panel = panelOf(host);
    await click(buttonOf(host));
    assert.ok(await until(() => settled(panel)));
    const items = [...panel.querySelectorAll('[data-slot=dropdown-item]')];
    await focus(items[0]);
    const down = new window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true });
    await fire(items[0], down);
    assert.ok(down.defaultPrevented, 'the arrow does not scroll the page');
    assert.ok(await until(() => active() === items[2]), 'down, past the disabled button');
    await key(active(), 'ArrowDown');
    assert.ok(await until(() => active() === items[3]), 'down again');
    await key(active(), 'ArrowDown');
    await wait(30);
    is(active(), items[3], 'no wrap at the end');
    await key(active(), 'Home');
    assert.ok(await until(() => active() === items[0]), 'Home');
    await key(active(), 'End');
    assert.ok(await until(() => active() === items[3]), 'End');
    await key(active(), 'ArrowUp');
    assert.ok(await until(() => active() === items[2]), 'up');
});

test('a disabled dropdown does not open, and one disabled while open closes', async () => {
    let disable = null;
    function Holder() {
        const [disabled, setDisabled] = React.useState(false);
        disable = setDisabled;
        return menu({ disabled });
    }
    const { host } = await render(h(Holder));
    const panel = panelOf(host);
    const button = buttonOf(host);
    await click(button);
    assert.ok(await until(() => settled(panel)));
    await act(async () => disable(true));
    assert.ok(await until(() => !visible(panel)), 'disabled while open: closed');
    assert.equal(button.getAttribute('aria-disabled'), 'true');
    await click(button);
    await wait(50);
    assert.ok(!visible(panel), 'a click leaves a disabled dropdown shut');
    await key(button, 'Enter');
    await wait(50);
    assert.ok(!visible(panel), 'and so does Enter');
});

test('a dropdown in a portal puts its panel in the body, closes it with Escape there, and takes it away', async () => {
    const { host } = await render(menu({ portal: true }));
    is(panelOf(host), null, 'not inside the dropdown');
    const panel = panelOf(document);
    is(panel?.parentElement, document.body, 'in the body');
    await click(buttonOf(host));
    assert.ok(await until(() => settled(panel)));
    await click(panel.querySelector('[data-slot=dropdown-item]'));
    await wait(30);
    assert.ok(settled(panel), 'a click inside the panel keeps it open');
    await key(panel.querySelector('[data-slot=dropdown-item]'), 'Escape');
    assert.ok(await until(() => !visible(panel)), 'Escape in the body closes it');
    is(active(), buttonOf(host), 'the focus back on the button');
    await cleanup();
    is(panelOf(document), null, 'gone from the body with the dropdown');
});

const submenu = (props = {}) =>
    h(
        Dropdown,
        { button: 'Go' },
        h(DropdownItem, { key: 1 }, 'Rename'),
        h(DropdownSubmenu, { key: 2, label: 'Move', ...props }, h(DropdownItem, { key: 1 }, 'Inbox'), h(DropdownItem, { key: 2 }, 'Spam')),
    );

async function openSubmenu(props) {
    const { host } = await render(submenu(props));
    await click(buttonOf(host));
    assert.ok(await until(() => settled(panelOf(host))));
    const root = panelOf(host).querySelector(':scope > .relative');

    return { host, root, trigger: root.querySelector('[aria-haspopup]'), panel: root.querySelector(':scope > [role=menu]') };
}

test('a submenu opens 50ms after the pointer comes in and closes 100ms after it leaves', async () => {
    const { root, trigger, panel } = await openSubmenu();
    await enter(root);
    await wait(20);
    assert.ok(!visible(panel), 'waits 50ms');
    assert.ok(await until(() => settled(panel)), 'then opens');
    assert.equal(trigger.getAttribute('aria-expanded'), 'true');
    await leave(root);
    await wait(40);
    assert.ok(settled(panel), 'still open before 100ms');
    await enter(panel);
    await wait(200);
    assert.ok(settled(panel), 'the pointer on its panel keeps it open');
    await leave(root);
    assert.ok(await until(() => !visible(panel)), 'left again: closed');
    assert.equal(trigger.getAttribute('aria-expanded'), 'false');
});

test('a submenu opens on focus; the right arrow moves into it, Escape and the left arrow close it and it stays shut', async () => {
    const { host, trigger, panel } = await openSubmenu();
    await focus(trigger);
    assert.ok(await until(() => settled(panel)), 'a focus opens it');
    await key(trigger, 'ArrowRight');
    const [inbox, spam] = panel.querySelectorAll('[data-slot=dropdown-item]');
    assert.ok(await until(() => active() === inbox), 'the right arrow moves the focus into it');
    await key(inbox, 'ArrowDown');
    assert.ok(await until(() => active() === spam), 'the arrows walk the submenu');
    await key(spam, 'Escape');
    assert.ok(await until(() => active() === trigger), 'Escape gives the focus back to its row');
    assert.ok(await until(() => !visible(panel)), 'and closes it');
    await wait(150);
    assert.ok(!settled(panel) && trigger.getAttribute('aria-expanded') === 'false', 'it stays shut');
    assert.ok(settled(panelOf(host)), 'the dropdown stays open');
    await key(trigger, 'ArrowRight');
    assert.ok(await until(() => active() === inbox), 'the right arrow opens it again');
    await key(inbox, 'ArrowLeft');
    assert.ok(await until(() => active() === trigger), 'the left arrow goes back');
    assert.ok(await until(() => !visible(panel)), 'and closes it');
    await wait(150);
    assert.ok(!settled(panel) && trigger.getAttribute('aria-expanded') === 'false', 'shut again');
});

test('a disabled submenu does not open, on hover, focus or the right arrow', async () => {
    const { root, trigger, panel } = await openSubmenu({ disabled: true });
    await enter(root);
    await wait(120);
    await focus(trigger);
    await key(trigger, 'ArrowRight');
    await wait(60);
    assert.ok(!visible(panel), 'it stays shut');
    assert.equal(trigger.getAttribute('aria-expanded'), 'false');
});

/* ------------------------------------------------------------------ context menu */

const contextMenus = () => [...document.querySelectorAll('.nk-menu-motion.fixed')];
const area = (props = {}) =>
    h(ContextMenu, { content: [h(ContextMenuItem, { key: 1, label: 'Rename' }), h(ContextMenuItem, { key: 2, label: 'Delete', disabled: true })], ...props }, h('div', null, 'Area'));
async function right(el, x, y) {
    const event = new window.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: x, clientY: y });
    await fire(el, event);
    return event;
}
const press = (el) => fire(el, new window.MouseEvent('mousedown', { bubbles: true, cancelable: true }));

test('a right click opens the context menu where the pointer is, kept inside the window', async () => {
    const { host } = await render(area());
    const [menu] = contextMenus();
    const event = await right(host.firstElementChild, 40, 30);
    assert.ok(event.defaultPrevented, 'not the browser menu');
    assert.ok(await until(() => settled(menu)), 'opened');
    assert.deepEqual([menu.style.left, menu.style.top], ['40px', '30px']);
    // Its layout size: what the transition's scale leaves alone.
    Object.defineProperties(menu, { offsetWidth: { value: 200, configurable: true }, offsetHeight: { value: 100, configurable: true } });
    await right(host.firstElementChild, window.innerWidth - 10, window.innerHeight - 10);
    assert.ok(await until(() => menu.style.left === `${window.innerWidth - 200}px`), 'moved in from the right edge');
    assert.equal(menu.style.top, `${window.innerHeight - 100}px`, 'and from the bottom');
    assert.ok(settled(menu), 'still open');
});

test('one context menu is open at a time; a press outside closes it, a press in it or on its area does not', async () => {
    const { host } = await render(h('div', null, area({ key: 1 }), area({ key: 2 })));
    const [first, second] = host.firstElementChild.children;
    await right(first, 10, 10);
    const open = () => contextMenus().filter(settled);
    assert.ok(await until(() => open().length === 1));
    const firstMenu = open()[0];
    await right(second, 50, 50);
    assert.ok(await until(() => open().length === 1 && open()[0] !== firstMenu), 'the second opens, the first closes');
    const secondMenu = open()[0];
    await press(secondMenu.querySelector('button'));
    await press(second);
    await wait(30);
    assert.ok(settled(secondMenu), 'a press in the menu or on its area keeps it open');
    await press(document.body);
    assert.ok(await until(() => open().length === 0), 'a press outside closes it');
});

test('an item with an address is a link, and closes the menu; a disabled one leads nowhere', async () => {
    const { host } = await render(h(ContextMenu, { content: [h(ContextMenuItem, { key: 1, label: 'Open', href: '/files/1', target: '_blank' }), h(ContextMenuItem, { key: 2, label: 'Gone', href: '/files/2', disabled: true })] }, h('div', null, 'Area')));
    const [menu] = contextMenus();
    await right(host.firstElementChild, 20, 20);
    assert.ok(await until(() => settled(menu)), 'opened');
    const [open, off] = menu.querySelectorAll('[role=menuitem]');
    assert.deepEqual([open.tagName, open.getAttribute('href'), open.getAttribute('target'), open.getAttribute('type')], ['A', '/files/1', '_blank', null]);
    assert.deepEqual([off.tagName, off.getAttribute('href'), off.disabled], ['BUTTON', null, true]);
    open.addEventListener('click', (event) => event.preventDefault());
    await fire(open, new window.MouseEvent('click', { bubbles: true, cancelable: true }));
    assert.ok(await until(() => !visible(menu)), 'closed');
});

test('Escape, a scroll, a resize, a Livewire navigation or a click on an item closes it; a disabled item does not', async () => {
    const { host } = await render(area());
    const [menu] = contextMenus();
    const reopen = async () => {
        await right(host.firstElementChild, 20, 20);
        assert.ok(await until(() => settled(menu)), 'opened');
    };
    for (const [what, close] of [
        ['Escape', () => key(document.body, 'Escape')],
        ['a scroll', () => act(async () => window.dispatchEvent(new window.Event('scroll')))],
        ['a resize', () => act(async () => window.dispatchEvent(new window.Event('resize')))],
        ['a Livewire navigation', () => act(async () => document.dispatchEvent(new window.Event('livewire:navigated')))],
        ['a click on an item', () => click(menu.querySelector('button'))],
    ]) {
        await reopen();
        await close();
        assert.ok(await until(() => !visible(menu)), `${what} closes it`);
    }
    await reopen();
    await click(menu.querySelectorAll('button')[1]);
    await wait(30);
    assert.ok(settled(menu), 'a disabled item does nothing');
});

test('a disabled context menu leaves the browser its own menu', async () => {
    const { host } = await render(area({ disabled: true }));
    const event = await right(host.firstElementChild, 10, 10);
    await wait(30);
    assert.ok(!event.defaultPrevented, 'the browser menu');
    assert.ok(!visible(contextMenus()[0]), 'not this one');
});

test('a context menu taken off the page leaves nothing in the body and no listener behind', async () => {
    const counts = new Map();
    const count = (target, delta) => (type) => counts.set(`${target}:${type}`, (counts.get(`${target}:${type}`) ?? 0) + delta);
    const originals = { add: window.addEventListener, remove: window.removeEventListener };
    window.addEventListener = function (type, ...rest) {
        count('window', 1)(type);
        return originals.add.call(this, type, ...rest);
    };
    window.removeEventListener = function (type, ...rest) {
        count('window', -1)(type);
        return originals.remove.call(this, type, ...rest);
    };
    try {
        const { host } = await render(area());
        await right(host.firstElementChild, 10, 10);
        assert.ok(await until(() => settled(contextMenus()[0])));
        await cleanup();
    } finally {
        Object.assign(window, { addEventListener: originals.add, removeEventListener: originals.remove });
    }
    assert.equal(contextMenus().length, 0, 'nothing left in the body');
    for (const type of ['scroll', 'resize', 'keydown']) assert.equal(counts.get(`window:${type}`) ?? 0, 0, `${type}: as many removed as added`);
});

test('no errors or React warnings', () => {
    assert.deepEqual(errors, []);
});

after(teardown);
