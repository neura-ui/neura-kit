import assert from 'node:assert/strict';

/**
 * The float button's menu, the way back to the top and the sidebar's edge in React and in Vue: that
 * what the shared engines say is drawn, and told to the app. The engines have tests of their own
 * (tests/js/float-button, tests/js/layout). A package gives a `drive`: run(fn), and
 * over(el, 'pointerenter' | 'pointerleave', pointerType), menu(props, { controlled }) →
 * { root, told, chosen, set(props), leave() },
 * top(props, box) → the button's element, shell(props) → { root, set(props), leave() }.
 */
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const isOpen = (root) => root.hasAttribute('data-open');
const button = (root) => root.querySelector('[aria-haspopup="menu"]');
const actions = (root) => [...root.querySelectorAll('[role="menuitem"]')];
const focused = () => (document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent ?? '').replace(/\s+/g, ' ').trim();
const pointer = (type, more = {}) => new window.PointerEvent(type, { bubbles: !/enter|leave/.test(type), cancelable: true, button: 0, pointerId: 1, pointerType: 'mouse', ...more });
/** A press: `detail` is 0 when it comes from the keyboard, as in a browser. */
const press = (drive, el, by = 'mouse') =>
    drive.run(() => {
        if (by) el.dispatchEvent(pointer('pointerdown', { pointerType: by }));
        el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, detail: by ? 1 : 0 }));
    });
const key = async (drive, name, el = document.activeElement, more = {}) => {
    const event = new window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...more });
    await drive.run(() => el.dispatchEvent(event));
    return event.defaultPrevented;
};

/** Pressed, it opens, says so, and an action chosen closes it once it has done its work. */
const menu = async (drive) => {
    const { root, told, chosen } = await drive.menu({});
    assert.equal(button(root).getAttribute('aria-expanded'), 'false');
    await press(drive, button(root));
    assert.ok(isOpen(root));
    assert.equal(button(root).getAttribute('aria-expanded'), 'true');
    assert.equal(button(root).getAttribute('aria-controls'), root.querySelector('[role="menu"]').id);
    await press(drive, actions(root)[2]);
    assert.ok(isOpen(root), 'a disabled one does nothing');
    await press(drive, actions(root)[0]);
    assert.deepEqual([isOpen(root), chosen, told], [false, ['Document'], [true, false]]);
    await press(drive, button(root));
    await press(drive, actions(root)[3]);
    assert.deepEqual(chosen, ['Document', 'Import'], 'one written inside');
    await press(drive, button(root));
    await drive.run(() => document.body.dispatchEvent(pointer('pointerdown')));
    assert.ok(!isOpen(root), 'a press anywhere else');
};

/** The keys of a menu button. */
const keys = async (drive) => {
    const { root } = await drive.menu({});
    button(root).focus();
    await press(drive, button(root), null);
    assert.equal(focused(), 'Document');
    await key(drive, 'ArrowDown');
    await key(drive, 'ArrowDown');
    assert.equal(focused(), 'Import', 'the disabled one is passed over');
    await key(drive, 'ArrowDown');
    assert.equal(focused(), 'Document', 'round');
    let heard = 0;
    const above = (event) => (heard += event.key === 'Escape' ? 1 : 0);
    document.addEventListener('keydown', above);
    assert.ok(await key(drive, 'Escape'));
    assert.ok(!isOpen(root) && document.activeElement === button(root));
    assert.equal(await key(drive, 'Escape'), false);
    document.removeEventListener('keydown', above);
    assert.equal(heard, 1, 'open, Escape is its own; closed, it is for what it is in');
    await key(drive, 'ArrowUp');
    assert.equal(focused(), 'Import', 'opened upwards, on the last');
    await press(drive, document.activeElement, null);
    assert.ok(document.activeElement === button(root), 'the button has the focus back');
};

/** The app holds `open`. */
const controlled = async (drive) => {
    const { root, told, set } = await drive.menu({ open: true }, { controlled: true });
    assert.ok(isOpen(root));
    await press(drive, button(root));
    assert.deepEqual([isOpen(root), told], [false, [false]]);
    await set({ open: true });
    assert.ok(isOpen(root));

    const kept = await drive.menu({ open: false });
    await press(drive, button(kept.root));
    assert.deepEqual([isOpen(kept.root), kept.told], [false, [true]], 'an app that says no is heard');
    await press(drive, button(kept.root));
    assert.deepEqual(kept.told, [true, true], 'and asked again');
};

/** A mouse opens it by coming, closes it by leaving. */
const hover = async (drive) => {
    const { root, leave, told } = await drive.menu({ trigger: 'hover', direction: 'left' });
    const over = (type, pointerType) => drive.run(() => drive.over(root, type, pointerType));
    await over('pointerenter', 'mouse');
    assert.ok(isOpen(root));
    await press(drive, button(root));
    assert.ok(isOpen(root), 'the mouse that opened it does not close it');
    await over('pointerleave', 'mouse');
    await drive.run(() => wait(260));
    assert.ok(!isOpen(root));
    await over('pointerenter', 'touch');
    assert.ok(!isOpen(root));
    // Taken off the page with its timer running: nobody is told.
    await over('pointerenter', 'mouse');
    await over('pointerleave', 'mouse');
    const before = told.length;
    await leave();
    await drive.run(() => wait(240));
    assert.equal(told.length, before);
};

/** Back to top: it comes with the scroll of what is around it. */
const top = async (drive) => {
    const box = document.createElement('div');
    box.style.overflowY = 'auto';
    Object.defineProperties(box, { clientHeight: { value: 100 }, scrollHeight: { value: 1100 } });
    const went = [];
    box.scrollTo = (to) => went.push(to.top);
    document.body.append(box);
    const el = await drive.top({ after: 200, progress: true }, box);
    const to = (px) => drive.run(() => ((box.scrollTop = px), box.dispatchEvent(new window.Event('scroll'))));
    assert.equal(el.style.display, 'none');
    await to(200);
    assert.equal(el.style.display, 'none', 'not yet');
    await to(500);
    await drive.run(() => wait(60));
    assert.notEqual(el.style.display, 'none');
    assert.equal(el.querySelector('.nk-fab-ring').style.getPropertyValue('--nk-fab-progress'), '0.5');
    assert.equal(el.querySelector('button').getAttribute('aria-label'), 'Back to top');
    await press(drive, el.querySelector('button'), null);
    assert.deepEqual(went, [0]);
    assert.ok(document.activeElement === box, 'Tab starts again from the top');
    await to(0);
    // React draws what a timer says once its own act() is over: by short waits.
    for (let turn = 0; turn < 60 && el.style.display !== 'none'; turn++) await drive.run(() => wait(20));
    assert.equal(el.style.display, 'none');
    box.remove();
};

const size = () => document.documentElement.style.getPropertyValue('--nk-sidebar-size');
const KEPT = '_x_sidebarWidth';
const FOLDED = '_x_collapsedSidebar';
async function page(drive, props = {}, screen = {}) {
    localStorage.removeItem(KEPT);
    localStorage.removeItem(FOLDED);
    document.documentElement.removeAttribute('style');
    const shell = await drive.shell({ width: 280, minWidth: 220, maxWidth: 400, ...props }, screen);
    const { root } = shell;
    const handle = root.querySelector('[role="separator"]');
    const folded = () => root.hasAttribute('data-collapsed');
    root.querySelector('[data-slot="sidebar"]').getBoundingClientRect = () => {
        const width = folded() ? 64 : parseFloat(size());
        return { left: 0, right: width, width };
    };
    const send = (type, x, more) => drive.run(() => handle.dispatchEvent(pointer(type, { clientX: x, ...more })));
    return { ...shell, handle, folded, send };
}

/** The sidebar's edge: dragged, folded, remembered. */
const edge = async (drive) => {
    const { handle, send, folded } = await page(drive);
    assert.deepEqual([size(), localStorage.getItem(KEPT)], ['280px', null]);
    await send('pointerdown', 283);
    await send('pointermove', 333);
    assert.deepEqual([size(), handle.getAttribute('aria-valuenow')], ['330px', '330']);
    await send('pointermove', 100);
    assert.ok(folded(), 'dragged past its least width');
    await send('pointermove', 180);
    assert.ok(!folded());
    assert.equal(size(), '220px');
    await send('pointerup', 180);
    assert.equal(localStorage.getItem(KEPT), '220');
    assert.ok(!document.documentElement.hasAttribute('data-nk-sidebar-dragged'));
    await key(drive, 'End', handle);
    assert.equal(size(), '400px');
    assert.ok(await key(drive, 'Enter', handle));
    assert.ok(folded());
    await key(drive, 'ArrowLeft', handle);
    assert.ok(!folded());
    await drive.run(() => handle.dispatchEvent(new window.MouseEvent('dblclick', { bubbles: true })));
    assert.deepEqual([size(), handle.getAttribute('aria-valuenow')], ['280px', '280']);
};

/** Under a finger, a tap on the sidebar's empty room folds it; one on its edge does not. */
const finger = async (drive) => {
    const { root, handle, folded } = await page(drive, {}, { coarse: true });
    await drive.run(() => handle.click());
    assert.ok(!folded(), 'on the edge');
    await drive.run(() => root.querySelector('[data-slot="sidebar"]').click());
    assert.ok(folded(), 'on the empty room');
};

/** A sidebar that does not fold keeps its least width; gone in the middle of a drag, it lets go. */
const fixed = async (drive) => {
    const { send, folded, handle, leave } = await page(drive, { collapsable: false });
    await send('pointerdown', 280);
    await send('pointermove', 10);
    assert.deepEqual([folded(), size()], [false, '220px']);
    assert.equal(await key(drive, 'Enter', handle), false);
    assert.ok(document.documentElement.hasAttribute('data-nk-sidebar-dragged'));
    await leave();
    assert.ok(!document.documentElement.hasAttribute('data-nk-sidebar-dragged'));
    await drive.run(() => window.dispatchEvent(pointer('pointermove', { clientX: 390 })));
    assert.equal(size(), '220px');
};

/** The width of the visit before, within the limits of today. */
const kept = async (drive) => {
    const { set } = await page(drive);
    localStorage.setItem(KEPT, '390');
    await set({ maxWidth: 360 });
    assert.equal(size(), '360px');
};

export const CORNER_CHECKS = {
    'the menu opens, and an action closes it': menu,
    'the menu by its keys': keys,
    'the menu held by the app': controlled,
    'the menu under a mouse': hover,
    'back to top': top,
    "the sidebar's edge": edge,
    "the sidebar's edge under a finger": finger,
    'a sidebar that does not fold': fixed,
    'a width that was kept': kept,
};
