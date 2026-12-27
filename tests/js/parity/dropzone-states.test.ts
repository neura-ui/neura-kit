import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import '../support/transform-ts.mjs';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { likeABrowser, stubMotion, widePage } from '../../../packages/shared/test/live.mjs';
import { namedObjects, numbersAsText, playFiles, rowsLaidOut, stubObjectUrls, stubUploads } from '../../../packages/shared/test/file-gestures.mjs';
import { DROPZONES, DROPZONE_EVENTS, dropzoneFocus, freezeDropzone, said } from '../../../packages/shared/test/dropzones.mjs';

/**
 * The dropzone (<neura::dropzone>, packages/laravel/resources/js/features/forms/dropzone.ts) as Alpine runs it:
 * each state of DROPZONES drawn from its case in tests/fixtures/markup.json, then played (files
 * picked, dropped, pasted, dragged over; refused; sent to a server the test answers for, tried
 * again, cancelled; removed with the mouse and the keys). Every state has a wire:model, to
 * record what the app is sent. Recorded with the markup, the events, what the server was asked,
 * the motion, the focus and the object URLs given back. Frozen in
 * tests/fixtures/dropzone-states.json (rewritten with NEURA_KIT_UPDATE_FIXTURES=1);
 * packages/{react,vue}/test/dropzone.test.mjs replay each state.
 */

const FIXTURE = new URL('../../fixtures/dropzone-states.json', import.meta.url);
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const en = JSON.parse(readFileSync(new URL('../../../packages/laravel/resources/lang/en.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;

likeABrowser(window);
const motion = stubMotion(window);
widePage(window);
namedObjects(window);
numbersAsText(window);
const revoked = stubObjectUrls(window);
const server = stubUploads(window);
(globalThis as any).XMLHttpRequest = (window as any).XMLHttpRequest = server.xhr;
(window as any).NeuraKitPreloadedTranslations = { messages: en, locale: 'en' };
await import('../../../packages/laravel/resources/js/features/system/translations.ts');
await import('../../../packages/laravel/resources/js/features/forms/dropzone.ts');

const sets: unknown[] = [];
/** The files given to Livewire's own upload, with its callbacks, and the temporary names taken back. */
const wired: Array<{ name: string; finish: (tmp: string) => void; fail: () => void; progress: (event: unknown) => void }> = [];
const takenBack: string[] = [];
const watching: Array<(value: unknown) => void> = [];
const wire: Record<string, (...args: any[]) => unknown> = {
    set: (_name: string, value: unknown) => sets.push(said(value)),
    upload: (_name: string, file: File, finish: any, fail: any, progress: any) => wired.push({ name: file.name, finish, fail, progress }),
    removeUpload: (_name: string, tmp: string) => takenBack.push(tmp),
    $watch: (_name: string, told: (value: unknown) => void) => watching.push(told),
};
// As Livewire's: the component is looked for from the element, and not found from one that left the page.
Alpine.magic('wire', (el) => new Proxy({}, {
    get(_, name: string) {
        if (!el.isConnected) throw 'Could not find Livewire component in DOM tree';
        return wire[name];
    },
}));
const events: Array<[string, unknown]> = [];
for (const name of [...Object.keys(DROPZONE_EVENTS), 'notify']) document.addEventListener(name, (event: any) => events.push([(DROPZONE_EVENTS as any)[name] ?? name, said(event.detail)]));
start();
after(teardown);

const wait = async (ms: number) => {
    await new Promise((resolve) => setTimeout(resolve, ms));
    await settle();
};

/** The case with a model. */
const page = (name: string) => blade(name).replace('wireModel: null', "wireModel: 'files'");

async function dropzoneStates() {
    const states: Array<Record<string, unknown>> = [];
    for (const state of DROPZONES as any[]) {
        motion.reset();
        server.reset();
        server.hold();
        for (const list of [sets, events, revoked]) list.length = 0;
        const root = await mount(page(state.case));
        await wait(20);
        const drags = await playFiles(root, state.steps, { wait }).catch((error: Error) => {
            throw new Error(`${state.name}: ${error.message}`);
        });
        states.push({
            ...state,
            html: freezeDropzone(root).outerHTML,
            events: JSON.parse(JSON.stringify(events)),
            sets: [...sets],
            drags,
            uploads: server.log(),
            motion: JSON.parse(JSON.stringify(motion.record())),
            revoked: [...revoked],
            focus: dropzoneFocus(root),
        });
        server.release();
        (document.activeElement as HTMLElement | null)?.blur?.();
        await cleanup();
        await wait(20);
    }
    return states;
}

test('the Blade dropzone, as Alpine runs it, is frozen in dropzone-states.json', async () => {
    const states = await dropzoneStates();
    assert.deepEqual(errors, []);

    // A state a line: the file stays small.
    const json = `[\n${states.map((state) => JSON.stringify(state)).join(',\n')}\n]\n`;
    if (process.env.NEURA_KIT_UPDATE_FIXTURES) {
        writeFileSync(FIXTURE, json);
        return;
    }

    const known = JSON.parse(readFileSync(FIXTURE, 'utf8'));
    assert.deepEqual(states.map((s) => s.name), known.map((s: any) => s.name), 'The states changed: rewrite the fixture.');
    states.forEach((state, i) => assert.deepEqual(state, known[i], `${state.name}: the Blade view or its script changed; rewrite the fixture (NEURA_KIT_UPDATE_FIXTURES=1) and bring React and Vue in line.`));
});

// What the states do not say: where the packages differ (Livewire, the address), and what the
// packages check on their own (packages/shared/test/dropzone-behaviour.mjs).

const played = async (name: string, html: string, steps: unknown[]) => {
    motion.reset();
    server.reset();
    for (const list of [sets, events, revoked, wired, takenBack, watching]) list.length = 0;
    const root = await mount(html);
    await playFiles(root, steps, { wait }).catch((error: Error) => {
        throw new Error(`${name}: ${error.message}`);
    });
    return root;
};
const FIRST = '[data-slot=dropzone-previews] li:nth-of-type(1) button';
const statuses = (root: Element) => [...root.querySelectorAll('[data-uuid]')].map((row) => row.getAttribute('data-status'));

test('a row removed with a click folds away, as with the Delete key, and gives the focus to its neighbour', async () => {
    const steps = [{ pick: ['photo.png', 'notes.txt'] }, { finish: 'all' }, { focus: FIRST }];
    for (const step of [{ click: FIRST }, { key: 'Delete', on: 'focused' }]) {
        const root = await played('removed', page('dropzone: nothing sent'), [...steps, step]);
        assert.equal(root.querySelectorAll('[data-slot=dropzone-item]').length, 2, 'on its way out');
        assert.equal(motion.record().length, 3);
        await playFiles(root, [{ finish: 'all' }], { wait });
        assert.equal(root.querySelectorAll('[data-slot=dropzone-item]').length, 1);
        assert.equal(dropzoneFocus(root), 'button Remove file — notes.txt');
        await cleanup();
    }
});

test('the first files come in at the height of their row, and let it go', async () => {
    const undo = rowsLaidOut(window, 82);
    await played('first', page('dropzone: nothing sent'), [{ pick: ['photo.png'] }, { finish: 'all' }, { pick: ['notes.txt'] }, { finish: 'all' }]);
    assert.deepEqual(motion.record().map((entry: any) => [entry.keyframes.at(-1).height, entry.options.fill, entry.state]), [['82px', 'both', 'idle'], ['82px', 'both', 'idle']]);
    undo();
    await cleanup();
});

test('the form posts the files that are there: one tried again, not one removed', async () => {
    const posted = (root: Element) => [...root.querySelectorAll<HTMLInputElement>('input[type=hidden]')].map((input) => input.value);
    let root = await played('removed', page('dropzone: several, in a list'), [{ pick: ['photo.png'] }, { finish: 'all' }, { upload: 1, done: { path: 'x' } }]);
    assert.deepEqual(posted(root), ['{"path":"x"}']);
    await playFiles(root, [{ click: FIRST }, { finish: 'all' }], { wait });
    assert.equal(root.querySelectorAll('[data-slot=dropzone-item]').length, 0);
    assert.deepEqual([posted(root), sets.at(-1)], [[], []]);
    await cleanup();

    root = await played('tried again', page('dropzone: several, in a list'), [{ pick: ['photo.png'] }, { finish: 'all' }, { upload: 1, fail: [422, 'No.'] }, { click: FIRST }, { upload: 2, done: { path: 'x' } }]);
    assert.deepEqual([statuses(root), posted(root), sets.at(-1)], [['success'], ['{"path":"x"}'], [{ path: 'x' }]]);
    assert.deepEqual(events.map(([name]) => name), ['added', 'uploadError', 'uploadSuccess']);
    await cleanup();
});

/** A dropzone without an address, in a Livewire component that takes files (WithFileUploads). */
const inLivewire = (name: string) => page(name).replace('wireUploads: false', 'wireUploads: true');

test("without an address, Livewire's own upload gives the model its files", async () => {
    const root = await played('livewire', inLivewire('dropzone: nothing sent'), [{ pick: ['photo.png', 'notes.txt', 'report.pdf'] }, { finish: 'all' }]);
    assert.deepEqual([wired.map(({ name }) => name), sets], [['photo.png', 'notes.txt'], [[]]], 'the list emptied once, then two at a time');
    wired[0].progress({ detail: { progress: 40 } });
    await wait(10);
    assert.equal(root.querySelector('[role=progressbar]')!.getAttribute('aria-valuenow'), '40');
    wired[0].finish('tmp-photo');
    await wait(10);
    wired[1].fail();
    wired[2].finish('tmp-report');
    await wait(10);
    assert.deepEqual([statuses(root), sets], [['success', 'error', 'success'], [[]]], 'the property is Livewire\'s to fill');
    assert.equal(root.querySelector('input[type=hidden]'), null);

    // Tried again, then a file taken out of the list and of the property.
    await playFiles(root, [{ click: '[data-uuid]:nth-of-type(2) button' }], { wait });
    assert.equal(wired[3].name, 'notes.txt');
    wired[3].finish('tmp-notes');
    await wait(10);
    await playFiles(root, [{ click: FIRST }, { finish: 'all' }], { wait });
    assert.deepEqual([statuses(root), takenBack, sets], [['success', 'success'], ['tmp-photo'], [[]]]);
    await playFiles(root, [{ click: '[data-slot=dropzone-previews] > div > button' }], { wait });
    assert.deepEqual(takenBack, ['tmp-photo', 'tmp-report', 'tmp-notes']);
    await cleanup();
});

test("Livewire's own upload: one file takes the other's place; one cancelled on its way is taken back", async () => {
    const root = await played('one', inLivewire('dropzone: nothing sent, one'), [{ pick: ['photo.png'] }, { finish: 'all' }]);
    wired[0].finish('tmp-photo');
    await wait(10);
    await playFiles(root, [{ pick: ['notes.txt'] }, { finish: 'all' }], { wait });
    assert.deepEqual([wired[1].name, takenBack, sets], ['notes.txt', ['tmp-photo'], []]);
    await playFiles(root, [{ click: FIRST }], { wait });
    assert.deepEqual(statuses(root), ['error']);
    wired[1].finish('tmp-notes');
    await wait(10);
    assert.deepEqual([statuses(root), takenBack], [['error'], ['tmp-photo', 'tmp-notes']]);
    await cleanup();
});

test('emptied by the component, the property empties the list of the files sent', async () => {
    const inComponent = (html: string) => html.replace('<div', '<div wire:id="documents"');
    const root = await played('stored', inComponent(inLivewire('dropzone: nothing sent')), [{ pick: ['photo.png', 'notes.txt'] }, { finish: 'all' }]);
    assert.equal(watching.length, 1);
    wired[0].finish('tmp-photo');
    await wait(10);
    watching[0](['tmp-photo']);
    await wait(10);
    assert.deepEqual(statuses(root), ['success', 'uploading']);
    watching[0]([]);
    await wait(10);
    assert.deepEqual([statuses(root), takenBack], [['uploading'], []], 'the one on its way stays, and nothing is asked of Livewire');
    await cleanup();

    const plain = await played('stored in pieces', inComponent(page('dropzone: several, in a list')), [{ pick: ['photo.png'] }, { finish: 'all' }, { upload: 1, done: { path: 'x' } }]);
    const before = statuses(plain);
    watching.at(-1)!(null);
    await wait(10);
    assert.deepEqual([before.at(-1), statuses(plain), plain.querySelector('input[type=hidden]')], ['success', [], null]);
    await cleanup();
});

test('a dropzone that leaves the page tells Livewire nothing', async () => {
    await played('gone', page('dropzone: several, in a list'), [{ pick: ['photo.png'] }]);
    sets.length = 0;
    await cleanup();
    await wait(20);
    assert.deepEqual([sets, errors], [[], []]);
});

test('the size limit is said as given', async () => {
    await played('a small limit', page('dropzone: default').replace(/maxSizeBytes: \d+/, 'maxSizeBytes: 1000').replace("maxSizeText: '10'", "maxSizeText: '0.001'"), [{ pick: ['photo.png'] }]);
    await cleanup();
    assert.equal((events.at(-1)![1] as any).message, 'File photo.png exceeds maximum size of 0.001MB');
    // A page whose view is older says no text: it is worked out.
    await played('no text', page('dropzone: default').replace(/maxSizeBytes: \d+/, 'maxSizeBytes: 314573').replace("maxSizeText: '10',", ''), [{ pick: ['view.jpg'] }]);
    await cleanup();
    assert.equal((events.at(-1)![1] as any).message, 'File view.jpg exceeds maximum size of 0.3MB');
});

// Alpine reported `isDisabled`, a name the script never had. A disabled dropzone draws no button.
test("the avatar's remove button is bound to names its script has", () => {
    assert.match(blade('dropzone: variant avatar'), /removeByUuid\(previews\[0\]\.uuid\)/);
    assert.doesNotMatch(blade('dropzone: variant avatar'), /isDisabled/);
});
