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

async function open(name: string, config: Record<string, unknown> = {}) {
    given = config;
    window.localStorage.clear();
    heard.length = 0;
    const root = await mount(blade(name));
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

/* What a state does not hold. */

const NAMED = 'editor: a name, a document';
const HELLO = { state: '<p>Hello world.</p>' };
const check = (name: string, run: () => Promise<void>) =>
    test(name, async () => {
        await run();
        (document.activeElement as HTMLElement | null)?.blur?.();
        await cleanup();
        await wait(20);
    });
const play = (root: HTMLElement, steps: any[]) => playEditor(root, steps, { wait });
const pagesOf = (root: HTMLElement) => root.querySelector('.nk-pages') as HTMLElement;

check('words are counted by block and by line, and the join of two pages is no character', async () => {
    const root = await open(NAMED, { state: '<p>One two.</p><p>Three<br>four.</p><ul><li>five</li><li>six</li></ul>' });
    const characters = 'One two.Threefour.fivesix'.length;
    assert.deepEqual([editor(root).words, editor(root).characters], [6, characters]);
    await play(root, [{ caret: 'two.' }]);
    editor(root).insertBreak('page');
    await wait(40);
    assert.equal(pagesOf(root).querySelectorAll('.nk-page').length, 2);
    assert.deepEqual([editor(root).words, editor(root).characters], [6, characters], 'the same on two pages');
});

check("a table's header repeated on the next page is counted once, in the word count too", async () => {
    const root = await open(NAMED, { state: '<table><tbody><tr><th>Head</th></tr><tr><td>1</td></tr></tbody></table>' });
    const row = root.querySelector('.nk-page-body tr') as HTMLElement;
    const again = row.cloneNode(true) as HTMLElement;
    again.setAttribute('data-nk-repeat', '');
    row.parentElement!.insertBefore(again, row.nextSibling);
    editor(root).refreshStats();
    editor(root).openWordCount();
    assert.deepEqual([editor(root).words, editor(root).characters], [2, 5], 'the status bar');
    assert.deepEqual([editor(root).wordStats.words, editor(root).wordStats.characters, editor(root).wordStats.charactersNoSpaces], [2, 5, 5], 'the dialog');
});

check('the zoom keeps the sizes of the page', async () => {
    const root = await open(NAMED, HELLO);
    editor(root).setZoom(75);
    await settle();
    assert.equal(pagesOf(root).style.getPropertyValue('--nk-zoom'), '0.75');
    assert.equal(pagesOf(root).style.getPropertyValue('--nk-page-width'), '794px');
});

check('"Fit", chosen in the status bar, fits the page in the room there is', async () => {
    const root = await open(NAMED, HELLO);
    Object.defineProperty(root.querySelector('.nk-native-canvas'), 'clientWidth', { value: 445 });
    await play(root, [{ fill: '.nk-status-select', value: '75' }, { fill: '.nk-status-select', value: 'fit' }]);
    assert.equal(editor(root).zoomMode, 'fit');
    assert.equal(editor(root).zoom, 54);
});

check('the ruler follows the paper, from the start and when it changes', async () => {
    const root = await open(NAMED, { ...HELLO, pageSize: 'letter' });
    const ruler = () => [(root.querySelector('.nk-ruler') as HTMLElement).style.width, root.querySelectorAll('.nk-ruler-tick').length];
    assert.deepEqual(ruler(), ['816px', 18]);
    editor(root).orientation = 'landscape';
    editor(root).applyPageSetup();
    await settle();
    assert.equal(pagesOf(root).style.getPropertyValue('--nk-page-width'), '1056px');
    assert.deepEqual(ruler(), ['1056px', 23]);
});

check('a version renamed is told, though its button has left the page', async () => {
    const root = await open(NAMED, HELLO);
    await play(root, [{ key: 'h', ctrl: true, alt: true, shift: true }, { wait: 60 }]);
    editor(root).renamingVersion = editor(root).versions[0].id;
    editor(root).versionDraft = 'First';
    await settle();
    heard.length = 0;
    const ok = [...root.querySelectorAll('.nk-native-history button, .nk-history-list button')].find((el) => el.textContent === 'OK') as HTMLElement;
    ok.click();
    await wait(40);
    assert.equal(ok.isConnected, false);
    assert.deepEqual(heard.map(([name, { action, version }]) => [name, action, version.name]), [['editor-version', 'rename', 'First']]);
});

check('a JSON document given from the start is posted as it is, and nothing for none', async () => {
    const field = (root: HTMLElement) => (root.querySelector(':scope > input[type=hidden]') as HTMLInputElement).value;
    const root = await open('editor: JSON');
    assert.equal(JSON.parse(field(root)).type, 'doc');
    await play(root, [{ caret: 'Bold' }, { type: 'er' }, { wait: 350 }]);
    assert.match(field(root), /Bolder/);
    assert.equal(JSON.parse(field(root)).type, 'doc', 'nor once it is typed in');
    await cleanup();
    assert.equal(field(await open('editor: JSON', { state: null })), '');
});

test('two editors without a name have fields of their own, each with its label', async () => {
    const both = await mount(`<div>${blade('editor: default').repeat(2)}</div>`);
    await wait(60);
    for (const part of ['alt', 'chip-date', 'link']) {
        const fields = [...both.querySelectorAll(`[id$="-${part}"]`)];
        assert.equal(fields.length, 2, part);
        assert.notEqual(fields[0].id, fields[1].id, part);
        assert.deepEqual([...both.querySelectorAll(`label[for$="-${part}"]`)].map((label) => label.getAttribute('for')), fields.map((field) => field.id), part);
    }
    await cleanup();
});

/* Safe: what the packages' own tests check of them (editor-behaviour.mjs). */

check("a header's and a footer's HTML come without what runs, Alpine's and Livewire's attributes too", async () => {
    const bad = 'Head <img src="x" onerror="window.pwned=1"><a href="javascript:alert(1)">x</a><i x-data x-init="window.pwned=1" :title="window.pwned=1" wire:init="wipe">y</i><b style="color: red">z</b>';
    const root = await open(NAMED, { state: '<p>One.</p>', header: bad, footer: bad });
    for (const at of ['.nk-page-header', '.nk-page-footer']) {
        assert.equal(root.querySelector(at)!.innerHTML, 'Head <img src="x"><a>x</a><i>y</i><b style="color: red">z</b>', at);
    }
    assert.equal((window as any).pwned, undefined, 'nothing ran');
});

check('what is dropped comes without what runs, in the page and in a header; a move inside is left to the browser', async () => {
    const bad = '<b>Dropped</b> <i x-data x-init="window.pwned=1" @click="window.pwned=1">y</i><a href="javascript:alert(1)">x</a>';
    const root = await open(NAMED, { ...HELLO, header: 'Head' });
    await play(root, [{ caret: 'world.' }, { drop: bad }, { drop: '<b>world</b>', inside: true }]);
    assert.match(root.querySelector('.nk-page-body')!.innerHTML, /<(b|strong)>Dropped<\/(b|strong)> <(i|em)>y<\/(i|em)><a>x<\/a>/);
    await play(root, [{ dblclick: '.nk-page-header' }, { drop: bad }]);
    assert.equal(root.querySelector('.nk-page-header')!.innerHTML, 'Head<b>Dropped</b> <i>y</i><a>x</a>');
    assert.equal((window as any).pwned, undefined, 'nothing ran');
});

check('a script address makes no link: in a JSON document, in the link dialog, behind a tab', async () => {
    const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Bad', marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }] }] }] };
    const links = (root: HTMLElement) => [...root.querySelectorAll('.nk-page-body a')].map((el) => el.getAttribute('href'));
    let root = await open('editor: JSON', { state: doc });
    assert.deepEqual(links(root), [null], 'JSON');
    await cleanup();
    root = await open(NAMED, { state: '<p><a href="java\tscript:alert(1)">Bad</a> <a href="javascript:alert(1)">worse</a> <a href="/a">good</a></p>' });
    assert.deepEqual(links(root), [null, null, '/a'], 'behind a tab');
    await cleanup();
    root = await open(NAMED, HELLO);
    const link = (value: string) => play(root, [{ select: 'world' }, { key: 'k', ctrl: true }, { fill: 'input[type=url]', value }, { key: 'Enter', on: 'input[type=url]' }]);
    await link('javascript:alert(1)');
    assert.deepEqual(links(root), [], 'the dialog');
    await link('neura.test');
    assert.deepEqual(links(root), ['https://neura.test'], 'the dialog, an address');
});

check('a line shows where a dragged picture lands between two blocks', async () => {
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
    assert.equal(slot.line.top, 25);
});

check('what it listens to on the page goes with it, and the last words are kept in a version', async () => {
    const targets = [window, document];
    const saved = targets.map((target) => [target, target.addEventListener, target.removeEventListener] as const);
    const kept = new Set<unknown>();
    for (const [target, add, remove] of saved) {
        target.addEventListener = function (this: any, type: string, listener: any, ...rest: any[]) {
            if (['livewire:navigating', 'pagehide', 'visibilitychange'].includes(type)) kept.add(listener);
            return (add as any).call(this, type, listener, ...rest);
        } as any;
        target.removeEventListener = function (this: any, type: string, listener: any, ...rest: any[]) {
            kept.delete(listener);
            return (remove as any).call(this, type, listener, ...rest);
        } as any;
    }
    try {
        const root = await open(NAMED, HELLO);
        assert.equal(kept.size, 3);
        await play(root, [{ caret: 'world.' }, { type: ' Bye.' }]);
        const last = editor(root);
        window.dispatchEvent(new window.Event('livewire:navigating'));
        await wait(20);
        assert.equal(kept.size, 0);
        assert.match(await last.versionContent(last.versions[0].id), /Hello world\. Bye\./);
    } finally {
        for (const [target, add, remove] of saved) Object.assign(target, { addEventListener: add, removeEventListener: remove });
    }
});
