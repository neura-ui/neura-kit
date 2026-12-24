import assert from 'node:assert/strict';
import { leaving } from './dropzones.mjs';
import { makeFile, rowsLaidOut } from './file-gestures.mjs';

/**
 * What the dropzone does for an app, the same in React and Vue (packages/{react,vue}/test/
 * dropzone.test.mjs give `drive`): the value held or not, the app's `upload`, what stops when
 * it goes. What it draws and how it runs is the states' (tests/fixtures/dropzone-states.json).
 */

const rows = (root) => [...root.querySelectorAll('[data-uuid]')];
const names = (root) => rows(root).map((row) => row.querySelector('p').textContent);
const statuses = (root) => rows(root).map((row) => row.dataset.status);
const posted = (root) => [...root.querySelectorAll('input[type=hidden]')].map((input) => [input.name, input.value]);
const refusals = (root) => [...root.querySelectorAll('[data-slot=dropzone-rejections] li')].map((row) => row.textContent);
const REST = { finish: 'all' };
const ANY = { accept: '*', multiple: true };

export const CHECKS = {
    async 'the files it starts with are shown as sent, and posted'(drive) {
        const a = { uuid: 'a', filename: 'plan.pdf', size: 2048, mime: 'application/pdf' };
        const b = { path: 'uploads/face.png', size: 900, mime: 'image/png', url: '/face.png' };
        const zone = await drive.mount({ ...ANY, name: 'docs', previewMode: 'list', defaultValue: [a, b, 'id-3'], upload: drive.server.send });
        assert.deepEqual(names(zone.current()), ['plan.pdf', 'face.png', 'id-3']);
        assert.deepEqual(statuses(zone.current()), ['success', 'success', 'success']);
        assert.equal(zone.current().querySelector('img').getAttribute('src'), '/face.png');
        assert.deepEqual(posted(zone.current()), [['docs[]', JSON.stringify(a)], ['docs[]', JSON.stringify(b)], ['docs[]', 'id-3']]);
        assert.deepEqual(drive.server.log(), [], 'nothing is sent again');
    },
    async 'the form posts what is there: a file tried again, not one removed'(drive) {
        const zone = await drive.mount({ ...ANY, name: 'docs', previewMode: 'list', upload: drive.server.send });
        const button = '[data-uuid]:nth-of-type(1) button';
        await drive.play(zone.current(), [{ pick: ['notes.txt'] }, REST, { upload: 1, fail: [422, 'No.'] }, { click: button }, { upload: 2, done: 'id-1' }]);
        assert.deepEqual(posted(zone.current()), [['docs[]', 'id-1']]);
        await drive.play(zone.current(), [{ click: button }, REST]);
        assert.deepEqual(names(zone.current()), []);
        assert.deepEqual(posted(zone.current()), []);
    },
    async 'a picture of an unsafe address is not drawn'(drive) {
        const zone = await drive.mount({ ...ANY, defaultValue: [{ filename: 'a.png', url: 'javascript:alert(1)' }] });
        assert.equal(zone.current().querySelector('[data-uuid] img'), null);
    },
    async 'the value held by the app: what it drops goes, what it adds comes'(drive) {
        const a = { uuid: 'a', filename: 'a.pdf', size: 10 };
        const b = { uuid: 'b', filename: 'b.pdf', size: 20 };
        const heard = [];
        const zone = await drive.mount({ ...ANY, ...drive.model([a, b], (value) => heard.push(value)) });
        assert.deepEqual(names(zone.current()), ['a.pdf', 'b.pdf']);
        const kept = rows(zone.current())[1];
        await zone.update(drive.model([b]));
        assert.deepEqual(names(zone.current()), ['b.pdf']);
        assert.equal(rows(zone.current())[0], kept, 'the row kept is the same element');
        await zone.update(drive.model([{ ...b }, { filename: 'c.pdf' }]));
        assert.deepEqual(names(zone.current()), ['b.pdf', 'c.pdf']);
        await zone.update(drive.model([]));
        assert.deepEqual(names(zone.current()), []);
        assert.deepEqual(heard, [], 'its own changes are not told back');
    },
    async 'files on their way stay when the app changes the value'(drive) {
        const zone = await drive.mount({ ...ANY, ...drive.model([{ filename: 'a.pdf' }]), upload: drive.server.send });
        await drive.play(zone.current(), [{ pick: ['notes.txt'] }]);
        await zone.update(drive.model([]));
        assert.deepEqual(names(zone.current()), ['notes.txt']);
    },
    async 'files sent one after the other, the value given back late'(drive) {
        const values = [];
        const zone = await drive.mount({ ...ANY, ...drive.model([], (value) => values.push(value)), upload: drive.server.send });
        await drive.play(zone.current(), [{ pick: ['notes.txt', 'photo.png'] }, { upload: 1, done: { filename: 'notes.txt' } }, { upload: 2, done: { filename: 'photo.png' } }]);
        assert.deepEqual(values.map((value) => value.length), [1, 2]);
        const second = rows(zone.current())[1];
        // The app made a copy of the first value, which reaches the component after the second was sent.
        await zone.update(drive.model(values[0].map((file) => ({ ...file }))));
        assert.deepEqual(names(zone.current()), ['notes.txt', 'photo.png']);
        await zone.update(drive.model(values[1].map((file) => ({ ...file }))));
        assert.equal(rows(zone.current())[1], second);
    },
    async 'without upload: the files themselves, and none posted'(drive, window) {
        const values = [];
        const zone = await drive.mount({ accept: '*', name: 'doc', ...drive.model(null, (value) => values.push(value)) });
        await drive.play(zone.current(), [{ pick: ['notes.txt'] }]);
        assert.ok(values[0] instanceof window.File);
        assert.equal(values[0].name, 'notes.txt');
        assert.deepEqual(posted(zone.current()), []);
        await zone.update(drive.model(makeFile(window, 'report.pdf')));
        assert.deepEqual(names(zone.current()), ['report.pdf']);
        await zone.update(drive.model(null));
        assert.deepEqual(names(zone.current()), []);
    },
    async 'what upload resolves with: nothing, an id, a frozen object'(drive) {
        const values = [];
        const answers = [undefined, 'id-7', Object.freeze({ path: 'x', meta: Object.freeze({ a: 1 }) })];
        const zone = await drive.mount({ ...ANY, name: 'docs', concurrency: 1, ...drive.model(undefined, (value) => values.push(value)), upload: async () => answers.shift() });
        await drive.play(zone.current(), [{ pick: ['notes.txt', 'photo.png', 'report.pdf'] }, { wait: 60 }]);
        assert.deepEqual(values.at(-1), [{ success: true }, 'id-7', { path: 'x', meta: { a: 1 } }]);
        assert.deepEqual(posted(zone.current()).map(([, value]) => value), ['{"success":true}', 'id-7', '{"path":"x","meta":{"a":1}}']);
    },
    async 'a failure of the app: tried again, or not when it says so'(drive) {
        let asked = 0;
        const failures = [];
        const zone = await drive.mount({
            ...ANY,
            ...drive.on('uploadError', ({ error }) => failures.push(error.message)),
            upload: () => {
                asked++;
                throw Object.assign(new Error('Not today.'), { retryable: false });
            },
        });
        await drive.play(zone.current(), [{ pick: ['notes.txt'] }]);
        assert.equal(asked, 1);
        assert.deepEqual([statuses(zone.current()), failures], [['error'], ['Not today.']]);
        await zone.update({ upload: () => (asked++, Promise.reject(new Error(''))) });
        await drive.play(zone.current(), [{ click: '[data-uuid] button' }, { wait: 1000 }]);
        assert.equal(asked, 4, 'three tries more');
        assert.match(zone.current().querySelector('[data-uuid]').textContent, /Upload failed/);
    },
    async 'its progress is held between 0 and 100, and of the try under way'(drive) {
        const tries = [];
        const zone = await drive.mount({ ...ANY, upload: (file, options) => new Promise((resolve, reject) => tries.push({ ...options, reject })) });
        const bar = () => zone.current().querySelector('[role=progressbar]').getAttribute('aria-valuenow');
        await drive.play(zone.current(), [{ pick: ['notes.txt'] }]);
        for (const [given, shown] of [[250, '100'], [-4, '0'], [NaN, '0'], [33.4, '33']]) {
            tries[0].onProgress(given);
            await drive.wait(20);
            assert.equal(bar(), shown);
        }
        tries[0].reject(new Error('Down'));
        await drive.wait(340);
        assert.equal(tries.length, 2);
        tries[0].onProgress(80);
        await drive.wait(20);
        assert.equal(bar(), '0', 'the first try says nothing more');
    },
    async 'a file cancelled or removed: its signal aborted, at once'(drive) {
        const signals = [];
        const zone = await drive.mount({ ...ANY, upload: (file, { signal }) => (signals.push(signal), new Promise(() => {})) });
        await drive.play(zone.current(), [{ pick: ['notes.txt', 'photo.png'] }, REST, { click: '[data-uuid]:nth-of-type(1) button' }]);
        assert.deepEqual(signals.map((signal) => signal.aborted), [true, false]);
        assert.deepEqual(statuses(zone.current()), ['error', 'uploading'], 'though the app never answers');
        await drive.play(zone.current(), [{ focus: '[data-uuid]:nth-of-type(2) button' }, { key: 'Delete', on: 'focused' }, REST]);
        assert.deepEqual(signals.map((signal) => signal.aborted), [true, true]);
    },
    async 'it goes: uploads aborted, URLs given back, nothing told'(drive) {
        const heard = [];
        const tell = (name) => drive.on(name, () => heard.push(name));
        const zone = await drive.mount({ accept: 'image/*', multiple: true, upload: drive.server.send, ...drive.model(undefined, () => heard.push('value')), ...tell('uploadError'), ...tell('removed'), ...tell('cleared') });
        await drive.play(zone.current(), [{ pick: ['photo.png', 'view.jpg', 'icon.svg'] }]);
        await zone.unmount();
        await drive.wait(60);
        assert.deepEqual(drive.server.log(), ['photo.png aborted', 'view.jpg aborted'], 'the third was never asked for');
        assert.deepEqual([...drive.revoked].sort(), ['blob:icon.svg', 'blob:photo.png', 'blob:view.jpg']);
        assert.deepEqual(heard, []);
    },
    async 'files that wait are sent once autoUpload is on'(drive) {
        const zone = await drive.mount({ ...ANY, autoUpload: false, upload: drive.server.send });
        await drive.play(zone.current(), [{ pick: ['notes.txt'] }]);
        assert.deepEqual([statuses(zone.current()), drive.server.log()], [['idle'], []]);
        await zone.update({ autoUpload: true });
        assert.deepEqual([statuses(zone.current()), drive.server.log()], [['uploading'], ['notes.txt asked']]);
    },
    async 'its rules follow the props'(drive) {
        const zone = await drive.mount({ accept: 'image/*', multiple: true });
        await drive.play(zone.current(), [{ pick: ['notes.txt'] }]);
        assert.deepEqual(refusals(zone.current()), ['Invalid file type: notes.txt']);
        await zone.update({ accept: '.txt', maxFiles: 1 });
        await drive.play(zone.current(), [{ pick: ['notes.txt', 'photo.png'] }]);
        assert.deepEqual(names(zone.current()), ['notes.txt']);
        assert.deepEqual(refusals(zone.current()), ['Maximum of 1 files reached']);
        await zone.update({ disabled: true });
        assert.equal(zone.current().querySelector('label').dataset.state, 'disabled');
        assert.equal(zone.current().querySelector('[data-uuid] button'), null);
    },
    async 'the size limit is said as given'(drive) {
        const zone = await drive.mount({ maxSize: 0.3, accept: '*' });
        await drive.play(zone.current(), [{ pick: ['view.jpg'] }]);
        assert.deepEqual(refusals(zone.current()), ['File view.jpg exceeds maximum size of 0.3MB']);
    },
    async 'a row comes in at its height, then lets it go'(drive, window) {
        const undo = rowsLaidOut(window, 82);
        const zone = await drive.mount(ANY);
        await drive.play(zone.current(), [{ pick: ['photo.png'] }]);
        assert.equal(rows(zone.current())[0].classList.contains('is-entering'), true);
        await drive.play(zone.current(), [REST]);
        assert.deepEqual(drive.motion.record().map((entry) => [entry.keyframes.at(-1).height, entry.state]), [['82px', 'idle']]);
        assert.equal(rows(zone.current())[0].classList.contains('is-entering'), false);
        assert.equal(rows(zone.current())[0].getAttribute('style') ?? '', '');
        undo();
    },
    async 'a row removed with a click folds away once, the focus on the next'(drive, window) {
        const gone = [];
        const zone = await drive.mount({ ...ANY, previewMode: 'list', ...drive.on('removed', ({ name }) => gone.push(name)) });
        await drive.play(zone.current(), [{ pick: ['notes.txt', 'report.pdf'] }, REST]);
        const first = '[data-uuid]:nth-of-type(1) button';
        await drive.play(zone.current(), [{ focus: first }, { click: first }, { click: first }]);
        assert.equal(rows(zone.current()).length, 2, 'on its way out');
        assert.equal(drive.motion.record().filter(leaving).length, 1);
        await drive.play(zone.current(), [REST]);
        assert.deepEqual([names(zone.current()), gone], [['report.pdf'], ['notes.txt']]);
        assert.equal(window.document.activeElement.getAttribute('aria-label'), 'Remove file — report.pdf');
    },
    async 'less motion asked for: the rows fade'(drive, window) {
        const real = window.matchMedia;
        window.matchMedia = (query) => ({ matches: /reduce/.test(query), media: query, addEventListener() {}, removeEventListener() {} });
        try {
            const zone = await drive.mount(ANY);
            await drive.play(zone.current(), [{ dragenter: 'label' }]);
            assert.equal(zone.current().querySelector('rect').getAttribute('stroke-dashoffset') ?? '0', '0', 'the edge is still');
            await drive.play(zone.current(), [{ drop: ['notes.txt'] }, REST, { click: '[data-uuid] button' }, REST]);
            assert.deepEqual(drive.motion.record().map((entry) => [entry.keyframes, entry.options.duration]), [[[{ opacity: 0 }, { opacity: 1 }], 120], [[{ opacity: 1 }, { opacity: 0 }], 120]]);
            assert.equal(rows(zone.current()).length, 0);
        } finally {
            window.matchMedia = real;
        }
    },
    async 'a refusal in a toast, under a ToastProvider, and none without'(drive, window) {
        const props = { notify: true };
        const zone = await drive.mount(props, { wrapper: drive.withToasts });
        await drive.play(zone.current(), [{ pick: ['notes.txt'] }]);
        assert.match(window.document.body.querySelector('[data-toast]').textContent, /Invalid file type: notes\.txt/);
        const alone = await drive.mount(props);
        await drive.play(alone.current(), [{ pick: ['notes.txt'] }]);
        assert.deepEqual(refusals(alone.current()), ['Invalid file type: notes.txt']);
    },
    async 'in French'(drive) {
        const zone = await drive.mount({ ...ANY, previewMode: 'list', maxFiles: 2, upload: drive.server.send }, { wrapper: drive.inFrench });
        await drive.play(zone.current(), [{ pick: ['notes.txt', 'empty.png'] }]);
        assert.deepEqual(refusals(zone.current()), ['Ce fichier est vide']);
        assert.match(zone.current().querySelector('label').textContent, /Glisser-déposer|Glissez/);
        assert.match(rows(zone.current())[0].textContent, /Téléversement/);
    },
    async "the app's icon, attributes and handlers"(drive) {
        const heard = [];
        const zone = await drive.mount({ id: 'drop', class: 'max-w-md', icon: { tag: 'i', props: { id: 'mine' } }, onDrop: () => heard.push('drop'), onPaste: () => heard.push('paste') });
        const root = zone.current();
        assert.deepEqual([root.id, root.getAttribute('class')], ['drop', 'w-full max-w-md']);
        assert.match(root.querySelector('#mine').getAttribute('class'), /nk-dz-glyph/);
        assert.equal(root.querySelector('#mine').getAttribute('data-slot'), 'icon');
        await drive.play(root, [{ drop: ['photo.png'] }, { pasteFiles: ['view.jpg'] }]);
        assert.deepEqual(heard, ['drop', 'paste']);
        assert.deepEqual(names(root), ['view.jpg']);
    },
};
