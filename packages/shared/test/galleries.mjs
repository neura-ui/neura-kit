import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bladeRoot, compare } from './markup.mjs';
import { freeze, teleported } from './live.mjs';

/**
 * The image gallery's states: tests/fixtures/gallery-states.json, from
 * tests/js/parity/gallery-states.test.ts (its described cases in tests/fixtures/markup.json, run
 * by Alpine with @alpinejs/focus), played and checked here by
 * packages/{react,vue}/test/image-gallery.test.mjs.
 */

export const galleryStates = () => JSON.parse(readFileSync(new URL('../../../tests/fixtures/gallery-states.json', import.meta.url), 'utf8'));

const open = (n) => ({ click: `img[data-index="${n}"]` });
const NEXT = { click: 'button[aria-label="Next image"]' };
const PREV = { click: 'button[aria-label="Previous image"]' };
const ESCAPE = { key: 'Escape', on: 'focused' };
// Past the viewer's transitions, its trap (15 ms) and the 300 ms after it shuts.
const SETTLED = { wait: 400 };

/** [name, case, steps, extra]: `manual` frames by hand (stubMotion). */
export const GALLERIES = [
    ['at rest', 'image gallery: pictures', []],
    ['opened', 'image gallery: pictures', [open(2), SETTLED]],
    ['opened, a frame in', 'image gallery: pictures', [open(2), { tick: 1 }], { manual: true }],
    ['opened, two frames in', 'image gallery: pictures', [open(2), { tick: 2 }], { manual: true }],
    ['opened, its frames run', 'image gallery: pictures', [open(2), { tick: true }, SETTLED], { manual: true }],
    ['the next', 'image gallery: pictures', [open(2), SETTLED, NEXT]],
    ['the next, round to the first', 'image gallery: pictures', [open(3), SETTLED, NEXT]],
    ['the one before, round to the last', 'image gallery: pictures', [open(1), SETTLED, PREV]],
    ['the right arrow', 'image gallery: pictures', [open(2), SETTLED, { keyup: 'ArrowRight' }]],
    ['the left arrow', 'image gallery: pictures', [open(2), SETTLED, { keyup: 'ArrowLeft' }]],
    ['the page asks for the one before', 'image gallery: pictures', [open(2), SETTLED, { emit: 'image-gallery-prev' }]],
    ['Escape', 'image gallery: pictures', [open(2), SETTLED, ESCAPE, SETTLED]],
    ['Escape, a frame out', 'image gallery: pictures', [open(2), { tick: true }, SETTLED, ESCAPE, { tick: 1 }], { manual: true }],
    ['Escape, two frames out', 'image gallery: pictures', [open(2), { tick: true }, SETTLED, ESCAPE, { tick: 2 }], { manual: true }],
    ['a click on the backdrop', 'image gallery: pictures', [open(2), SETTLED, { click: '.fixed.cursor-zoom-out' }, SETTLED]],
    ['a click on the picture', 'image gallery: pictures', [open(2), SETTLED, { click: 'img.object-contain' }, SETTLED]],
    ['shut, the arrows still move it', 'image gallery: pictures', [open(2), SETTLED, ESCAPE, SETTLED, { keyup: 'ArrowRight' }]],
    ['opened again', 'image gallery: pictures', [open(2), SETTLED, ESCAPE, SETTLED, open(1), SETTLED]],
    ['no keys: the arrows and the page do nothing', 'image gallery: no keys, its class', [open(2), SETTLED, { keyup: 'ArrowRight' }, { emit: 'image-gallery-next' }]],
    ['no keys: Escape', 'image gallery: no keys, its class', [open(2), SETTLED, ESCAPE, SETTLED]],
    ['empty: the arrows', 'image gallery: empty', [{ keyup: 'ArrowRight' }, { emit: 'image-gallery-prev' }]],
    ['two columns, opened', 'image gallery: two columns, gap, ratio', [open(1), SETTLED]],
].map(([name, kase, steps, extra = {}]) => ({ name: `gallery: ${name}`, case: kase, steps, ...extra }));

const describe = (el, viewer) => {
    if (!el || el === el.ownerDocument.body) return null;
    if (el === viewer) return 'the viewer';
    const label = el.getAttribute('aria-label');
    return `${el.tagName.toLowerCase()}${label ? `[aria-label=${label}]` : ''}`;
};

/**
 * What the page shows besides the gallery: its scroll (the trap's noscroll), what is hidden from
 * screen readers (its inert: the host and anything else in the body), where the focus is.
 */
export function galleryPage(root, viewer) {
    const document = root.ownerDocument;
    const html = document.documentElement;
    const host = root.parentElement;
    return {
        scroll: { overflow: html.style.overflow, paddingRight: html.style.paddingRight },
        hidden: [...document.body.children].filter((el) => el.getAttribute('aria-hidden') === 'true').map((el) => (el === host ? 'the gallery' : el === viewer ? 'the viewer' : el.tagName.toLowerCase())),
        focus: describe(document.activeElement, viewer),
    };
}

/** What the page heard: the window's image-gallery-next and image-gallery-prev. */
export function listenGalleries(window) {
    const heard = [];
    for (const name of ['image-gallery-next', 'image-gallery-prev']) window.addEventListener(name, () => heard.push(name));
    return heard;
}

/** The state against what the component drew (`mine`, its viewer in the body) and what the page caught. */
export function checkGalleryState(state, mine, host, caught) {
    const viewers = teleported(mine.ownerDocument, host);
    compare(bladeRoot(state.html), freeze(mine), { live: true, bladeTeleported: [bladeRoot(state.viewer)], teleported: viewers.map(freeze) });
    assert.deepEqual(caught.page, state.page, 'the page: its scroll, what is hidden, the focus');
    assert.deepEqual(caught.heard, state.heard, 'what the page heard');
}
