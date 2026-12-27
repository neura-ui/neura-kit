import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

const window = new Window() as any;
const { document } = window;
for (const name of ['CSS', 'Node', 'NodeFilter', 'Element', 'HTMLElement', 'Range', 'DOMParser']) (globalThis as any)[name] = window[name];
(globalThis as any).document = document;
const native = '../../../packages/laravel/resources/js/features/editor/native';
const { deleteSelection, handleKeydown, insertFragment } = await import(`${native}/input.ts`);
const { sanitizeHtml, textToFragment } = await import(`${native}/sanitize.ts`);
const { adoptDocument } = await import(`${native}/adopt.ts`);
const { cutList, joinParts } = await import(`${native}/parts.ts`);
const { assignIds, blockTexts, changedAt, restorePlace, savePlace } = await import(`${native}/selection.ts`);
const { readDocument } = await import(`${native}/serialize.ts`);
const { setAlign, setBlockType, toggleList } = await import(`${native}/blocks.ts`);
const { toggleMark } = await import(`${native}/marks.ts`);

/** What is typed, pasted and deleted over several blocks, in a list, in a table or across two pages, stays a well-made document. */
const page = (body: string) => `<div data-nk-page><div data-nk-header contenteditable="false">Head</div><div data-nk-content>${body}</div><div data-nk-footer contenteditable="false">1</div></div>`;
const draw = (...bodies: string[]) => {
    document.body.innerHTML = `<div contenteditable="true">${bodies.map(page).join('')}</div>`;
    const root = document.body.firstElementChild as HTMLElement;
    assignIds(root);
    return root;
};
const saved = (root: HTMLElement) => readDocument(root).innerHTML;
const textAt = (root: HTMLElement, selector: string, index: number, offset: number): [Node, number] => {
    const element = root.querySelectorAll(`[data-nk-content] ${selector}`)[index]!;
    const walker = document.createTreeWalker(element, 4);
    let node: Node | null;
    let last: Node = element;
    while ((node = walker.nextNode())) {
        const { length } = node.nodeValue!;
        if (offset <= length) return [node, offset];
        offset -= length;
        last = node;
    }
    return [last, last === element ? 0 : last.nodeValue!.length];
};
const pick = (from: [Node, number], to = from) => {
    const range = document.createRange();
    range.setStart(...from);
    range.setEnd(...to);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    return range as Range;
};
const caret = () => window.getSelection().getRangeAt(0) as Range;
const context = (root: HTMLElement) => ({ root, changed() {}, promptLink() {}, undo() {}, redo() {} });
const press = (root: HTMLElement, key: string, more = {}) => handleKeydown(new window.KeyboardEvent('keydown', { key, cancelable: true, ...more }), context(root));
const paste = (root: HTMLElement, html: string) => insertFragment(context(root), caret(), sanitizeHtml(html));
const table = '<table><tbody><tr><td>Alpha</td><td>Beta</td></tr></tbody></table>';

test('a selection over several paragraphs is taken out, and what is left of them joined', () => {
    const root = draw('<h1>Title</h1><p>first line</p>', '<p>second</p><p>third</p>');
    deleteSelection(context(root), pick(textAt(root, 'p', 0, 5), textAt(root, 'p', 2, 2)));
    assert.equal(saved(root), '<h1>Title</h1><p>firstird</p>');
    assert.equal(root.querySelectorAll('[data-nk-header], [data-nk-footer], [data-nk-content]').length, 6, 'the pages are whole');
});

test('cells keep their place: only their text goes, and none is joined to another', () => {
    let root = draw(`<p>intro</p>${table}`);
    deleteSelection(context(root), pick(textAt(root, 'p', 0, 2), textAt(root, 'td', 1, 2)));
    assert.equal(saved(root), '<p>in</p><table><tbody><tr><td><br></td><td>ta</td></tr></tbody></table>');

    root = draw(table);
    pick(textAt(root, 'td', 1, 0));
    press(root, 'Backspace');
    pick(textAt(root, 'td', 0, 5));
    press(root, 'Delete');
    assert.equal(saved(root), table);
});

test('a table held whole by a selection goes with it', () => {
    const root = draw(`<p>aa</p>${table}<p>bb</p>`);
    deleteSelection(context(root), pick(textAt(root, 'p', 0, 1), textAt(root, 'p', 1, 1)));
    assert.equal(saved(root), '<p>ab</p>');
});

test('a line pasted in a paragraph, an item or a cell goes in it', () => {
    for (const [body, selector, index, want] of [
        ['<p>one two</p>', 'p', 0, '<p>oneNEW two</p>'],
        ['<ul><li>a</li><li>one two</li></ul>', 'li', 1, '<ul><li>a</li><li>oneNEW two</li></ul>'],
        ['<table><tbody><tr><td>one two</td></tr></tbody></table>', 'td', 0, '<table><tbody><tr><td>oneNEW two</td></tr></tbody></table>'],
    ] as Array<[string, string, number, string]>) {
        const root = draw(body);
        pick(textAt(root, selector, index, 3));
        paste(root, '<p>NEW</p>');
        assert.equal(saved(root), want);
    }
});

test('several lines pasted: the first carries on the line, the last takes what followed', () => {
    const root = draw('<p>one two</p>');
    pick(textAt(root, 'p', 0, 3));
    insertFragment(context(root), caret(), textToFragment('x\ny\nz'));
    assert.equal(saved(root), '<p>onex</p><p>y</p><p>z two</p>');
});

test('blocks pasted in a cell are lines of it, and a table pasted in a list goes after it', () => {
    let root = draw(table);
    pick(textAt(root, 'td', 0, 5));
    paste(root, '<h2>x</h2><ul><li>y</li><li>z</li></ul>');
    assert.equal(root.querySelector('td')!.innerHTML, 'Alphax<br>y<br>z');

    root = draw('<ul data-checklist=""><li data-checked="true">a</li></ul>');
    pick(textAt(root, 'li', 0, 1));
    paste(root, '<p>x</p><p>y</p><table><tbody><tr><td>T</td></tr></tbody></table>');
    assert.equal(
        saved(root),
        '<ul data-checklist=""><li data-checked="true">ax</li><li data-checked="false">y</li></ul><table><tbody><tr><td>T</td></tr></tbody></table>',
    );
});

test('plain text, loose lines and wrappers become paragraphs', () => {
    for (const [given, want] of [
        ['Old plain text', '<p>Old plain text</p>'],
        ['one<br><b>two</b><h1>three</h1>four', '<p>one<br><b>two</b></p><h1>three</h1><p>four</p>'],
        ['<div>one</div><div><p>two</p></div>', '<p>one</p><p>two</p>'],
        ['<b style="font-weight:normal"><p>a</p><p>b</p></b>', '<p>a</p><p>b</p>'],
        ['<strong><p>a</p><p>b</p></strong>', '<p><strong>a</strong></p><p><strong>b</strong></p>'],
    ]) {
        const root = draw('');
        const content = sanitizeHtml(given);
        adoptDocument(content);
        root.querySelector('[data-nk-content]')!.append(content);
        assert.equal(saved(root), want, given);
    }
});

test('leaving a list cuts it there: the items after stay after, and their numbers go on', () => {
    const root = draw('<ol><li>one</li><li>two<ul><li>in</li></ul></li><li>three</li></ol>');
    pick(textAt(root, 'li', 1, 0));
    press(root, 'Backspace');
    assert.equal(saved(root), '<ol><li>one</li></ol><p>two</p><ul><li>in</li></ul><ol start="2"><li>three</li></ol>');
});

test('a look saved in the HTML is read back, so it can be changed again', () => {
    const root = draw('');
    const content = sanitizeHtml('<h1 data-style="title">T</h1><p style="text-align: center; margin-left: 5rem; line-height: 2">x</p>');
    adoptDocument(content);
    root.querySelector('[data-nk-content]')!.append(content);
    assert.equal(saved(root), '<h1 data-style="title">T</h1><p style="text-align: center; margin-left: 5rem; line-height: 2;">x</p>');
    setAlign(root, pick(textAt(root, 'p', 0, 0)), 'left');
    assert.equal(root.querySelector('p')!.getAttribute('style')?.includes('text-align') ?? false, false);
});

test('a highlight keeps its colour, changes it, and a see-through one takes it off', () => {
    const root = draw('<p>some <em>words</em> here</p>');
    const words = () => pick(textAt(root, 'em', 0, 0), textAt(root, 'em', 0, 5));
    toggleMark(root, words(), 'highlight', '#ccff90');
    assert.match(saved(root), /^<p>some <em><mark style="background-color: (#ccff90|rgb\(204, 255, 144\));?">words<\/mark><\/em> here<\/p>$/);
    toggleMark(root, words(), 'highlight', '#a7ffeb');
    assert.equal(root.querySelectorAll('mark').length, 1);
    assert.match(saved(root), /a7ffeb|167, 255, 235/);
    toggleMark(root, words(), 'highlight', 'transparent');
    assert.equal(saved(root), '<p>some <em>words</em> here</p>');
});

test('a block made something else keeps the caret in its text', () => {
    const root = draw('<p>one</p><p>two</p>');
    setBlockType(root, pick(textAt(root, 'p', 1, 2)), 'heading2');
    assert.ok(root.querySelector('h2')!.contains(caret().startContainer));
    assert.equal(caret().startOffset, 2);
    toggleList(root, pick(textAt(root, 'p', 0, 1)), 'ul');
    assert.ok(root.querySelector('li')!.contains(caret().startContainer));
});

test('undone, the caret goes to what changed, and back where it was when nothing but a look did', () => {
    assert.equal(changedAt(['one', 'two'], ['one', 'two']), null);
    assert.deepEqual(changedAt(['one', 'two!'], ['one', 'two'])?.anchor, { rank: 1, offset: 3 });
    assert.deepEqual(changedAt(['aX', 'b'], ['a', 'x', 'b'])?.anchor, { rank: 1, offset: 1 });
    assert.deepEqual(changedAt(['a', 'b', 'c'], ['a', 'c'])?.anchor, { rank: 0, offset: 1 }, 'only taken away');

    const root = draw('<p>one</p><hr><p>two</p>');
    pick(textAt(root, 'p', 1, 1), textAt(root, 'p', 1, 3));
    const place = savePlace(root);
    assert.deepEqual(place, { anchor: { rank: 1, offset: 1 }, focus: { rank: 1, offset: 3 } }, 'a rule is no place for a caret');
    root.querySelectorAll('[data-nk-id]').forEach((block) => block.removeAttribute('data-nk-id'));
    pick(textAt(root, 'p', 0, 0));
    restorePlace(root, place);
    assert.equal(caret().toString(), 'wo');
    assert.deepEqual(blockTexts(root), ['one', 'two']);
});

test('a list longer than a page is cut between two items, in the one nested too, and saved whole', () => {
    const html = '<ol start="3"><li>a</li><li>b<ul><li>b1</li><li>b2</li><li>b3</li></ul></li><li>c</li></ol>';
    const root = draw(html, '');
    const list = root.querySelector('ol')!;
    // The page ends after "b2".
    const past = new Set(['b3', 'c']);
    const outside = (element: HTMLElement) => past.has(element.textContent!) || element.textContent!.endsWith('b3');
    const rest = cutList(list, outside, () => null)!;
    root.querySelectorAll('[data-nk-content]')[1]!.append(rest);

    assert.equal(list.textContent, 'abb1b2');
    assert.equal(rest.getAttribute('start'), '4', 'its numbers go on');
    assert.ok(rest.firstElementChild!.hasAttribute('data-nk-continued'), 'the rest of an item has no number');
    assert.equal(rest.textContent, 'b3c');
    assert.equal(saved(root), html);

    joinParts(root);
    assert.equal(root.querySelectorAll('ol, ul').length, 2);
    assert.equal(cutList(root.querySelector('ol')!, () => true, () => null), null, 'nothing fits: it goes whole');
});

test('Backspace at the top of a page, in a block the page cut, takes the letter before', () => {
    const root = draw('<ul><li>one</li><li>two</li></ul>', '');
    const list = root.querySelector('ul')!;
    const rest = cutList(list, (element: HTMLElement) => element.textContent === 'two', () => null)!;
    root.querySelectorAll('[data-nk-content]')[1]!.append(rest);
    pick(textAt(root, 'li', 1, 0));
    press(root, 'Backspace');
    assert.equal(saved(root), '<ul><li>one</li></ul><p>two</p>');

    const cut = draw('<p data-nk-part="0">caf</p>', '<p data-nk-part="1">e\u0301s</p>');
    cut.querySelectorAll('p').forEach((part) => part.setAttribute('data-nk-id', 'same'));
    pick(textAt(cut, 'p', 1, 0));
    press(cut, 'Backspace');
    assert.equal(saved(cut), '<p>cae\u0301s</p>');
});
