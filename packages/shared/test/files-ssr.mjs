import assert from 'node:assert/strict';
import { LOOK, card, row } from './file-managers.mjs';

/**
 * The dropzone and the file manager as a server draws them, then taken up in the browser
 * (packages/{react,vue}/test/files-ssr.test.mjs; the pages in support/files-page.mjs).
 */

/** The area, its words and its hint, nothing of the files: they are drawn once mounted, as Alpine draws them. */
export function checkServerDropzone(html) {
    const host = document.createElement('template');
    host.innerHTML = html;
    const [docs, face] = ['docs', 'face'].map((id) => host.content.querySelector(`#${id}`));
    for (const zone of [docs, face]) {
        assert.equal(zone.querySelector('label').dataset.state, 'idle');
        assert.equal(zone.querySelectorAll('[data-uuid], input[type=hidden]').length, 0, 'no file yet');
        assert.match(zone.querySelector('[role=alert]').getAttribute('style'), /display:\s?none/);
        const input = zone.querySelector('input[type=file]');
        assert.ok(host.content.getElementById(input.getAttribute('aria-describedby')), 'its hint');
    }
    assert.match(docs.querySelector('[data-slot=dropzone-previews]').getAttribute('style'), /display:\s?none/);
    assert.match(face.querySelector('label > button').getAttribute('style'), /display:\s?none/, "the avatar's remove button waits for a picture");
}

/** Taken up: the files it starts with drawn and posted, then one picked and removed. */
export async function checkHydratedDropzone(host, { play, heard }) {
    const docs = host.querySelector('#docs');
    const names = () => [...docs.querySelectorAll('[data-uuid] p:first-child')].map((el) => el.textContent);
    assert.deepEqual(names(), ['plan.pdf']);
    assert.deepEqual([...docs.querySelectorAll('input[type=hidden]')].map((input) => input.name), ['docs[]']);
    await play(docs, [{ pick: ['notes.txt'] }]);
    assert.deepEqual(names(), ['plan.pdf', 'notes.txt']);
    assert.deepEqual(heard.at(-1).map((file) => file.filename ?? file.name), ['plan.pdf', 'notes.txt']);
    await play(docs, [{ click: '[data-uuid]:nth-of-type(1) button' }, { finish: 'all' }]);
    assert.deepEqual(names(), ['notes.txt']);
}

/** Its bars and its panels; its entries, its trail and its folders are drawn once mounted, as Alpine draws them. */
export function checkServerFileManager(html) {
    const host = document.createElement('template');
    host.innerHTML = html;
    const [files, cards] = ['files', 'cards'].map((id) => host.content.querySelector(`#${id}`));
    for (const root of [files, cards]) {
        assert.equal(root.querySelectorAll('[data-entry], [role=treeitem], nav li').length, 0, 'no entry yet');
        assert.equal(root.textContent.includes('report.pdf'), false);
        for (const shut of ['[data-fm-selection-bar]', '[data-fm-preview]', '[data-fm-uploads]', '[data-slot=file-manager-menu]', '.animate-pulse']) {
            assert.match(root.querySelector(shut).getAttribute('style'), /display:\s?none/, shut);
        }
        assert.ok(root.querySelector('input[type=search]'));
    }
    assert.deepEqual([files.dataset.view, cards.dataset.view], ['list', 'grid']);
    assert.match(files.querySelector('[data-fm-sidebar]').textContent, /My files/);
}

/** Taken up: the entries drawn, a folder opened, a file shown. */
export async function checkHydratedFileManager(host, { heard, wait, run }) {
    const [files, cards] = ['files', 'cards'].map((id) => host.querySelector(`#${id}`));
    assert.deepEqual([...files.querySelectorAll('[data-fm-list] > [data-entry]')].map((el) => el.dataset.entry), ['docs', 'report']);
    assert.ok(cards.querySelector(card('report')));
    const twice = (root, selector) => run(() => void root.querySelector(selector).dispatchEvent(new window.MouseEvent('dblclick', { bubbles: true, cancelable: true })));
    await twice(files, row('docs'));
    await wait(20);
    assert.deepEqual(heard.at(-1), { path: ['docs'], folder: 'docs' });
    assert.ok(files.querySelector(row('notes')));
    await twice(cards, card('report'));
    await wait(20);
    assert.equal(cards.querySelector(LOOK).getAttribute('aria-label'), 'report.pdf');
}
