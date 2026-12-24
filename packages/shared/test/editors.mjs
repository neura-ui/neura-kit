import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freeze } from './live.mjs';
import { editorSizes } from './described.mjs';
import { bladeRoot, compare } from './markup.mjs';

// The zone the states were recorded in: a version's time is written from the hour of the page.
process.env.TZ = 'Europe/Paris';

/**
 * The editor's live states: each starts from a case of tests/fixtures/markup.json, with a
 * document and settings of its own (`config`, by the names Blade's x-data and the packages'
 * props share), then is played: the caret put, text typed, keys, the toolbar, the menus and the
 * panels. tests/js/parity/editor-states.test.ts records them from the Blade view under Alpine;
 * packages/{react,vue}/test/support/editor.mjs plays the same.
 *
 * happy-dom lays nothing out and edits nothing: a page holds everything, and `type` writes as a
 * browser would, telling the editor before and after. Where things are placed, real typing,
 * selections, undo, dragging and pagination were compared in Chromium.
 */

/* ------------------------------------------------------------------ the page */

/** Held on 13 May 2026, ten o'clock: what the comments, the chips and the versions say. */
export function holdClock(scope) {
    const Real = scope.Date;
    const at = new Real(2026, 4, 13, 10).getTime();
    scope.Date = class extends Real {
        constructor(...args) {
            if (args.length) super(...args);
            else super(at);
        }
        static now() {
            return at;
        }
    };
}

/** A page for the editor: its clock, no scrolling, ranges that follow the text they are in, and the selection told once it is made. */
export function editorPage(window) {
    holdClock(globalThis);
    window.Element.prototype.scrollIntoView = function () {};
    window.localStorage?.clear();
    liveRanges(window);
    settledSelection(window);
    // A zero is written as a browser does; happy-dom writes nothing.
    const text = Object.getOwnPropertyDescriptor(window.Element.prototype, 'textContent');
    Object.defineProperty(window.Element.prototype, 'textContent', { ...text, set(value) { text.set.call(this, typeof value === 'number' ? String(value) : value); } });
}

/** A browser queues `selectionchange` once the selection is made; happy-dom sends it halfway, with none. */
function settledSelection(window) {
    const send = window.document.dispatchEvent;
    let queued = false;
    window.document.dispatchEvent = function (event) {
        if (event.type !== 'selectionchange') return send.call(this, event);
        if (queued) return true;
        queued = true;
        setTimeout(() => {
            queued = false;
            if (window.document) send.call(window.document, new window.Event('selectionchange'));
        });
        return true;
    };
}

/**
 * A range follows the text it is in when the text is split (the DOM standard's "split a Text
 * node"): happy-dom leaves it on the first half, and a mark would then cover nothing.
 */
function liveRanges(window) {
    const known = new Set();
    const keep = (range) => {
        known.delete(range);
        known.add(range);
        if (known.size > 60) known.delete(known.values().next().value);
        return range;
    };
    const { Document, Range, Selection, Text } = window;
    for (const [proto, name] of [[Document.prototype, 'createRange'], [Range.prototype, 'cloneRange'], [Selection.prototype, 'getRangeAt']]) {
        const make = proto[name];
        proto[name] = function (...args) {
            return keep(make.apply(this, args));
        };
    }
    const split = Text.prototype.splitText;
    Text.prototype.splitText = function (offset) {
        const at = [...known].map((range) => [range, range.startContainer, range.startOffset, range.endContainer, range.endOffset]);
        const made = split.call(this, offset);
        for (const [range, start, from, end, to] of at) {
            const [startsAfter, endsAfter] = [start === this && from > offset, end === this && to > offset];
            if (endsAfter) range.setEnd(made, to - offset);
            if (startsAfter) range.setStart(made, from - offset);
            else if (endsAfter) range.setStart(start, from);
        }
        return made;
    };
}

/** What the editor tells the app by DOM events, as they reach the window. */
const EVENTS = ['title-change', 'page-setup-change', 'header-footer-change', 'editor-mode', 'editor-mention', 'editor-comment', 'editor-version', 'editor-history-failed', 'editor-upload-failed'];
export function hearEditor(window) {
    const heard = [];
    for (const name of EVENTS) window.addEventListener(name, (event) => heard.push([name, JSON.parse(JSON.stringify(event.detail ?? null))]));

    return heard;
}

/** Random ids (blocks, comments, suggestions, footnotes, versions) and the fields', told in the order they come. */
export function named(text) {
    const known = new Map();
    const told = (id) => (known.has(id) ? known : known.set(id, `id${known.size + 1}`)).get(id);

    return String(text)
        .replace(/nk-?[\w-]*-(link|alt|chip-date)(?=")/g, 'nk-$1')
        .replace(/((?:data-nk-id|data-comment|data-suggest|data-note|data-note-id|data-footnote|data-footnotes|data-review|"id"|&quot;id&quot;)(?:=|:)\s?(?:"|&quot;))([\w-]{6,})/g, (_, before, id) => before + told(id));
}

/* ------------------------------------------------------------------ playing */

/** Where a text of the document is. */
function place(root, text, at) {
    const walker = root.ownerDocument.createTreeWalker(root.querySelector('.nk-pages'), 4);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const index = node.data.indexOf(text);
        if (index >= 0) return [node, index + (at ?? text.length)];
    }
    throw new Error(`no text ${JSON.stringify(text)} in the document`);
}

export async function playEditor(root, steps, { wrap = async (fn) => fn(), wait, sync }) {
    const window = root.ownerDocument.defaultView;
    const { document } = window;
    const pages = () => root.querySelector('.nk-pages');
    const find = (selector) => {
        const el = root.matches(selector) ? root : root.querySelector(selector);
        if (!el) throw new Error(`no ${selector}`);
        return el;
    };
    const input = (type, inputType, data, el = pages()) => {
        const event = new window.InputEvent(type, { bubbles: true, cancelable: type === 'beforeinput', inputType, data });
        el.dispatchEvent(event);
        return !event.defaultPrevented;
    };
    /** One character at the caret, as a browser puts it there when the editor lets it. */
    const letter = (data) => {
        const key = new window.KeyboardEvent('keydown', { key: data, bubbles: true, cancelable: true });
        pages().dispatchEvent(key);
        if (key.defaultPrevented) return;
        if (!input('beforeinput', 'insertText', data)) return;
        const selection = window.getSelection();
        const range = selection.getRangeAt(0);
        if (!range.collapsed) range.deleteContents();
        let { startContainer: node, startOffset: at } = range;
        if (node.nodeType !== 3) {
            const made = document.createTextNode('');
            const before = node.childNodes[at] ?? null;
            node.insertBefore(made, before);
            if (before?.nodeName === 'BR') before.remove();
            [node, at] = [made, 0];
        }
        node.data = node.data.slice(0, at) + data + node.data.slice(at);
        selection.collapse(node, at + data.length);
        input('input', 'insertText', data);
    };
    const does = {
        caret: ({ caret, at }) => {
            pages().focus();
            window.getSelection().collapse(...place(root, caret, at));
        },
        select: ({ select, to }) => {
            pages().focus();
            const [node, end] = place(root, to ?? select);
            window.getSelection().setBaseAndExtent(...place(root, select, 0), node, end);
        },
        key: ({ key, on, ctrl, shift, alt }) => {
            const el = on ? find(on) : root.contains(document.activeElement) ? document.activeElement : pages();
            el.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ctrlKey: !!ctrl, shiftKey: !!shift, altKey: !!alt }));
        },
        // `text`: the one that says it, among those the selector finds.
        click: ({ click, text }) => (text ? [...root.querySelectorAll(click)].find((el) => el.textContent.trim().startsWith(text)) : find(click)).dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true })),
        press: ({ press, x = 0 }) => find(press).dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true, cancelable: true, clientX: x })),
        dblclick: ({ dblclick }) => find(dblclick).dispatchEvent(new window.MouseEvent('dblclick', { bubbles: true, cancelable: true })),
        contextmenu: ({ contextmenu }) => find(contextmenu).dispatchEvent(new window.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 })),
        enter: ({ enter }) => {
            // React hears mouseover, Alpine and Vue mouseenter.
            find(enter).dispatchEvent(new window.MouseEvent('mouseover', { bubbles: true, cancelable: true, relatedTarget: null }));
            find(enter).dispatchEvent(new window.MouseEvent('mouseenter', { bubbles: false, cancelable: true, relatedTarget: null }));
        },
        // `change`: told as the field is left, too.
        fill: ({ fill, value, change }) => {
            const el = find(fill);
            el.focus();
            if (el.type === 'checkbox') el.checked = value;
            else el.value = value;
            el.dispatchEvent(new window.Event(el.tagName === 'SELECT' || el.type === 'checkbox' ? 'change' : 'input', { bubbles: true }));
            if (change) el.dispatchEvent(new window.Event('change', { bubbles: true }));
        },
        paste: ({ paste, text = '' }) => {
            const event = new window.Event('paste', { bubbles: true, cancelable: true });
            Object.defineProperty(event, 'clipboardData', { value: { items: [], files: [], types: paste ? ['text/html', 'text/plain'] : ['text/plain'], getData: (type) => (type === 'text/html' ? (paste ?? '') : text) } });
            pages().dispatchEvent(event);
        },
        // Dropped at the caret, as a browser tells it: a move inside the document takes the text out first.
        drop: ({ drop, text = '', inside = false }) => {
            const tell = (inputType) => {
                const event = Object.assign(new window.Event('beforeinput', { bubbles: true, cancelable: true }), { inputType });
                event.dataTransfer = { getData: (type) => (type === 'text/html' ? (drop ?? '') : text) };
                pages().dispatchEvent(event);
                return event.defaultPrevented;
            };
            if (inside) tell('deleteByDrag');
            assert.equal(tell('insertFromDrop'), !inside, inside ? 'a move is left to the browser' : 'the browser puts nothing in');
        },
        outside: () => document.body.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true })),
    };
    for (const step of steps) {
        if (step.wait) {
            await wait(step.wait);
            continue;
        }
        if ('sync' in step) await wrap(() => sync(step.sync));
        else if (step.type !== undefined) {
            for (const one of step.type) {
                await wrap(async () => letter(one));
                // The "/" and "@" menus open on the next frame.
                if (one === '/' || one === '@') await wait(40);
            }
        } else await wrap(async () => does[Object.keys(step).find((name) => name in does)](step));
        await wait(20);
    }
    // Every menu at rest, and what the script does a moment after a change.
    for (let i = 0; i < 100 && root.querySelector('.nk-menu-from, .nk-menu-leaving, .nk-menu-out, [style*="transition"]'); i++) await wait(10);
    await wait(120);
}

/* ------------------------------------------------------------------ a state, in the parts that moved */

/** The boxes that only hold others: their parts are kept one by one. */
const HOLDERS = '[data-nk-editor], .nk-native-chrome, .nk-native-stage, .nk-native-canvas, .nk-native-menubar, .nk-native-menubar nav, .nk-native-toolbar, .nk-native-toolbar > .relative, .nk-editor-backdrop, .nk-editor-dialog, .nk-table-actions, .nk-shortcuts';
const holds = (el) => el.matches(HOLDERS) && el.children.length > 0 && ![...el.childNodes].some((node) => node.nodeType === 3 && node.data.trim());

/** What the page shows of the editor: no template, no Alpine attribute; [path, HTML] of each part, a box's own tag apart. */
export function parts(root) {
    const copy = freeze(root);
    for (const el of copy.querySelectorAll('template')) el.remove();
    for (const el of [copy, ...copy.querySelectorAll('*')]) for (const { name } of [...el.attributes]) if (/^(x-|@|:|wire:)/.test(name)) el.removeAttribute(name);
    // A listed option's and a checkbox's state, and what a select shows, are properties.
    const drawn = [...root.querySelectorAll('select')];
    copy.querySelectorAll('select').forEach((el, index) => el.setAttribute('data-value', drawn[index].value));
    const found = [];
    const walk = (el, path) => {
        if (!holds(el)) return void found.push([path, el.outerHTML]);
        found.push([`${path}@`, el.cloneNode(false).outerHTML]);
        [...el.children].forEach((child, index) => walk(child, `${path}.${index}`));
    };
    walk(copy, 'root');

    return Object.fromEntries(found.map(([path, html]) => [path, named(html)]));
}

/** The parts put back together. */
export function whole(kept) {
    const build = (path) => {
        if (`${path}@` in kept === false) return bladeRoot(kept[path]);
        const box = bladeRoot(kept[`${path}@`]);
        for (let index = 0; `${path}.${index}` in kept || `${path}.${index}@` in kept; index++) box.append(build(`${path}.${index}`));
        return box;
    };

    return build('root');
}

/** Where the caret or the selection is, and the focus. */
export function editorFocus(root) {
    const { document } = root.ownerDocument.defaultView;
    const active = document.activeElement;
    const selection = document.defaultView.getSelection();
    const at = (node, offset) => (node && root.contains(node) ? `${node.nodeType === 3 ? JSON.stringify(node.data) : node.nodeName}:${offset}` : null);

    return { focus: active && active !== root && root.contains(active) ? `${active.tagName.toLowerCase()}.${String(active.className).split(' ')[0]}` : null, from: at(selection.anchorNode, selection.anchorOffset), to: at(selection.focusNode, selection.focusOffset) };
}

/**
 * The recorded states, whole: each holds the parts that differ from the state it is written
 * from (`from`). In two parts, for a test file each: 'writing', on a plain document, and
 * 'documents', from the first of the others ("blocks") on.
 */
export function editorStates(part) {
    const states = JSON.parse(readFileSync(new URL('../../../tests/fixtures/editor-states.json', import.meta.url), 'utf8'));
    const known = {};
    const whole = states.map((state) => {
        const all = (known[state.name] = { ...known[state.from], ...state.parts });
        return { ...state, parts: all };
    });
    const half = whole.findIndex(({ name }) => name === 'editor: blocks');
    assert.ok(half > 0);

    return part === 'writing' ? whole.slice(0, half) : whole.slice(half);
}

/* ------------------------------------------------------------------ the departures */

/** A block's or a word's count the packages put right (editor-states.test.ts pins Blade's). */
const COUNTS = '.nk-native-statusbar button .font-medium, .nk-wordcount span, .nk-wordcount dd';

export function checkEditorState(state, root, caught) {
    const [blade, mine] = [state.parts, parts(root)].map(whole);
    // What is counted, in the status bar and the word count: held by the behaviour tests.
    for (const side of [blade, mine]) for (const el of side.querySelectorAll(COUNTS)) if (!el.children.length) el.textContent = 'N';
    // A length of nothing, as a browser writes it back; happy-dom keeps "0".
    for (const side of [blade, mine]) for (const el of side.querySelectorAll('[style]')) el.setAttribute('style', el.getAttribute('style').replace(/\b(left|top|right|bottom|width|height): 0(?=;|$)/g, '$1: 0px'));
    // A picture not chosen yet has no address: `src=""` asks the page itself for one.
    assert.equal(mine.querySelector('[src=""]'), null, 'no empty address');
    for (const el of blade.querySelectorAll('img[src=""]')) el.removeAttribute('src');
    // Blade writes a JSON document given from the start twice over in the form's field (pinned there).
    const field = blade.querySelector(':scope > input[type=hidden]');
    if (/^"\{/.test(field?.getAttribute('value') ?? '')) field.setAttribute('value', JSON.parse(field.getAttribute('value')));
    // The app's class, which Blade's view drops.
    const own = state.case === 'editor: menus only, its attributes';
    assert.equal(mine.classList.contains('mt-4'), own, "the app's class");
    mine.classList.remove('mt-4');
    compare(blade, mine, { live: true, svg: 'exact', expect: editorSizes(blade.outerHTML) });
    const told = (value) => JSON.parse(named(JSON.stringify(value ?? null)));
    assert.deepEqual(told(caught.heard), state.heard, 'what the app was told');
    // A value the app gave stays as it gave it: Blade's page sends it back cleaned, a component calls back for the user's changes.
    const given = state.steps.findLast((step) => 'sync' in step);
    if ('value' in state) assert.deepEqual(told(caught.value), given ? given.sync : state.value, "the app's value");
    assert.deepEqual(told(caught.at), state.at, 'the focus and the caret');
}

/* ------------------------------------------------------------------ the states */

const tool = (title) => `.nk-native-toolbar [title^="${title}"]`;
const REVIEWED = `<p>Some <span data-comment="c-1">commented words</span> here and <ins data-suggest="s-1" data-author="Alan Turing" data-time="2026-05-12T09:00:00.000Z">new text</ins> there.</p><p>Second.</p><aside data-comments='${JSON.stringify([{ id: 'c-1', quote: 'commented words', resolved: false, comments: [{ author: 'Ada Lovelace', text: 'Is this right?', time: '2026-05-12T08:00:00.000Z' }] }])}' hidden></aside>`;
const DOC = '<h1>Title</h1><p>The quick <strong>brown</strong> fox.</p><ul><li><p>one</p></li><li><p>two</p></li></ul><ul data-checklist=""><li data-checked="false"><p>todo</p></li></ul><table><tbody><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></tbody></table><blockquote><p>A quote.</p></blockquote>';
const people = [{ id: 1, name: 'Ada Lovelace', email: 'ada@example.com' }, { id: 2, name: 'Alan Turing' }];
const NAMED = 'editor: a name, a document';
const HELLO = { state: '<p>Hello world.</p>' };
const DOCUMENT = { state: DOC };
const REVIEW = { state: REVIEWED, mentions: people, author: { name: 'Ada Lovelace' } };

/** [name, case, config, steps]. The first of a case and its config is the one the others are written from. */
export const EDITORS = [
    ['default', 'editor: default', null, []],
    ['a document', NAMED, HELLO, []],
    ['typed', NAMED, HELLO, [{ caret: 'world' }, { type: ' again' }]],
    ['bold, the button', NAMED, HELLO, [{ select: 'world' }, { click: tool('Bold') }]],
    ['bold and off, the keys', NAMED, HELLO, [{ select: 'world' }, { key: 'b', ctrl: true }, { key: 'i', ctrl: true }, { key: 'b', ctrl: true }]],
    ['undone', NAMED, HELLO, [{ select: 'world' }, { click: tool('Bold') }, { key: 'z', ctrl: true }]],
    ['undone and redone', NAMED, HELLO, [{ select: 'world' }, { click: tool('Bold') }, { click: tool('Undo') }, { click: tool('Redo') }]],
    ['the styles', NAMED, HELLO, [{ caret: 'world' }, { click: '.nk-native-toolbar button[aria-expanded]' }]],
    ['a list', NAMED, HELLO, [{ caret: 'world' }, { click: tool('Bulleted list') }]],
    ['a list, the keys, entered', NAMED, HELLO, [{ caret: 'world.' }, { key: '8', ctrl: true, shift: true }, { key: 'Enter' }, { type: 'More' }]],
    ['centred', NAMED, HELLO, [{ caret: 'world' }, { click: tool('Align cent') }]],
    ['a colour', NAMED, HELLO, [{ select: 'world' }, { click: tool('Text colo') }, { click: '.nk-native-toolbar [title="#ff0000"]' }]],
    ['the title', NAMED, HELLO, [{ fill: '.nk-native-menubar input[type=text]', value: 'Renamed', change: true }, { key: 'Enter', on: '.nk-native-menubar input[type=text]' }]],
    ['a menu', NAMED, HELLO, [{ click: '[data-menubar-trigger]' }]],
    ['a menu, then the next', NAMED, HELLO, [{ click: '[data-menubar-trigger]' }, { enter: '[data-menubar-trigger]:nth-of-type(2)' }]],
    ['a menu shut', NAMED, HELLO, [{ click: '[data-menubar-trigger]' }, { outside: true }]],
    ['pasted, cleaned', NAMED, HELLO, [{ caret: 'world.' }, { paste: '<p onclick="x()">Pasted <b>bold</b> <a href="javascript:alert(1)">bad</a> <a href="https://neura.test">good</a><img src="x" onerror="window.pwned=1"><script>window.pwned=1</script></p>' }]],
    ['pasted text', NAMED, HELLO, [{ caret: 'world.' }, { paste: null, text: 'one\ntwo' }]],
    ['the link asked', NAMED, HELLO, [{ select: 'world' }, { key: 'k', ctrl: true }]],
    ['a link', NAMED, HELLO, [{ select: 'world' }, { key: 'k', ctrl: true }, { fill: 'input[type=url]', value: 'https://neura.test/a' }, { key: 'Enter', on: 'input[type=url]' }]],
    ['find', NAMED, HELLO, [{ caret: 'Hello' }, { key: 'f', ctrl: true }, { fill: '.nk-find input[type=text]', value: 'o' }]],
    ['find and replace', NAMED, HELLO, [{ key: 'h', ctrl: true }, { fill: '.nk-find input[type=text]', value: 'o' }, { click: '.nk-find-options input' }]],
    ['the "/" menu', NAMED, HELLO, [{ caret: 'world.' }, { key: 'Enter' }, { type: '/' }]],
    ['the "/" menu, run', NAMED, HELLO, [{ caret: 'world.' }, { key: 'Enter' }, { type: '/head' }, { key: 'ArrowDown' }, { key: 'Enter' }]],
    ['the shortcuts', NAMED, HELLO, [{ caret: 'world' }, { key: '/', ctrl: true }]],
    ['the word count', NAMED, HELLO, [{ select: 'world' }, { key: 'c', ctrl: true, shift: true }]],
    ['a footnote', NAMED, HELLO, [{ caret: 'world' }, { key: 'f', ctrl: true, alt: true }]],
    ['voice', NAMED, HELLO, [{ caret: 'world' }, { key: 's', ctrl: true, shift: true }]],
    ['the app changes it', NAMED, HELLO, [{ sync: '<h2>Other</h2><p>From the app.</p>' }]],
    ['the app gives a bad one', NAMED, HELLO, [{ sync: '<p onclick="x()">Then <img src="x" onerror="window.pwned=1"><script>window.pwned=1</script><b>this</b></p>' }]],
    ['zoomed', NAMED, HELLO, [{ fill: '.nk-status-select', value: '75' }]],
    ['continuous', NAMED, HELLO, [{ click: '.nk-native-statusbar [title="Pages or continuous"]' }]],
    ['blocks', NAMED, DOCUMENT, []],
    // Pressed in its box, left of the item's own (nothing is laid out: at 0).
    ['ticked', NAMED, DOCUMENT, [{ press: 'li[data-checked]', x: -1 }]],
    ['indented', NAMED, DOCUMENT, [{ caret: 'two' }, { key: 'Tab' }]],
    ['in a table', NAMED, DOCUMENT, [{ caret: '1' }, { click: tool('Table') }]],
    ['a row below', NAMED, DOCUMENT, [{ caret: '1' }, { click: tool('Table') }, { click: '.nk-native-toolbar .nk-table-actions button:nth-of-type(2)' }]],
    ['the table menu', NAMED, DOCUMENT, [{ contextmenu: 'td' }]],
    ['the table grid', NAMED, DOCUMENT, [{ caret: 'fox' }, { click: tool('Table') }]],
    ['reviewed', NAMED, REVIEW, []],
    ['the review', NAMED, REVIEW, [{ click: '.nk-review-toggle' }]],
    ['a reply', NAMED, REVIEW, [{ click: '.nk-review-toggle' }, { click: 'article[data-review="c-1"]' }, { fill: '.nk-review-reply textarea', value: 'It is' }, { click: '.nk-review-reply .nk-editor-btn-primary' }]],
    ['resolved', NAMED, REVIEW, [{ click: '.nk-review-toggle' }, { click: 'article[data-review="c-1"] .nk-review-icon[title=Resolve]' }]],
    ['a suggestion taken', NAMED, REVIEW, [{ click: '.nk-review-toggle' }, { click: '.nk-review-icon.is-accept' }]],
    ['a comment asked', NAMED, REVIEW, [{ select: 'Second' }, { click: '.nk-comment-fab' }]],
    ['suggesting', NAMED, REVIEW, [{ click: '.nk-mode-button' }, { click: '.nk-mode-item:nth-of-type(2)' }, { caret: 'Second' }, { type: ' one' }]],
    ['viewing', NAMED, REVIEW, [{ click: '.nk-mode-button' }, { click: '.nk-mode-item:nth-of-type(3)' }]],
    ['a person', NAMED, REVIEW, [{ caret: 'Second.' }, { type: ' @al' }]],
    ['a person picked', NAMED, REVIEW, [{ caret: 'Second.' }, { type: ' @al' }, { key: 'Enter' }]],
    ['headers', NAMED, { state: '<p>One.</p>', header: 'Head <b>er</b>', footer: '<span data-nk-field="page"></span> / <span data-nk-field="pages"></span>', differentFirstPage: true, firstHeader: 'Cover', columns: 2, pageSize: 'letter', orientation: 'landscape' }, []],
    ['a header written', NAMED, { state: '<p>One.</p>', header: 'Head' }, [{ dblclick: '.nk-page-header' }]],
    ['the page setup', NAMED, HELLO, [{ click: '[data-menubar-trigger]' }, { click: '.nk-menubar-list button', text: 'Page setup' }]],
    ['the page set up', NAMED, HELLO, [{ click: '[data-menubar-trigger]' }, { click: '.nk-menubar-list button', text: 'Page setup' }, { fill: '.nk-editor-dialog:has([step="0.25"]) select', value: 'letter' }, { fill: '.nk-editor-dialog [step="0.25"]', value: '2' }, { click: '.nk-editor-dialog:has([step="0.25"]) button', text: 'Apply' }]],
    ['Escape', NAMED, HELLO, [{ select: 'world' }, { key: 'k', ctrl: true }, { key: 'Escape' }]],
    ['versions', NAMED, HELLO, [{ caret: 'world' }, { type: ' again' }, { key: 'h', ctrl: true, alt: true, shift: true }, { wait: 60 }]],
    ['JSON', 'editor: JSON', null, []],
    ['JSON, typed', 'editor: JSON', null, [{ caret: 'Bold' }, { type: 'er' }]],
    ['disabled', 'editor: disabled', null, []],
    ['menus only', 'editor: menus only, its attributes', null, []],
    ['the pages alone', 'editor: the pages alone', null, []],
// The document is told to the app 10 ms after a change, for the states to hold it.
].map(([name, kase, config, steps]) => ({ name: `editor: ${name}`, case: kase, config: { debounce: 10, ...config }, steps }));
