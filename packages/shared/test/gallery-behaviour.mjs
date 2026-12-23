import assert from 'node:assert/strict';

/**
 * What the gallery's states (gallery-states.json) cannot show, checked the same way in React and
 * Vue: its viewer's buttons with the keys off (Blade's only send the page's events, which it then
 * does not hear: dead), a viewer shut within its trap's 15 ms (Blade's trap still comes on later,
 * hiding the page and holding Tab), opened again within 300 ms of shutting (Blade's loses its
 * picture), the focus given back, new props, and the gallery taken away while open. `drive` is
 * each package's: mount(props), play(el, steps), pause(ms), now(fn) (fn run as an event is).
 */

const IMAGES = [{ url: '/img/a.jpg', alt: 'A lake' }, { photo: '/img/b.jpg', caption: 'A hill', url: '/img/b-small.jpg' }, { src: '/img/c.jpg' }];
const at = (path) => `http://localhost${path}`;
const shown = (drive, gallery) => gallery.viewer().querySelector('img').getAttribute('src');
const open = (n) => ({ click: `img[data-index="${n}"]` });
const NEXT = { click: 'button[aria-label="Next image"]' };
const PREV = { click: 'button[aria-label="Previous image"]' };
const SETTLED = { wait: 400 };
const page = (root) => root.ownerDocument.documentElement;

export async function checkGalleryButtonsKeysOff(drive) {
    const gallery = await drive.mount({ images: IMAGES, keyboardNavigation: false });
    const root = gallery.current();
    await drive.play(root, [open(2), SETTLED, NEXT]);
    assert.equal(shown(drive, gallery), at('/img/c.jpg'), 'its Next button moves it');
    await drive.play(root, [PREV, PREV]);
    assert.equal(shown(drive, gallery), at('/img/a.jpg'), 'and its Previous button');
    await drive.play(root, [{ keyup: 'ArrowRight' }, { emit: 'image-gallery-next' }]);
    assert.equal(shown(drive, gallery), at('/img/a.jpg'), 'the arrows and the page do not');
    await drive.play(root, [{ key: 'Escape', on: 'focused' }, SETTLED]);
    await gallery.unmount();
}

export async function checkGalleryQuickShut(drive) {
    const gallery = await drive.mount({ images: IMAGES });
    const root = gallery.current();
    const window = root.ownerDocument.defaultView;
    // Opened, then shut 5 ms later (play waits 20 ms after a step: these go by hand).
    await drive.now(() => root.querySelector('img[data-index="2"]').click());
    await drive.pause(5);
    await drive.now(() => root.ownerDocument.body.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })));
    await drive.pause(100);
    assert.equal(root.parentElement.hasAttribute('aria-hidden'), false, 'the page not hidden');
    assert.equal(page(root).style.overflow, '', 'its scroll given back');
    const tab = new window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    root.ownerDocument.body.dispatchEvent(tab);
    assert.equal(tab.defaultPrevented, false, 'Tab free');
    await gallery.unmount();
}

export async function checkGalleryNewProps(drive) {
    const gallery = await drive.mount({ images: IMAGES });
    await gallery.update({ images: [IMAGES[0], IMAGES[2]], keyboardNavigation: false, columns: 2 });
    let root = gallery.current();
    assert.equal(root.querySelectorAll('li').length, 2, 'its new pictures');
    assert.match(root.querySelector('ul').className, /grid-cols-2 gap-5/);
    await drive.play(root, [open(2), SETTLED, { keyup: 'ArrowRight' }]);
    assert.equal(shown(drive, gallery), at('/img/c.jpg'), 'the keys off');
    await drive.play(root, [NEXT]);
    assert.equal(shown(drive, gallery), at('/img/a.jpg'), 'round to the first of two');
    await gallery.update({ images: [IMAGES[0], IMAGES[2]], keyboardNavigation: true, columns: 2 });
    root = gallery.current();
    await drive.play(root, [{ keyup: 'ArrowRight' }]);
    assert.equal(shown(drive, gallery), at('/img/c.jpg'), 'the keys on again');
    await drive.play(root, [{ key: 'Escape', on: 'focused' }, SETTLED]);
    await gallery.unmount();
}

export async function checkGalleryUnmount(drive) {
    const gallery = await drive.mount({ images: IMAGES });
    const root = gallery.current();
    const host = root.parentElement;
    const document = root.ownerDocument;
    await drive.play(root, [open(2), SETTLED]);
    assert.equal(page(root).style.overflow, 'hidden');
    assert.equal(host.getAttribute('aria-hidden'), 'true');
    await gallery.unmount();
    await drive.pause(30);
    assert.equal(page(root).style.overflow, '', 'its scroll given back');
    assert.equal(page(root).style.paddingRight, '');
    assert.equal(host.hasAttribute('aria-hidden'), false, 'the page shown again');
    assert.equal([...document.body.children].some((el) => el.classList.contains('cursor-zoom-out')), false, 'its viewer gone');
    const tab = new document.defaultView.KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    document.body.dispatchEvent(tab);
    assert.equal(tab.defaultPrevented, false, 'Tab free');
    document.body.dispatchEvent(new document.defaultView.KeyboardEvent('keyup', { key: 'ArrowRight', bubbles: true }));
}

export async function checkGalleryQuickReopen(drive) {
    const gallery = await drive.mount({ images: IMAGES });
    const root = gallery.current();
    // An Escape for something else, the viewer shut: Blade's arms its 300 ms all the same.
    await drive.play(root, [{ key: 'Escape', on: 'focused' }, open(3), SETTLED]);
    assert.equal(shown(drive, gallery), at('/img/c.jpg'), 'opened after an Escape elsewhere, its picture kept');
    await drive.play(root, [{ key: 'Escape', on: 'focused' }, SETTLED]);
    await drive.play(root, [open(2), SETTLED, { key: 'Escape', on: 'focused' }, { wait: 100 }, open(1), SETTLED]);
    assert.equal(shown(drive, gallery), at('/img/a.jpg'), 'its picture kept');
    await drive.play(root, [{ key: 'Escape', on: 'focused' }, SETTLED]);
    assert.equal(gallery.viewer().querySelector('img').hasAttribute('src'), false, 'nulled once shut for good');
    await gallery.unmount();
}

export async function checkGalleryFocusBack(drive) {
    const document = globalThis.document;
    const outside = document.createElement('button');
    outside.textContent = 'Before';
    document.body.appendChild(outside);
    const gallery = await drive.mount({ images: IMAGES });
    const root = gallery.current();
    outside.focus();
    await drive.play(root, [open(2), SETTLED]);
    assert.equal(document.activeElement?.getAttribute('aria-label'), 'Previous image', 'in the viewer');
    await drive.play(root, [{ key: 'Escape', on: 'focused' }, SETTLED]);
    assert.equal(document.activeElement, outside, 'back on the button');
    await gallery.unmount();
    outside.remove();
}
