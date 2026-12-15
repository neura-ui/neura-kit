import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanup, errors, h, kit, render, settle, teardown, until } from './support/dom.mjs';
import en from '@neura-kit/core/lang/en';
import { bladeRoot, compare } from '../../shared/test/markup.mjs';
import { BUSY, MANAGED, freeze, liveStates, stubLayout, toastsAtRest } from '../../shared/test/live.mjs';

/**
 * The toast cards and the dialogs opened from code against the Blade views as Alpine draws
 * them (tests/fixtures/live-markup.json, written by tests/js/parity/live-markup.test.ts):
 * each state replayed from the input it was drawn from, with the walker React is held to.
 */
const { DialogProvider, NeuraKitProvider, ToastProvider, useDialog, useToast } = kit;

stubLayout(window);
afterEach(cleanup);
after(teardown);

const states = await liveStates();

let toast = null;
let dialog = null;
const Probe = { setup: () => ((toast = useToast()), () => null) };
const DialogProbe = { setup: () => ((dialog = useDialog()), () => null) };

async function drawToasts(toasts) {
    const { host } = await render(() => h(NeuraKitProvider, { locale: 'en', messages: en }, () => h(ToastProvider, { position: 'top-left' }, () => h(Probe))));
    for (const input of toasts) {
        toast.add(input);
        await settle();
    }
    assert.ok(await until(() => toastsAtRest(host.querySelector('.nk-toast-pile'), toasts.length)), 'the cards came to rest');

    return host.querySelector('.nk-toast-pile');
}

async function drawDialog(options, loading) {
    const { host } = await render(() => h(NeuraKitProvider, { locale: 'en', messages: en }, () => h(DialogProvider, null, () => h(DialogProbe))));
    dialog.open(loading ? { ...options, onConfirm: () => new Promise(() => {}) } : options);
    await settle();
    // At rest: the enter transition's classes gone, as Alpine leaves it.
    assert.ok(await until(() => host.querySelector('.z-9999 > div') && !host.querySelector('.ease-enter')), 'the dialog came to rest');
    if (loading) {
        const buttons = host.querySelectorAll('button');
        buttons[buttons.length - 1].click();
        assert.ok(await until(() => buttons[buttons.length - 1].hasAttribute('disabled')), 'the dialog is busy');
    }
    const manager = host.querySelector('.relative.z-9999');
    assert.equal(manager?.children.length, 1, 'one dialog drawn');

    return manager;
}

for (const state of states) {
    test(`live: ${state.name}`, async () => {
        const mine = state.toasts ? await drawToasts(state.toasts) : await drawDialog(state.options, state.loading);
        const options = state.toasts ? { svg: 'exact' } : { ...MANAGED, ...(state.loading ? BUSY : {}) };
        compare(bladeRoot(state.html), freeze(mine), { live: true, ...options });
    });
}

test('no errors or Vue warnings', () => {
    assert.deepEqual(errors, []);
});
