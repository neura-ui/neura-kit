import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';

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

test('every component renders on the server', async () => {
    const { createNeuraKit, ToastProvider, DialogProvider, Button, Spinner, Modal, ModalHeader, ModalBody, ModalFooter, Dialog, Slider, ServerToasts } = kit;
    const problems = [];
    const app = createSSRApp({
        render: () =>
            h(ToastProvider, null, () =>
                h(DialogProvider, null, () => [
                    h(ServerToasts, { toasts: [{ id: 's', content: 'Shown once mounted', type: 'info', duration: 0 }] }),
                    h(Button, { loading: true }, () => 'Save'),
                    ...['default', 'ring', 'dual-ring', 'dots', 'pulse', 'bars', 'square'].map((variant) => h(Spinner, { key: variant, variant, label: variant })),
                    h(Modal, { open: true }, () => [h(ModalHeader, null, () => 'T'), h(ModalBody, null, () => 'B'), h(ModalFooter, null, () => 'F')]),
                    h(Modal, { open: true, inline: true }, () => [h(ModalHeader, null, () => 'H'), h(ModalBody, null, () => 'Inline')]),
                    h(Dialog, { open: false, title: 'Hidden' }),
                    h(Slider, { range: true, label: 'Age', modelValue: [20, 40], marks: true, step: 10, input: true, name: 'age', histogram: [1, 2, 3] }),
                ]),
            ),
    });
    app.use(createNeuraKit({ locale: 'fr', messages: fr }));
    app.config.warnHandler = (message) => problems.push(message);
    app.config.errorHandler = (error) => problems.push(String(error));

    const html = await renderToString(app);

    assert.match(html, /class="nk-toast"/);
    assert.doesNotMatch(html, /Shown once mounted/, 'no toast in the server HTML');
    assert.match(html, /class="nk-slider text-sm"/);
    // Nothing teleports on the server (the modal waits for the page); an inline modal renders in place.
    assert.doesNotMatch(html, />B</);
    assert.match(html, /Inline/);
    assert.match(html, /aria-valuetext="20"/);
    assert.match(html, /aria-label="Fermer"/);
    assert.match(html, /value="20"/, 'the number field and the hidden input carry the value');
    assert.deepEqual(problems, []);
});
