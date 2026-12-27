import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';

import { act, click, cleanup, errors, h, key, kit, render, teardown, type, until, wait } from './support/dom.mjs';
import { buttonClasses, buttonDefaults } from '@neura-kit/tokens';
import fr from '@neura-kit/core/lang/fr';

const { Modal, ModalHeader, ModalBody, Dialog, DialogProvider, useDialog, useModal, NeuraKitProvider } = kit;

afterEach(async () => {
    await cleanup();
    document.body.style.overflow = '';
});

const modalRoot = () => document.querySelector('[data-slot="modal"]');
const backdrop = (root) => root.querySelector('.bg-surface-overlay');

async function modal({ open: initial = true, ...props } = {}, children = [h(ModalHeader, { key: 'h' }, 'Title'), h(ModalBody, { key: 'b' }, 'Body')]) {
    const calls = [];
    const element = (open) => h(Modal, { ...props, open, onClose: () => calls.push('close') }, ...children);
    const view = await render(element(initial));
    return { calls, rerender: (open) => view.rerender(element(open)) };
}

test('a modal renders into the body, with its panel as a dialog', async () => {
    await modal();
    const root = modalRoot();
    assert.ok(root.parentElement === document.body, 'in the body');
    assert.equal(root.style.zIndex, '100');
    const panel = root.querySelector('[role="dialog"]');
    assert.equal(panel.getAttribute('aria-modal'), 'true');
    assert.match(panel.className, /max-w-md/);
});

test('a closed modal renders nothing', async () => {
    await modal({ open: false });
    assert.ok(!modalRoot());
});

test('Escape, the backdrop and the close button ask to close; the panel does not', async () => {
    const { calls } = await modal();
    await key(window, 'Escape');
    await click(backdrop(modalRoot()));
    await click(modalRoot().querySelector('[role="dialog"]'));
    await click(modalRoot().querySelector('button[aria-label="Close"]'));
    assert.deepEqual(calls, ['close', 'close', 'close']);
});

test('persistent ignores every request; the switches turn one off each', async () => {
    let { calls } = await modal({ persistent: true });
    await key(window, 'Escape');
    await click(backdrop(modalRoot()));
    await click(modalRoot().querySelector('button[aria-label="Close"]'));
    assert.deepEqual(calls, []);
    await cleanup();

    ({ calls } = await modal({ closeOnEscape: false, closeOnBackdrop: false }));
    await key(window, 'Escape');
    await click(backdrop(modalRoot()));
    assert.deepEqual(calls, []);
});

test('opening and closing run the x-transition classes, then the modal leaves', async () => {
    const { rerender } = await modal({ open: false });
    await rerender(true);
    assert.match(modalRoot().className, /ease-enter duration-standard opacity-0$/, 'enter, from');
    assert.match(modalRoot().querySelector('[role="dialog"]').className, /ease-enter duration-standard opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95$/);
    assert.ok(await until(() => /opacity-100$/.test(modalRoot().className)), 'enter, to');
    assert.ok(await until(() => modalRoot().className === 'fixed inset-0 overflow-y-auto'), 'shown');

    await rerender(false);
    assert.match(modalRoot().className, /ease-standard duration-fast opacity-100$/, 'leave, from');
    assert.ok(await until(() => /ease-standard duration-fast opacity-0$/.test(modalRoot()?.className ?? '')), 'leave, to');
    assert.ok(await until(() => !modalRoot()), 'gone');
});

test('useModal() holds the open state', async () => {
    let state;
    function App() {
        state = useModal();
        return h('div', null,
            h('button', { id: 'open', onClick: state.show }, 'Open'),
            h(Modal, state.props, h(ModalHeader, null, 'Hi')));
    }
    await render(h(App));
    assert.ok(!modalRoot());
    await click(document.getElementById('open'));
    assert.equal(state.open, true);
    assert.ok(modalRoot());
    await click(modalRoot().querySelector('button[aria-label="Close"]'));
    assert.equal(state.open, false);
    assert.ok(await until(() => !modalRoot()));
});

test('a dialog shows its title and description, and Escape closes it', async () => {
    const calls = [];
    await render(h(Dialog, { open: true, title: 'Delete?', description: 'Sure?', onClose: () => calls.push('close') }));
    const root = document.querySelector('[data-slot="dialog"]');
    assert.equal(root.querySelector('h3').textContent, 'Delete?');
    assert.equal(root.querySelector('p').textContent, 'Sure?');
    await key(window, 'Escape');
    assert.deepEqual(calls, ['close']);
});

// The dialog manager.

let dialogs;
function Probe() {
    dialogs = useDialog();
    return null;
}

async function manager() {
    await render(h(NeuraKitProvider, { locale: 'fr', messages: fr }, h(DialogProvider, null, h(Probe))));
}

const shown = () => [...document.querySelectorAll('[data-slot="dialog"]')];
const buttons = (dialog) => [...dialog.querySelectorAll('button')];

/** Opens a dialog; the answer comes wrapped, or awaiting this would wait for it. */
async function open(method, options) {
    let answer;
    await act(async () => {
        answer = dialogs[method](options);
    });
    await wait(40);
    return { answer };
}

test('confirm() resolves true on confirm and false on cancel, in the provider locale', async () => {
    await manager();
    let { answer } = await open('confirm', { title: 'Delete?', message: 'Gone for good.', type: 'danger' });
    let [dialog] = shown();
    assert.equal(dialog.querySelector('h3').textContent, 'Delete?');
    assert.equal(dialog.querySelector('p').textContent, 'Gone for good.');
    assert.match(dialog.querySelector('.size-10').className, /bg-red-100/);
    const [cancel, confirm] = buttons(dialog);
    assert.equal(cancel.textContent, 'Annuler');
    assert.equal(confirm.textContent, 'Confirmer');
    // A danger dialog confirms with the danger button, as the Blade manager does.
    assert.equal(confirm.className, buttonClasses({ variant: 'danger', size: 'sm' }, buttonDefaults()).class);
    assert.equal(cancel.className, buttonClasses({ variant: 'soft', size: 'sm' }, buttonDefaults()).class);
    assert.equal(document.body.style.overflow, 'hidden');
    await click(confirm);
    assert.equal(await answer, true);
    assert.ok(await until(() => shown().length === 0));
    assert.equal(document.body.style.overflow, '');

    ({ answer } = await open('confirm', { title: 'Again?' }));
    [dialog] = shown();
    await click(buttons(dialog)[0]);
    assert.equal(await answer, false);
});

test('Escape and the backdrop cancel; Escape takes only the dialog in front', async () => {
    await manager();
    const { answer: first } = await open('confirm', { title: 'First' });
    const { answer: second } = await open('confirm', { title: 'Second' });
    assert.equal(shown().length, 2);
    await key(window, 'Escape');
    assert.equal(await second, false);
    assert.ok(await until(() => shown().length === 1));
    assert.deepEqual(shown().map((dialog) => dialog.querySelector('h3').textContent), ['First']);
    await click(shown()[0].querySelector('.bg-surface-overlay'));
    assert.equal(await first, false);
});

test('alert() has one button; prompt() gives the typed text or null', async () => {
    await manager();
    const { answer: alerted } = await open('alert', { title: 'Saved', type: 'success' });
    assert.equal(buttons(shown()[0]).length, 1);
    await click(buttons(shown()[0])[0]);
    assert.equal(await alerted, undefined);
    assert.ok(await until(() => shown().length === 0));

    let { answer: asked } = await open('prompt', { title: 'Name?', inputPlaceholder: 'Your name', inputValue: 'A' });
    let field = shown()[0].querySelector('input');
    assert.equal(field.value, 'A');
    assert.equal(field.placeholder, 'Your name');
    await type(field, 'Ada');
    await key(field, 'Enter');
    assert.equal(await asked, 'Ada');
    assert.ok(await until(() => shown().length === 0));

    ({ answer: asked } = await open('prompt', { title: 'Name?' }));
    await click(buttons(shown()[0])[0]);
    assert.equal(await asked, null);
});

test('an async onConfirm keeps the dialog busy until it settles', async () => {
    await manager();
    let finish;
    const seen = [];
    const { answer } = await open('confirm', {
        title: 'Save?',
        onConfirm: (value) => {
            seen.push(value);
            return new Promise((resolve) => {
                finish = resolve;
            });
        },
    });
    const [cancel, confirm] = buttons(shown()[0]);
    await click(confirm);
    assert.deepEqual(seen, [true]);
    assert.equal(confirm.disabled, true);
    assert.equal(cancel.disabled, true);
    assert.ok(confirm.querySelector('.absolute.inset-0.flex .animate-spin'), 'spinner');
    assert.match(confirm.querySelector('span.opacity-0').textContent, /Confirmer/);
    await key(window, 'Escape');
    assert.equal(shown().length, 1, 'Escape waits too');
    await act(async () => finish());
    assert.equal(await answer, true);
});

test('a failing onConfirm is logged and the dialog closes unconfirmed', async () => {
    await manager();
    const { answer } = await open('confirm', { title: 'Boom', onConfirm: () => Promise.reject(new Error('nope')) });
    await click(buttons(shown()[0])[1]);
    assert.equal(await answer, false);
    const logged = errors.splice(0).join('\n');
    assert.match(logged, /Error executing dialog onConfirm callback/);
});

test('useDialog() outside a provider says what is missing', async () => {
    function Lost() {
        useDialog();
        return null;
    }
    const original = console.error;
    console.error = () => {};
    await assert.rejects(render(h(Lost), { strict: false }), /needs a <DialogProvider>/);
    console.error = original;
    await cleanup();
    // React 18 also reports the render error as a window error event: expected here.
    const unexpected = errors.splice(0).filter((error) => !/needs a <DialogProvider>/.test(String(error?.message ?? error)));
    assert.deepEqual(unexpected.map(String), []);
});

test('no errors or React warnings', () => {
    assert.deepEqual(errors, []);
});

after(teardown);
