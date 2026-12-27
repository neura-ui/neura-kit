import '../support/alpine-dom.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';

// After the page's globals: the script reads them as it loads.
const ED = '../../../packages/laravel/resources/js/features/editor/native/';
const { sanitizeHtml } = await import(`${ED}sanitize.ts`);
const { fromValue, toHtml } = await import(`${ED}serialize.ts`);
const { canSortTable, sortTable } = await import(`${ED}tables.ts`);
const { currentRoom, toggleRoom } = await import(`${ED}blocks.ts`);
const { foldTools, menuEntries } = await import(`${ED}chrome.ts`);

/** A page of the editor holding a document, and a range in one of its elements. */
const page = (html: string) => {
    const root = document.createElement('div');
    root.innerHTML = '<div class="nk-page"><div class="nk-page-body" data-nk-content></div></div>';
    root.querySelector('.nk-page-body')!.append(fromValue(html, 'html'));
    document.body.replaceChildren(root);
    const at = (selector: string) => {
        const range = document.createRange();
        range.setStart(root.querySelector(selector)!, 0);
        range.collapse(true);
        return range;
    };
    return { root, at };
};
const clean = (html: string) => {
    const host = document.createElement('div');
    host.append(sanitizeHtml(html));
    return host.innerHTML;
};

test('a drop-down is one of the kit’s, or plain text', () => {
    assert.match(clean('<p><span data-chip="choice" data-choice="review" data-value="approved">Approved</span></p>'), /data-choice="review" data-value="approved"/);
    for (const [list, value] of [['constructor', 'name'], ['project', 'approved'], ['project', 'toString'], ['', '']]) {
        assert.equal(clean(`<p><span data-chip="choice" data-choice="${list}" data-value="${value}">x</span></p>`), '<p><span>x</span></p>', `${list}/${value}`);
    }
});

test('a table is sorted by the column of the caret: numbers, dates, words, the empty ones last', () => {
    const table = (...cells: string[]) => `<table><tbody><tr><th>Head</th></tr>${cells.map((cell) => `<tr><td>${cell}</td></tr>`).join('')}</tbody></table>`;
    const sorted = (ascending: boolean, ...cells: string[]) => {
        const { root, at } = page(table(...cells));
        assert.equal(sortTable(root, at('td'), ascending, 'fr'), true);
        return Array.from(root.querySelectorAll('tr')).map((row) => row.textContent);
    };
    assert.deepEqual(sorted(true, '10', '9', '1 200,50 €', '', '-3'), ['Head', '-3', '9', '10', '1 200,50 €', '']);
    assert.deepEqual(sorted(false, '10', '9', '', '-3'), ['Head', '10', '9', '-3', '']);
    assert.deepEqual(sorted(true, 'été', 'Zoé', 'eau', 'item 10', 'item 9'), ['Head', 'eau', 'été', 'item 9', 'item 10', 'Zoé']);
    const day = (iso: string) => `<span data-chip="date" data-date="${iso}">${iso}</span>`;
    assert.deepEqual(sorted(true, day('2026-12-01'), day('2026-02-15')), ['Head', '2026-02-15', '2026-12-01']);
});

test('rows held together by a tall cell are not sorted', () => {
    const { root, at } = page('<table><tbody><tr><td rowspan="2">a</td><td>2</td></tr><tr><td>1</td></tr></tbody></table>');
    assert.equal(canSortTable(root.querySelector('table')), false);
    assert.equal(sortTable(root, at('td'), true), false);
});

test('room before and after a paragraph is saved in its style, read back, and nothing else is', () => {
    const { root, at } = page('<p>one</p><p>two</p>');
    toggleRoom(root, at('p:nth-of-type(2)'), 'before');
    // Written by the browser or by the kit, a style ends with a semicolon or not.
    const saves = (from: HTMLElement) => toHtml(from).replaceAll(';"', '"');
    const saved = saves(root);
    assert.equal(saved, '<p>one</p><p style="margin-top: 10pt">two</p>');
    const again = page(saved);
    assert.equal(currentRoom(again.root, again.at('p:nth-of-type(2)'), 'before'), true);
    assert.equal(saves(again.root), saved);
    toggleRoom(again.root, again.at('p:nth-of-type(2)'), 'before');
    assert.equal(toHtml(again.root), '<p>one</p><p>two</p>');
    assert.equal(clean('<p style="margin-top: 300pt; margin-bottom: -9px">x</p>'), '<p>x</p>');
});

test('a list started at the end of the document is saved', () => {
    assert.equal(toHtml(page('<p>a</p><ul><li><br></li></ul>').root), '<p>a</p><ul><li><br></li></ul>');
    assert.equal(toHtml(page('<p>a</p><p><br></p><p><br></p>').root), '<p>a</p>');
});

test('the menus are read as they are: what is off or hidden is not offered', () => {
    const host = document.createElement('div');
    host.innerHTML = `
        <button data-menubar-trigger>Edit</button><button data-menubar-trigger>Format</button>
        <div data-menubar-list="0"><button><span>Undo</span><span>Ctrl+Z</span></button><button disabled><span>Redo</span></button><button style="display: none"><span>Hidden</span></button></div>
        <div data-menubar-list="1"><button><span>Bold</span></button><div><button><span>Text case</span></button><div><button><span>UPPERCASE</span></button></div></div></div>`;
    let pressed = '';
    for (const button of Array.from(host.querySelectorAll('button'))) button.addEventListener('click', () => (pressed = button.textContent!));
    const entries = menuEntries(host);
    assert.deepEqual(entries.map((entry: any) => [entry.label, entry.path, entry.hint]), [['Undo', 'Edit', 'Ctrl+Z'], ['Bold', 'Format', ''], ['UPPERCASE', 'Format › Text case', '']]);
    entries[2].run();
    assert.equal(pressed, 'UPPERCASE');
});

test('the toolbar folds what its line has no room for, the marked group first', () => {
    const bar = document.createElement('div');
    bar.innerHTML = '<i data-id="undo"></i><i class="nk-tool-divider" data-id="l1"></i><i data-nk-fold data-id="print"></i><i class="nk-tool-divider" data-id="l2"></i><i data-id="bold"></i><i class="nk-tool-divider" data-id="l3"></i><i data-id="lists"></i><i class="nk-tools-more"></i><i class="nk-review-group" data-id="review"></i>';
    document.body.replaceChildren(bar);
    for (const child of Array.from(bar.children)) Object.defineProperty(child, 'offsetWidth', { value: child.classList.contains('nk-tool-divider') ? 1 : 100 });
    const folded = (width: number) => {
        Object.defineProperty(bar, 'clientWidth', { value: width, configurable: true });
        return [foldTools(bar), Array.from(bar.querySelectorAll('[data-nk-folded]')).map((child) => (child as HTMLElement).dataset.id)];
    };
    assert.deepEqual(folded(600), [false, []]);
    assert.deepEqual(folded(450), [true, ['l1', 'print']]);
    assert.deepEqual(folded(350), [true, ['l1', 'print', 'l3', 'lists']]);
    assert.deepEqual(folded(0), [false, []]);
});
