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
 * What a component adds on purpose, per case: the overlays render data-slot, which the
 * Blade views do not; Blade hides an overlay's root until Alpine shows it (display: none).
 */
export const OVERLAY = { bladeOnly: { root: ['style'] }, ownOnly: ['data-slot', 'style'] };

// data-live: the AI widgets' props for Alpine, as x-data holds the rest.
const ALPINE = /^(x-|@|:|wire:|data-live$)/;

/**
 * Live mode (tests/fixtures/live-markup.json): the Blade side is what Alpine drew, so a bound
 * attribute is there with its value, or gone when Alpine bound it to false. Nothing is left
 * to Alpine: every attribute is compared, and an empty class or style counts as none.
 */
const blank = (name, value) => (name === 'class' || name === 'style') && !String(value ?? '').replace(/[\s;]/g, '');

/** Blade and Alpine write a boolean attribute as disabled="disabled" (Alpine's x-bind:hidden as hidden="true"), React and Vue as disabled="". */
const BOOLEAN = new Set(['disabled', 'readonly', 'required', 'checked', 'hidden', 'inert', 'multiple', 'selected', 'open', 'autofocus']);
const flag = (name, value) => (BOOLEAN.has(name) && (value === '' || value === name || value === 'true') ? '' : value);

const OPENS = ['role', 'tabindex', 'aria-haspopup', 'aria-expanded', 'aria-controls', 'aria-disabled'];
function attributes(el, live) {
    const statics = new Map();
    const dynamic = new Set();
    for (const { name, value } of el.attributes) {
        if (ALPINE.test(name)) {
            const bound = /^(?:x-bind:|:)(.+)$/.exec(name);
            if (bound && !live) dynamic.add(bound[1]);
            // One an x-effect writes: the sidebar toggle's aria-expanded, only where there is a layout.
            if (name === 'x-effect' && !live) for (const [, set] of value.matchAll(/setAttribute\('([\w-]+)'/g)) dynamic.add(set);
            continue;
        }
        // An empty class or style does nothing: the skeleton writes style=" " when it sets no
        // size, the col class="" when it has no class to add.
        if ((live || name === 'style' || name === 'class') && blank(name, value)) continue;
        statics.set(name, flag(name, value));
    }
    // What js/shared/menu-trigger.ts writes on what opens a dropdown, once it runs.
    if (!live && el.closest('[x-ref="button"]')?.parentElement?.getAttribute('x-data')?.startsWith('neuraDropdown')) for (const name of OPENS) dynamic.add(name);
    return { statics, dynamic };
}

/**
 * Options of compare(), each an exemption a case names: `bladeOnly.root` (the root) and
 * `bladeOnly.any` (any element), the attributes only Blade writes; `ownOnly`, those only the
 * component writes (any element); `ownAt`, the same at one path; `ownOnSlot`, the same on
 * the elements of a data-slot; `expect`,
 * the value the component writes at a path where the Blade view writes another (null: none);
 * `restExpect`, the same before anything runs only; `ownLast`, how many hidden inputs only the
 * component writes, last at a path; `bladeFix(name, value, el)`, Blade's value as the component
 * writes it on purpose (`el`, the component's element); `xFor`, a selector for what a `<template x-for>` of the view draws
 * once Alpine runs (an action button's letters), or a `<template x-if>` (the AI widgets' parts
 * shown by state), which the static walk leaves out of the component's children there (live
 * mode compares them); `drawnInto`, a selector for an element the view's script fills itself,
 * whose children and text the static walk leaves out; `bladeDrops`, a selector for the elements
 * only the view writes, by a fault the components do not copy (a date picker's stray input).
 */

/**
 * What Alpine writes in a style once it runs, which Blade's markup does not hold: x-anchor's
 * left, top and position (the components place a panel as soon as it is in the page),
 * x-show's display where the view writes none (the components hide what x-show would),
 * x-collapse's height and overflow, and what a :style binding writes (the context menu's top
 * and left).
 */
function placed(blade, style) {
    let rest = style;
    if ([...blade.attributes].some((attribute) => attribute.name.startsWith('x-anchor'))) {
        const { left, top, position, ...others } = rest;
        rest = others;
    }
    const bound = blade.getAttribute(':style') ?? blade.getAttribute('x-bind:style');
    if (bound) {
        const names = new Set([...bound.matchAll(/([a-z-]+)\s*:/g)].map((match) => match[1]));
        rest = Object.fromEntries(Object.entries(rest).filter(([name]) => !names.has(name)));
    }
    // x-collapse shuts an element with height: 0 and overflow: hidden once Alpine runs.
    if (blade.hasAttribute('x-collapse')) {
        const { height, overflow, ...others } = rest;
        rest = others;
    }
    // x-show hides with display: none once Alpine runs; Blade writes only the first state.
    if (blade.hasAttribute('x-show') && !('display' in styleMap(blade.getAttribute('style')))) {
        const { display, ...others } = rest;
        rest = others;
    }
    return rest;
}

/**
 * `ownStyle`: what a view's script writes in a style once it runs, which the components write
 * before the page is painted (an expanding group's widths): left out of the static walk.
 */
function withoutOwn(style, names) {
    if (!names?.length) return style;
    return Object.fromEntries(Object.entries(style).filter(([name]) => !names.includes(name)));
}

/** The tooltip's factory names the tip in its trigger's aria-describedby, once Alpine runs. */
const describedByTip = (blade) => /^neuraTooltip\(/.test(blade.parentElement?.getAttribute('x-data') ?? '') && blade.parentElement.firstElementChild === blade;

/** In live mode: a node Blade keeps but x-show hides, which React and Vue need not render. */
const shownOff = (el) => el.hasAttribute('x-show') && styleMap(el.getAttribute('style')).display === 'none';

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
 * Text mixed with elements, as the page lays it out: where a space falls between the text
 * and the elements shows (the label's "Email *"), and ownText() cannot see it. Text is
 * collapsed and trimmed, an inline element is <>, a block one [] (a space next to a block
 * starts or ends a line: it never shows), one never drawn (a hidden input) nothing. A flex or
 * grid box lays its text out as items, where those spaces vanish: no check there.
 */
const unseen = (el) => ['TEMPLATE', 'STYLE', 'SCRIPT'].includes(el.tagName) || (el.tagName === 'INPUT' && el.getAttribute('type') === 'hidden');
const LAYOUT = new Set(['flex', 'inline-flex', 'grid', 'inline-grid']);
const BLOCKS = new Set(['DIV', 'P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'LEGEND', 'FIELDSET', 'UL', 'OL', 'LI', 'SECTION', 'HEADER', 'FOOTER', 'NAV', 'FORM', 'TABLE', 'HR', 'PRE', 'BLOCKQUOTE', 'FIGURE', 'DL', 'DT', 'DD', 'MAIN', 'ASIDE', 'ARTICLE', 'DIALOG']);
const INLINE = new Set(['inline', 'inline-block', 'inline-flex', 'inline-grid']);
const tokens = (el) => String(el.getAttribute('class') ?? '').split(/\s+/);
const block = (el) => (BLOCKS.has(el.tagName) && !tokens(el).some((name) => INLINE.has(name))) || tokens(el).some((name) => name === 'block' || name === 'flex' || name === 'grid');
function flow(el) {
    const texts = [...el.childNodes].filter((node) => node.nodeType === 3);
    // Text beside nothing drawn (a teleport's <template>) is only text.
    if (![...el.children].some((child) => !unseen(child)) || !texts.some((node) => node.textContent.trim())) return null;
    if (tokens(el).some((name) => LAYOUT.has(name))) return null;
    return [...el.childNodes]
        .map((node) => (node.nodeType === 3 ? node.textContent : node.nodeType === 1 && !unseen(node) ? (block(node) ? '[]' : '<>') : ''))
        .join('')
        .replace(/\s+/g, ' ')
        .replace(/ ?\[\] ?/g, '[]')
        .trim();
}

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

/**
 * A class Alpine binds (x-bind:class) on top of the view's own: Blade writes only its own, Alpine
 * adds the bound ones after them. The component's class is the view's, then only classes the
 * binding names; live mode compares the whole of it.
 */
function boundClasses(actual, value, binding, path) {
    const mine = actual.split(' ').filter(Boolean);
    const own = value.split(' ').filter(Boolean);
    assert.deepEqual(mine.slice(0, own.length), own, `${path}: class (the view's own, before what Alpine binds)`);
    // @js() writes what HTML would read (&) as a script's escape, and a slash as \/.
    const read = binding.replace(/\\u([0-9a-f]{4})/gi, (_, code) => String.fromCharCode(Number.parseInt(code, 16))).replaceAll('\\/', '/');
    const named = new Set(read.split(/[\s'"]+/).filter(Boolean));
    for (const extra of mine.slice(own.length)) assert.ok(named.has(extra), `${path}: class ${extra} is neither the view's nor in its x-bind:class`);
}

/**
 * The ids each side makes for the title of a dialog, or a dropdown's panel: Alpine counts, React and Vue have their
 * own. The same kind of id is the same id here; the tests of the dialogs check where they lead.
 */
const MADE = /^nk-(dialog-title|dialog|question)-.+?(-title|-message|-description)?$/;
const made = (name, value) => ((name === 'id' || name.startsWith('aria-')) && typeof value === 'string' ? value.replace(MADE, 'nk-$1-ID$2').replace(/^dropdown-panel-.+$/, 'dropdown-panel-ID') : value);

/** What ties a field's label to its control once they are on the page, in Blade too (shared/field-labels.ts). */
const TIED = /^(nk-label-\d+( nk-control-\d+)?|nk-control-\d+)$/;

/** Walks both trees together; returns the pairs, for the runtime checks. */
export function compare(blade, mine, options = {}, path = 'root', pairs = []) {
    // What Blade teleports (<template x-teleport>) the components put in the body: `teleported`
    // lists those panels in order, each walked where its template is.
    // In live mode, `bladeTeleported` holds what Alpine put in the body, for the templates.
    if (path === 'root') options = { ...options, teleported: [...(options.teleported ?? [])], bladeTeleported: options.bladeTeleported ? [...options.bladeTeleported] : undefined };
    pairs.push([blade, mine]);
    assert.equal(mine.tagName, blade.tagName, `${path}: tag`);
    const live = options.live === true;
    // An icon is compared on its class and data-slot (the views style icons through it): the
    // Blade icon set and the packages' draw the same shapes in other path data. `svg: 'exact'`
    // compares all of it, for the svgs the view inlines; an icon of the set (data-slot "icon")
    // is still compared on its class and slot.
    const exactSvg = options.svg === 'exact' && !(blade.tagName.toLowerCase() === 'svg' && blade.getAttribute('data-slot') === 'icon');
    const svg = blade.tagName.toLowerCase() === 'svg' && !exactSvg;
    const inSvg = blade.closest('svg') !== null && !svg && !exactSvg;
    const { statics, dynamic } = attributes(blade, live);
    const skipBlade = [...(path === 'root' ? (options.bladeOnly?.root ?? []) : []), ...(options.bladeOnly?.any ?? [])];
    // `restOnly`: what only the component writes before anything runs (a radio React ticks by attribute).
    // `ownOnSlot`: the same on the elements of one data-slot, wherever they are.
    const ownOnly = [...(options.ownOnly ?? []), ...(options.ownAt?.[path] ?? []), ...(options.ownOnSlot?.[blade.getAttribute('data-slot')] ?? []), ...(live ? [] : (options.restOnly ?? []))];
    const boundClass = live ? null : (blade.getAttribute('x-bind:class') ?? blade.getAttribute(':class'));
    // `restExpect`: what `expect` says, before anything runs only (the static walk).
    const expected = { ...(options.expect?.[path] ?? {}), ...(live ? {} : (options.restExpect?.[path] ?? {})) };

    if (!inSvg) {
        for (let [name, value] of statics) {
            if (skipBlade.includes(name) || (svg && name !== 'class' && name !== 'data-slot')) continue;
            // `expect` null: the component writes none where Blade writes this (an item open from the start).
            if (expected[name] === null) {
                assert.ok(!has(mine, name), `${path}: ${name} (Blade: ${value}; the component writes none)`);
                continue;
            }
            assert.ok(has(mine, name), `${path}: ${name} missing (Blade: ${value})`);
            // `ids`: a pattern for generated ids, the same wherever they are written.
            const id = (text) => made(name, options.ids && typeof text === 'string' ? text.replace(options.ids, 'ID') : text);
            const actual = id(flag(name, read(mine, name)));
            // `bladeFix`: Blade's value as the component writes it on purpose (the code's box
            // names, which count "of undefined").
            value = id(options.bladeFix ? options.bladeFix(name, value, mine) : value);
            const instead = expected[name];
            if (instead !== undefined && name === 'style') assert.deepEqual(styleMap(actual), styleMap(instead), `${path}: style (where Blade writes ${value})`);
            else if (instead !== undefined) assert.equal(actual, instead, `${path}: ${name} (where Blade writes ${value})`);
            else if (name === 'class' && boundClass) boundClasses(classes(actual), classes(value), boundClass, path);
            else if (name === 'class') assert.equal(classes(actual), classes(value), `${path}: class`);
            else if (name === 'style') assert.deepEqual(live ? styleMap(actual) : withoutOwn(placed(blade, styleMap(actual)), options.ownStyle), styleMap(value), `${path}: style`);
            else assert.equal(actual, value, `${path}: ${name}`);
        }
        if (!svg) {
            for (const { name, value } of mine.attributes) {
                if (statics.has(name) || dynamic.has(name) || ownOnly.includes(name)) continue;
                if (name === 'aria-describedby' && !live && describedByTip(blade)) continue;
                if ((name === 'id' || name === 'aria-labelledby') && TIED.test(value)) continue;
                // x-collapse hides a shut element with `hidden` too, once Alpine runs.
                if (name === 'hidden' && !live && blade.hasAttribute('x-collapse')) continue;
                // The preloader's script marks it as its own to take away, Alpine's too once it runs.
                if (name === 'data-scripted' && !live) continue;
                // A style that holds only what Alpine writes (x-anchor's place, x-show's display).
                if (name === 'style' && !live && Object.keys(withoutOwn(placed(blade, styleMap(value)), options.ownStyle)).length === 0) continue;
                if ((live || name === 'style' || name === 'class') && blank(name, value)) continue;
                assert.fail(`${path}: the component writes ${name}="${value}", Blade does not`);
            }
        }
        // `drawnInto`: what the view's script writes there once it runs, text too (the mention's mirror).
        const drawnText = !live && options.drawnInto && blade.matches(options.drawnInto);
        if ((live || !blade.hasAttribute('x-text')) && !svg && !drawnText) {
            // `expect` names a path's '#text' where the component draws text Blade drops.
            const text = expected['#text'];
            assert.equal(ownText(mine), text ?? ownText(blade), `${path}: text`);
            const spaced = flow(blade);
            if (spaced !== null) assert.equal(flow(mine), spaced, `${path}: spaces between text and elements`);
        }
    }

    // A stand-in icon (one path, no shape) stands for any icon: its inside is not compared.
    if (svg && mine.children.length === 1 && mine.firstElementChild.tagName.toLowerCase() === 'path' && !mine.firstElementChild.hasAttribute('d')) return pairs;

    let a = children(blade);
    if (options.bladeDrops) a = a.filter((el) => !el.matches(options.bladeDrops));
    let b = children(mine);
    if (!live && options.xFor && [...blade.children].some((child) => child.tagName === 'TEMPLATE' && (child.hasAttribute('x-for') || child.hasAttribute('x-if')))) b = b.filter((el) => !el.matches(options.xFor));
    // `drawnInto`: an element the view's script fills itself once in the page (the rings' ticks).
    if (!live && options.drawnInto && blade.matches(options.drawnInto)) b = [];
    // `ownLast`: hidden inputs only the component writes, last at a path (the code's whole value
    // for a form, where the view names every box).
    const extra = options.ownLast?.[path] ?? 0;
    if (extra) {
        const last = b.slice(b.length - extra);
        assert.ok(last.length === extra && last.every((el) => el.tagName === 'INPUT' && el.getAttribute('type') === 'hidden'), `${path}: the last ${extra} child(ren) should be hidden inputs`);
        b = b.slice(0, b.length - extra);
    }
    // A node x-show hides may be left out, all of it or none: what Blade shows is never skipped.
    if (live && b.length < a.length) a = a.filter((el) => !shownOff(el));
    assert.deepEqual(b.map((el) => el.tagName), a.map((el) => el.tagName), `${path}: children`);
    a.forEach((child, index) => compare(child, b[index], options, `${path} > ${child.tagName.toLowerCase()}${child.className && typeof child.className === 'string' ? '.' + child.className.split(/\s+/)[0] : ''}[${index}]`, pairs));

    for (const template of [...blade.children].filter((child) => child.tagName === 'TEMPLATE' && child.hasAttribute('x-teleport'))) {
        const content = options.bladeTeleported ? options.bladeTeleported.shift() : template.content.firstElementChild;
        if (!content) continue;
        const panel = options.teleported.shift();
        assert.ok(panel, `${path}: Blade teleports a ${content.tagName.toLowerCase()} to the body; the component put none there`);
        compare(content, panel, options, `${path} >> ${content.tagName.toLowerCase()}`, pairs);
    }
    // What Blade's script put in the body itself (the navigation list's tooltips), in order.
    if (path === 'root' && options.bladeTeleported) {
        for (const content of options.bladeTeleported.splice(0)) {
            const panel = options.teleported.shift();
            assert.ok(panel, `${path}: Blade puts a ${content.tagName.toLowerCase()} in the body; the component put none there`);
            compare(content, panel, options, `${path} >> ${content.tagName.toLowerCase()}`, pairs);
        }
    }
    if (path === 'root' && options.teleported.length) assert.fail(`the component put ${options.teleported.length} element(s) in the body that Blade does not teleport`);

    return pairs;
}

/** What a component put in the body outside its own host: its portals, in order. */
export function portals(host) {
    return [...host.ownerDocument.body.children].filter((el) => el !== host && !el.contains(host) && el.tagName !== 'SCRIPT');
}

export function bladeRoot(html) {
    const host = document.createElement('div');
    host.innerHTML = html;
    const root = host.firstElementChild;

    // The floating window is what its host sends to the body: the packages have no host for `open`.
    return root?.getAttribute('x-data')?.startsWith('floatingWindow(') && root.hasAttribute('x-modelable') ? root.querySelector('template').content.firstElementChild : root;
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
