import assert from 'node:assert/strict';
import { BAR, FAB, FIELD, LIST, LOOK, MENU, PICKER, SEARCH, TOUCH, UPLOADS, branch, card, hold, key, labelled, row, tellServer, tellWindow } from './file-managers.mjs';
import { makeFile } from './file-gestures.mjs';

/**
 * What the file manager's frozen states do not say: what becomes of the app's list and props,
 * `upload`, what tests/js/parity/file-manager-states.test.ts checks of the view too, the words,
 * the slots, and what is left once it is gone. Run by packages/{react,vue}/test/file-manager.test.mjs.
 */

const tree = () => [
    { id: 'docs', name: 'Documents', type: 'folder', children: [{ id: 'work', name: 'Work', type: 'folder', children: [{ id: 'plan', name: 'plan.docx', size: 10 }] }, { id: 'notes', name: 'notes.txt', size: 5 }] },
    { id: 'pics', name: 'Pictures', type: 'folder', children: [] },
    { id: 'report', name: 'report.pdf', size: 100, url: '/files/report.pdf' },
    { id: 'sunset', name: 'sunset.jpg', size: 200, url: '/files/sunset.jpg' },
];
const at = (root, selector) => root.querySelector(selector);
const all = (root, selector) => [...root.querySelectorAll(selector)];
const shown = (el) => {
    for (let one = el; one?.style; one = one.parentElement) if (one.style.display === 'none') return false;
    return Boolean(el);
};
const names = (root) => all(root, `${'[data-fm-list]'} > [data-entry]`).map((el) => el.dataset.entry);
const chosen = (root) => all(root, '[data-fm-list] > [data-selected]').map((el) => el.dataset.entry);
const crumbs = (root) => all(root, 'nav li button').map((el) => el.textContent.trim());
const statuses = (root) => all(root, `${UPLOADS} li`).map((el) => el.dataset.status);
const dropFiles = (window, el, type, files) => {
    const event = new window.Event(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'dataTransfer', { value: { types: ['Files'], files, items: [], dropEffect: 'none' } });
    el.dispatchEvent(event);
};

export const CHECKS = {
    async 'the app keeps its own list: what is changed here is told, not written in it'(drive) {
        const items = tree();
        const told = [];
        const page = await drive.mount({ items, ...drive.on('rename', (detail) => told.push(detail)) });
        await drive.play(page.current(), [{ click: row('report') }, key('F2'), { on: FIELD('report'), type: 'final.pdf' }, { key: 'Enter', on: FIELD('report') }]);
        assert.equal(at(page.current(), `${row('report')} button[title]`).textContent, 'final.pdf');
        assert.deepEqual(items, tree());
        assert.deepEqual(told.map(({ name, path, items: [entry] }) => [name, path, entry.name]), [['final.pdf', [], 'report.pdf']]);
    },

    async 'the same list in a new array changes nothing; another content takes its place'(drive) {
        const page = await drive.mount({ items: tree() });
        await drive.play(page.current(), [{ click: row('report') }, key('F2'), { on: FIELD('report'), type: 'final.pdf' }, { key: 'Enter', on: FIELD('report') }]);
        await page.update({ items: tree() });
        assert.equal(at(page.current(), `${row('report')} button[title]`).textContent, 'final.pdf', 'a render of the app does not undo it');
        await page.update({ items: tree().slice(1) });
        assert.deepEqual(names(page.current()), ['pics', 'report', 'sunset']);
        assert.equal(at(page.current(), `${row('report')} button[title]`).textContent, 'report.pdf');
        assert.deepEqual(chosen(page.current()), ['report'], 'what is still there stays chosen');
    },

    async 'a list without the open folder goes back to what is there; what is gone is not chosen'(drive) {
        const page = await drive.mount({ items: tree() });
        await drive.play(page.current(), [{ dblclick: row('docs') }, { dblclick: row('work') }, { click: row('plan') }]);
        assert.deepEqual(crumbs(page.current()), ['Home', 'Documents', 'Work']);
        const next = tree();
        next[0].children = next[0].children.slice(1);
        await page.update({ items: next });
        assert.deepEqual(crumbs(page.current()), ['Home', 'Documents']);
        assert.deepEqual(names(page.current()), ['notes']);
        assert.equal(shown(at(page.current(), BAR)), false);
    },

    async 'a folder named waits, dimmed, for the list that holds it'(drive) {
        const told = [];
        const page = await drive.mount({ items: tree(), ...drive.on('newFolder', (detail) => told.push(detail)) });
        await drive.play(page.current(), [{ click: '[title="New folder"]' }, { on: FIELD('__new__'), type: 'Invoices' }, { key: 'Enter', on: FIELD('__new__') }]);
        assert.deepEqual(told, [{ path: [], name: 'Invoices' }]);
        assert.ok(at(page.current(), `${row('__new__')}[data-pending]`));
        await page.update({ items: [...tree(), { id: 'inv', name: 'Invoices', type: 'folder', children: [] }] });
        assert.deepEqual(names(page.current()), ['docs', 'inv', 'pics', 'report', 'sunset']);
    },

    async 'a prop that changes is followed; one that does not leaves what was chosen since'(drive) {
        const page = await drive.mount({ items: tree(), view: 'list', sort: 'name' });
        await drive.play(page.current(), [{ click: labelled('Grid view') }]);
        assert.equal(page.current().dataset.view, 'grid');
        await page.update({ sort: 'size', direction: 'desc' });
        assert.equal(page.current().dataset.view, 'grid', 'the view, chosen since');
        assert.deepEqual(names(page.current()).slice(2), ['sunset', 'report']);
        await page.update({ loading: true });
        assert.ok(shown(at(page.current(), '.animate-pulse')));
        await page.update({ loading: false, deletable: false, rootLabel: 'Team' });
        assert.equal(at(page.current(), labelled('Delete', BAR)), null);
        assert.deepEqual(crumbs(page.current()), ['Team']);
    },

    async 'a search of the app: its function is given the entry and the query'(drive) {
        const seen = new Set();
        const page = await drive.mount({
            items: tree().map((node) => ({ ...node, tags: node.id === 'sunset' ? ['holiday'] : [] })),
            searchMatcher: (entry, query, manager) => {
                seen.add(typeof manager.matches);
                return entry.tags.some((tag) => tag.includes(query));
            },
        });
        await drive.play(page.current(), [{ on: SEARCH, type: ' HoliDay ' }]);
        assert.deepEqual(names(page.current()), ['sunset']);
        assert.deepEqual([...seen], ['function']);
        await page.update({ searchMatcher: () => true });
        assert.equal(names(page.current()).length, 4, 'the function as it is now');
    },

    async 'a remote search is told once, after the last key, and not once gone'(drive) {
        const told = [];
        // Far above the time between two keys here: 0.2 s, and twice that on a busy machine.
        const searchDelay = 1200;
        const page = await drive.mount({ items: tree(), searchMode: 'remote', searchDelay, ...drive.on('search', (detail) => told.push(detail)) });
        await drive.play(page.current(), [{ on: SEARCH, type: 's' }, { on: SEARCH, type: 'su' }, { wait: searchDelay + 50 }]);
        assert.deepEqual(told, [{ query: 'su', scope: 'folder', path: [] }]);
        assert.equal(names(page.current()).length, 4, 'the app answers with items');
        await drive.play(page.current(), [{ on: SEARCH, type: 'sun' }]);
        await page.unmount();
        await drive.wait(searchDelay + 50);
        assert.equal(told.length, 1);
    },

    async 'upload: two at a time, with their folder, their id and what is sent'(drive, window) {
        const calls = [];
        const ids = [];
        const page = await drive.mount({
            items: tree(),
            upload: (file, options) => (calls.push([file.name, options.path, options.id]), drive.server.send(file, options)),
            ...drive.on('upload', ({ uploads }) => ids.push(...uploads.map(({ id }) => id))),
        });
        await drive.play(page.current(), [{ dblclick: row('docs') }, { pick: ['photo.png', 'report.pdf', 'notes.txt'] }], { tell: tellServer(drive.server) });
        assert.deepEqual(calls, [['photo.png', ['docs'], ids[0]], ['report.pdf', ['docs'], ids[1]]]);
        assert.deepEqual(statuses(page.current()), ['waiting', 'waiting', 'waiting']);
        await drive.play(page.current(), [{ sent: 1, progress: 30 }, { sent: 2, uploaded: true }], { tell: tellServer(drive.server) });
        assert.deepEqual(calls[2], ['notes.txt', ['docs'], ids[2]], 'the third in the place of the one sent');
        assert.deepEqual(statuses(page.current()), ['sending', 'done', 'waiting']);
        assert.equal(calls.length, 3);
        void window;
    },

    async 'upload: a file cancelled is aborted, the next one goes; tried again, it is sent anew'(drive) {
        const signals = [];
        const page = await drive.mount({ items: tree(), upload: (file, options) => (signals.push([file.name, options.id, options.signal]), drive.server.send(file, options)) });
        const tell = tellServer(drive.server);
        await drive.play(page.current(), [{ pick: ['photo.png', 'report.pdf', 'notes.txt'] }, { click: `${UPLOADS} li:nth-of-type(1) button:nth-of-type(1)` }], { tell });
        assert.deepEqual(signals.map(([name, , signal]) => [name, signal.aborted]), [['photo.png', true], ['report.pdf', false], ['notes.txt', false]]);
        assert.equal(statuses(page.current())[0], 'cancelled');
        await drive.play(page.current(), [{ sent: 2, failed: 'Too heavy' }], { tell });
        assert.match(at(page.current(), `${UPLOADS} li:nth-of-type(2)`).textContent, /Too heavy/);
        await drive.play(page.current(), [{ click: `${UPLOADS} li:nth-of-type(2) button:nth-of-type(2)` }], { tell });
        assert.deepEqual(signals[3].slice(0, 2), signals[1].slice(0, 2), 'the same file and id');
        assert.notEqual(signals[3][2], signals[1][2]);
        await drive.play(page.current(), [{ sent: 4, uploaded: true }], { tell });
        assert.deepEqual(statuses(page.current()), ['cancelled', 'done', 'waiting']);
    },

    async 'upload: what is on its way is aborted once gone, and nothing is told after'(drive) {
        const told = [];
        const signals = [];
        const page = await drive.mount({
            items: tree(),
            upload: (file, options) => (signals.push(options.signal), drive.server.send(file, options)),
            ...Object.assign({}, ...['uploadCancel', 'uploadRetry', 'select', 'navigate'].map((name) => drive.on(name, () => told.push(name)))),
        });
        await drive.play(page.current(), [{ pick: ['photo.png', 'report.pdf', 'notes.txt'] }], {});
        await page.unmount();
        assert.deepEqual(signals.map((signal) => signal.aborted), [true, true]);
        drive.server.answer({ upload: 1, done: {} });
        await drive.wait(20);
        assert.equal(signals.length, 2, 'the third is not sent');
        assert.deepEqual(told, []);
    },

    async 'without upload, the window tells of the files, each by its id'(drive, window) {
        const ids = [];
        const page = await drive.mount({ items: tree(), ...drive.on('upload', ({ uploads }) => ids.push(...uploads.map(({ id }) => id))) });
        const tell = tellWindow(window, ids);
        await drive.play(page.current(), [{ pick: ['photo.png'] }, { sent: 1, progress: 50 }], { tell });
        assert.deepEqual(statuses(page.current()), ['sending']);
        tellWindow(window, ['someone-else'])({ sent: 1, uploaded: true });
        await drive.wait(20);
        assert.deepEqual(statuses(page.current()), ['sending'], 'not one of its own');
        await page.unmount();
        tell({ sent: 1, uploaded: true });
        await drive.wait(20);
    },

    async 'files dropped on a row or on a folder of the panel are uploaded, and the overlay goes'(drive, window) {
        for (const spot of [row('docs'), branch(1)]) {
            const told = [];
            const page = await drive.mount({ items: tree(), sidebar: true, ...drive.on('upload', ({ files }) => told.push(...files.map((file) => file.name))) });
            const el = at(page.current(), spot);
            await drive.play(page.current(), [{ dragenter: LIST }]);
            assert.equal(page.current().dataset.dropping, 'true');
            dropFiles(window, el, 'drop', [makeFile(window, 'photo.png')]);
            await drive.wait(20);
            assert.deepEqual(told, ['photo.png'], spot);
            assert.equal(page.current().dataset.dropping, undefined);
            await page.unmount();
        }
    },

    async 'nothing to upload: files held over open nothing, files dropped are not taken'(drive) {
        const told = [];
        const page = await drive.mount({ items: tree(), uploadable: false, ...drive.on('upload', () => told.push('upload')) });
        await drive.play(page.current(), [{ dragenter: LIST }]);
        assert.equal(page.current().dataset.dropping, undefined);
        const drags = await drive.play(page.current(), [{ drop: ['photo.png'], on: LIST }]);
        assert.deepEqual(told, []);
        assert.notEqual(drags[0], 'drop left', 'the page does not leave for the file either');
    },

    async 'the box that ticks everything is half ticked when some are'(drive) {
        const page = await drive.mount({ items: tree() });
        const box = () => at(page.current(), labelled('Select all'));
        assert.equal(box().indeterminate, false);
        await drive.play(page.current(), [{ click: row('report') }]);
        assert.deepEqual([box().indeterminate, box().checked], [true, false]);
        await drive.play(page.current(), [key('a', { ctrl: true })]);
        assert.deepEqual([box().indeterminate, box().checked], [false, true]);
    },

    async 'the viewer shut with its button gives the focus back to the list'(drive, window) {
        const page = await drive.mount({ items: tree() });
        await drive.play(page.current(), [{ dblclick: row('sunset') }]);
        assert.equal(window.document.activeElement, at(page.current(), LOOK));
        await drive.play(page.current(), [{ click: labelled('Close preview', LOOK) }]);
        assert.equal(window.document.activeElement, at(page.current(), LIST));
        assert.ok(at(page.current(), `${row('sunset')}[data-focused]`));
    },

    async 'the wheel with Control makes the picture larger, and the page stays as it is'(drive, window) {
        const page = await drive.mount({ items: tree() });
        await drive.play(page.current(), [{ dblclick: row('sunset') }]);
        const turn = async (init) => {
            const event = new window.WheelEvent('wheel', { bubbles: true, cancelable: true, ...init });
            Object.defineProperty(event, 'ctrlKey', { value: !!init.ctrlKey });
            at(page.current(), `${LOOK} img[draggable]`).dispatchEvent(event);
            await drive.wait(20);
            return event.defaultPrevented;
        };
        assert.equal(await turn({ deltaY: -10 }), false);
        assert.equal(await turn({ deltaY: -10, ctrlKey: true }), true);
        assert.match(at(page.current(), `${LOOK} img[draggable]`).style.transform, /scale\(1\.25\)/);
    },

    async 'a menu opened on one that still folds is placed by its real size'(drive) {
        const page = await drive.mount({ items: tree() });
        const open = { contextmenu: row('report'), x: 100, y: 330 };
        await drive.play(page.current(), [{ size: '[data-nk-file-manager]', width: 600, height: 400 }, { size: MENU, width: 200, height: 40 }]);
        at(page.current(), MENU).style.scale = '1 0.2';
        await drive.play(page.current(), [open]);
        assert.equal(at(page.current(), MENU).style.top, '130px', '200px high: over the pointer');
        at(page.current(), MENU).style.scale = '';
        await drive.play(page.current(), [open]);
        assert.equal(at(page.current(), MENU).style.top, '330px', '40px high: under it');
    },

    async 'choosing by touch, Move shows its folders'(drive) {
        const told = [];
        const page = await drive.mount({ items: tree(), ...drive.on('move', ({ items, target }) => told.push([items.map(({ id }) => id), target.id])) });
        await drive.play(page.current(), [...hold(row('report')), { click: labelled('Move', TOUCH) }]);
        assert.ok(shown(at(page.current(), PICKER)));
        // The stylesheet hides the bar when narrow, whatever its style says: they are not in it.
        assert.equal(at(page.current(), `${BAR} ${PICKER}`), null);
        assert.equal(shown(at(page.current(), BAR)), false);
        await drive.play(page.current(), [{ click: labelled('Clear selection', TOUCH) }]);
        assert.equal(shown(at(page.current(), PICKER)), false, 'a click elsewhere shuts them');
        await drive.play(page.current(), [...hold(row('report')), { click: labelled('Move', TOUCH) }, { click: `${PICKER} li:nth-of-type(2) button` }]);
        assert.deepEqual(told, [[['report'], 'docs']]);
        assert.equal(shown(at(page.current(), PICKER)), false);
    },

    async 'a new folder asked for with the + button has its name in focus'(drive, window) {
        const page = await drive.mount({ items: tree() });
        await drive.play(page.current(), [{ click: `${FAB} > button` }, { click: `${FAB} [role=menuitem]` }]);
        assert.equal(window.document.activeElement, at(page.current(), FIELD('__new__')));
    },

    async 'a finger still on a file when it goes chooses nothing'(drive) {
        const told = [];
        const page = await drive.mount({ items: tree(), ...drive.on('select', () => told.push('select')) });
        await drive.play(page.current(), [{ press: row('report'), pointer: 'touch' }]);
        await page.unmount();
        await drive.wait(560);
        assert.deepEqual(told, []);
    },

    async 'files are starred in the grid too'(drive) {
        const told = [];
        const page = await drive.mount({ items: tree(), view: 'grid', starrable: true, ...drive.on('star', ({ item, starred }) => told.push([item.id, starred])) });
        await drive.play(page.current(), [{ click: `${card('sunset')} [aria-pressed]` }, { click: `${card('docs')} [aria-pressed]` }]);
        assert.deepEqual(told, [['sunset', true], ['docs', true]]);
        assert.equal(at(page.current(), `${card('sunset')} [aria-pressed]`).getAttribute('aria-pressed'), 'true');
        await page.update({ starrable: false });
        assert.equal(at(page.current(), `${card('sunset')} [aria-pressed]`), null);
    },

    async 'how many are chosen is said'(drive) {
        const page = await drive.mount({ items: tree() });
        await drive.play(page.current(), [key('a', { ctrl: true })]);
        assert.equal(at(page.current(), ':scope > [aria-live=polite].sr-only').textContent, '4 items selected');
    },

    async 'its words follow the language'(drive) {
        const page = await drive.mount({ items: [...tree(), { id: 'old', name: 'old.zip', size: 1 }] }, { wrapper: drive.inFrench });
        await drive.play(page.current(), [key('a', { ctrl: true })]);
        const root = page.current();
        assert.match(at(root, ':scope > [aria-live=polite].sr-only').textContent, /^5 /);
        assert.equal(at(root, `${row('docs')} span[title], ${row('docs')} > span:nth-of-type(3)`)?.textContent.includes('Folder'), false);
        assert.ok(!/Open|Rename|Delete|Folder|files|Drop/.test(root.textContent), root.textContent.replace(/\s+/g, ' ').slice(0, 900));
    },

    async 'the app’s own buttons, its word for nothing, its shortcuts’ icons'(drive) {
        const page = await drive.mount({
            items: [],
            sidebar: true,
            shortcuts: [{ id: 'home', label: 'Mine' }, { id: 'shared', label: 'Shared', icon: { tag: 'i', props: { 'data-mine': '' } } }],
            slots: { actions: { tag: 'button', props: { type: 'button', id: 'own' }, text: 'Sync' }, empty: { tag: 'p', props: { id: 'none' }, text: 'Nothing here' } },
        });
        const root = page.current();
        assert.equal(at(root, '#own').nextElementSibling, at(root, '[data-fm-toolbar-add]'), 'before New folder');
        assert.ok(shown(at(root, '#none')));
        assert.equal(root.textContent.includes('This folder is empty'), false);
        const icon = at(root, '[data-fm-sidebar] > button:nth-of-type(2) > [data-mine]');
        assert.ok(icon);
        assert.equal(icon.getAttribute('data-slot'), 'icon');
        assert.ok(at(root, '[data-fm-sidebar] > button:nth-of-type(1) > svg[data-slot=icon]'));
    },

    async 'two on a page share no id'(drive) {
        const [one, two] = await drive.two({ items: tree() });
        const ids = (root) => all(root, 'symbol').map((el) => el.id);
        assert.equal(new Set([...ids(one), ...ids(two)]).size, ids(one).length + ids(two).length);
        const use = at(two, `${row('docs')} use`).getAttribute('href').slice(1);
        assert.ok(ids(two).includes(use));
    },

    async 'an address that runs a script is never drawn'(drive) {
        const page = await drive.mount({ items: [{ id: 'bad', name: 'x.png', url: 'java\tscript:alert(1)', thumbnail: 'javascript:alert(2)' }, { id: 'worse', name: '<img src=x onerror=alert(1)>.pdf', url: 'javascript:alert(3)' }] });
        await drive.play(page.current(), [{ dblclick: row('bad') }, { click: `${LOOK} [role=list] > button:nth-of-type(1)` }]);
        assert.equal(page.host.innerHTML.includes('script:'), false);
        assert.equal(all(page.current(), 'img[onerror]').length, 0);
    },
};
