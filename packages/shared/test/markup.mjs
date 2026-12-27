import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { slider as core } from '@neura-kit/core';

/**
 * The component packages against the markup the Blade views render
 * (tests/fixtures/markup.json, from tests/Feature/MarkupFixturesTest.php), element by
 * element: the same tags in the same order, the same classes, and every attribute Blade
 * writes outright. An attribute Blade leaves to Alpine (x-bind:…) may differ in form, but
 * must be there; for the slider its value is checked against the core controller, which is
 * what the Alpine slider would show. React and Vue are held to this one walker.
 */

export const fixture = JSON.parse(readFileSync(new URL('../../../tests/fixtures/markup.json', import.meta.url), 'utf8'));
export const byName = Object.fromEntries(fixture.map((entry) => [entry.name, entry]));

/**
 * What a component adds on purpose, per case: the overlays render role, aria-modal and
 * data-slot, which the Blade views do not; Blade hides an overlay's root until Alpine shows
 * it (display: none).
 */
export const OVERLAY = { bladeOnly: { root: ['style'] }, ownOnly: ['role', 'aria-modal', 'data-slot', 'style'] };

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

export const styleMap = (text) => Object.fromEntries(
    String(text ?? '').split(';').map((part) => part.trim()).filter(Boolean).map((part) => {
        const at = part.indexOf(':');
        return [part.slice(0, at).trim(), part.slice(at + 1).trim()];
    }),
);

const classes = (text) => String(text ?? '').split(/\s+/).filter(Boolean).join(' ');
const ownText = (el) => [...el.childNodes].filter((node) => node.nodeType === 3).map((node) => node.textContent).join('').replace(/\s+/g, ' ').trim();
const children = (el) => [...el.children].filter((child) => child.tagName !== 'TEMPLATE');

/**
 * An attribute as the page has it. Vue sets an input's `value` as a property, not an
 * attribute: read the property there.
 */
function has(el, name) {
    return el.hasAttribute(name) || (name === 'value' && 'value' in el && el.tagName === 'INPUT');
}
function read(el, name) {
    if (!el.hasAttribute(name) && name === 'value' && el.tagName === 'INPUT') return el.value;
    return el.getAttribute(name);
}

/** Walks both trees together; returns the pairs, for the runtime checks. */
export function compare(blade, mine, options = {}, path = 'root', pairs = []) {
    pairs.push([blade, mine]);
    assert.equal(mine.tagName, blade.tagName, `${path}: tag`);
    const svg = blade.tagName.toLowerCase() === 'svg';
    const inSvg = blade.closest('svg') !== null && !svg;
    const { statics, dynamic } = attributes(blade);
    const skipBlade = path === 'root' ? (options.bladeOnly?.root ?? []) : [];

    if (!inSvg) {
        for (const [name, value] of statics) {
            if (skipBlade.includes(name) || (svg && name !== 'class')) continue;
            assert.ok(has(mine, name), `${path}: ${name} missing (Blade: ${value})`);
            const actual = read(mine, name);
            if (name === 'class') assert.equal(classes(actual), classes(value), `${path}: class`);
            else if (name === 'style') assert.deepEqual(styleMap(actual), styleMap(value), `${path}: style`);
            else assert.equal(actual, value, `${path}: ${name}`);
        }
        if (!svg) {
            for (const { name } of mine.attributes) {
                if (statics.has(name) || dynamic.has(name) || (options.ownOnly ?? []).includes(name)) continue;
                assert.fail(`${path}: the component writes ${name}="${mine.getAttribute(name)}", Blade does not`);
            }
        }
        if (!blade.hasAttribute('x-text') && !svg) {
            assert.equal(ownText(mine), ownText(blade), `${path}: text`);
        }
    }

    const a = children(blade);
    const b = children(mine);
    assert.deepEqual(b.map((el) => el.tagName), a.map((el) => el.tagName), `${path}: children`);
    a.forEach((child, index) => compare(child, b[index], options, `${path} > ${child.tagName.toLowerCase()}${child.className && typeof child.className === 'string' ? '.' + child.className.split(/\s+/)[0] : ''}[${index}]`, pairs));

    return pairs;
}

export function bladeRoot(html) {
    const host = document.createElement('div');
    host.innerHTML = html;
    return host.firstElementChild;
}

/** The config the Blade slider hands Alpine: neuraSlider(<expression>). */
function sliderConfig(blade) {
    const expression = /^neuraSlider\(([\s\S]*)\)$/.exec(blade.getAttribute('x-data').trim())[1];
    return new Function(`return (${expression});`)();
}

/** Where Blade binds, the slider shows what Alpine would: the core controller's answers. */
export function checkSlider(blade, mine, pairs) {
    const config = sliderConfig(blade);
    const slider = core.createSlider(config);
    const ends = slider.read(config.value);
    const body = mine.querySelector('.nk-slider-body');
    assert.deepEqual(styleMap(body.getAttribute('style')), slider.vars(ends), 'body vars');
    const output = mine.querySelector('.nk-slider-output');
    if (output) assert.equal(output.textContent, slider.valueText(ends), 'output');
    const inputs = [...mine.querySelectorAll('input[type=range]')];
    inputs.forEach((input, index) => {
        assert.equal(input.value, String(slider.slot(ends, index)), `thumb ${index} value`);
        assert.equal(input.getAttribute('aria-valuetext'), slider.text(ends, index), `thumb ${index} text`);
        assert.equal(input.hasAttribute('data-top'), slider.top(ends, 1, index), `thumb ${index} on top`);
    });
    [...mine.querySelectorAll('.nk-slider-bubble')].forEach((bubble, index) => {
        assert.equal(bubble.textContent, slider.text(ends, index), `bubble ${index}`);
        assert.deepEqual(styleMap(bubble.getAttribute('style')), slider.at(ends, index), `bubble ${index} place`);
    });
    for (const [b, r] of pairs) {
        if (b.hasAttribute('x-bind:data-on')) {
            const at = Number(/within\(([^)]+)\)/.exec(b.getAttribute('x-bind:data-on'))[1]);
            assert.equal(r.hasAttribute('data-on'), slider.within(ends, at), `data-on at ${at}`);
        }
    }
    [...mine.querySelectorAll('input[type=hidden]')].forEach((input, index) => assert.equal(input.value, String(ends[index])));
    [...mine.querySelectorAll('.nk-slider-number')].forEach((input, index) => assert.equal(input.value, String(ends[index])));
    const label = mine.querySelector('.nk-slider-label');
    if (label) assert.equal(label.getAttribute('for'), inputs[0].id, 'label for');
    const description = mine.querySelector('.nk-slider-description');
    if (description) for (const input of inputs) assert.equal(input.getAttribute('aria-describedby'), description.id);
}
