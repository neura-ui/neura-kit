import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bladeRoot, compare } from './markup.mjs';
import { freeze } from './live.mjs';

/**
 * The composer's states: tests/fixtures/composer-states.json, from
 * tests/js/parity/composer-states.test.ts (its Blade cases in tests/fixtures/markup.json, run
 * by Alpine), played and checked here by packages/{react,vue}/test/composer.test.mjs.
 */

export const composerStates = () => JSON.parse(readFileSync(new URL('../../../tests/fixtures/composer-states.json', import.meta.url), 'utf8'));

/**
 * A page laid out for the composer, where happy-dom lays out nothing: its textarea's lines
 * 22px high (the computed line-height its script reads), its text as tall as its lines and
 * 22px of padding. The script and the components size the textarea from these.
 */
export const COMPOSER_LINE = 22;
export function stubComposerLayout(window) {
    const computed = window.getComputedStyle.bind(window);
    const laidOut = function getComputedStyle(el, pseudo) {
        const style = computed(el, pseudo);
        if (el?.getAttribute?.('data-slot') !== 'composer-input') return style;
        return new Proxy(style, {
            get(target, key) {
                if (key === 'lineHeight') return `${COMPOSER_LINE}px`;
                const value = Reflect.get(target, key);
                return typeof value === 'function' ? value.bind(target) : value;
            },
        });
    };
    window.getComputedStyle = laidOut;
    globalThis.getComputedStyle = laidOut;
    const proto = window.HTMLTextAreaElement.prototype;
    const before = Object.getOwnPropertyDescriptor(window.HTMLElement.prototype, 'scrollHeight') ?? Object.getOwnPropertyDescriptor(window.Element.prototype, 'scrollHeight');
    Object.defineProperty(proto, 'scrollHeight', {
        configurable: true,
        get() {
            if (this.getAttribute('data-slot') !== 'composer-input') return before?.get?.call(this) ?? 0;
            return this.value.split('\n').length * COMPOSER_LINE + 22;
        },
    });
}

const describe = (el) => (el ? `${el.tagName.toLowerCase()}${el.getAttribute('data-slot') ? `[data-slot=${el.getAttribute('data-slot')}]` : ''}` : null);

/** What the page hears: each `composer-submit` (where from, its detail) and each Enter (prevented or not). */
export function listenComposers(window) {
    const heard = [];
    window.addEventListener('composer-submit', (event) => heard.push({ submit: describe(event.target), detail: event.detail ?? null }));
    window.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') heard.push({ enter: describe(event.target), prevented: event.defaultPrevented });
    });
    return heard;
}

const typed = (text) => ({ type: text, on: 'textarea' });
const enter = (extra = {}) => ({ key: 'Enter', on: 'textarea', ...extra });

/** [name, case, steps, extra]: `model` an app's x-model around the case (its text), `manual` frames by hand. */
export const COMPOSERS = [
    ['at rest', 'composer: default', []],
    ['at rest, its rows', 'composer: placeholder, name, id, rows', []],
    ['typed, the hint shows', 'composer: header, tools, submit', [typed('Hello')]],
    ['typed, the hint a frame in', 'composer: header, tools, submit', [typed('Hello'), { tick: 1 }], { manual: true }],
    ['typed, the hint two frames in', 'composer: header, tools, submit', [typed('Hello'), { tick: 2 }], { manual: true }],
    ['typed past its rows', 'composer: header, tools, submit', [typed('a\nb\nc\nd\ne\nf')]],
    ['typed, then emptied', 'composer: header, tools, submit', [typed('Hi'), typed('')]],
    ['emptied, the hint a frame out', 'composer: header, tools, submit', [typed('Hi'), { finish: 'all' }, { tick: true }, typed(''), { tick: 1 }], { manual: true }],
    ['emptied, the hint two frames out', 'composer: header, tools, submit', [typed('Hi'), { finish: 'all' }, { tick: true }, typed(''), { tick: 2 }], { manual: true }],
    ['blank text, no hint', 'composer: header, tools, submit', [typed('   \n ')]],
    ['Enter sends', 'composer: default', [typed('Hi'), enter()]],
    ['Enter on a blank text', 'composer: default', [typed('  '), enter()]],
    ['Shift and Enter, a new line', 'composer: default', [typed('Hi'), enter({ shift: true })]],
    ['Enter while composing', 'composer: default', [typed('Hi'), enter({ composing: true })]],
    ['Enter with Enter off', 'composer: submit only, Enter off', [typed('Hi'), enter()]],
    ['Enter, on as text', 'composer: Enter on as text', [typed('Hi'), enter()]],
    ['Enter, off as a word', 'composer: Enter, a word', [typed('Hi'), enter()]],
    ['inline, Enter sends', 'composer: inline, tools and submit', [typed('Reply'), enter()]],
    ['no room to grow', 'composer: rows, a word', [typed('a\nb')]],
    ["the app's text", 'composer: x-model, its attributes', [], { model: 'from the app' }],
    ["the app's text, typed on", 'composer: x-model, its attributes', [typed('from the app and me')], { model: 'from the app' }],
    ['typed into a model', 'composer: x-model, its attributes', [typed('Hi'), enter()], { model: '' }],
].map(([name, kase, steps, extra = {}]) => ({ name: `composer: ${name}`, case: kase, steps, ...extra }));

/** The Blade case under an app's x-model (`text`). */
export function composerWrap(html, model) {
    const data = JSON.stringify({ text: model }).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
    return `<div x-data="${data}">${html.trim()}</div>`;
}

/** The state against what the component drew (`mine`) and what the page heard. */
export function checkComposerState(state, mine, caught) {
    const copy = freeze(mine);
    // React keeps a controlled textarea's text (its default value) in step with its value;
    // what shows is the value, checked below. Blade's text stays as the view wrote it (none).
    const field = copy.querySelector('textarea');
    if (field.textContent === field.value || field.textContent === mine.querySelector('textarea').value) field.textContent = '';
    compare(bladeRoot(state.html), copy, { live: true });
    assert.equal(mine.querySelector('textarea').value, state.value, 'the text');
    assert.deepEqual(caught.heard, state.heard, 'what the page heard');
    if ('app' in state) assert.equal(caught.model, state.app, 'what the app holds (its model)');
}
