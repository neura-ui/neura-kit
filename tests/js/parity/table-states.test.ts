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
 *
 * Below, what the components do otherwise: each a fault of the views, pinned.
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
    // An edge still held: the view's script listens on the document until it is let go.
    document.dispatchEvent(new window.MouseEvent('mouseup', { bubbles: true }) as unknown as Event);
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

// What the components do otherwise, each a fault of the views, pinned here. The PHP ones:
// tests/Feature/TableViewTest.php.

const mouse = (type: string, clientX: number) => new window.MouseEvent(type, { bubbles: true, cancelable: true, button: 0, clientX }) as unknown as Event;
const edge = (root: Element, at: number) => root.querySelector<HTMLElement>(`thead th:nth-child(${at}) > .nk-table-resize`)!;
const wide = (root: Element, at: number) => root.querySelector<HTMLElement>(`tbody > tr > td:nth-child(${at})`)!.style.width;

test('Blade gives a dragged width to the cells of the next column when the rows have a box, in every table of the page (the components to its own cells)', async () => {
    const back = columnsWide(window);
    const root = await draw('resize');
    const other = await mount((tableCase as any).edit.source);
    await wait(50);
    edge(root, 2).dispatchEvent(mouse('mousedown', 0));
    document.dispatchEvent(mouse('mousemove', 60));
    assert.deepEqual([root.querySelector<HTMLElement>('thead th:nth-child(2)')!.style.width, wide(root, 2), wide(root, 3)], ['280px', '220px', '280px']);
    assert.equal(wide(other, 3), '280px', 'a table that was not touched');
    document.dispatchEvent(mouse('mouseup', 60));
    await leave();
    back();
});

test('Blade sorts at the click that ends a drag: the edge stops the press, not the click (the components sort nothing)', async () => {
    const root = await draw('resize');
    const header = root.querySelector('thead th:nth-child(2)')!;
    assert.match(header.getAttribute('wire:click')!, /^sort\(/);
    let heard = 0;
    header.addEventListener('click', () => heard++);
    edge(root, 2).dispatchEvent(mouse('click', 0));
    assert.equal(heard, 1);
    await leave();
});

test('Blade goes on listening, the page’s cursor held, when its table goes in the middle of a drag (the components let go)', async () => {
    const root = await draw('resize');
    edge(root, 2).dispatchEvent(mouse('mousedown', 0));
    await cleanup();
    assert.equal(document.body.style.cursor, 'col-resize');
    calls = [];
    document.dispatchEvent(mouse('mouseup', 0));
    assert.equal(calls.length, 1, 'and asks the server for a width');
    await leave();
});

test('Blade lets Escape in a cell through to the page: a modal around it shuts with the field (the components stop it)', async () => {
    const root = await draw('edit');
    const heard: string[] = [];
    const listen = (event: KeyboardEvent) => heard.push(event.key);
    window.addEventListener('keydown', listen);
    await playTable(root, [{ click: 'tbody > tr > td .cursor-text' }, { key: 'Escape', on: '.nk-table-editor' }], { wait } as any);
    assert.deepEqual(heard, ['Escape']);
    window.removeEventListener('keydown', listen);
    await leave();
});

test('Blade’s date field is given the time too, which it cannot show: it opens empty (the components give it the day)', async () => {
    const root = await draw('edit');
    const field = root.querySelector<HTMLInputElement>('input[type=date]')!;
    assert.equal((Alpine as any).$data(field).draft, '2026-07-01 09:00:00');
    await leave();
});

test('Blade drops the focus once a cell is saved or left: its field is hidden, and nothing takes it (the components give it back to the cell)', async () => {
    for (const key of ['Enter', 'Escape']) {
        const root = await draw('edit');
        await playTable(root, [{ click: 'tbody > tr > td .cursor-text' }, { key, on: '.nk-table-editor' }], { wait } as any);
        const cell = root.querySelector<HTMLElement>('tbody > tr > td .cursor-text')!;
        assert.equal(cell.hasAttribute('tabindex'), false, 'it cannot have it');
        assert.notEqual(document.activeElement, cell, key);
        assert.equal(tableFocus(root), null);
        await leave();
    }
});
