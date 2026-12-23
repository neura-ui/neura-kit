import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bladeRoot, compare } from './markup.mjs';
import { freeze } from './live.mjs';

/**
 * The dropzone's states: tests/fixtures/dropzone-states.json, from
 * tests/js/parity/dropzone-states.test.ts (its cases in tests/fixtures/markup.json, run by
 * Alpine), played and checked here by packages/{react,vue}/test/dropzone.test.mjs.
 */

export const dropzoneStates = () => JSON.parse(readFileSync(new URL('../../../tests/fixtures/dropzone-states.json', import.meta.url), 'utf8'));

/** A finished animation, then the frame its end is drawn in. */
const REST = { finish: 'all' };
const result = (name, size = 2048) => ({ uuid: `srv-${name}`, filename: name, path: `uploads/${name}`, size, mime: 'image/png' });
const row = (n) => `[data-slot=dropzone-previews] li:nth-of-type(${n})`;
const button = (n, k = 1) => `${row(n)} button:nth-of-type(${k})`;
const AREA = '[data-slot=dropzone-area]';
const CLEAR = '[data-slot=dropzone-previews] > div > button';
const AVATAR_REMOVE = `${AREA} > button`;

const LIST = 'dropzone: several, in a list';
const TILES = 'dropzone: several';
const ONE = 'dropzone: size md, in a list';
const HELD = 'dropzone: nothing sent';

/**
 * [name, case, steps, own]: `own`, where the packages do otherwise, on purpose. `held`: without
 * `upload` they give the app the files themselves, where Blade gives an empty model. `leaves`:
 * a row removed with a click folds away and the focus goes to its neighbour (`focus`), as the
 * script means it and as it does with the Delete key; in Blade the click looks for the row
 * inside the button (Alpine's $el there), finds none, and the row is gone at once, the focus
 * with it. `lost`: an event Blade sends from a button its own state took away, so that no page
 * hears it. Each is pinned in tests/js/parity/dropzone-states.test.ts.
 */
export const DROPZONES = [
    ['at rest', 'dropzone: default', []],
    ['invalid, at rest', 'dropzone: invalid', []],
    ['disabled, at rest', 'dropzone: disabled', []],
    // Dragged over.
    ['files dragged over', 'dropzone: default', [{ dragenter: AREA }]],
    ['files dragged over its children', 'dropzone: default', [{ dragenter: AREA }, { dragenter: `${AREA} .nk-dz-copy` }, { dragleave: AREA }, { dragover: `${AREA} .nk-dz-copy` }]],
    ['files dragged over and away', 'dropzone: default', [{ dragenter: AREA }, { dragenter: `${AREA} .nk-dz-copy` }, { dragleave: AREA }, { dragleave: `${AREA} .nk-dz-copy` }]],
    ['files dragged over too fast for an enter', 'dropzone: default', [{ dragover: AREA }]],
    ['a text dragged over', 'dropzone: default', [{ dragenter: AREA, text: 'hello' }, { dragover: AREA, text: 'hello' }]],
    ['disabled: dragged over, dropped, picked', 'dropzone: disabled', [{ dragenter: AREA }, { dragover: AREA }, { drop: ['photo.png'] }, { pick: ['photo.png'] }, { pasteFiles: ['photo.png'] }]],
    ['full: dragged over', 'dropzone: several, a name, a limit', [{ pick: ['photo.png', 'icon.svg', 'view.jpg'] }, REST, { dragenter: AREA }, { dragover: AREA }]],
    // Taken.
    ['one picked', 'dropzone: default', [{ pick: ['photo.png'] }]],
    ['one picked, in place', 'dropzone: default', [{ pick: ['photo.png'] }, REST]],
    ['one dropped after a drag', 'dropzone: default', [{ dragenter: AREA }, { dragover: AREA }, { drop: ['photo.png'], on: AREA }]],
    ['one pasted', 'dropzone: default', [{ pasteFiles: ['photo.png'], on: AREA }]],
    ['nothing pasted', 'dropzone: default', [{ pasteFiles: [], on: AREA }]],
    ['one picked, then another', 'dropzone: default', [{ pick: ['photo.png'] }, { pick: ['view.jpg'] }]],
    ['two picked for one', 'dropzone: default', [{ pick: ['photo.png', 'view.jpg'] }]],
    ['tiles: three picked', TILES, [{ pick: ['photo.png', 'view.jpg', 'icon.svg'] }]],
    ['a list: every kind', LIST, [{ pick: ['photo.png', 'clip.mp4', 'song.mp3', 'report.pdf', 'notes.txt', 'data.csv', 'backup.tar.gz', 'LICENSE'] }]],
    ['a name with HTML in it', LIST, [{ pick: ['<img src=x onerror=alert(1)>.png'] }, { upload: 1, done: result('<b>x</b>.png') }]],
    ['one, in tiles', 'dropzone: one, in tiles', [{ pick: ['photo.png'] }, { upload: 1, done: result('photo.png') }]],
    ['no preview: picked, sent', 'dropzone: no preview', [{ pick: ['photo.png'] }, { upload: 1, done: result('photo.png') }]],
    ['compact from two', 'dropzone: several, any type', [{ pick: ['photo.png', 'notes.txt'] }]],
    ['not compact with one', 'dropzone: several, any type', [{ pick: ['photo.png'] }]],
    // Refused.
    ['too many', 'dropzone: several, a name, a limit', [{ pick: ['photo.png', 'view.jpg', 'icon.svg', 'photo.png'] }]],
    ['an empty one', 'dropzone: default', [{ pick: ['empty.png'] }]],
    ['too heavy', 'dropzone: several, a name, a limit', [{ pick: ['heavy.png', 'photo.png'] }]],
    ['of another type', 'dropzone: default', [{ pick: ['notes.txt'] }]],
    ['its types', 'dropzone: its types', [{ pick: ['data.csv'] }]],
    ['its types: one it does not take', 'dropzone: its types', [{ pick: ['LICENSE'] }]],
    ['twice the same', TILES, [{ pick: ['photo.png'] }, { pick: ['photo.png', 'view.jpg'] }]],
    ['a refusal put away', TILES, [{ pick: ['notes.txt', 'empty.png'] }, { click: '[data-slot=dropzone-rejections] li:nth-of-type(1) button' }]],
    ['a refusal gone with the next pick', TILES, [{ pick: ['notes.txt'] }, { pick: ['photo.png'] }]],
    ['a refusal told in a toast', 'dropzone: told in a toast', [{ pick: ['notes.txt'] }]],
    // Sent.
    ['on its way', ONE, [{ pick: ['report.pdf'] }, { upload: 1, progress: 40 }]],
    ['on its way, the time left', ONE, [{ pick: ['report.pdf'] }, { upload: 1, progress: 10, after: 2 }, { upload: 1, progress: 25, after: 3 }]],
    ['on its way, minutes left', ONE, [{ pick: ['report.pdf'] }, { upload: 1, progress: 1, after: 2 }]],
    ['sent', ONE, [{ pick: ['report.pdf'] }, { upload: 1, progress: 60, after: 1 }, { upload: 1, done: result('report.pdf', 123456) }]],
    ['two at once, the third waits', TILES, [{ pick: ['photo.png', 'view.jpg', 'icon.svg'] }, REST, { upload: 1, progress: 50 }]],
    ['the first sent, the third goes', TILES, [{ pick: ['photo.png', 'view.jpg', 'icon.svg'] }, REST, { upload: 1, done: result('photo.png') }, { upload: 3, progress: 20 }]],
    ['all sent, out of order', TILES, [{ pick: ['photo.png', 'view.jpg', 'icon.svg'] }, REST, { upload: 2, done: result('view.jpg') }, { upload: 3, done: result('icon.svg') }, { upload: 1, done: result('photo.png') }]],
    ['one at a time', LIST, [{ pick: ['photo.png', 'notes.txt'] }, REST, { upload: 1, done: result('photo.png') }]],
    ['a name: sent, posted', 'dropzone: several, a name, a limit', [{ pick: ['photo.png', 'icon.svg'] }, REST, { upload: 1, done: result('photo.png') }, { upload: 2, done: result('icon.svg') }]],
    ['one, a name: sent, posted', 'dropzone: its types', [{ pick: ['report.pdf'] }, { upload: 1, done: result('report.pdf') }]],
    // Failed.
    ['refused by the server', ONE, [{ pick: ['report.pdf'] }, { upload: 1, fail: [422, 'The file is not a report.'] }]],
    ['tiles: refused by the server', TILES, [{ pick: ['photo.png', 'view.jpg'] }, REST, { upload: 1, fail: [413, 'Too large for us.'] }]],
    ['a failure tried again by itself', ONE, [{ pick: ['report.pdf'] }, { upload: 1, progress: 70 }, { upload: 1, fail: [500, 'Down.'] }]],
    ['a failure tried again, then sent', ONE, [{ pick: ['report.pdf'] }, { upload: 1, fail: [503, 'Down.'] }, { wait: 360 }, { upload: 2, done: result('report.pdf') }]],
    ['failed three times', ONE, [{ pick: ['report.pdf'] }, { upload: 1, fail: [500, 'Down.'] }, { wait: 360 }, { upload: 2, fail: [429, 'Slow down.'] }, { wait: 660 }, { upload: 3, fail: [500, 'Down again.'] }]],
    ['tried again by hand', ONE, [{ pick: ['report.pdf'] }, REST, { upload: 1, fail: [422, 'No.'] }, { click: button(1) }]],
    ['tried again by hand, sent', ONE, [{ pick: ['report.pdf'] }, REST, { upload: 1, fail: [422, 'No.'] }, { click: button(1) }, { upload: 2, done: result('report.pdf') }], { lost: 'uploadSuccess' }],
    ['tiles: tried again by hand', TILES, [{ pick: ['photo.png'] }, REST, { upload: 1, fail: [422, 'No.'] }, { click: `${row(1)} > div:last-child button` }]],
    // Cancelled.
    ['cancelled', ONE, [{ pick: ['report.pdf'] }, REST, { upload: 1, progress: 30 }, { click: button(1) }]],
    ['cancelled between two tries', ONE, [{ pick: ['report.pdf'] }, REST, { upload: 1, fail: [500, 'Down.'] }, { click: button(1) }, { wait: 360 }]],
    ['tiles: cancelled', TILES, [{ pick: ['photo.png', 'view.jpg', 'icon.svg'] }, REST, { click: button(1) }]],
    // Removed.
    ['removed', ONE, [{ pick: ['report.pdf'] }, REST, { upload: 1, done: result('report.pdf') }, { click: button(1) }, REST], { leaves: 1 }],
    ['a list: the first removed, the focus kept', HELD, [{ pick: ['photo.png', 'notes.txt', 'report.pdf'] }, REST, { focus: button(1) }, { click: button(1) }, REST], { leaves: 1, focus: 'button Remove file — notes.txt', held: [['file photo.png', 'file notes.txt', 'file report.pdf'], ['file notes.txt', 'file report.pdf']] }],
    ['a list: the last removed, the focus kept', HELD, [{ pick: ['photo.png', 'notes.txt'] }, REST, { focus: button(2) }, { click: button(2) }, REST], { leaves: 1, focus: 'button Remove file — photo.png', held: [['file photo.png', 'file notes.txt'], ['file photo.png']] }],
    ['removed before it was sent', LIST, [{ pick: ['photo.png', 'notes.txt'] }, REST, { click: button(2) }, REST, { upload: 1, done: result('photo.png') }], { leaves: 1 }],
    ['all cleared', TILES, [{ pick: ['photo.png', 'view.jpg', 'icon.svg'] }, REST, { upload: 1, done: result('photo.png') }, { click: CLEAR }]],
    ['not removable', 'dropzone: not removable', [{ pick: ['photo.png', 'notes.txt'] }, REST, { upload: 1, fail: [422, 'No.'] }]],
    // The keys.
    ['the keys: down', HELD, [{ pick: ['photo.png', 'notes.txt', 'report.pdf'] }, REST, { focus: button(1) }, { key: 'ArrowDown', on: 'focused' }], { held: [['file photo.png', 'file notes.txt', 'file report.pdf']] }],
    ['the keys: down twice, up', HELD, [{ pick: ['photo.png', 'notes.txt', 'report.pdf'] }, REST, { focus: button(1) }, { key: 'ArrowDown', on: 'focused' }, { key: 'ArrowDown', on: 'focused' }, { key: 'ArrowUp', on: 'focused' }], { held: [['file photo.png', 'file notes.txt', 'file report.pdf']] }],
    ['the keys: past the first', HELD, [{ pick: ['photo.png', 'notes.txt'] }, REST, { focus: button(1) }, { key: 'ArrowUp', on: 'focused' }], { held: [['file photo.png', 'file notes.txt']] }],
    ['the keys: Delete', HELD, [{ pick: ['photo.png', 'notes.txt'] }, REST, { focus: button(1) }, { key: 'Delete', on: 'focused' }, REST], { held: [['file photo.png', 'file notes.txt'], ['file notes.txt']] }],
    ['the keys: Backspace on the clear button', HELD, [{ pick: ['photo.png', 'notes.txt'] }, REST, { focus: CLEAR }, { key: 'Backspace', on: 'focused' }], { held: [['file photo.png', 'file notes.txt']] }],
    // Held.
    ['held: picked', HELD, [{ pick: ['photo.png', 'notes.txt'] }], { held: [['file photo.png', 'file notes.txt']] }],
    ['held, one: picked, then another', 'dropzone: nothing sent, one', [{ pick: ['photo.png'] }, REST, { pick: ['notes.txt'] }], { held: ['file photo.png', 'file notes.txt'] }],
    ['held, one: removed', 'dropzone: nothing sent, one', [{ pick: ['photo.png'] }, REST, { click: button(1) }, REST], { leaves: 1, held: ['file photo.png', null] }],
    ['sent by hand: waiting', 'dropzone: sent by hand', [{ pick: ['photo.png', 'notes.txt'] }, REST]],
    // The avatar.
    ['avatar: at rest', 'dropzone: variant avatar', []],
    ['avatar: dragged over', 'dropzone: variant avatar', [{ dragenter: AREA }]],
    ['avatar: picked', 'dropzone: variant avatar', [{ pick: ['photo.png'] }]],
    ['avatar: another picked', 'dropzone: variant avatar', [{ pick: ['photo.png'] }, { pick: ['view.jpg'] }]],
    ['avatar: removed', 'dropzone: variant avatar', [{ pick: ['photo.png'] }, { click: AVATAR_REMOVE }]],
    ['avatar: refused', 'dropzone: variant avatar', [{ pick: ['notes.txt'] }]],
    ['avatar: refused by the server', 'dropzone: variant avatar', [{ pick: ['photo.png'] }, { upload: 1, fail: [422, 'No.'] }]],
    ['avatar: not removable, picked', 'dropzone: an avatar, not removable', [{ pick: ['photo.png'] }]],
].map(([name, kase, steps, own]) => ({ name: `dropzone: ${name}`, case: kase, steps, ...(own ? { own } : {}) }));

/** The events the script sends, and the props and events of the packages for them. */
export const DROPZONE_EVENTS = {
    'dropzone:change': 'added',
    'dropzone:rejected': 'rejected',
    'dropzone:removed': 'removed',
    'dropzone:cleared': 'cleared',
    'upload:success': 'uploadSuccess',
    'upload:error': 'uploadError',
};

/** What was heard, as it reads in the fixture: a file by its name, an id as ID, an error by its message. */
export const said = (value) =>
    JSON.parse(
        JSON.stringify(value ?? null, function (key, held) {
            const given = key === '' ? held : this[key];
            if (typeof File !== 'undefined' && given instanceof File) return `file ${given.name}`;
            if (given instanceof Error) return `error ${given.message}`;
            return key === 'uuid' && !String(given).startsWith('srv-') ? 'ID' : held;
        }),
    );

/** Where the focus is, by the button's name. */
export function dropzoneFocus(root) {
    const active = root.ownerDocument.activeElement;
    if (!active || !root.contains(active) || active === root) return null;
    return `${active.tagName.toLowerCase()} ${active.getAttribute('aria-label') ?? active.textContent.trim()}`;
}

/** A copy with what changes from run to run set down the same way: the ids, the dashes on the move. */
export function freezeDropzone(root) {
    const copy = freeze(root);
    for (const el of copy.querySelectorAll('[data-uuid]')) el.setAttribute('data-uuid', 'ID');
    for (const el of [...copy.querySelectorAll('[id$="-hint"], [aria-describedby$="-hint"]')]) for (const name of ['id', 'aria-describedby']) if (el.hasAttribute(name)) el.setAttribute(name, 'nk-dz-ID-hint');
    for (const el of copy.querySelectorAll('rect[stroke-dashoffset]')) if (el.getAttribute('stroke-dashoffset') !== '0') el.setAttribute('stroke-dashoffset', 'MOVING');

    return copy;
}

/** A row folding away: seen at first, not at last. */
export const leaving = (entry) => 'height' in entry.keyframes[0] && entry.keyframes.at(-1).opacity === 0;

/** A row coming in: it grows from no height. */
const entering = (entry) => entry.keyframes[0].height === '0px' && entry.keyframes[0].opacity === 0;

/** One state against Blade's: the markup in live mode, what the app and the server heard, the motion, the focus, the URLs given back. */
export function checkDropzoneState(state, mine, caught) {
    const own = state.own ?? {};
    compare(bladeRoot(state.html), freezeDropzone(mine), { live: true, svg: 'exact' });
    const heard = JSON.parse(JSON.stringify(caught));
    if (own.lost) assert.equal(heard.events.pop()[0], own.lost);
    // The toast: a window event in Blade, the provider's in the packages (dropzone-behaviour.mjs).
    assert.deepEqual(heard.events, state.events.filter(([name]) => name !== 'notify'), 'events');
    assert.deepEqual(heard.sets, own.held ?? state.sets, 'what the app was sent');
    for (const name of ['drags', 'uploads', 'revoked']) assert.deepEqual(heard[name], state[name], name);
    assert.equal(heard.focus, own.focus ?? state.focus, 'the focus');
    if (own.leaves) {
        assert.equal(heard.motion.filter(leaving).length, own.leaves, 'rows folding away');
        heard.motion = heard.motion.filter((entry) => !leaving(entry));
    }
    // An entrance over is let go of in the packages; Blade's holds the row's height.
    for (const entry of heard.motion) if (entering(entry) && entry.state === 'idle') entry.state = 'finished';
    assert.deepEqual(heard.motion, state.motion, 'the motion');
}
