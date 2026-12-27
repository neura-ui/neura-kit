import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { freeze, likeABrowser, noTransforms, stubClipboard, stubMotion, widePage } from '../../../packages/shared/test/live.mjs';
import { TABLE_STATES, columnsWide, playTable, tableCase, tableFocus } from '../../../packages/shared/test/tables.mjs';

/**
 * The Livewire table as Alpine runs it, with no server to answer: a cell edited in place, a
 * column's edge dragged, a text copied, the filters' menu. Each state of
 * TABLE_STATES is played on the HTML Livewire drew (the `source` of tests/fixtures/table-markup.json),
 * and frozen in tests/fixtures/table-states.json with what $wire was asked (rewritten with
 * NEURA_KIT_UPDATE_FIXTURES=1); packages/{react,vue}/test/tables.test.mjs replay each state.
 */

const FIXTURE = new URL('../../fixtures/table-states.json', import.meta.url);
const en = JSON.parse(readFileSync(new URL('../../../packages/laravel/resources/lang/en.json', import.meta.url), 'utf8'));

likeABrowser(window);
noTransforms(window);
widePage(window);
stubMotion(window);
const copied = stubClipboard(window);
(window as any).t = (key: string) => en[key] ?? key;

/** What $wire was asked. */
let calls: string[] = [];
const says = (name: string, args: unknown[]) => `${name}(${args.map((arg) => JSON.stringify(arg)).join(', ')})`;
const wire = new Proxy({}, { get: (_, name: string) => (...args: unknown[]) => void calls.push(says(name, args)) });
/** entangle('selected').live.live: a list of its own here, as no server gives it back. */
(window as any).Livewire = { find: () => ({ entangle: () => ({ live: { live: [] } }) }) };

await import('../../../packages/laravel/resources/js/features/overlays/dropdown.ts');
await import('../../../packages/laravel/resources/js/features/system/clipboard.ts');
const anchorModule: any = await import('@alpinejs/anchor');
Alpine.plugin(anchorModule.default?.default ?? anchorModule.default);
const focusModule: any = await import('@alpinejs/focus');
Alpine.plugin(focusModule.default?.default ?? focusModule.default);
Alpine.magic('wire', () => wire);
start();
after(teardown);

const wait = async (ms: number) => {
    await new Promise((resolve) => setTimeout(resolve, ms));
    await settle();
};
async function draw(on: string) {
    const root = await mount((tableCase as any)[on].source);
    await wait(90);
    // Livewire fills what it is told of (wire:model): the columns shown are ticked.
    for (const box of root.querySelectorAll('input[wire\\:model\\.live^=visibleColumns]')) (Alpine as any).$data(box)._checked = true;
    await wait(20);
    calls = [];
    copied.length = 0;
    return root;
}
const leave = async () => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    await cleanup();
    await wait(30);
};
/** Without what Alpine has done with: its bindings, its listeners, its templates. */
const plain = (root: Element) => {
    const copy = freeze(root) as HTMLElement;
    for (const template of copy.querySelectorAll('template')) template.remove();
    return copy.outerHTML.replace(/ (?:x-(?!show|anchor)[\w-]*(?:[.:][^=\s>]*)?|@[^=\s>]*)(?:="[^"]*")?/g, '');
};

test('the Blade table, as Alpine runs it, is frozen in table-states.json', async () => {
    const list: any[] = [];
    for (const state of TABLE_STATES as any[]) {
        const back = state.sized ? columnsWide(window) : null;
        const root = await draw(state.on);
        await playTable(root, state.steps, { wait } as any).catch((error: Error) => {
            throw new Error(`${state.name}: ${error.message}`);
        });
        list.push({ ...state, html: plain(root), calls: [...calls, ...copied.map((text) => says('copy', [text]))], focus: tableFocus(root) });
        await leave();
        back?.();
    }
    assert.deepEqual(errors, []);

    // A long attribute is written once, in `words`, as in table-markup.json.
    const words = new Map<string, number>();
    for (const state of list) {
        state.html = state.html.replace(/(?<==")[^"]{32,}(?=")/g, (word: string) => {
            if (!words.has(word)) words.set(word, words.size);
            return `~${words.get(word)}~`;
        });
    }
    const json = `${JSON.stringify({ words: [...words.keys()], list }, null, 1)}\n`;
    if (process.env.NEURA_KIT_UPDATE_FIXTURES) {
        writeFileSync(FIXTURE, json);
        return;
    }

    const known = JSON.parse(readFileSync(FIXTURE, 'utf8'));
    const read = ({ words: from, list: states }: any) => states.map((state: any) => ({ ...state, html: state.html.replace(/~(\d+)~/g, (_: string, at: string) => from[Number(at)]) }));
    const [now, then] = [read(JSON.parse(json)), read(known)];
    assert.deepEqual(now.map((s: any) => s.name), then.map((s: any) => s.name), 'The states changed: rewrite the fixture.');
    now.forEach((state: any, i: number) => assert.deepEqual(state, then[i], `${state.name}: the Blade view or its Alpine code changed; rewrite the fixture (NEURA_KIT_UPDATE_FIXTURES=1) and bring React and Vue in line.`));
});

// What a frozen state does not say.

const mouse = (type: string, clientX: number) => new window.MouseEvent(type, { bubbles: true, cancelable: true, button: 0, clientX }) as unknown as Event;
const edge = (root: Element, at: number) => root.querySelector<HTMLElement>(`thead th:nth-child(${at}) > .nk-table-resize`)!;
const wide = (root: Element, at: number) => root.querySelector<HTMLElement>(`tbody > tr > td:nth-child(${at})`)!.style.width;

test('a dragged width goes to the cells under the header, in this table alone', async () => {
    const back = columnsWide(window);
    const root = await draw('resize');
    const other = await mount((tableCase as any).edit.source);
    await wait(50);
    const [next, others] = [wide(root, 3), [2, 3].map((at) => wide(other, at))];
    edge(root, 2).dispatchEvent(mouse('mousedown', 0));
    document.dispatchEvent(mouse('mousemove', 60));
    assert.deepEqual([root.querySelector<HTMLElement>('thead th:nth-child(2)')!.style.width, wide(root, 2), wide(root, 3)], ['280px', '280px', next]);
    assert.deepEqual([2, 3].map((at) => wide(other, at)), others, 'a table that was not touched');
    document.dispatchEvent(mouse('mouseup', 60));
    await leave();
    back();
});

test('the click that ends a drag sorts nothing, and the next one does', async () => {
    const back = columnsWide(window);
    const root = await draw('resize');
    const header = root.querySelector('thead th:nth-child(2)')!;
    assert.match(header.getAttribute('wire:click')!, /^sort\(/);
    let sorted = 0;
    header.addEventListener('click', () => sorted++);
    // Let go over the edge, then over the header itself.
    for (const under of [edge(root, 2), header]) {
        edge(root, 2).dispatchEvent(mouse('mousedown', 0));
        document.dispatchEvent(mouse('mousemove', 60));
        document.dispatchEvent(mouse('mouseup', 60));
        under.dispatchEvent(mouse('click', 60));
        assert.equal(sorted, 0);
        await wait(10);
    }
    header.dispatchEvent(mouse('click', 60));
    assert.equal(sorted, 1);
    await leave();
    back();
});

test('an edge pressed and let go where it was asks for no width', async () => {
    const root = await draw('resize');
    edge(root, 2).dispatchEvent(mouse('mousedown', 0));
    document.dispatchEvent(mouse('mouseup', 0));
    assert.deepEqual(calls, []);
    await leave();
});

test('a table that goes in the middle of a drag lets the page go', async () => {
    const root = await draw('resize');
    edge(root, 2).dispatchEvent(mouse('mousedown', 0));
    assert.equal(document.body.style.cursor, 'col-resize');
    await cleanup();
    assert.equal(document.body.style.cursor, '');
    document.dispatchEvent(mouse('mousemove', 60));
    document.dispatchEvent(mouse('mouseup', 60));
    assert.deepEqual(calls, []);
    await leave();
});

test('Escape in a cell stops there: a modal around the table stays open', async () => {
    for (const at of [1, 2, 4]) {
        const root = await draw('edit');
        const heard: string[] = [];
        const listen = (event: KeyboardEvent) => heard.push(event.key);
        window.addEventListener('keydown', listen);
        await playTable(root, [{ click: `tbody > tr > td:nth-child(${at}) .cursor-text` }, { key: 'Escape', on: `tbody > tr > td:nth-child(${at}) .nk-table-editor` }], { wait } as any);
        assert.deepEqual(heard, []);
        window.removeEventListener('keydown', listen);
        await leave();
    }
});

test('a date opens on its day', async () => {
    const root = await draw('edit');
    const field = root.querySelector<HTMLInputElement>('input[type=date]')!;
    assert.equal((Alpine as any).$data(field).draft, '2026-07-01');
    await leave();
});

test('a cell opens with Enter or Space, and has the focus back once it is saved or left with a key', async () => {
    for (const open of ['Enter', ' ']) {
        for (const key of ['Enter', 'Escape']) {
            const root = await draw('edit');
            const cell = root.querySelector<HTMLElement>('tbody > tr > td .cursor-text')!;
            assert.equal(cell.tabIndex, 0);
            cell.focus();
            await playTable(root, [{ key: open, on: '.cursor-text' }], { wait } as any);
            assert.equal(document.activeElement, root.querySelector('.nk-table-editor'));
            await playTable(root, [{ key, on: '.nk-table-editor' }], { wait } as any);
            assert.equal(document.activeElement, cell, key);
            assert.deepEqual(calls, []);
            await leave();
        }
    }
});

test('a cell saved by leaving it does not take the focus back, and is saved once', async () => {
    const root = await draw('edit');
    const other = document.createElement('input');
    document.body.append(other);
    await playTable(root, [{ click: 'tbody > tr > td .cursor-text' }, { type: 'Floor lamp', on: '.nk-table-editor' }], { wait } as any);
    other.focus();
    await wait(50);
    assert.equal(document.activeElement, other);
    assert.deepEqual(calls, ['updateField(1, "label", "Floor lamp")']);
    other.remove();
    await leave();
});
