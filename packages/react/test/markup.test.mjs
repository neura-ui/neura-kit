import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { h, kit, render, cleanup, teardown, errors } from './support/dom.mjs';
import { slider as core } from '@neura-kit/core';

/**
 * The React components against the markup the Blade views render
 * (tests/fixtures/markup.json, from tests/Feature/MarkupFixturesTest.php), element by
 * element: the same tags in the same order, the same classes, and every attribute Blade
 * writes outright. An attribute Blade leaves to Alpine (x-bind:…) may differ in form, but
 * must be there; for the slider its value is checked against the core controller, which is
 * what the Alpine slider would show.
 */

const fixture = JSON.parse(readFileSync(new URL('../../../tests/fixtures/markup.json', import.meta.url), 'utf8'));
const byName = Object.fromEntries(fixture.map((entry) => [entry.name, entry]));

const { Slider, Modal, ModalHeader, ModalBody, ModalFooter, Dialog, ToastProvider } = kit;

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
        // Blade hides the root until Alpine shows it (display: none); the panel gains its role.
        bladeOnly: { root: ['style'] },
        reactOnly: ['role', 'aria-modal', 'data-slot', 'style'],
    },
    'modal: custom width': {
        element: h(Modal, { open: true, maxWidth: '42rem', inline: true }, h(ModalBody, { padding: false }, 'Body')),
        bladeOnly: { root: ['style'] },
        reactOnly: ['role', 'aria-modal', 'data-slot', 'style'],
    },
    dialog: {
        element: h(Dialog, { open: true, title: 'Delete?', description: 'It cannot be undone.', inline: true }, 'Body'),
        bladeOnly: { root: ['style'] },
        reactOnly: ['role', 'aria-modal', 'data-slot', 'style'],
    },
    'toast region': { element: h(ToastProvider, { position: 'top-left' }) },
};

const ALPINE = /^(x-|@|:|wire:)/;

function attributes(el) {
    const statics = new Map();
    const dynamic = new Set();
    for (const { name, value } of el.attributes) {
        if (ALPINE.test(name)) {
            const bound = /^(?:x-bind:|:)(.+)$/.exec(name);
            if (bound) dynamic.add(bound[1]);
            continue;
        }
        statics.set(name, value);
    }
    return { statics, dynamic };
}

const styleMap = (text) => Object.fromEntries(
    String(text ?? '').split(';').map((part) => part.trim()).filter(Boolean).map((part) => {
        const at = part.indexOf(':');
        return [part.slice(0, at).trim(), part.slice(at + 1).trim()];
    }),
);

const classes = (text) => String(text ?? '').split(/\s+/).filter(Boolean).join(' ');
const ownText = (el) => [...el.childNodes].filter((node) => node.nodeType === 3).map((node) => node.textContent).join('').replace(/\s+/g, ' ').trim();
const children = (el) => [...el.children].filter((child) => child.tagName !== 'TEMPLATE');

/** Walks both trees together; returns the pairs, for the runtime checks. */
function compare(blade, react, options, path = 'root', pairs = []) {
    pairs.push([blade, react]);
    assert.equal(react.tagName, blade.tagName, `${path}: tag`);
    const svg = blade.tagName.toLowerCase() === 'svg';
    const inSvg = blade.closest('svg') !== null && !svg;
    const { statics, dynamic } = attributes(blade);
    const skipBlade = path === 'root' ? (options.bladeOnly?.root ?? []) : [];

    if (!inSvg) {
        for (const [name, value] of statics) {
            if (skipBlade.includes(name) || (svg && name !== 'class')) continue;
            assert.ok(react.hasAttribute(name), `${path}: ${name} missing (Blade: ${value})`);
            const actual = react.getAttribute(name);
            if (name === 'class') assert.equal(classes(actual), classes(value), `${path}: class`);
            else if (name === 'style') assert.deepEqual(styleMap(actual), styleMap(value), `${path}: style`);
            else assert.equal(actual, value, `${path}: ${name}`);
        }
        if (!svg) {
            for (const { name } of react.attributes) {
                if (statics.has(name) || dynamic.has(name) || (options.reactOnly ?? []).includes(name)) continue;
                assert.fail(`${path}: React writes ${name}="${react.getAttribute(name)}", Blade does not`);
            }
        }
        if (!blade.hasAttribute('x-text') && !svg) {
            assert.equal(ownText(react), ownText(blade), `${path}: text`);
        }
    }

    const a = children(blade);
    const b = children(react);
    assert.deepEqual(b.map((el) => el.tagName), a.map((el) => el.tagName), `${path}: children`);
    a.forEach((child, index) => compare(child, b[index], options, `${path} > ${child.tagName.toLowerCase()}${child.className && typeof child.className === 'string' ? '.' + child.className.split(/\s+/)[0] : ''}[${index}]`, pairs));

    return pairs;
}

function bladeRoot(html) {
    const host = document.createElement('div');
    host.innerHTML = html;
    return host.firstElementChild;
}

/** The config the Blade slider hands Alpine: neuraSlider(<expression>). */
function sliderConfig(blade) {
    const expression = /^neuraSlider\(([\s\S]*)\)$/.exec(blade.getAttribute('x-data').trim())[1];
    return new Function(`return (${expression});`)();
}

test('every fixture case has a React counterpart', () => {
    assert.deepEqual(Object.keys(cases).sort(), Object.keys(byName).sort());
});

for (const [name, options] of Object.entries(cases)) {
    test(`markup: ${name}`, async () => {
        const blade = bladeRoot(byName[name].html);
        const { host } = await render(options.element);
        const react = host.firstElementChild;
        assert.ok(react, 'React rendered nothing');
        const pairs = compare(blade, react, options);

        if (name.startsWith('slider')) {
            // What Alpine would put where Blade binds: the core controller's answers.
            const config = sliderConfig(blade);
            const slider = core.createSlider(config);
            const ends = slider.read(config.value);
            const body = react.querySelector('.nk-slider-body');
            assert.deepEqual(styleMap(body.getAttribute('style')), slider.vars(ends), 'body vars');
            const output = react.querySelector('.nk-slider-output');
            if (output) assert.equal(output.textContent, slider.valueText(ends), 'output');
            const inputs = [...react.querySelectorAll('input[type=range]')];
            inputs.forEach((input, index) => {
                assert.equal(input.value, String(slider.slot(ends, index)), `thumb ${index} value`);
                assert.equal(input.getAttribute('aria-valuetext'), slider.text(ends, index), `thumb ${index} text`);
                assert.equal(input.hasAttribute('data-top'), slider.top(ends, 1, index), `thumb ${index} on top`);
            });
            [...react.querySelectorAll('.nk-slider-bubble')].forEach((bubble, index) => {
                assert.equal(bubble.textContent, slider.text(ends, index), `bubble ${index}`);
                assert.deepEqual(styleMap(bubble.getAttribute('style')), slider.at(ends, index), `bubble ${index} place`);
            });
            for (const [b, r] of pairs) {
                if (b.hasAttribute('x-bind:data-on')) {
                    const at = Number(/within\(([^)]+)\)/.exec(b.getAttribute('x-bind:data-on'))[1]);
                    assert.equal(r.hasAttribute('data-on'), slider.within(ends, at), `data-on at ${at}`);
                }
            }
            [...react.querySelectorAll('input[type=hidden]')].forEach((input, index) => assert.equal(input.value, String(ends[index])));
            [...react.querySelectorAll('.nk-slider-number')].forEach((input, index) => assert.equal(input.value, String(ends[index])));
            const label = react.querySelector('.nk-slider-label');
            if (label) assert.equal(label.getAttribute('for'), inputs[0].id, 'label for');
            const description = react.querySelector('.nk-slider-description');
            if (description) for (const input of inputs) assert.equal(input.getAttribute('aria-describedby'), description.id);
        }

        await cleanup();
    });
}

test('no errors or React warnings', () => {
    assert.deepEqual(errors, []);
});

after(teardown);
