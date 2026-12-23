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
Alpine.magic('wire', () => ({ set: (_name: string, value: unknown) => sets.push(said(value)) }));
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

// What the view and its script do otherwise than they mean to, each Blade's own, pinned here.

const pinned = async (name: string, html: string, steps: unknown[]) => {
    motion.reset();
    server.reset();
    for (const list of [sets, events, revoked]) list.length = 0;
    const root = await mount(html);
    await playFiles(root, steps, { wait }).catch((error: Error) => {
        throw new Error(`${name}: ${error.message}`);
    });
    return root;
};
const FIRST = '[data-slot=dropzone-previews] li:nth-of-type(1) button';

test('Blade: a row removed with a click is gone at once, and the focus with it (the packages fold it away, as the Delete key does)', async () => {
    const steps = [{ pick: ['photo.png', 'notes.txt'] }, { finish: 'all' }, { focus: FIRST }];
    let root = await pinned('click', page('dropzone: nothing sent'), [...steps, { click: FIRST }]);
    assert.equal(root.querySelectorAll('[data-slot=dropzone-item]').length, 1);
    assert.equal(motion.record().length, 2, 'the two entrances alone');
    assert.equal(dropzoneFocus(root), null);
    await cleanup();

    root = await pinned('Delete', page('dropzone: nothing sent'), [...steps, { key: 'Delete', on: 'focused' }]);
    assert.equal(root.querySelectorAll('[data-slot=dropzone-item]').length, 2, 'on its way out');
    assert.equal(motion.record().length, 3);
    await cleanup();
});

test('Blade: the first files come in measured before their list is shown, and keep that height, none (the packages measure them shown, and let the height go)', async () => {
    const undo = rowsLaidOut(window, 82);
    await pinned('first', page('dropzone: nothing sent'), [{ pick: ['photo.png'] }, { finish: 'all' }, { pick: ['notes.txt'] }, { finish: 'all' }]);
    assert.deepEqual(motion.record().map((entry: any) => [entry.keyframes.at(-1).height, entry.options.fill, entry.state]), [['0px', 'both', 'finished'], ['82px', 'both', 'finished']]);
    undo();
    await cleanup();
});

test('Blade: a file tried again and sent is not told to the page, its button gone with the event (the packages tell it)', async () => {
    const root = await pinned('retry', page('dropzone: nothing sent').replace("uploadUrl: ''", "uploadUrl: '/up'"), [{ pick: ['photo.png'] }, { finish: 'all' }, { upload: 1, fail: [422, 'No.'] }, { click: FIRST }, { upload: 2, done: { path: 'x' } }]);
    assert.equal(root.querySelector('[data-uuid]')!.getAttribute('data-status'), 'success');
    assert.deepEqual(events.map(([name]) => name), ['added', 'uploadError']);
    assert.deepEqual(sets.at(-1), [{ path: 'x' }], 'the model has it');
    await cleanup();
});

test('Blade: after a click that takes its button away, the form posts what it did before: a file removed is posted, a file tried again is not (the packages post what is there)', async () => {
    const posted = (root: Element) => [...root.querySelectorAll<HTMLInputElement>('input[type=hidden]')].map((input) => input.value);
    let root = await pinned('removed', page('dropzone: several, in a list'), [{ pick: ['photo.png'] }, { finish: 'all' }, { upload: 1, done: { path: 'x' } }, { click: FIRST }]);
    assert.equal(root.querySelectorAll('[data-slot=dropzone-item]').length, 0);
    assert.deepEqual(posted(root), ['{"path":"x"}']);
    await cleanup();

    root = await pinned('tried again', page('dropzone: several, in a list'), [{ pick: ['photo.png'] }, { finish: 'all' }, { upload: 1, fail: [422, 'No.'] }, { click: FIRST }, { upload: 2, done: { path: 'x' } }]);
    assert.equal(root.querySelector('[data-uuid]')!.getAttribute('data-status'), 'success');
    assert.deepEqual(posted(root), []);
    await cleanup();
});

test("Blade: without an address to send to, the model gets nothing of the files held (the packages give them)", async () => {
    await pinned('held', page('dropzone: nothing sent'), [{ pick: ['photo.png'] }]);
    assert.deepEqual(sets, [[]]);
    await cleanup();
});

test('Blade: the size limit is said rounded (the packages say it as given)', async () => {
    // 1000 bytes: 0.001 MB.
    await pinned('a small limit', page('dropzone: default').replace(/maxSizeBytes: \d+/, 'maxSizeBytes: 1000'), [{ pick: ['photo.png'] }]);
    await cleanup();
    assert.equal((events.at(-1)![1] as any).message, 'File photo.png exceeds maximum size of 0MB');
});

// Alpine reported `isDisabled`, a name the script never had. A disabled dropzone draws no button.
test("Blade: the avatar's remove button is not bound to a name its script does not have", () => {
    assert.match(blade('dropzone: variant avatar'), /removeByUuid\(previews\[0\]\.uuid\)/);
    assert.doesNotMatch(blade('dropzone: variant avatar'), /isDisabled/);
});
