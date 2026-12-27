import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { act, h, kit, render, teardown, wait } from './support/dom.mjs';

/**
 * Every class the components write has a rule in @neura-kit/theme/neura-kit.css, so an app
 * can use them with the compiled sheet alone, without a Tailwind build of its own.
 */
const sheet = readFileSync(new URL('../../theme/dist/neura-kit.css', import.meta.url), 'utf8');

/** CSS.escape, as Tailwind and lightningcss write class selectors. */
function escape(name) {
    let out = '';
    for (let i = 0; i < name.length; i++) {
        const char = name[i];
        if (/[a-zA-Z0-9_-]/.test(char) && !(i === 0 && /[0-9]/.test(char))) out += char;
        else if (i === 0 && /[0-9]/.test(char)) out += `\\3${char} `;
        else out += `\\${char}`;
    }
    return out;
}

const { Button, Spinner, Slider, Modal, ModalHeader, ModalBody, ModalFooter, Dialog, DialogProvider, useDialog, ToastProvider, useToast } = kit;

let dialogs;
let toasts;
function Probe() {
    dialogs = useDialog();
    toasts = useToast();
    return null;
}

test('every class written has a rule in the compiled sheet', async () => {
    const sizes = ['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl'];
    await render(h(ToastProvider, null, h(DialogProvider, null,
        h(Probe),
        ...['primary', 'secondary', 'danger-outline', 'success-soft', 'ghost', 'soft', 'red', 'indigo-ghost'].flatMap((variant) =>
            ['xs', 'sm', 'md', 'lg', 'xl'].map((size) => h(Button, { key: `${variant}-${size}`, variant, size, icon: h('svg'), loading: true }, 'Go'))),
        ...['default', 'ring', 'dual-ring', 'dots', 'pulse', 'bars', 'square'].flatMap((variant) =>
            sizes.map((size) => h(Spinner, { key: `${variant}-${size}`, variant, size, label: 'x', color: 'success' }))),
        ...['top', 'bottom', 'left', 'right'].map((labelPosition) => h(Spinner, { key: labelPosition, label: 'x', labelPosition, color: 'black', speed: 'slow' })),
        h(Spinner, { key: 'fast', speed: 'fast', color: 'white' }),
        ...['sm', 'md', 'lg'].map((size) => h(Slider, { key: size, size, range: true, input: true, label: 'L', marks: true, step: 10, histogram: [1, 2], description: 'd' })),
        h(Modal, { open: true, size: '7xl', inline: true }, h(ModalHeader, null, 'T'), h(ModalBody, null, 'B'), h(ModalFooter, { align: 'center' }, 'F')),
        ...['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl', '4xl', '5xl', '6xl', 'full'].map((size) => h(Modal, { key: size, open: true, size, inline: true })),
        ...['left', 'right', 'between'].map((align) => h(ModalFooter, { key: align, align })),
        h(Dialog, { open: true, title: 'T', description: 'D', inline: true }),
    )));
    await act(async () => {
        for (const type of ['info', 'success', 'warning', 'danger']) dialogs.confirm({ type, title: type, showInput: true, size: 'lg' });
        dialogs.confirm({ confirmVariant: 'success', size: 'xs' });
        dialogs.confirm({ size: 'sm' });
        dialogs.confirm({ size: 'xl' });
        for (const type of ['info', 'success', 'warning', 'error']) toasts.show('hi', type, 1000);
    });
    await wait(50);

    const written = new Set();
    for (const el of document.querySelectorAll('[class]')) {
        for (const name of String(el.getAttribute('class')).split(/\s+/)) if (name) written.add(name);
    }

    // Hooks the Blade views write too, with no rule in the kit CSS.
    const hooks = new Set(['nk-slider-dash']);
    // The selector, ending where the class name ends (not a prefix of a longer one).
    const has = (name) => new RegExp(`\\.${escape(name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-zA-Z0-9_\\\\-])`).test(sheet);
    const missing = [...written].filter((name) => !hooks.has(name) && !has(name)).sort();
    assert.ok(written.size > 150, `${written.size} classes seen`);
    assert.deepEqual(missing, []);
});

after(teardown);
