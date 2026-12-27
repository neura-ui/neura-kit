import { after, test } from 'node:test';
import assert from 'node:assert/strict';

import { h, kit, render, cleanup, teardown, errors } from './support/dom.mjs';
import { OVERLAY, bladeRoot, byName, checkSlider, compare } from '../../shared/test/markup.mjs';
import { adapt, described } from '../../shared/test/described.mjs';

/** The React components against the Blade markup, with the walker the Vue package uses too. */

const { Button, Slider, Spinner, Modal, ModalHeader, ModalBody, ModalFooter, Dialog, ToastProvider } = kit;

/** The React side of each case, and what the React component adds on purpose. */
const cases = {
    'slider: default': { element: h(Slider, { value: 40 }) },
    'slider: range, label, description': { element: h(Slider, { range: true, label: 'Age', description: 'Pick a span', min: 18, max: 65, value: [25, 44] }) },
    'slider: steps and marks': { element: h(Slider, { steps: [0.1, 0.25, 0.5, 1, 2, 5], marks: true, suffix: ' €', value: 1 }) },
    'slider: named marks and histogram': { element: h(Slider, { marks: { 0: 'Off', 50: 'Half', 100: 'Full' }, histogram: [1, 4, 2, 0] }) },
    'slider: listed marks': { element: h(Slider, { step: 5, marks: [0, 25, 100], value: 25 }) },
    'slider: linear marks': { element: h(Slider, { min: 0, max: 10, marks: true, value: 3 }) },
    'slider: fields': { element: h(Slider, { input: true, range: true, label: 'Budget', prefix: '$', suffix: ' €', name: 'budget', value: [20, 60] }) },
    'slider: size, radius, colour': { element: h(Slider, { size: 'lg', rounded: 'none', color: 'warning-600', bubble: 'always', disabled: true, value: 10 }) },
    'slider: no value shown': { element: h(Slider, { label: 'Volume', showValue: false, bubble: 'none', name: 'volume' }) },
    'slider: decimals': { element: h(Slider, { label: 'Rate', decimals: 2, step: 0.5, value: 2.5, min: 0, max: 5 }) },
    modal: {
        element: h(Modal, { open: true, size: 'lg', inline: true },
            h(ModalHeader, null, 'Title'), h(ModalBody, null, 'Body'), h(ModalFooter, { align: 'between' }, 'Footer')),
        ...OVERLAY,
    },
    'modal: custom width': {
        element: h(Modal, { open: true, maxWidth: '42rem', inline: true }, h(ModalBody, { padding: false }, 'Body')),
        ...OVERLAY,
    },
    dialog: {
        element: h(Dialog, { open: true, title: 'Delete?', description: 'It cannot be undone.', inline: true }, 'Body'),
        ...OVERLAY,
    },
    'toast region': { element: h(ToastProvider, { position: 'top-left' }) },
    // Nothing but a <template> until a dialog opens: live.test.mjs compares it drawn.
    'dialog manager': { live: true },
    'spinner: default': { element: h(Spinner) },
    'spinner: svg, large, success': { element: h(Spinner, { variant: 'default', size: 'lg', color: 'success' }) },
    'spinner: dual ring, slow': { element: h(Spinner, { variant: 'dual-ring', speed: 'slow', color: 'black' }) },
    'spinner: dots': { element: h(Spinner, { variant: 'dots', size: 'sm', color: 'danger' }) },
    'spinner: pulse': { element: h(Spinner, { variant: 'pulse', size: '2xl' }) },
    'spinner: bars': { element: h(Spinner, { variant: 'bars', size: 'xs', color: 'white' }) },
    'spinner: square, fast': { element: h(Spinner, { variant: 'square', speed: 'fast' }) },
    'spinner: label on top': { element: h(Spinner, { label: 'Loading', labelPosition: 'top', size: 'xl', color: 'info' }) },
    'spinner: label on the left': { element: h(Spinner, { variant: 'dots', label: 'Wait', labelPosition: 'left' }) },
};

test('every fixture case has a React counterpart', () => {
    assert.deepEqual(Object.keys(cases).sort(), Object.keys(byName).filter((name) => !byName[name].component).sort());
});

/** The cases PHP describes by props: built from the fixture entry. */
const COMPONENTS = { button: Button, toast: ToastProvider, modal: Modal, 'modal.footer': ModalFooter, spinner: Spinner };
const icon = () => h('svg', null, h('path'));

for (const entry of described) {
    test(`markup: ${entry.name}`, async () => {
        const component = COMPONENTS[entry.component];
        assert.ok(component, `no React component for ${entry.component}`);
        const { props, options } = adapt(entry, icon);
        const { host } = await render(h(component, props, entry.slot ?? undefined));
        assert.ok(host.firstElementChild, 'React rendered nothing');
        compare(bladeRoot(entry.html), host.firstElementChild, options);
        await cleanup();
    });
}

for (const [name, options] of Object.entries(cases)) {
    if (options.live) continue;
    test(`markup: ${name}`, async () => {
        const blade = bladeRoot(byName[name].html);
        const { host } = await render(options.element);
        const react = host.firstElementChild;
        assert.ok(react, 'React rendered nothing');
        const pairs = compare(blade, react, options);

        if (name.startsWith('slider')) checkSlider(blade, react, pairs);

        await cleanup();
    });
}

test('no errors or React warnings', () => {
    assert.deepEqual(errors, []);
});

after(teardown);
