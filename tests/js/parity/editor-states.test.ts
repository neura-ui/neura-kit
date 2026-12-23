import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { muteObservers } from '../support/editor-ts.ts';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { likeABrowser, noTransforms, stubMotion, widePage } from '../../../packages/shared/test/live.mjs';
import { EDITORS, editorFocus, editorPage, hearEditor, named, parts, playEditor } from '../../../packages/shared/test/editors.mjs';

/**
 * The editor (<neura::editor>, editor/variants/native and its script) as Alpine runs it: each
 * state of EDITORS (packages/shared/test/editors.mjs) drawn from its case in
 * tests/fixtures/markup.json, with a document of its own, then played. Recorded with the editor
 * as drawn, the focus and the caret, the document as the app gets it and what it is told by
 * events. A state holds the parts of the editor that differ from the first one of its case and
 * document, or from the first of all (`from`). Frozen in tests/fixtures/editor-states.json (rewritten with
 * NEURA_KIT_UPDATE_FIXTURES=1); packages/{react,vue}/test/support/editor.mjs plays each state again.
 */

const FIXTURE = new URL('../../fixtures/editor-states.json', import.meta.url);
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;
/**
 * Two faults of Blade's page would hide what is around them, so the states are played without
 * them (they are pinned below, on the page as it is): the zoom, a string in x-bind:style, wipes
 * the page's sizes; the ruler, which nothing tells of a new page, is one change late.
 */
const ZOOM = 'x-bind:style="`--nk-zoom: ${zoom / 100}`"';
const mended = (html: string) => {
    assert.ok(html.includes(ZOOM), 'the zoom is written another way: the mend and its pin have to follow');
    return html.replace(ZOOM, 'x-bind:style="{ \'--nk-zoom\': zoom / 100 }"');
};
const drawRuler = async (root: HTMLElement) => {
    const ruler = root.querySelector<HTMLElement>('.nk-ruler');
    if (!ruler) return;
    // Its width follows the zoom too, its marks only the page.
    if (parseFloat(ruler.style.width) === editor(root).pageWidth() && ruler.querySelectorAll('.nk-ruler-tick').length === editor(root).rulerTicks().length) return;
    editor(root).tick += 1;
    await settle();
};
const en = JSON.parse(readFileSync(new URL('../../../packages/laravel/resources/lang/en.json', import.meta.url), 'utf8'));

muteObservers(window);
likeABrowser(window);
stubMotion(window);
widePage(window);
noTransforms(window);
editorPage(window);
const heard = hearEditor(window);
(window as any).NeuraKitPreloadedTranslations = { messages: en, locale: 'en' };
await import('../../../packages/laravel/resources/js/features/system/translations.ts');
await import('../../../packages/laravel/resources/js/features/editor/variants/native.ts');
await import('../../../packages/laravel/resources/js/features/editor/variants/menubar.ts');
const { dropSlot } = await import('../../../packages/laravel/resources/js/features/editor/native/images.ts');
const { nativeEditor } = await import('../../../packages/laravel/resources/js/features/editor/variants/native-factory.ts');
// A state's own document and settings, over the ones its case writes in x-data.
let given: Record<string, unknown> = {};
document.addEventListener('alpine:init', () => (Alpine as any).data('nativeEditor', (config: any) => nativeEditor({ ...config, ...given })));
start();
after(teardown);

const wait = async (ms: number) => {
    await new Promise((resolve) => setTimeout(resolve, ms));
    await settle();
};

async function open(name: string, config: Record<string, unknown> = {}, asItIs = false) {
    given = config;
    window.localStorage.clear();
    heard.length = 0;
    const root = await mount(asItIs ? blade(name) : mended(blade(name)));
    await wait(60);
    return root;
}
const told = (value: unknown) => JSON.parse(named(JSON.stringify(value ?? null)));
const editor = (root: HTMLElement) => (Alpine as any).$data(root);

async function editorStates() {
    const states: Array<Record<string, any>> = [];
    const firsts = new Map<string, any>();
    for (const state of EDITORS as any[]) {
        const root = await open(state.case, state.config);
        const before = editor(root).state;
        await playEditor(root, state.steps, {
            wait,
            sync: async (value: unknown) => {
                editor(root).state = value;
                await settle();
            },
        }).catch((error: Error) => {
            throw new Error(`${state.name}: ${error.message}`);
        });
        await drawRuler(root);
        const all = parts(root);
        // Written from the first of its case and document, or from the first of all when both hold the same boxes.
        const key = JSON.stringify([state.case, state.config]);
        const same = (known: any) => known && Object.keys(known.parts).join() === Object.keys(all).join();
        const first = firsts.get(key) ?? [...firsts.values()].find(same);
        if (!firsts.has(key)) firsts.set(key, { name: state.name, parts: all });
        const value = editor(root).state;
        states.push({
            ...state,
            ...(first ? { from: first.name } : {}),
            parts: first ? Object.fromEntries(Object.entries(all).filter(([path, html]) => first.parts[path] !== html)) : all,
            at: told(editorFocus(root)),
            heard: told(heard),
            // What the app's document became; a state that changes nothing has none.
            ...(value === before ? {} : { value: told(value) }),
        });
        if (first) assert.deepEqual(Object.keys(all), Object.keys(first.parts), `${state.name}: the boxes hold the same parts`);
        (document.activeElement as HTMLElement | null)?.blur?.();
        await cleanup();
        await wait(20);
    }
    return states;
}

test('the Blade editor, as Alpine runs it, is frozen in editor-states.json', async () => {
    const states = JSON.parse(JSON.stringify(await editorStates()));
    assert.deepEqual(errors, []);

    const json = `${JSON.stringify(states)}\n`;
    if (process.env.NEURA_KIT_UPDATE_FIXTURES) {
        writeFileSync(FIXTURE, json);
        return;
    }
    const known = JSON.parse(readFileSync(FIXTURE, 'utf8'));
    assert.deepEqual(states.map((s: any) => s.name), known.map((s: any) => s.name), 'The states changed: rewrite the fixture.');
    states.forEach((state: any, i: number) => assert.deepEqual(state, known[i], `${state.name}: the Blade view or its script changed; rewrite the fixture (NEURA_KIT_UPDATE_FIXTURES=1) and bring React and Vue in line.`));
});

/* What Blade's page does otherwise than it should, on the page as it is: the packages do the
   right thing (packages/shared/test/editor-behaviour.mjs). */

const NAMED = 'editor: a name, a document';
const HELLO = { state: '<p>Hello world.</p>' };
const pin = (name: string, check: () => Promise<void>) =>
    test(name, async () => {
        await check();
        (document.activeElement as HTMLElement | null)?.blur?.();
        await cleanup();
        await wait(20);
    });
const play = (root: HTMLElement, steps: any[]) => playEditor(root, steps, { wait });
const pagesOf = (root: HTMLElement) => root.querySelector('.nk-pages') as HTMLElement;

pin('Blade counts the last word of a paragraph and the first of the next as one, and the join of two pages as a character', async () => {
    const root = await open(NAMED, { state: '<p>One two.</p><p>Three.</p>' }, true);
    editor(root).refreshStats();
    assert.equal(editor(root).words, 2, '"two.Three." is one word');
    assert.equal(editor(root).characters, 14);
    await play(root, [{ caret: 'two.' }]);
    editor(root).insertBreak('page');
    await wait(40);
    assert.equal(pagesOf(root).querySelectorAll('.nk-page').length, 2);
    assert.equal(editor(root).characters, 15, 'a character more on two pages');
});

pin("Blade's word count counts a table's header again where it is repeated on the next page", async () => {
    const root = await open(NAMED, { state: '<table><tbody><tr><th>Head</th></tr><tr><td>1</td></tr></tbody></table>' }, true);
    const row = root.querySelector('.nk-page-body tr') as HTMLElement;
    const again = row.cloneNode(true) as HTMLElement;
    again.setAttribute('data-nk-repeat', '');
    row.parentElement!.insertBefore(again, row.nextSibling);
    editor(root).refreshStats();
    editor(root).openWordCount();
    assert.equal(editor(root).characters, 5, 'the status bar counts it once');
    assert.equal(editor(root).wordStats.characters, 9, 'the dialog twice');
});

pin("Blade's zoom wipes the sizes of the page (a string in x-bind:style writes over them)", async () => {
    const root = await open(NAMED, HELLO, true);
    assert.equal(pagesOf(root).style.getPropertyValue('--nk-page-width'), '794px');
    editor(root).setZoom(75);
    await settle();
    assert.equal(pagesOf(root).style.getPropertyValue('--nk-zoom'), '0.75');
    assert.equal(pagesOf(root).style.getPropertyValue('--nk-page-width'), '');
});

pin("Blade's \"Fit\" does nothing (it looks for the page in the list that was changed, $el)", async () => {
    const root = await open(NAMED, HELLO, true);
    Object.defineProperty(root.querySelector('.nk-native-canvas'), 'clientWidth', { value: 445 });
    await play(root, [{ fill: '.nk-status-select', value: 'fit' }]);
    assert.equal(editor(root).zoomMode, 'fit');
    assert.equal(editor(root).zoom, 100);
    editor(root).fitZoom();
    assert.equal(editor(root).zoom, 54, 'what it would be, asked of the editor itself');
});

pin("Blade's ruler is one change late on a new page (nothing says that the page's sizes changed)", async () => {
    const root = await open(NAMED, HELLO, true);
    const width = () => (root.querySelector('.nk-ruler') as HTMLElement).style.width;
    editor(root).pageSize = 'letter';
    editor(root).applyPageSetup();
    await settle();
    assert.equal(pagesOf(root).style.getPropertyValue('--nk-page-width'), '816px');
    assert.equal(width(), '794px');
    editor(root).tick += 1;
    await settle();
    assert.equal(width(), '816px');
});

pin("Blade tells no app that a version was renamed (its button has left the page when the event is sent from it)", async () => {
    const root = await open(NAMED, HELLO, true);
    await play(root, [{ key: 'h', ctrl: true, alt: true, shift: true }, { wait: 60 }]);
    editor(root).renamingVersion = editor(root).versions[0].id;
    editor(root).versionDraft = 'First';
    await settle();
    heard.length = 0;
    const ok = [...root.querySelectorAll('.nk-native-history button, .nk-history-list button')].find((el) => el.textContent === 'OK') as HTMLElement;
    ok.click();
    await wait(40);
    assert.equal(editor(root).versions[0].name, 'First');
    assert.deepEqual(heard, []);
});

pin('Blade writes a JSON document given from the start twice over in the form field, and "null" for none', async () => {
    const root = await open('editor: JSON', {}, true);
    const field = root.querySelector(':scope > input[type=hidden]') as HTMLInputElement;
    assert.equal(typeof JSON.parse(field.value), 'string', 'a string of JSON, not the document');
    await cleanup();
    const empty = await open('editor: JSON', { state: null }, true);
    assert.equal((empty.querySelector(':scope > input[type=hidden]') as HTMLInputElement).value, 'null', 'and "null" for none');
});

pin("Blade gives two editors without a name the same field ids, and drops the app's class", async () => {
    assert.match(blade('editor: default'), /id="nk-link"/);
    assert.match(blade('editor: menus only, its attributes'), /^\s*<div(?![^>]*mt-4)/);
});

/* Safe on Blade's page: what the packages' own tests check of them (editor-behaviour.mjs). */

pin("a header's and a footer's HTML come without what runs, Alpine's and Livewire's attributes too", async () => {
    const bad = 'Head <img src="x" onerror="window.pwned=1"><a href="javascript:alert(1)">x</a><i x-data x-init="window.pwned=1" :title="window.pwned=1" wire:init="wipe">y</i><b style="color: red">z</b>';
    const root = await open(NAMED, { state: '<p>One.</p>', header: bad, footer: bad }, true);
    for (const at of ['.nk-page-header', '.nk-page-footer']) {
        assert.equal(root.querySelector(at)!.innerHTML, 'Head <img src="x"><a>x</a><i>y</i><b style="color: red">z</b>', at);
    }
    assert.equal((window as any).pwned, undefined, 'nothing ran');
});

pin('what is dropped comes without what runs, in the page and in a header; a move inside is left to the browser', async () => {
    const bad = '<b>Dropped</b> <i x-data x-init="window.pwned=1" @click="window.pwned=1">y</i><a href="javascript:alert(1)">x</a>';
    const root = await open(NAMED, { ...HELLO, header: 'Head' }, true);
    await play(root, [{ caret: 'world.' }, { drop: bad }, { drop: '<b>world</b>', inside: true }]);
    assert.match(root.querySelector('.nk-page-body')!.innerHTML, /<(b|strong)>Dropped<\/(b|strong)> <(i|em)>y<\/(i|em)><a>x<\/a>/);
    await play(root, [{ dblclick: '.nk-page-header' }, { drop: bad }]);
    assert.equal(root.querySelector('.nk-page-header')!.innerHTML, 'Head<b>Dropped</b> <i>y</i><a>x</a>');
    assert.equal((window as any).pwned, undefined, 'nothing ran');
});

pin('a script address makes no link: in a JSON document, in the link dialog, behind a tab', async () => {
    const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Bad', marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }] }] }] };
    const links = (root: HTMLElement) => [...root.querySelectorAll('.nk-page-body a')].map((el) => el.getAttribute('href'));
    let root = await open('editor: JSON', { state: doc }, true);
    assert.deepEqual(links(root), [null], 'JSON');
    await cleanup();
    root = await open(NAMED, { state: '<p><a href="java\tscript:alert(1)">Bad</a> <a href="javascript:alert(1)">worse</a> <a href="/a">good</a></p>' }, true);
    assert.deepEqual(links(root), [null, null, '/a'], 'behind a tab');
    await cleanup();
    root = await open(NAMED, HELLO, true);
    const link = (value: string) => play(root, [{ select: 'world' }, { key: 'k', ctrl: true }, { fill: 'input[type=url]', value }, { key: 'Enter', on: 'input[type=url]' }]);
    await link('javascript:alert(1)');
    assert.deepEqual(links(root), [], 'the dialog');
    await link('neura.test');
    assert.deepEqual(links(root), ['https://neura.test'], 'the dialog, an address');
});

pin('Blade draws no line where a dragged picture lands between two blocks', async () => {
    const page = document.createElement('div');
    page.innerHTML = '<div class="nk-page-body" data-nk-content><p>One.</p><p>Two.</p><figure></figure></div>';
    document.body.append(page);
    const spans = [[0, 20], [30, 50], [60, 80]];
    page.querySelectorAll('p, figure').forEach((el, index) => {
        const [top, bottom] = spans[index];
        el.getBoundingClientRect = () => ({ top, bottom, left: 0, right: 0, width: 0, height: bottom - top, x: 0, y: top, toJSON() {} }) as DOMRect;
    });
    const slot = dropSlot(page, page.querySelector('figure')!, 0, 26)!;
    page.remove();
    assert.equal(slot.before!.textContent, 'Two.');
    assert.ok(Number.isNaN(slot.line.top));
});

pin('Blade leaves its listeners on the page once the editor is gone', async () => {
    const [add, remove] = [window.addEventListener, window.removeEventListener];
    const kept = new Set<unknown>();
    window.addEventListener = function (this: any, type: string, listener: any, ...rest: any[]) {
        if (['livewire:navigating', 'pagehide'].includes(type)) kept.add(listener);
        return add.call(this, type, listener, ...rest);
    } as any;
    window.removeEventListener = function (this: any, type: string, listener: any, ...rest: any[]) {
        kept.delete(listener);
        return remove.call(this, type, listener, ...rest);
    } as any;
    try {
        const root = await open(NAMED, HELLO, true);
        assert.equal(kept.size, 2);
        editor(root).destroy();
        assert.equal(kept.size, 2, 'livewire:navigating and pagehide stay');
    } finally {
        window.addEventListener = add;
        window.removeEventListener = remove;
    }
});
