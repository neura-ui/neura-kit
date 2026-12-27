import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { likeABrowser, stubLayout } from '../../../packages/shared/test/live.mjs';

/**
 * What the Blade menus, cards and buttons do that the frozen states do not show: the focus and
 * the keys they leave to the page, and what they leave behind once off it.
 */

const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;

stubLayout(window);
likeABrowser(window);
// Listeners put on the window and taken off, by type.
const listeners = new Map<string, number>();
for (const [method, step] of [['addEventListener', 1], ['removeEventListener', -1]] as const) {
    const original = window[method].bind(window);
    (window as any)[method] = (type: string, ...rest: [any, any?]) => {
        listeners.set(type, (listeners.get(type) ?? 0) + step);
        original(type, ...rest);
    };
}
await import('../../../packages/laravel/resources/js/features/overlays/hover.ts');
await import('../../../packages/laravel/resources/js/features/overlays/context-menu.ts');
await import('../../../packages/laravel/resources/js/features/overlays/dropdown.ts');
await import('../../../packages/laravel/resources/js/features/actions/split-button.ts');
await import('../../../packages/laravel/resources/js/features/data/json-viewer.ts');
for (const name of ['anchor', 'focus']) {
    const module: any = await import(`@alpinejs/${name}`);
    Alpine.plugin(typeof module.default === 'function' ? module.default : module.default.default);
}
start();
after(teardown);
afterEach(async () => {
    await cleanup();
    assert.deepEqual(errors.splice(0), []);
});

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const key = async (el: Element, name: string) => {
    const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
    el.dispatchEvent(event);
    await settle();
    return event;
};
const active = () => document.activeElement;
const find = <T extends HTMLElement = HTMLElement>(root: ParentNode, selector: string) => root.querySelector<T>(selector)!;

test('dropdown: the focus moved elsewhere shuts it, and stays where it went', async () => {
    const page = await mount(`<div>${blade('dropdown: default')}<input></div>`);
    const input = find(page, 'input');
    find(page, '.rounded-field').click();
    await wait(60);
    assert.equal(Alpine.$data(find(page, '.rounded-field')).open, true);
    input.focus();
    await wait(60);
    assert.equal(Alpine.$data(find(page, '.rounded-field')).open, false);
    assert.ok(active() === input);
});

test('dropdown submenu: a disabled one stays shut, by the pointer and by the keyboard', async () => {
    const root = await mount(blade('dropdown submenu: icon, disabled, position, class'));
    const row = find(root, '[aria-haspopup]');
    root.dispatchEvent(new MouseEvent('mouseenter'));
    row.dispatchEvent(new FocusEvent('focus'));
    await key(row, 'ArrowRight');
    await wait(150);
    assert.equal(row.getAttribute('aria-expanded'), 'false');
    assert.equal(find(root, '[role=menu]').style.display, 'none');
});

test('split button: Escape shuts the open menu; with none open, it is the page\'s', async () => {
    const heard: string[] = [];
    const page = await mount(`<div>${blade('split button: actions')}</div>`);
    page.addEventListener('keydown', (event) => heard.push((event as KeyboardEvent).key));
    const trigger = find(page, '.nk-split-trigger');
    const shut = await key(trigger, 'Escape');
    assert.deepEqual(heard, ['Escape']);
    assert.equal(shut.defaultPrevented, false);
    trigger.click();
    await settle();
    assert.equal(trigger.getAttribute('aria-expanded'), 'true');
    await key(trigger, 'Escape');
    assert.deepEqual(heard, ['Escape'], 'the menu\'s own');
    assert.equal(trigger.getAttribute('aria-expanded'), 'false');
});

test('JSON viewer: Enter and Space on one of its buttons are the button\'s', async () => {
    const root = await mount(blade('json viewer: a list in pages of three'));
    await settle();
    const tree = find(root, '[role=tree]');
    const button = find(tree, 'button');
    assert.equal((await key(button, 'Enter')).defaultPrevented, false);
    assert.equal((await key(button, ' ')).defaultPrevented, false);
    await key(tree, 'ArrowDown');
    assert.equal((await key(tree, 'Enter')).defaultPrevented, true, 'on the tree, they are its own');
});

test('hover card: shut with Escape, it stays shut with the focus back on its link', async () => {
    const root = await mount(blade('hover card: on the left, no delay').replace(/(x-ref="trigger"[^>]*>)/, '$1<a href="#">Ada</a>'));
    const link = find(root, 'a');
    const card = Alpine.$data(root);
    link.focus();
    link.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    await wait(60);
    assert.equal(card.open, true);
    await key(link, 'Escape');
    await wait(60);
    assert.equal(card.open, false);
    assert.ok(active() === link);
});

test('tooltip: one taken off the page open no longer holds the next ones\' delay off', async () => {
    let open = 0;
    (window as any).NeuraKitTooltipWarm = { opened: () => open++, closed: () => open-- };
    const root = await mount(blade('tooltip: default'));
    Alpine.$data(root).open = true;
    await settle();
    assert.equal(open, 1);
    await cleanup();
    assert.equal(open, 0);
});

test('context menu: off the page, it takes its listeners with it', async () => {
    const before = new Map(listeners);
    await mount(blade('context menu: default'));
    assert.equal(listeners.get('scroll'), (before.get('scroll') ?? 0) + 1);
    await cleanup();
    for (const type of ['scroll', 'resize']) assert.equal(listeners.get(type), before.get(type) ?? 0, type);
});
