import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../support/transform-ts.mjs';
import { cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';

/**
 * What <neura::dialog-manager> does with an answer: the function a page gives to
 * `NeuraKit.dialog().onConfirm()`, or the method of a Livewire component. The rules for a
 * function are those of the React and Vue dialogs (packages/shared/src/dialog-queue.ts).
 */
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const manager = markup.find((entry: any) => entry.name === 'dialog manager').html as string;

(window as any).t = (key: string) => key;
await import('../../../packages/laravel/resources/js/features/system/neura-kit.ts');
await import('../../../packages/laravel/resources/js/features/overlays/hold-page.ts');
start();
after(teardown);

const calls: unknown[] = [];
const heard: string[] = [];
for (const name of ['dialog-confirmed', 'dialog-cancelled']) window.addEventListener(name, () => heard.push(name));
const calledWire: unknown[] = [];
(window as any).Livewire = { find: (id: string) => ({ call: async (method: string, ...params: unknown[]) => void calledWire.push([id, method, ...params]) }) };

afterEach(() => {
    cleanup();
    for (const list of [calls, heard, calledWire, errors]) list.length = 0;
});

const kit = () => (window as any).NeuraKit;
const button = (label: string) => [...document.querySelectorAll('button')].find((el) => el.textContent?.trim() === label) as HTMLButtonElement;
const open = () => document.body.textContent?.includes('Delete it?') ?? false;
const press = async (label: string) => {
    button(label).click();
    await settle();
};
const escape = async () => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await settle();
};
/** A console the test reads: a failing callback is logged there. */
const logged = async (run: () => Promise<void>) => {
    const lines: unknown[][] = [];
    const real = console.error;
    console.error = (...line: unknown[]) => void lines.push(line);
    try {
        await run();
    } finally {
        console.error = real;
    }
    return lines;
};

test('confirming runs the function the page gave, once, then closes', async () => {
    await mount(manager);
    kit().dialog('Delete it?').danger().onConfirm((value: unknown) => calls.push(['confirm', value])).onCancel(() => calls.push(['cancel'])).show();
    await settle();
    assert.equal(open(), true);
    await press('confirm');
    assert.deepEqual(calls, [['confirm', true]]);
    assert.deepEqual(heard, ['dialog-confirmed']);
    assert.equal(open(), false);
    assert.deepEqual(errors, []);
});

test('cancelling, by the button or with Escape, runs the other one', async () => {
    await mount(manager);
    for (const leave of [() => press('cancel'), escape]) {
        kit().dialog('Delete it?').onConfirm(() => calls.push('confirm')).onCancel(() => calls.push('cancel')).show();
        await settle();
        await leave();
        assert.equal(open(), false);
    }
    assert.deepEqual(calls, ['cancel', 'cancel']);
    assert.deepEqual(heard, ['dialog-cancelled', 'dialog-cancelled']);
});

test('the dialog waits for a promise, and cannot be cancelled meanwhile', async () => {
    await mount(manager);
    let done = () => {};
    kit().dialog('Delete it?').onConfirm(() => new Promise<void>((resolve) => (done = resolve))).onCancel(() => calls.push('cancel')).show();
    await settle();
    await press('confirm');
    assert.equal(open(), true);
    assert.equal(button('cancel').disabled, true);
    await escape();
    assert.equal(open(), true);
    assert.deepEqual([calls, heard], [[], []]);
    done();
    await settle();
    assert.equal(open(), false);
    assert.deepEqual(heard, ['dialog-confirmed']);
});

test('a function that fails is logged, and the dialog closes unconfirmed', async () => {
    await mount(manager);
    kit().dialog('Delete it?').onConfirm(async () => { throw new Error('no network'); }).show();
    await settle();
    const lines = await logged(() => press('confirm'));
    assert.match(String(lines[0]?.[1]), /no network/);
    assert.equal(open(), false);
    assert.deepEqual(heard, []);
});

test('a dialog with a field hands over what was typed', async () => {
    await mount(manager);
    window.dispatchEvent(new CustomEvent('dialog', { detail: { title: 'Delete it?', showInput: true, inputValue: 'Atlas', onConfirm: (value: unknown) => calls.push(value) } }));
    await settle();
    await press('confirm');
    assert.deepEqual(calls, ['Atlas']);
});

test('a dialog opened by a Livewire component still calls its method', async () => {
    await mount(manager);
    const detail = { title: 'Delete it?', wireId: 'w1', onConfirm: 'remove', onConfirmParams: [7], onCancel: 'keep', onCancelParams: ['x'] };
    window.dispatchEvent(new CustomEvent('dialog', { detail }));
    await settle();
    await press('confirm');
    window.dispatchEvent(new CustomEvent('dialog', { detail: { ...detail, showInput: true, inputValue: 'Atlas' } }));
    await settle();
    await press('confirm');
    window.dispatchEvent(new CustomEvent('dialog', { detail }));
    await settle();
    await press('cancel');
    assert.deepEqual(calledWire, [['w1', 'remove', 7], ['w1', 'remove', 'Atlas', 7], ['w1', 'keep', 'x']]);
});
