import { after, test } from 'node:test';
import assert from 'node:assert/strict';

import { h, kit, render, teardown, wait } from './support/dom.mjs';
import { classesOnPage } from '../../shared/test/classes.mjs';

/** Every class the Vue components write has a rule in the compiled sheet (shared/test/classes.mjs). */

const { Button, Spinner, Slider, Modal, ModalHeader, ModalBody, ModalFooter, Dialog, DialogProvider, useDialog, ToastProvider, useToast } = kit;

let dialogs;
let toasts;
const Probe = {
    setup() {
        dialogs = useDialog();
        toasts = useToast();
        return () => null;
    },
};

test('every class written has a rule in the compiled sheet', async () => {
    const sizes = ['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl'];
    await render(() =>
        h(ToastProvider, null, () =>
            h(DialogProvider, null, () => [
                h(Probe),
                ...['primary', 'secondary', 'danger-outline', 'success-soft', 'ghost', 'soft', 'red', 'indigo-ghost'].flatMap((variant) =>
                    ['xs', 'sm', 'md', 'lg', 'xl'].map((size) => h(Button, { key: `${variant}-${size}`, variant, size, icon: h('svg'), loading: true }, () => 'Go')),
                ),
                ...['default', 'ring', 'dual-ring', 'dots', 'pulse', 'bars', 'square'].flatMap((variant) =>
                    sizes.map((size) => h(Spinner, { key: `${variant}-${size}`, variant, size, label: 'x', color: 'success' })),
                ),
                ...['top', 'bottom', 'left', 'right'].map((labelPosition) => h(Spinner, { key: labelPosition, label: 'x', labelPosition, color: 'black', speed: 'slow' })),
                h(Spinner, { key: 'fast', speed: 'fast', color: 'white' }),
                ...['sm', 'md', 'lg'].map((size) => h(Slider, { key: size, size, range: true, input: true, label: 'L', marks: true, step: 10, histogram: [1, 2], description: 'd' })),
                h(Modal, { open: true, size: '7xl', inline: true }, () => [h(ModalHeader, null, () => 'T'), h(ModalBody, null, () => 'B'), h(ModalFooter, { align: 'center' }, () => 'F')]),
                ...['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl', '4xl', '5xl', '6xl', 'full'].map((size) => h(Modal, { key: size, open: true, size, inline: true })),
                ...['left', 'right', 'between'].map((align) => h(ModalFooter, { key: align, align })),
                h(Dialog, { open: true, title: 'T', description: 'D', inline: true }),
            ]),
        ),
    );
    for (const type of ['info', 'success', 'warning', 'danger']) dialogs.confirm({ type, title: type, showInput: true, size: 'lg' });
    dialogs.confirm({ confirmVariant: 'success', size: 'xs' });
    dialogs.confirm({ size: 'sm' });
    dialogs.confirm({ size: 'xl' });
    for (const type of ['info', 'success', 'warning', 'error']) toasts.show('hi', type, 1000);
    await wait(50);

    const { written, missing } = classesOnPage();
    assert.ok(written.size > 150, `${written.size} classes seen`);
    assert.deepEqual(missing, []);
});

after(teardown);
