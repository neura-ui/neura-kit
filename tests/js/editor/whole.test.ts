import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

const window = new Window() as any;
const { document } = window;
for (const name of ['CSS', 'Node', 'NodeFilter', 'Element', 'HTMLElement', 'Range']) (globalThis as any)[name] = window[name];
const { bringInside, clearDocument, handleKeydown, isWholeDocument, selectDocument } = await import('../../../packages/laravel/resources/js/features/editor/native/input.ts');

/**
 * The document in its pages: what the browser selects on the pages themselves, between a header and a
 * footer nobody types in, is brought back to the document, so an edit never empties or fills a page.
 */
const page = (body: string) => `<div data-nk-page><div data-nk-header contenteditable="false">Head</div><div data-nk-content>${body}</div><div data-nk-footer contenteditable="false">1</div></div>`;
const draw = (...bodies: string[]) => {
    document.body.innerHTML = `<div contenteditable="true">${bodies.map(page).join('')}</div>`;
    return document.body.firstElementChild as HTMLElement;
};
const pick = (from: Node, at: number, to: Node, until: number) => {
    const range = document.createRange();
    range.setStart(from, at);
    range.setEnd(to, until);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    return range as Range;
};
const picked = () => window.getSelection().getRangeAt(0) as Range;
const bodies = (root: HTMLElement) => [...root.querySelectorAll('[data-nk-content]')].map((body) => body.innerHTML.replace(/ data-nk-id="[^"]*"/g, ''));
const press = (root: HTMLElement, key: string, more = {}) => {
    const event = new window.KeyboardEvent('keydown', { key, cancelable: true, ...more });
    const changes: string[] = [];
    const heard = handleKeydown(event, { root, changed: (kind = 'command') => changes.push(kind), promptLink() {}, undo() {}, redo() {} });
    return { heard, changes, stopped: event.defaultPrevented };
};

test('Ctrl+A takes the document, its pages left out', () => {
    const root = draw('<h1>One</h1><p>Two</p>', '<p>Three</p>');
    pick(root.querySelector('p')!.firstChild!, 1, root.querySelector('p')!.firstChild!, 1);
    assert.deepEqual(press(root, 'a', { ctrlKey: true }), { heard: true, changes: [], stopped: true });
    const [first, last] = root.querySelectorAll('[data-nk-content]');
    const range = picked();
    assert.ok(range.startContainer === first && range.startOffset === 0 && range.endContainer === last && range.endOffset === 1);
    assert.equal(isWholeDocument(root, range), true);
});

test('Delete and Backspace over the whole document leave a paragraph, and the headers and footers', () => {
    for (const key of ['Delete', 'Backspace']) {
        const root = draw('<table><tbody><tr><td>One</td></tr></tbody></table><p>Two</p>', '<p>Three</p>');
        selectDocument(root);
        assert.deepEqual(press(root, key), { heard: true, changes: ['command'], stopped: true });
        assert.deepEqual(bodies(root), ['<p><br></p>', '']);
        assert.equal(root.querySelectorAll('[data-nk-header], [data-nk-footer]').length, 4);
        assert.ok(root.querySelector('p')!.contains(picked().startContainer), 'the caret in it');
    }
});

test('Enter over the whole document leaves two empty paragraphs', () => {
    const root = draw('<h1>One</h1><p>Two</p>');
    selectDocument(root);
    assert.equal(press(root, 'Enter').stopped, true);
    assert.equal(root.querySelectorAll('[data-nk-content] > p').length, 2);
    assert.equal(root.querySelector('[data-nk-content]')!.textContent, '');
});

test('whole: nothing left out, whatever is empty beside it', () => {
    const root = draw('<p>One</p><p>Two</p><p><br></p>');
    const [one, two] = root.querySelectorAll('p');
    assert.equal(isWholeDocument(root, pick(one.firstChild!, 0, two.firstChild!, 3)), true);
    assert.equal(isWholeDocument(root, pick(one.firstChild!, 1, two.firstChild!, 3)), false, 'a letter before');
    assert.equal(isWholeDocument(root, pick(one.firstChild!, 0, two.firstChild!, 2)), false, 'a letter after');
    assert.equal(isWholeDocument(root, pick(one.firstChild!, 0, one.firstChild!, 3)), false, 'a paragraph');
    assert.equal(isWholeDocument(root, pick(one.firstChild!, 1, one.firstChild!, 1)), false, 'a caret');
    const drawn = draw('<p>One</p><p>Two</p><hr>');
    const [first, second] = drawn.querySelectorAll('p');
    assert.equal(isWholeDocument(drawn, pick(first.firstChild!, 0, second.firstChild!, 3)), false, 'a rule after');
    const single = draw('<h1>Only</h1>');
    selectDocument(single);
    assert.equal(isWholeDocument(single, picked()), true, 'of one block');
});

test('a caret left on a page, its header or its footer goes to the nearest text', () => {
    const at = (root: HTMLElement) => [picked().startContainer.textContent, picked().startOffset, picked().collapsed];
    const root = draw('<nav contenteditable="false"><p>Contents</p></nav><h1>One</h1><p>Two</p>', '<p>Three</p>');
    const [first, second] = root.querySelectorAll('[data-nk-page]');
    for (const [name, node, offset, wanted] of [
        ['the editor', root, 0, ['One', 0, true]],
        ['before the text', first, 1, ['One', 0, true]],
        ['after it', first, 2, ['Two', 3, true]],
        ['a header', second.firstElementChild!.firstChild!, 2, ['Three', 0, true]],
        ['a footer', second.lastElementChild!.firstChild!, 0, ['Three', 5, true]],
    ] as const) {
        bringInside(root, pick(node, offset, node, offset));
        assert.deepEqual(at(root), wanted, name);
    }
    const two = root.querySelectorAll('p')[1].firstChild!;
    bringInside(root, pick(two, 2, two, 2));
    assert.deepEqual(at(root), ['Two', 2, true], 'one in the text stays');
    bringInside(root, pick(first, 0, second, 3));
    assert.equal(isWholeDocument(root, picked()), true, 'the pages selected: the document');
    clearDocument(root);
    assert.deepEqual(bodies(root), ['<p><br></p>', '']);
});
