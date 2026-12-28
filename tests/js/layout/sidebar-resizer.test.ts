import { after, afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../support/transform-ts.mjs';
import { Alpine, cleanup, data, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';

/** The edge of a `resizable` sidebar, with the markup PHP draws: 280 wide, from 220 to 400. */
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const drawn: string = markup.find((entry: any) => entry.name === 'sidebar: resizable').html;

const { dragTo, keyTo, SIDEBAR_WIDTH_KEY } = await import('../../../packages/laravel/resources/js/features/system/sidebar-resizer.ts');
// Alpine's own plugin: a value kept in the browser.
Alpine.magic('persist', () => (value: unknown) => ({ as: () => value }));
let screen = 'desktop';
(window as any).matchMedia = (query: string) => ({ matches: query.includes('max-width: 767px') ? screen === 'phone' : false, addEventListener() {}, removeEventListener() {} });
start();
after(teardown);
beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('style');
    screen = 'desktop';
});
afterEach(async () => {
    await cleanup();
    assert.deepEqual(errors.splice(0), []);
});

const size = () => document.documentElement.style.getPropertyValue('--nk-sidebar-size');
const kept = () => localStorage.getItem(SIDEBAR_WIDTH_KEY);

async function page({ rtl = false } = {}) {
    const root = await mount(drawn, { scripts: false });
    const handle = root.querySelector<HTMLElement>('[role="separator"]')!;
    const sidebar = root.querySelector<HTMLElement>('[data-slot="sidebar"]')!;
    if (rtl) handle.style.direction = 'rtl';
    sidebar.getBoundingClientRect = () => {
        const width = data(root).collapsedSidebar ? 64 : parseFloat(size());
        return (rtl ? { left: 1000 - width, right: 1000, width } : { left: 0, right: width, width }) as DOMRect;
    };
    const send = async (type: string, x: number, more = {}) => {
        handle.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, button: 0, pointerId: 1, ...more } as any));
        await settle();
    };
    const key = async (name: string, more = {}) => {
        const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...more });
        handle.dispatchEvent(event);
        await settle();
        return event.defaultPrevented;
    };
    return { root, handle, send, key, folded: () => data(root).collapsedSidebar };
}

test('a drag gives a width between the limits, or folds a sidebar that can be', () => {
    const limits = { min: 200, max: 400 };
    assert.deepEqual(dragTo(301.4, limits, true), { width: 301 });
    assert.deepEqual(dragTo(900, limits, true), { width: 400 });
    assert.deepEqual(dragTo(150, limits, true), { width: 200 });
    assert.deepEqual(dragTo(119, limits, true), { folded: true });
    assert.deepEqual(dragTo(20, limits, false), { width: 200 });
});

test('the arrows move the edge the way they point, on either side of the page', () => {
    const limits = { min: 200, max: 400 };
    assert.equal(keyTo('ArrowRight', false, 300, limits), 316);
    assert.equal(keyTo('ArrowRight', false, 300, limits, true), 284);
    assert.equal(keyTo('ArrowLeft', true, 300, limits), 236);
    assert.equal(keyTo('ArrowLeft', true, 220, limits), 200);
    assert.equal(keyTo('Home', false, 300, limits), 200);
    assert.equal(keyTo('End', false, 300, limits), 400);
    assert.equal(keyTo('Tab', false, 300, limits), null);
});

test('it starts at its width, follows the pointer from where it was taken, and is remembered', async () => {
    const { handle, send } = await page();
    assert.equal(size(), '280px');
    assert.equal(kept(), null, 'nothing was chosen');
    await send('pointerdown', 283);
    assert.equal(size(), '280px', 'taken off its middle, it does not jump');
    assert.ok(document.documentElement.hasAttribute('data-nk-sidebar-dragged'));
    assert.equal(document.activeElement, handle);
    await send('pointermove', 333);
    assert.equal(size(), '330px');
    assert.equal(handle.getAttribute('aria-valuenow'), '330');
    await send('pointermove', 900);
    assert.equal(size(), '400px');
    await send('pointerup', 900);
    assert.equal(document.documentElement.hasAttribute('data-nk-sidebar-dragged'), false);
    await send('pointermove', 300);
    assert.equal(size(), '400px', 'let go');
    assert.equal(kept(), '400');
});

test('the pointer is followed wherever it goes, and another finger is not', async () => {
    const { send } = await page();
    const elsewhere = async (type: string, x: number, pointerId = 1) => {
        document.body.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, pointerId } as any));
        await settle();
    };
    await send('pointerdown', 280);
    await elsewhere('pointermove', 320);
    assert.equal(size(), '320px');
    await elsewhere('pointermove', 380, 2);
    await elsewhere('pointerup', 380, 2);
    assert.equal(size(), '320px');
    await elsewhere('pointermove', 330);
    assert.equal(size(), '330px');
    await elsewhere('pointercancel', 330);
    await elsewhere('pointermove', 300);
    assert.equal(size(), '330px');
});

test('another button of the mouse does not take it', async () => {
    const { send } = await page();
    await send('pointerdown', 280, { button: 2 });
    await send('pointermove', 350);
    assert.equal(size(), '280px');
});

test('dragged past its least width it folds, and unfolds on the way back, at a width it can have', async () => {
    const { send, folded } = await page();
    await send('pointerdown', 280);
    await send('pointermove', 100);
    assert.equal(folded(), true);
    assert.equal(kept(), null, 'its width is as it was');
    await send('pointermove', 180);
    assert.equal(folded(), false);
    assert.equal(size(), '220px');
    await send('pointerup', 180);
});

test('folded, its edge pulls it open', async () => {
    const { root, send, folded } = await page();
    data(root).toggle();
    await settle();
    await send('pointerdown', 64);
    assert.equal(folded(), true);
    await send('pointermove', 260);
    assert.equal(folded(), false);
    assert.equal(size(), '260px');
});

test('from the keyboard, and back to its first width with a double click', async () => {
    const { handle, key, folded } = await page();
    assert.equal(await key('ArrowRight'), true);
    assert.equal(size(), '296px');
    await key('ArrowLeft', { shiftKey: true });
    assert.equal(size(), '232px');
    assert.equal(await key('Tab'), false);
    assert.equal(await key('Enter'), true);
    assert.equal(folded(), true);
    await key('End');
    assert.equal(folded(), false);
    assert.equal(size(), '400px');
    handle.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    await settle();
    assert.equal(size(), '280px');
});

test('on the other side of the page, it follows the pointer the other way', async () => {
    const { send } = await page({ rtl: true });
    await send('pointerdown', 720);
    await send('pointermove', 680);
    assert.equal(size(), '320px');
});

test('a width kept is back with the page, within the limits, whatever was kept', async () => {
    localStorage.setItem(SIDEBAR_WIDTH_KEY, '350');
    await page();
    assert.equal(size(), '350px');
    await cleanup();
    localStorage.setItem(SIDEBAR_WIDTH_KEY, '9000');
    await page();
    assert.equal(size(), '400px');
    await cleanup();
    localStorage.setItem(SIDEBAR_WIDTH_KEY, 'wide');
    await page();
    assert.equal(size(), '280px');
});

test('the script beside it sets the width before the kit comes', async () => {
    const script = /class="nk-sidebar-resizer"[\s\S]*?<script>([\s\S]*?)<\/script>/.exec(drawn)![1];
    new Function(script)();
    assert.equal(size(), '280px');
    localStorage.setItem(SIDEBAR_WIDTH_KEY, '100');
    new Function(script)();
    assert.equal(size(), '220px');
});
