import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';

/**
 * Server rendering in plain Node: no window, no document. Importing the package and
 * rendering every component must not touch the page.
 */
test('no page globals here', () => {
    assert.equal(typeof window, 'undefined');
    assert.equal(typeof document, 'undefined');
});

const kit = await import('../dist/index.js');
const { default: fr } = await import('@neura-kit/core/lang/fr');

test('every component renders on the server', () => {
    const { NeuraKitProvider, ToastProvider, DialogProvider, Button, Spinner, Modal, ModalHeader, ModalBody, ModalFooter, Dialog, Slider } = kit;
    const errors = [];
    const original = console.error;
    console.error = (...args) => errors.push(args.join(' '));

    try {
        const html = renderToString(
            h(NeuraKitProvider, { locale: 'fr', messages: fr },
                h(ToastProvider, null,
                    h(DialogProvider, null,
                        h(Button, { loading: true }, 'Save'),
                        ...['default', 'ring', 'dual-ring', 'dots', 'pulse', 'bars', 'square'].map((variant) => h(Spinner, { key: variant, variant, label: variant })),
                        h(Modal, { open: true }, h(ModalHeader, null, 'T'), h(ModalBody, null, 'B'), h(ModalFooter, null, 'F')),
                        h(Modal, { open: true, inline: true }, h(ModalHeader, null, 'H'), h(ModalBody, null, 'Inline')),
                        h(Dialog, { open: false, title: 'Hidden' }),
                        h(Slider, { range: true, label: 'Age', value: [20, 40], marks: true, step: 10, input: true, name: 'age', histogram: [1, 2, 3] }),
                    ),
                ),
            ),
        );

        assert.match(html, /class="nk-toast"/);
        assert.match(html, /class="nk-slider text-sm"/);
        // A portal has nothing to render into on the server; an inline modal renders in place.
        assert.doesNotMatch(html, />B</);
        assert.match(html, /Inline/);
        assert.match(html, /aria-valuetext="20"/);
        assert.match(html, /aria-label="Fermer"/);
    } finally {
        console.error = original;
    }

    assert.deepEqual(errors, []);
});
