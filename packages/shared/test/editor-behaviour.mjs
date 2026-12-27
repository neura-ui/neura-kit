import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ignore, quietly } from './dom.mjs';

/**
 * What the editor does beside its Blade states, the same for React and Vue: nothing dangerous
 * gets in, by any way; the app's value, its functions and its callbacks; what no state holds of
 * its counts, its zoom and its ruler (Blade's are in editor-states.test.ts); and the end of it all. `drive` mounts
 * the editor with its props (an app holding them; `mountTwo`, two of them in one app), updates them, plays steps on it, gives its
 * handle and unmounts it. The clock is held (editorPage()).
 */

const body = (root) => [...root.querySelectorAll('.nk-pages [data-nk-content]')].map((el) => el.innerHTML.replace(/ data-nk-id="[^"]*"/g, '')).join('');
const byText = (root, selector, text) => [...root.querySelectorAll(selector)].find((el) => el.textContent.trim().startsWith(text));
const shown = (el) => {
    for (let one = el; one; one = one.parentElement) if (one.style.display === 'none') return false;
    return true;
};
const plain = (value) => JSON.parse(JSON.stringify(value));
const picture = (window, name = 'cat.png') => new window.File(['x'], name, { type: 'image/png' });

/* ------------------------------------------------------------------ nothing dangerous */

// happy-dom loads the iframe of a document no one shows, where the HTML is read to be cleaned; a browser does not.
ignore(/Failed to load iframe page/);

const BAD = '<p onclick="window.pwned=1">Text <a href="javascript:window.pwned=1">bad</a> <a href="java\tscript:window.pwned=1">tab</a> <img src="x" onerror="window.pwned=1"> <img src="javascript:window.pwned=1"><script>window.pwned=1</script><iframe></iframe></p><svg onload="window.pwned=1"></svg>';
/** What a header holds besides: what Alpine and Livewire run on a page that has them, and an address SVG writes later. */
const BAD_REGION = `${BAD}<i x-data x-init="window.pwned=1" @click="window.pwned=1" :title="window.pwned=1" wire:init="wipe">i</i><svg><a><animate attributeName="href" values="javascript:window.pwned=1"></animate><text>svg</text></a></svg>`;
const BAD_JSON = {
    type: 'doc',
    content: [
        {
            type: 'paragraph',
            content: [
                { type: 'text', text: 'Text' },
                { type: 'text', text: 'bad', marks: [{ type: 'link', attrs: { href: 'javascript:window.pwned=1' } }] },
                { type: 'text', text: 'tab', marks: [{ type: 'link', attrs: { href: 'java\tscript:window.pwned=1' } }] },
            ],
        },
        { type: 'image', attrs: { src: 'javascript:window.pwned=1', alt: '' } },
    ],
};

/** The page holds the text, and nothing that runs. */
function clean(window, root, where, text = 'Text') {
    assert.ok(root.querySelector('.nk-pages').textContent.includes(text), `${where}: the text is there`);
    for (const el of root.querySelectorAll('*')) {
        assert.ok(!['SCRIPT', 'IFRAME', 'OBJECT', 'EMBED', 'STYLE', 'ANIMATE'].includes(el.tagName.toUpperCase()), `${where}: <${el.tagName}>`);
        for (const { name, value } of el.attributes) {
            assert.ok(!/^(on|x-|wire:|@|:)/.test(name), `${where}: ${name}`);
            if (['href', 'src', 'data-original', 'xlink:href'].includes(name)) assert.ok(!/script:/i.test(value.replace(/\s/g, '')), `${where}: ${name}="${value}"`);
        }
    }
    assert.equal(window.pwned, undefined, `${where}: nothing ran`);
}

/** A script, an onerror and a javascript: link do not survive, whichever way they come. */
async function nothingDangerous(drive, window) {
    const sent = [];
    const onChange = (value) => sent.push(value);
    const saneChange = (where) => {
        for (const value of sent.splice(0)) assert.doesNotMatch(JSON.stringify(value).replace(/\\t/g, ''), /onerror|onclick|<script|script:/i, `${where}: what the app gets`);
    };

    let editor = await drive.mount({ defaultValue: BAD, onChange, debounce: 5 });
    clean(window, editor.current(), 'the first value');
    await drive.play(editor.current(), [{ caret: 'Text' }, { type: 's' }]);
    saneChange('the first value, typed in');
    await editor.unmount();

    editor = await drive.mount({ value: '<p>One.</p>', onChange, debounce: 5, name: 'story' });
    await editor.update({ value: BAD, onChange, debounce: 5, name: 'story' });
    clean(window, editor.current(), "the app's new value");
    const field = () => editor.current().querySelector('input[name=story]').value;
    // Clean a moment after, as the document is written back (`debounce`).
    for (let i = 0; i < 50 && /onerror/.test(field()); i++) await drive.pause(10);
    assert.doesNotMatch(field(), /onerror|script:/i, "the form's field");
    await editor.unmount();

    editor = await drive.mount({ mode: 'json', defaultValue: BAD_JSON, onChange, debounce: 5 });
    clean(window, editor.current(), 'a JSON document');
    await editor.unmount();

    editor = await drive.mount({ mode: 'json', defaultValue: JSON.stringify(BAD_JSON), onChange, debounce: 5 });
    clean(window, editor.current(), 'the JSON text of a document');
    await editor.unmount();

    editor = await drive.mount({ defaultValue: '<p>One.</p>', onChange, debounce: 5 });
    const ask = (name, ...args) => drive.act(() => editor.handle()[name](...args));
    await drive.play(editor.current(), [{ caret: 'One.' }]);
    await ask('insertHTML', BAD);
    clean(window, editor.current(), 'insertHTML');
    await ask('undo');
    await ask('redo');
    clean(window, editor.current(), 'undone and redone');
    await ask('setValue', BAD);
    clean(window, editor.current(), 'setValue');
    await ask('setValue', '<p>One.</p>');
    await drive.play(editor.current(), [{ caret: 'One.' }, { paste: BAD }]);
    clean(window, editor.current(), 'a paste');
    await drive.play(editor.current(), [{ caret: 'One.' }, { drop: BAD_REGION }]);
    clean(window, editor.current(), 'a drop');
    assert.match(editor.current().querySelector('.nk-pages').textContent, /bad/, 'a drop: its text is in');
    await drive.play(editor.current(), [{ caret: 'One.' }, { drop: null, text: 'plain' }, { drop: '<b>One.</b>', inside: true }]);
    assert.match(editor.current().querySelector('.nk-pages').textContent, /plain/, 'a text dropped');
    await drive.play(editor.current(), [{ select: 'One.' }]);
    await ask('toggleMark', 'link', 'javascript:window.pwned=1');
    clean(window, editor.current(), 'toggleMark', 'One.');
    for (const address of ['javascript:window.pwned=1', 'java\tscript:window.pwned=1', ' JavaScript:window.pwned=1', 'vbscript:x']) {
        await drive.play(editor.current(), [{ select: 'One.' }, { key: 'k', ctrl: true }, { fill: 'input[type=url]', value: address }, { key: 'Enter', on: 'input[type=url]' }]);
        clean(window, editor.current(), `the link dialog, ${address}`, 'One.');
    }
    saneChange('the commands');
    await editor.unmount();

    for (const read of [BAD, { html: BAD, title: 'Read' }, BAD_JSON, { json: BAD_JSON }]) {
        editor = await drive.mount({ defaultValue: '<p>One.</p>', onChange, debounce: 5, importDocument: async () => read });
        await drive.act(() => editor.handle().openDocument(picture(window, 'story.docx')));
        await drive.pause(20);
        clean(window, editor.current(), 'an imported document');
        saneChange('an imported document');
        await editor.unmount();
    }

    editor = await drive.mount({ defaultValue: '<p>Text</p>', header: BAD_REGION, footer: BAD_REGION, differentFirstPage: true, firstHeader: BAD_REGION, firstFooter: BAD_REGION });
    clean(window, editor.current(), 'the header and the footer');
    await editor.unmount();

    const told = [];
    editor = await drive.mount({ defaultValue: '<p>Text</p>', header: 'Head', onHeaderFooterChange: (regions) => told.push(regions) });
    await drive.play(editor.current(), [{ dblclick: '.nk-page-header' }, { drop: BAD_REGION }]);
    clean(window, editor.current(), 'a drop in the header');
    assert.match(editor.current().querySelector('.nk-page-header').textContent, /bad/, 'a drop in the header: its text is in');
    await drive.play(editor.current(), [{ key: 'Escape' }]);
    assert.match(told.at(-1).header, /^Head.*bad/s);
    assert.doesNotMatch(told.at(-1).header.replace(/\s/g, ''), /pwned|script:|x-init/, 'the header the app gets');
    await editor.unmount();

    const store = memoryStore([{ id: 'old', time: '2026-05-12T08:00:00.000Z', name: 'Old', authors: ['Ada'], html: BAD }]);
    editor = await drive.mount({ defaultValue: '<p>One.</p>', versionStore: store, onChange, debounce: 5 });
    await drive.act(() => editor.handle().openHistory());
    await drive.pause(20);
    await drive.play(editor.current(), [{ click: '.nk-history-pick', text: 'Old' }]);
    assert.match(editor.current().querySelector('.nk-history-doc').textContent, /Text/);
    clean(window, editor.current(), 'a version shown', 'One.');
    await drive.act(() => byText(editor.current(), '.nk-history-bar button', 'Restore').click());
    await drive.pause(30);
    assert.match(body(editor.current()), /Text/, 'the version is back');
    clean(window, editor.current(), 'a version restored');
    saneChange('a version restored');
    await editor.unmount();
}

/* ------------------------------------------------------------------ the value */

/** Told of each change once, a moment after the last; the value given is not sent back. */
async function changesTold(drive) {
    const sent = [];
    const editor = await drive.mount({ defaultValue: '<p>Hello</p>', onChange: (value) => sent.push(value), debounce: 1200 });
    await drive.pause(1250);
    assert.deepEqual(sent, [], 'nothing at the start');
    await drive.play(editor.current(), [{ caret: 'Hello' }, { type: ' you' }, { wait: 1250 }]);
    assert.deepEqual(sent, ['<p>Hello you</p>'], 'once for the four letters');
    await editor.unmount();

    const trees = [];
    const json = await drive.mount({ mode: 'json', defaultValue: '<p>Hello</p>', onChange: (value) => trees.push(value), debounce: 5 });
    await drive.play(json.current(), [{ select: 'Hello' }, { key: 'b', ctrl: true }]);
    assert.deepEqual(plain(trees), [{ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hello', marks: [{ type: 'bold' }] }] }] }], 'HTML read, a tree sent');
    await json.unmount();
}

/** The app's value counts when it changes; the one it was just sent changes nothing, the caret least. */
async function valueHeld(drive, window) {
    const sent = [];
    let props = { value: '<p>Hello</p>', onChange: (value) => sent.push(value), debounce: 5 };
    const editor = await drive.mount(props);
    await drive.play(editor.current(), [{ caret: 'Hello' }, { type: '!' }]);
    const caret = () => [window.getSelection().anchorNode?.data, window.getSelection().anchorOffset];
    assert.deepEqual(caret(), ['Hello!', 6]);
    const node = editor.current().querySelector('.nk-page-body p').firstChild;
    await editor.update((props = { ...props, value: sent.at(-1) }));
    assert.equal(editor.current().querySelector('.nk-page-body p').firstChild, node, 'the page is not written again');
    assert.deepEqual(caret(), ['Hello!', 6]);
    await editor.update((props = { ...props, value: '<h2>Other</h2>' }));
    assert.equal(body(editor.current()), '<h2>Other</h2>');
    await editor.update((props = { ...props, value: '<h2>Other</h2>', zoom: 90 }));
    assert.equal(sent.length, 1, "the app's own value is not sent back");
    await editor.update({ ...props, value: null });
    assert.equal(body(editor.current()), '<p><br></p>', 'null empties it');
    await editor.unmount();
}

/** The form's field holds the value, once over in JSON too, and nothing before there is one. */
async function formField(drive) {
    const field = (editor) => editor.current().querySelector(':scope > input[type=hidden]');
    const editor = await drive.mount({ name: 'story', mode: 'json', defaultValue: BAD_JSON.content.length ? { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hi' }] }] } : null, debounce: 5 });
    assert.equal(JSON.parse(field(editor).value).type, 'doc');
    await drive.play(editor.current(), [{ caret: 'Hi' }, { type: '!' }]);
    assert.equal(JSON.parse(field(editor).value).content[0].content[0].text, 'Hi!');
    await editor.unmount();
    const empty = await drive.mount({ name: 'story' });
    assert.equal(field(empty).value, '');
    await empty.unmount();
    const unnamed = await drive.mount({});
    assert.equal(field(unnamed), null, 'no field without a name');
    await unnamed.unmount();
}

/* ------------------------------------------------------------------ the callbacks */

/** Each event of the Blade page is a callback, with what the event carried. */
async function callbacks(drive, window) {
    const heard = [];
    const on = Object.fromEntries(['onTitleChange', 'onPageSetupChange', 'onHeaderFooterChange', 'onModeChange', 'onMention', 'onComment', 'onVersion'].map((name) => [name, (...args) => heard.push([name, ...args])]));
    const take = () => heard.splice(0);
    const editor = await drive.mount({ defaultValue: '<p>Hello world.</p>', author: 'Ada', mentions: [{ id: 7, name: 'Alan Turing', email: 'alan@example.com' }], versionStore: memoryStore(), ...on });
    assert.deepEqual(take().map(([name, { action, version }]) => [name, action, version.authors]), [['onVersion', 'add', ['Ada']]], 'the document as it was given is the first version');

    await drive.play(editor.current(), [{ fill: '.nk-native-menubar input[type=text]', value: 'Renamed', change: true }, { key: 'Enter', on: '.nk-native-menubar input[type=text]' }]);
    assert.deepEqual(take().at(-1), ['onTitleChange', 'Renamed']);
    await drive.play(editor.current(), [{ click: '.nk-mode-button' }, { click: '.nk-mode-item:nth-of-type(2)' }]);
    assert.deepEqual(take(), [['onModeChange', 'suggesting']]);
    await drive.act(() => editor.handle().setMode('editing'));
    take();

    await drive.play(editor.current(), [{ caret: 'world.' }, { type: ' @al' }, { key: 'Enter' }]);
    assert.deepEqual(take(), [['onMention', { id: '7', name: 'Alan Turing', email: 'alan@example.com' }]]);

    await drive.play(editor.current(), [{ select: 'Hello' }]);
    await drive.act(() => editor.handle().startComment());
    await drive.pause(20);
    await drive.play(editor.current(), [{ fill: '.nk-review-panel textarea, .nk-review textarea', value: 'Really?' }, { key: 'Enter', ctrl: true, on: '.nk-review-panel textarea, .nk-review textarea' }]);
    const [[name, { action, thread }]] = take();
    assert.deepEqual([name, action, thread.quote, thread.comments[0].author, thread.comments[0].text], ['onComment', 'add', 'Hello', 'Ada', 'Really?']);

    await drive.act(() => editor.handle().saveVersion('First'));
    assert.deepEqual(take().map(([event, detail]) => [event, detail.action, detail.version.name]), [['onVersion', 'add', ''], ['onVersion', 'rename', 'First']], "a version renamed is told, which Blade's page keeps to itself");

    await drive.play(editor.current(), [{ click: '[data-menubar-trigger]' }, { click: '.nk-menubar-list button', text: 'Page setup' }, { fill: '.nk-editor-dialog:has([step="0.25"]) select', value: 'letter' }, { click: '.nk-editor-dialog:has([step="0.25"]) button', text: 'Apply' }]);
    assert.deepEqual(take(), [['onPageSetupChange', { size: 'letter', orientation: 'portrait', margins: { top: 96, right: 96, bottom: 96, left: 96 }, columns: 1 }]]);
    assert.equal(editor.current().querySelector('.nk-ruler').style.width, '816px', "the ruler follows at once");

    await drive.play(editor.current(), [{ dblclick: '.nk-page-header' }]);
    await drive.act(() => {
        const header = editor.current().querySelector('.nk-page-header');
        header.textContent = 'Head';
        header.dispatchEvent(new window.InputEvent('input', { bubbles: true }));
    });
    await drive.play(editor.current(), [{ key: 'Escape', on: '.nk-pages' }]);
    assert.deepEqual(take(), [['onHeaderFooterChange', { header: 'Head', footer: '<span data-nk-field="page"></span>', differentFirstPage: false, firstHeader: '', firstFooter: '' }]]);
    await editor.unmount();
}

/* ------------------------------------------------------------------ what PHP serves */

/** Pictures: sent with their progress, shown at the address answered; embedded without `upload`, and when it fails. */
async function uploads(drive, window) {
    const asked = [];
    const heard = [];
    let answer;
    const upload = (file, options) => new Promise((resolve, reject) => {
        asked.push([file.name, options]);
        answer = { resolve, reject };
    });
    const props = { defaultValue: '<p>Hello</p>', upload, onUploadFailed: (failure) => heard.push(['failed', failure]), onUploadProgress: (file, percent) => heard.push(['progress', file.name, percent]) };
    const editor = await drive.mount(props);
    const image = () => [...editor.current().querySelectorAll('.nk-page-body img')].at(-1);
    const put = async (name) => {
        await drive.act(() => void editor.handle().insertImage(picture(window, name), 'A cat'));
        await drive.pause(20);
    };
    await drive.play(editor.current(), [{ caret: 'Hello' }]);
    await put('cat.png');
    assert.equal(asked[0][0], 'cat.png');
    assert.match(image().getAttribute('src'), /^blob:/, 'shown while it goes');
    await drive.act(() => asked[0][1].onProgress(40));
    assert.deepEqual(heard.splice(0), [['progress', 'cat.png', 40]]);
    await drive.act(() => answer.resolve({ url: 'https://neura.test/cat.png' }));
    await drive.pause(20);
    assert.equal(image().getAttribute('src'), 'https://neura.test/cat.png');
    assert.equal(image().getAttribute('alt'), 'A cat');

    await put('dog.png');
    await drive.act(() => answer.resolve('https://neura.test/dog.png'));
    await drive.pause(20);
    assert.equal(image().getAttribute('src'), 'https://neura.test/dog.png', 'the address alone will do');

    await quietly(async () => {
        await put('fox.png');
        await drive.act(() => answer.reject(new Error('Too big')));
        await drive.pause(40);
    });
    assert.deepEqual(heard, [['failed', { file: 'fox.png', reason: 'Too big' }]]);
    assert.match(image().getAttribute('src'), /^data:image\/png;base64,/, 'embedded instead');

    await put('late.png');
    const { signal } = asked.at(-1)[1];
    assert.equal(signal.aborted, false);
    await editor.unmount();
    assert.equal(signal.aborted, true, 'an upload is dropped with the editor');
    answer.reject(new Error('aborted'));
    await drive.pause(20);
    assert.equal(heard.length, 1, 'and not told as a failure');

    const alone = await drive.mount({ defaultValue: '<p>Hello</p>' });
    await drive.act(() => alone.handle().insertImage(picture(window)));
    await drive.pause(40);
    assert.match(alone.current().querySelector('.nk-page-body img').getAttribute('src'), /^data:image\/png/);
    await alone.unmount();
}

/** File › Open… and Download show with their functions; what goes wrong is said in the status bar. */
async function files(drive, window) {
    const none = await drive.mount({ defaultValue: '<p>One.</p>' });
    const entry = (editor, text) => byText(editor.current(), '.nk-native-menubar button', text);
    await drive.play(none.current(), [{ click: '[data-menubar-trigger]' }]);
    for (const text of ['Open', 'Download']) assert.ok(!entry(none, text) || !shown(entry(none, text)), `${text} does not show`);
    await none.unmount();

    const asked = [];
    let blob = new window.Blob(['x']);
    const saved = [];
    const { createObjectURL, revokeObjectURL } = window.URL;
    window.URL.createObjectURL = (one) => (saved.push(one), 'blob:nk');
    window.URL.revokeObjectURL = () => {};
    const click = window.HTMLAnchorElement.prototype.click;
    const names = [];
    window.HTMLAnchorElement.prototype.click = function () {
        names.push([this.download, this.getAttribute('href')]);
    };
    try {
        const editor = await drive.mount({
            defaultValue: '<p>One.</p>',
            documentTitle: 'Story',
            importDocument: async (file, { signal }) => {
                if (file.name === 'bad.docx') throw new Error('Not a document');
                assert.equal(signal.aborted, false);
                return { html: '<h1>Read</h1>', title: 'Read' };
            },
            exportDocument: async (format, document, { signal }) => {
                asked.push([format, document, signal.aborted]);
                if (format === 'md') throw new Error('No Markdown');
                return blob;
            },
        });
        await drive.play(editor.current(), [{ click: '[data-menubar-trigger]' }]);
        for (const text of ['Open', 'Download']) assert.ok(shown(entry(editor, text)), `${text} shows`);
        await drive.play(editor.current(), [{ outside: true }]);

        await drive.act(() => editor.handle().exportAs('docx'));
        const page = { size: 'a4', orientation: 'portrait', margins: { top: 96, right: 96, bottom: 96, left: 96 }, columns: 1 };
        assert.deepEqual(plain(asked), [['docx', { html: '<p>One.</p>', json: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'One.' }] }] }, title: 'Story', page }, false]]);
        assert.deepEqual(names, [['Story.docx', 'blob:nk']]);
        assert.equal(saved[0], blob);
        blob = undefined;
        await drive.act(() => editor.handle().exportAs('pdf'));
        assert.equal(names.length, 1, 'nothing answered: the app saw to it');
        await drive.act(() => editor.handle().exportAs('md'));
        await drive.pause(20);
        const said = () => byText(editor.current(), '.nk-native-statusbar span', 'No') ?? null;
        assert.ok(said() && shown(said()) && said().textContent === 'No Markdown');

        await drive.act(() => editor.handle().openDocument(picture(window, 'bad.docx')));
        await drive.pause(20);
        assert.equal(said().textContent, 'Not a document');
        assert.equal(body(editor.current()), '<p>One.</p>', 'the document stays');
        await drive.act(() => editor.handle().openDocument(picture(window, 'read.docx')));
        await drive.pause(20);
        assert.equal(body(editor.current()), '<h1>Read</h1>');
        assert.equal(editor.current().querySelector('.nk-native-menubar input[type=text]').value, 'Read');
        await editor.unmount();
    } finally {
        Object.assign(window.URL, { createObjectURL, revokeObjectURL });
        window.HTMLAnchorElement.prototype.click = click;
    }
}

/** People searched as a name is typed: asked once typing pauses, the answer to an older name dropped. */
async function mentionsSearched(drive) {
    const asked = [];
    const search = (query, { signal }) => new Promise((resolve) => asked.push({ query, signal, resolve }));
    const editor = await drive.mount({ defaultValue: '<p>Hi</p>', mentions: search });
    const listed = () => [...editor.current().querySelectorAll('.nk-slash-item')].map((el) => el.textContent.replace(/\s+/g, ' ').trim());
    await drive.play(editor.current(), [{ caret: 'Hi' }, { type: ' @gr' }, { wait: 220 }]);
    assert.equal(asked.at(-1).query, 'gr');
    await drive.play(editor.current(), [{ type: 'a' }, { wait: 220 }]);
    const [older, last] = asked.slice(-2);
    assert.deepEqual([older, last].map(({ query, signal }) => [query, signal.aborted]), [['gr', true], ['gra', false]]);
    await drive.act(() => last.resolve([{ id: 'g', name: 'Grace Hopper', email: 'grace@example.com' }]));
    await drive.act(() => older.resolve([{ id: 'n', name: 'Granny Smith' }]));
    await drive.pause(20);
    assert.equal(listed().length, 1);
    assert.match(listed()[0], /Grace Hopper/);
    await drive.play(editor.current(), [{ key: 'Enter' }]);
    assert.match(body(editor.current()), /data-chip="person" data-id="g"/);
    await editor.unmount();
}

/** A store of the app's, as `versionStore` takes one. */
export function memoryStore(kept = []) {
    const versions = [...kept];
    let made = 0;
    const meta = ({ html: _html, ...rest }) => rest;
    return {
        versions,
        list: async () => [...versions].sort((a, b) => Date.parse(b.time) - Date.parse(a.time) || versions.indexOf(b) - versions.indexOf(a)).map(meta),
        get: async (id) => versions.find((version) => version.id === id) ?? null,
        add: async (version) => {
            const one = { ...version, id: `app-${(made += 1)}` };
            versions.push(one);
            return meta(one);
        },
        update: async (id, patch) => void Object.assign(versions.find((version) => version.id === id), patch),
    };
}

/** The versions are kept where the app says; a store that fails is told, and the editor goes on. */
async function versionsKept(drive) {
    const store = memoryStore();
    const editor = await drive.mount({ defaultValue: '<p>One.</p>', versionStore: store, author: { name: 'Ada' } });
    assert.deepEqual(store.versions.map(({ html, authors }) => [html, authors]), [['<p>One.</p>', ['Ada']]]);
    await drive.play(editor.current(), [{ caret: 'One.' }, { type: ' Two.' }]);
    await drive.act(() => editor.handle().saveVersion('Two'));
    assert.deepEqual(store.versions.map(({ html, name }) => [html, name]), [['<p>One.</p>', ''], ['<p>One. Two.</p>', 'Two']]);
    await editor.unmount();

    const off = memoryStore();
    const without = await drive.mount({ defaultValue: '<p>One.</p>', versionStore: off, history: false });
    await drive.pause(20);
    assert.deepEqual(off.versions, [], 'history={false} keeps none');
    await without.unmount();

    const failed = [];
    await quietly(async () => {
        const broken = await drive.mount({ defaultValue: '<p>One.</p>', versionStore: { ...store, list: async () => Promise.reject(new Error('Offline')) }, onHistoryFailed: (reason) => failed.push(reason) });
        await drive.pause(20);
        await drive.play(broken.current(), [{ caret: 'One.' }, { type: '!' }]);
        assert.equal(body(broken.current()), '<p>One.!</p>');
        await broken.unmount();
        // The last words are still offered to the store, which says no again.
        await drive.pause(20);
    });
    assert.deepEqual(failed.slice(0, 1), ['Offline']);
}

/* ------------------------------------------------------------------ counts, zoom, ruler, versions */

/** Words are counted by block and line, page joins are no character, a repeated header counts once. */
async function countsRight(drive) {
    const editor = await drive.mount({ defaultValue: '<p>One two.</p><p>Three<br>four.</p><ul><li>five</li><li>six</li></ul>' });
    await drive.pause(20);
    const { words, characters } = editor.handle().wordCount();
    assert.deepEqual([words, characters], [6, 'One two.Threefour.fivesix'.length]);
    await drive.play(editor.current(), [{ caret: 'two.' }]);
    await drive.act(() => editor.handle().insertBreak('page'));
    await drive.pause(40);
    assert.equal(editor.handle().wordCount().pages, 2);
    assert.equal(editor.handle().wordCount().characters, characters, 'the same on two pages');
    await editor.unmount();

    const table = await drive.mount({ defaultValue: '<table><tbody><tr><th>Head</th></tr><tr><td>1</td></tr></tbody></table>' });
    await drive.act(() => {
        const row = table.current().querySelector('.nk-page-body tr');
        const again = row.cloneNode(true);
        again.setAttribute('data-nk-repeat', '');
        row.after(again);
    });
    await drive.play(table.current(), [{ caret: '1' }, { key: 'c', ctrl: true, shift: true }]);
    const told = [...table.current().querySelectorAll('.nk-wordcount *')].filter((el) => !el.children.length).map((el) => el.textContent.trim());
    assert.ok(told.includes('5') && !told.includes('9'), `the dialog says 5 characters: ${told}`);
    await table.unmount();
}

/** The zoom keeps the page's sizes; "Fit" fits the page in the room there is, and follows it. */
async function zoomFits(drive) {
    const editor = await drive.mount({ defaultValue: '<p>One.</p>' });
    const root = editor.current();
    const pages = root.querySelector('.nk-pages');
    await drive.play(root, [{ fill: '.nk-status-select', value: '75' }]);
    assert.equal(pages.style.getPropertyValue('--nk-zoom'), '0.75');
    assert.equal(pages.style.getPropertyValue('--nk-page-width'), '794px');
    Object.defineProperty(root.querySelector('.nk-native-canvas'), 'clientWidth', { configurable: true, value: 445 });
    await drive.play(root, [{ fill: '.nk-status-select', value: 'fit' }]);
    assert.equal(pages.style.getPropertyValue('--nk-zoom'), '0.54');
    await drive.act(() => editor.handle().setZoom(100));
    assert.equal(pages.style.getPropertyValue('--nk-zoom'), '1');
    await editor.unmount();
}

/** Two editors on a page: no id twice, each label on its own field; the app's class and attributes on the root. */
async function twoEditors(drive) {
    const page = await drive.mountTwo({ className: 'mt-4', id: 'story', 'data-testid': 'one' }, {});
    const editors = page.roots();
    assert.equal(editors.length, 2);
    const ids = editors.flatMap((editor) => [...editor.querySelectorAll('[id]')].map((el) => el.id));
    assert.ok(ids.length > 0);
    assert.equal(new Set(ids).size, ids.length, `ids: ${ids}`);
    for (const editor of editors) for (const label of editor.querySelectorAll('label[for]')) assert.ok(editor.querySelector(`[id="${label.htmlFor}"]`), label.htmlFor);
    const [root] = editors;
    assert.ok(root.classList.contains('mt-4') && root.classList.contains('nk-native'));
    assert.deepEqual([root.id, root.dataset.testid], ['story', 'one']);
    await page.unmount();
}

/* ------------------------------------------------------------------ the rest */

/** The props followed once mounted: another language or format keeps the document. */
async function propsFollowed(drive) {
    const sent = [];
    let props = { defaultValue: '<p>Hello</p>', debounce: 5, onChange: (value) => sent.push(value) };
    const editor = await drive.mount(props);
    const set = (more) => editor.update((props = { ...props, ...more }));
    const pages = () => editor.current().querySelector('.nk-pages');
    await drive.play(editor.current(), [{ caret: 'Hello' }, { type: ' you' }]);
    await set({ zoom: 80 });
    assert.equal(pages().style.getPropertyValue('--nk-zoom'), '0.8');
    await set({ pageSize: 'letter' });
    assert.equal(pages().style.getPropertyValue('--nk-page-width'), '816px');
    await set({ header: 'Head' });
    assert.equal(editor.current().querySelector('.nk-page-header').textContent, 'Head');
    await set({ documentTitle: 'Story', placeholder: 'Go on' });
    assert.equal(pages().getAttribute('aria-label'), 'Story');
    assert.equal(pages().querySelector('[data-nk-content]').dataset.nkPlaceholder, 'Go on');
    await set({ toolbar: false, statusbar: false });
    assert.equal(editor.current().querySelector('.nk-native-toolbar, .nk-native-statusbar'), null);
    assert.equal(body(editor.current()), '<p>Hello you</p>', 'the document all along');
    await set({ mode: 'json' });
    assert.equal(body(editor.current()), '<p>Hello you</p>', 'and in another format');
    await drive.play(editor.current(), [{ caret: 'you' }, { type: '!' }]);
    assert.equal(sent.at(-1).content[0].content[0].text, 'Hello you!');
    await set({ disabled: true });
    assert.equal(pages().getAttribute('contenteditable'), null);
    assert.equal(body(editor.current()), '<p>Hello you!</p>');
    await editor.unmount();
}

/** Read-only: shown, and nothing changes it. */
async function readOnly(drive) {
    const sent = [];
    const editor = await drive.mount({ defaultValue: '<p>Hello</p>', disabled: true, debounce: 5, onChange: (value) => sent.push(value) });
    assert.equal(editor.current().querySelector('.nk-native-toolbar'), null);
    await drive.play(editor.current(), [{ select: 'Hello' }, { key: 'b', ctrl: true }, { key: 'Enter' }]);
    assert.equal(body(editor.current()), '<p>Hello</p>');
    assert.deepEqual(sent, []);
    await editor.unmount();
}

/** The ready-made documents: the kit's, the app's own, put in or in place of everything, taken back; nothing runs from one. */
async function readyMade(drive, window) {
    const { document } = window;
    const templates = ['letter', { name: 'Ours', text: 'For us', value: `<h1>Ours</h1>${BAD}` }];
    const editor = await drive.mount({ defaultValue: '<p>Hello</p>', debounce: 5, templates });
    const button = () => editor.current().querySelector('.nk-tool[title="Templates"]');
    const open = async () => {
        await drive.act(() => button().click());
        for (let i = 0; i < 100 && !document.querySelector('.nk-gallery'); i++) await drive.pause(10);
        return document.querySelector('.nk-gallery');
    };
    const choose = async (card, label) => {
        const gallery = await open();
        await drive.act(() => gallery.querySelectorAll('.nk-gallery-card')[card].click());
        await drive.act(() => byText(gallery, 'footer button', label).click());
        await drive.pause(200);
        assert.equal(document.querySelectorAll('.nk-gallery').length, 0, `${label}: closed`);
    };
    await drive.play(editor.current(), [{ caret: 'Hello' }]);
    const gallery = await open();
    assert.deepEqual([...gallery.querySelectorAll('.nk-gallery-card b')].map((el) => el.textContent), ['Letter', 'Ours']);
    for (const el of gallery.querySelectorAll('*')) assert.ok(!['SCRIPT', 'IFRAME'].includes(el.tagName) && ![...el.attributes].some(({ name }) => name.startsWith('on')), `its picture: ${el.outerHTML.slice(0, 80)}`);
    assert.equal(window.pwned, undefined, 'its picture: nothing ran');
    await drive.act(() => gallery.dispatchEvent(new window.Event('cancel', { cancelable: true })));
    await drive.pause(200);
    assert.equal(body(editor.current()), '<p>Hello</p>', 'left as it was');

    await choose(1, 'Insert here');
    clean(window, editor.current(), 'put in', 'Hello');
    assert.match(editor.current().querySelector('.nk-pages').textContent, /Hello.*Ours/s);
    await drive.act(() => editor.handle().undo());
    assert.equal(body(editor.current()), '<p>Hello</p>', 'taken back');
    await choose(1, 'Replace everything');
    clean(window, editor.current(), 'in place of everything');
    assert.doesNotMatch(editor.current().querySelector('.nk-pages').textContent, /Hello/);
    await drive.act(() => editor.handle().undo());
    assert.equal(body(editor.current()), '<p>Hello</p>', 'and everything back');
    await editor.unmount();

    const none = await drive.mount({ defaultValue: '<p>Hello</p>', templates: false });
    assert.equal(none.current().querySelector('.nk-tool[title="Templates"]'), null, 'none offered');
    await none.unmount();
}

/** The handle: a ref in React, the exposed methods in Vue. */
async function handle(drive, window) {
    const editor = await drive.mount({ defaultValue: '<p>Hello world</p>', debounce: 5 });
    const h = editor.handle();
    const ask = (name, ...args) => drive.act(() => h[name](...args));
    assert.equal(h.element(), editor.current());
    assert.equal(h.getHTML(), '<p>Hello world</p>');
    assert.equal(h.getText(), 'Hello world');
    assert.equal(h.isEmpty(), false);
    assert.equal(h.canUndo(), false);
    await ask('focus');
    assert.equal(window.document.activeElement, editor.current().querySelector('.nk-pages'));
    await drive.play(editor.current(), [{ select: 'world' }]);
    await ask('toggleMark', 'bold');
    assert.equal(h.isActive('bold'), true);
    assert.equal(h.getHTML(), '<p>Hello <strong>world</strong></p>');
    assert.deepEqual(plain(h.getJSON()), { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hello ' }, { type: 'text', text: 'world', marks: [{ type: 'bold' }] }] }] });
    assert.equal(h.canUndo(), true);
    await ask('undo');
    assert.equal(h.getHTML(), '<p>Hello world</p>');
    await ask('redo');
    assert.equal(h.getHTML(), '<p>Hello <strong>world</strong></p>');
    await drive.play(editor.current(), [{ select: 'world' }]);
    await ask('clearFormatting');
    assert.equal(h.getHTML(), '<p>Hello world</p>');
    await ask('toggleMark', 'link', 'https://neura.test');
    assert.match(h.getHTML(), /<a href="https:\/\/neura\.test"/);
    await drive.play(editor.current(), [{ caret: 'world' }]);
    await ask('setStyle', 'heading2');
    assert.equal(h.currentStyle(), 'heading2');
    assert.match(h.getHTML(), /^<h2>/);
    await ask('setStyle', 'paragraph');
    await ask('setAlign', 'center');
    assert.match(h.getHTML(), /text-align: center/);
    await ask('insertText', '!');
    assert.equal(h.getText(), 'Hello world!');
    await ask('toggleBulletList');
    assert.match(h.getHTML(), /^<ul>/);
    await ask('toggleBulletList');
    await ask('insertTable', 2, 3);
    assert.equal(editor.current().querySelectorAll('.nk-page-body :is(td, th)').length, 6);
    await ask('setValue', '');
    assert.equal(h.isEmpty(), true);
    assert.deepEqual(h.wordCount(), { words: 0, characters: 0, pages: 1 });
    await ask('insertRule');
    assert.match(h.getHTML(), /<hr/);
    await ask('blur');
    assert.ok(!editor.current().contains(window.document.activeElement));
    await editor.unmount();
}

/** Its words are the language's. */
async function inFrench(drive) {
    const editor = await drive.mount({ defaultValue: null }, { locale: 'fr', messages: JSON.parse(readFileSync(new URL('../../laravel/resources/lang/fr.json', import.meta.url), 'utf8')) });
    const root = editor.current();
    assert.ok(root.querySelector('.nk-native-toolbar [title^="Gras"]'));
    assert.equal(root.querySelector('[data-nk-placeholder]').dataset.nkPlaceholder, 'Commencez à écrire…');
    assert.equal(root.querySelector('.nk-pages').getAttribute('aria-label'), 'Document sans titre');
    assert.equal(root.querySelector('[data-menubar-trigger]').textContent.trim(), 'Fichier');
    await editor.unmount();
}

/** Gone with nothing left: what was typed is sent, no listener, observer or timer stays. */
async function gone(drive, window) {
    const targets = [window, window.document, window.document.body];
    const kept = new Set();
    const saved = targets.map((target) => [target, target.addEventListener, target.removeEventListener]);
    const keyOf = (target, type, listener, options) => `${targets.indexOf(target)} ${type} ${typeof options === 'object' ? !!options?.capture : !!options} ${ids.get(listener) ?? (ids.set(listener, ids.size), ids.get(listener))}`;
    const ids = new Map();
    for (const [target, add, remove] of saved) {
        target.addEventListener = function (type, listener, options) {
            if (listener) kept.add(keyOf(target, type, listener, options));
            return add.call(this, type, listener, options);
        };
        target.removeEventListener = function (type, listener, options) {
            if (listener) kept.delete(keyOf(target, type, listener, options));
            return remove.call(this, type, listener, options);
        };
    }
    const watching = new Set();
    const observers = ['MutationObserver', 'ResizeObserver', 'IntersectionObserver'].filter((name) => window[name]).map((name) => {
        const Real = window[name];
        const Kept = class extends Real {
            observe(...args) {
                watching.add(this);
                return super.observe(...args);
            }
            disconnect() {
                watching.delete(this);
                return super.disconnect();
            }
        };
        window[name] = globalThis[name] = Kept;
        return [name, Real];
    });
    try {
        const sent = [];
        const store = memoryStore();
        // Once before, for what a page keeps from the first editor on (the menus' one glide).
        const first = await drive.mount({ defaultValue: '<p>Hello</p>' });
        await drive.play(first.current(), [{ click: '[data-menubar-trigger]' }, { outside: true }]);
        await first.unmount();
        const [before, watched] = [new Set(kept), new Set(watching)];
        const editor = await drive.mount({ defaultValue: '<p>Hello</p>', debounce: 5000, versionStore: store, onChange: (value) => sent.push(value) });
        await drive.play(editor.current(), [{ caret: 'Hello' }, { type: ' you' }, { key: 'f', ctrl: true }, { key: 'Escape' }, { click: '[data-menubar-trigger]' }]);
        assert.deepEqual(sent, []);
        assert.ok(kept.size > before.size);
        const root = editor.current();
        await editor.unmount();
        assert.deepEqual(sent, ['<p>Hello you</p>'], 'the last words are not lost');
        assert.deepEqual([...kept].filter((one) => !before.has(one)), [], 'no listener');
        assert.equal([...watching].filter((one) => !watched.has(one)).length, 0, 'no observer');
        await drive.pause(30);
        assert.equal(store.versions.at(-1).html, '<p>Hello you</p>', 'nor from the versions');
        root.querySelector('.nk-pages')?.append('late');
        window.dispatchEvent(new window.Event('resize'));
        window.document.dispatchEvent(new window.Event('selectionchange'));
        await drive.pause(30);
        assert.equal(sent.length, 1, 'and nothing after');

        // A change still waiting to be told when the editor goes is told once, not again when its time comes.
        const quick = [];
        const last = await drive.mount({ defaultValue: '<p>Hello</p>', debounce: 1500, onChange: (value) => quick.push(value) });
        await drive.play(last.current(), [{ caret: 'Hello' }, { type: '!' }]);
        const early = quick.length;
        await last.unmount();
        await drive.pause(1700);
        assert.equal(early, 0, 'the change still waited');
        assert.deepEqual(quick, ['<p>Hello!</p>']);
    } finally {
        for (const [target, add, remove] of saved) Object.assign(target, { addEventListener: add, removeEventListener: remove });
        for (const [name, Real] of observers) window[name] = globalThis[name] = Real;
    }
}

export const CHECKS = {
    'nothing dangerous gets in': nothingDangerous,
    'changes are told once': changesTold,
    "the app's value counts": valueHeld,
    "the form's field": formField,
    'its callbacks': callbacks,
    'pictures are uploaded': uploads,
    'documents open and are saved': files,
    'people are searched': mentionsSearched,
    'versions are kept by the app': versionsKept,
    'words are counted right': countsRight,
    'the zoom keeps the page': zoomFits,
    'two on a page': twoEditors,
    'props are followed': propsFollowed,
    'read-only': readOnly,
    'ready-made documents': readyMade,
    'its handle': handle,
    'in French': inFrench,
    'gone, nothing stays': gone,
};
