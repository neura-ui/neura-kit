import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../support/transform-ts.mjs';
import { cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';

/**
 * `<neura::floating-window>` and `<neura::floating-window-manager>` on a page, and the call that
 * opens and closes them from anywhere (`window.NeuraKitFloatingWindow`), with the markup PHP draws.
 */
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const written = (markup.find((entry: any) => entry.name === 'floating window').html as string).replace('x-modelable="open"', 'x-modelable="open" data-window-name="notes"');

await import('../../../packages/laravel/resources/js/features/overlays/floating-window/manager.ts');
await import('../../../packages/laravel/resources/js/features/overlays/floating-window/index.ts');
start();
after(teardown);
afterEach(() => {
    cleanup();
    for (const el of document.querySelectorAll('.nk-window')) el.remove();
    delete (window as any).Livewire;
});

const api = () => (window as any).NeuraKitFloatingWindow;
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const the = () => document.querySelector<HTMLElement>('body > .nk-window, [data-window-id]')!;
const shown = () => the().style.display !== 'none';

test('one written on the page opens and closes by its name, and says so', async () => {
    const heard: unknown[] = [];
    const listen = (event: any) => heard.push([event.type, event.detail]);
    for (const name of ['floating-window-opened', 'floating-window-closed']) window.addEventListener(name, listen);
    await mount(written);
    assert.equal(shown(), false);
    api().open('notes');
    await pause(60);
    assert.equal(shown(), true);
    assert.equal(the().hasAttribute('data-front'), true);
    assert.equal(the().getAttribute('aria-label'), 'Notes');
    api().close('notes');
    await pause(60);
    assert.equal(the().hasAttribute('data-front'), false);
    api().open('notes');
    await pause(60);
    api().close();
    await pause(60);
    assert.equal(the().hasAttribute('data-front'), false, 'the one in front, with no name');
    assert.deepEqual(heard, ['opened', 'closed', 'opened', 'closed'].map((what) => [`floating-window-${what}`, { id: null, name: null }]));
    for (const name of ['floating-window-opened', 'floating-window-closed']) window.removeEventListener(name, listen);
    assert.deepEqual(errors, []);
});

test('x-model holds whether it is open, both ways', async () => {
    const host = await mount(`<div x-data="{ on: false }">${written.replace('x-modelable="open"', 'x-modelable="open" x-model="on"')}<b x-text="String(on)"></b><button x-on:click="on = true"></button></div>`);
    const said = () => host.querySelector('b')!.textContent;
    host.querySelector('button')!.click();
    await pause(60);
    assert.deepEqual([shown(), said()], [true, 'true']);
    document.querySelector<HTMLElement>('.nk-window [data-window-close]')!.click();
    await pause(60);
    assert.deepEqual([the().hasAttribute('data-front'), said()], [false, 'false']);
    assert.deepEqual(errors, []);
});

test('a component is asked of the manager; with neither, the page is told', async () => {
    const asked: unknown[] = [];
    (window as any).Livewire = { find: (id: string) => ({ call: (...args: unknown[]) => void asked.push([id, ...args]) }) };
    const warned: unknown[] = [];
    const warn = console.warn;
    console.warn = (line: unknown) => void warned.push(line);
    api().open('note', { id: 4 });
    console.warn = warn;
    assert.equal(warned.length, 1);
    await mount('<div wire:id="abc"><div data-floating-window-manager></div></div>');
    api().open('note', { id: 4 }, { width: 300 });
    assert.deepEqual(asked, [['abc', 'openFloatingWindow', 'note', { id: 4 }, { width: 300 }]]);
});

const managed = (settings: string) => `<div x-data="{}"><div data-floating-window-manager><div class="nk-window" data-window-id="w1" x-data="floatingWindow(${settings})" x-init="attach($el)" x-show="open" x-on:floating-window-close.stop="hide()" x-on:floating-window-front.window="$event.detail.id === id && show($event.detail.settings)"><span data-window-title>Managed</span></div></div></div>`;
const wire = () => {
    const calls: unknown[] = [];
    (window as any).Alpine.magic('wire', () => ({ closeFloatingWindow: (id: string) => void calls.push(id) }));

    return calls;
};

test('one the manager draws shows by itself, and leaves the server once it has left the page', async () => {
    const calls = wire();
    await mount(managed("{ id: 'w1', managed: true }"));
    await pause(60);
    assert.equal(shown(), true);
    the().querySelector('span')!.dispatchEvent(new CustomEvent('floating-window-close', { bubbles: true }));
    await pause(60);
    assert.deepEqual(calls, [], 'not before its motion has ended');
    await pause(260);
    assert.deepEqual(calls, ['w1']);
});

test('opened again while it leaves, or kept: the server keeps it', async () => {
    const calls = wire();
    await mount(managed("{ id: 'w1', managed: true }"));
    await pause(60);
    api().close('w1');
    await pause(40);
    window.dispatchEvent(new CustomEvent('floating-window-front', { detail: { id: 'w1' } }));
    await pause(320);
    assert.deepEqual([calls, shown()], [[], true]);
    cleanup();
    await mount(managed("{ id: 'w1', managed: true, kept: true }"));
    await pause(60);
    api().closeAll();
    await pause(320);
    assert.deepEqual([calls, shown()], [[], false]);
    const front = (settings?: object) => window.dispatchEvent(new CustomEvent('floating-window-front', { detail: { id: 'w1', settings } }));
    front({ id: 'w1', managed: true, kept: true, width: 500, expandable: false });
    await pause(60);
    assert.deepEqual([shown(), the().style.width, the().hasAttribute('data-no-expand')], [true, '500px', true], 'closed, it takes what it is opened again with');
    front({ id: 'w1', managed: true, kept: true, width: 300 });
    await pause(60);
    assert.equal(the().style.width, '500px', 'open, it stays as it is');
    await settle();
    assert.deepEqual(errors, []);
});
