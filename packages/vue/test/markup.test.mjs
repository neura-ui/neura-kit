import { after, test } from 'node:test';
import assert from 'node:assert/strict';

import { h, kit, render, cleanup, teardown, errors } from './support/dom.mjs';
import { OVERLAY, bladeRoot, byName, checkSlider, compare } from '../../shared/test/markup.mjs';
import { adapt, described } from '../../shared/test/described.mjs';

/** The Vue components against the Blade markup, with the walker the React package uses too. */

const { Spinner } = kit;
const C = kit;

/** The Vue side of each case: a render function, and what the component adds on purpose. */
const cases = {
    'slider: default': { render: () => h(C.Slider, { modelValue: 40 }) },
    'slider: range, label, description': { render: () => h(C.Slider, { range: true, label: 'Age', description: 'Pick a span', min: 18, max: 65, modelValue: [25, 44] }) },
    'slider: steps and marks': { render: () => h(C.Slider, { steps: [0.1, 0.25, 0.5, 1, 2, 5], marks: true, suffix: ' €', modelValue: 1 }) },
    'slider: named marks and histogram': { render: () => h(C.Slider, { marks: { 0: 'Off', 50: 'Half', 100: 'Full' }, histogram: [1, 4, 2, 0] }) },
    'slider: listed marks': { render: () => h(C.Slider, { step: 5, marks: [0, 25, 100], modelValue: 25 }) },
    'slider: linear marks': { render: () => h(C.Slider, { min: 0, max: 10, marks: true, modelValue: 3 }) },
    'slider: fields': { render: () => h(C.Slider, { input: true, range: true, label: 'Budget', prefix: '$', suffix: ' €', name: 'budget', modelValue: [20, 60] }) },
    'slider: size, radius, colour': { render: () => h(C.Slider, { size: 'lg', rounded: 'none', color: 'warning-600', bubble: 'always', disabled: true, modelValue: 10 }) },
    'slider: no value shown': { render: () => h(C.Slider, { label: 'Volume', showValue: false, bubble: 'none', name: 'volume' }) },
    'slider: decimals': { render: () => h(C.Slider, { label: 'Rate', decimals: 2, step: 0.5, modelValue: 2.5, min: 0, max: 5 }) },
    modal: {
        render: () => h(C.Modal, { open: true, size: 'lg', inline: true }, () => [
            h(C.ModalHeader, null, () => 'Title'), h(C.ModalBody, null, () => 'Body'), h(C.ModalFooter, { align: 'between' }, () => 'Footer'),
        ]),
        ...OVERLAY,
    },
    'modal: custom width': {
        render: () => h(C.Modal, { open: true, maxWidth: '42rem', inline: true }, () => h(C.ModalBody, { padding: false }, () => 'Body')),
        ...OVERLAY,
    },
    dialog: {
        render: () => h(C.Dialog, { open: true, title: 'Delete?', description: 'It cannot be undone.', inline: true }, () => 'Body'),
        ...OVERLAY,
    },
    'toast region': { render: () => h(C.ToastProvider, { position: 'top-left' }) },
    // Nothing but a <template> until a dialog opens: live.test.mjs compares it drawn.
    'dialog manager': { live: true },
    'spinner: default': { render: () => h(Spinner) },
    'spinner: svg, large, success': { render: () => h(Spinner, { variant: 'default', size: 'lg', color: 'success' }) },
    'spinner: dual ring, slow': { render: () => h(Spinner, { variant: 'dual-ring', speed: 'slow', color: 'black' }) },
    'spinner: dots': { render: () => h(Spinner, { variant: 'dots', size: 'sm', color: 'danger' }) },
    'spinner: pulse': { render: () => h(Spinner, { variant: 'pulse', size: '2xl' }) },
    'spinner: bars': { render: () => h(Spinner, { variant: 'bars', size: 'xs', color: 'white' }) },
    'spinner: square, fast': { render: () => h(Spinner, { variant: 'square', speed: 'fast' }) },
    'spinner: label on top': { render: () => h(Spinner, { label: 'Loading', labelPosition: 'top', size: 'xl', color: 'info' }) },
    'spinner: label on the left': { render: () => h(Spinner, { variant: 'dots', label: 'Wait', labelPosition: 'left' }) },
};

test('every fixture case has a Vue counterpart', () => {
    assert.deepEqual(Object.keys(cases).sort(), Object.keys(byName).filter((name) => !byName[name].component).sort());
});


const only = process.env.ONLY ? new RegExp(process.env.ONLY) : null;

/** The cases PHP describes by props: built from the fixture entry. */
const COMPONENTS = { button: C.Button, toast: C.ToastProvider, modal: C.Modal, 'modal.footer': C.ModalFooter, spinner: C.Spinner };
const icon = () => h('svg', null, [h('path')]);

for (const entry of described) {
    if (only && !only.test(entry.name)) continue;
    test(`markup: ${entry.name}`, async () => {
        const component = COMPONENTS[entry.component];
        assert.ok(component, `no Vue component for ${entry.component}`);
        const { props, options } = adapt(entry, icon);
        const { host } = await render(() => h(component, props, entry.slot == null ? undefined : () => entry.slot));
        assert.ok(host.firstElementChild, 'Vue rendered nothing');
        compare(bladeRoot(entry.html), host.firstElementChild, options);
        await cleanup();
    });
}

for (const [name, options] of Object.entries(cases)) {
    if (options.live) continue;
    if (only && !only.test(name)) continue;
    test(`markup: ${name}`, async () => {
        const blade = bladeRoot(byName[name].html);
        const { host } = await render(options.render);
        const mine = host.firstElementChild;
        assert.ok(mine, 'Vue rendered nothing');
        const pairs = compare(blade, mine, options);
        if (name.startsWith('slider')) checkSlider(blade, mine, pairs);

        await cleanup();
    });
}

test('no errors or Vue warnings', () => {
    assert.deepEqual(errors.map(String), []);
});

after(teardown);
