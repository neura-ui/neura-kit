import assert from 'node:assert/strict';

/**
 * The floating window in React and in Vue: what an app does with one it writes, and with those it
 * opens from code. Its engine has tests of its own (tests/js/floating-window), its markup is held
 * to Blade's. A package gives a `drive`: `one(props, parts)` → { open(on), props(more) } for a
 * written one, `manager(components)` → its hook's answer, `Note` (a component with a header, a
 * count and buttons), run(fn), and lang(messages) around what follows.
 */
const windows = () => [...document.querySelectorAll('.nk-window')];
const named = (name) => windows().find((el) => el.getAttribute('aria-label') === name);
const shown = (el) => Boolean(el) && el.style.display !== 'none';
const press = (drive, el) => drive.run(() => el.click());
const escape = (drive, el) => drive.run(() => el.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })));

/** The page is as wide as its window: happy-dom's own answer for an element is not the screen's. */
const wide = (check) => async (drive) => {
    Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, get: () => window.innerWidth });
    try {
        await check(drive);
    } finally {
        delete document.documentElement.clientWidth;
    }
};

/** A written one: in the body while open, its state the app's. */
const written = async (drive) => {
    const opener = document.createElement('button');
    document.body.append(opener);
    opener.focus();
    const closed = [];
    const one = await drive.one({ title: 'Notes', width: 400, height: 300, placement: 'top-left' }, () => closed.push('close'));
    assert.equal(windows().length, 0, 'nothing on the page while it is closed');
    await one.open(true);
    const el = named('Notes');
    assert.ok(el.parentElement === document.body);
    assert.deepEqual([el.style.left, el.style.top, el.style.width, el.style.height], ['16px', '16px', '400px', '300px']);
    assert.ok(el.hasAttribute('data-front'));
    assert.ok(document.activeElement === el, 'the focus goes in');
    await escape(drive, el);
    assert.deepEqual(closed, ['close']);
    assert.equal(windows().length, 0);
    assert.ok(document.activeElement === opener, 'and back');
    await one.open(true);
    await press(drive, named('Notes').querySelector('[data-window-close]'));
    assert.deepEqual(closed, ['close', 'close']);
    opener.remove();
};

/** Its options go on being read. */
const options = async (drive) => {
    const one = await drive.one({ title: 'Notes', width: 400, height: 300, placement: 'top-left' });
    await one.open(true);
    await one.props({ placement: 'bottom-right', width: 320 });
    const el = named('Notes');
    assert.deepEqual([el.style.left, el.style.width], [`${window.innerWidth - 320 - 16}px`, '320px']);
    await one.props({ title: 'Renamed' });
    await drive.run(() => new Promise((resolve) => setTimeout(resolve, 5)));
    assert.ok(named('Renamed'), 'its name follows its title');
    await one.props({ closeOnEscape: false, resizable: false });
    await escape(drive, el);
    assert.ok(named('Renamed'));
    assert.equal(el.querySelectorAll('[data-window-edge]').length, 0);
};

/** Opened from code: one component with the same props is one window. */
const opened = async (drive) => {
    const windowsOf = await drive.manager({ note: drive.Note });
    const first = await drive.run(() => windowsOf().open('note', { label: 'A' }, { width: 400 }));
    const second = await drive.run(() => windowsOf().open(drive.Note, { label: 'B' }));
    assert.notEqual(first, second);
    assert.deepEqual([windowsOf().ids, windowsOf().active], [[first, second], second]);
    assert.ok(named('B').hasAttribute('data-front'));
    await press(drive, named('A').querySelector('.add'));
    const el = named('A');
    assert.equal(await drive.run(() => windowsOf().open('note', { label: 'A' })), first);
    assert.equal(windows().length, 2);
    assert.ok(named('A') === el && el.hasAttribute('data-front'), 'as it is, in front');
    assert.equal(el.querySelector('.count').textContent, '1');
    assert.equal(windowsOf().active, first);
    await drive.run(() => named('B').dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true, button: 2 })));
    assert.equal(windowsOf().active, second, 'pressed, it is the one in front');
    assert.throws(() => windowsOf().open('nothing'), /No floating window is registered as "nothing"/);
};

const closing = async (drive) => {
    const windowsOf = await drive.manager({ note: drive.Note });
    const told = [];
    const open = (label, more = {}) => drive.run(() => windowsOf().open('note', { label }, { ...more, onClose: () => told.push(label) }));
    const a = await open('A');
    await open('B');
    await open('C');
    await press(drive, named('B').querySelector('.done'));
    assert.deepEqual([told, windowsOf().ids.length], [['B'], 2], 'from inside, its own');
    await drive.run(() => windowsOf().close(a));
    await drive.run(() => windowsOf().close(a));
    assert.deepEqual(told, ['B', 'A'], 'by its id, once');
    await open('D');
    await drive.run(() => windowsOf().close());
    assert.deepEqual(told, ['B', 'A', 'D'], 'the one in front');
    await open('E');
    await drive.run(() => windowsOf().closeAll());
    assert.deepEqual([told, windowsOf().ids, windowsOf().active, windows().length], [['B', 'A', 'D', 'E', 'C'], [], null, 0]);
};

/** `destroyOnClose: false`: closed, it is out of sight, and comes back as it was. */
const kept = async (drive) => {
    const windowsOf = await drive.manager({ note: drive.Note });
    for (const [destroyOnClose, count] of [[false, '1'], [true, '0']]) {
        const label = `Kept ${destroyOnClose}`;
        const open = () => drive.run(() => windowsOf().open('note', { label }, { destroyOnClose }));
        await open();
        await press(drive, named(label).querySelector('.add'));
        await drive.run(() => windowsOf().close());
        assert.equal(shown(named(label)), false);
        await open();
        assert.equal(shown(named(label)), true);
        assert.equal(named(label).querySelector('.count').textContent, count);
        await drive.run(() => windowsOf().closeAll());
    }
};

/** Its words are the app's language. */
const words = async (drive) => {
    const windowsOf = await drive.manager({ note: drive.Note }, true);
    await drive.run(() => windowsOf().open('note', { label: 'A' }));
    const labels = [...named('A').querySelectorAll('[data-window-bar], [data-window-bar] [data-window-expand], [data-window-close]')].map((el) => el.getAttribute('aria-label'));
    assert.deepEqual(labels, ['Fenêtre : les flèches la déplacent, avec Maj elles changent sa taille', 'Remplir l’écran', 'Reprendre sa taille', 'Fermer']);
};

export const WINDOW_CHECKS = {
    'one written on the page': wide(written),
    'its options change while it is open': wide(options),
    'opened from code': opened,
    'closed from code, from inside, all at once': closing,
    'kept while it is closed, or not': kept,
    'in French': words,
};
