import assert from 'node:assert/strict';

/**
 * The dropdown with the keyboard alone, the same in Blade, React and Vue: one Tab stop, which
 * says that it opens a menu and whether it is open, the arrows into the menu, Enter and Space
 * on an item, and the focus back. A `drive` gives `mount(name)`, a case of the markup fixtures
 * drawn (its element), and `run(fn)`, which acts and lets the page draw.
 */
const around = (root) => root.querySelector('.rounded-field');
const panelOf = () => document.querySelector('[id^=dropdown-panel-]');
const items = () => [...panelOf().querySelectorAll('[data-slot=dropdown-item]')];
const shown = () => panelOf().style.display !== 'none' && !panelOf().className.includes('nk-menu-leaving');
const at = () => document.activeElement?.textContent.trim() || document.activeElement?.tagName;
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const send = async (drive, el, name, type = 'keydown') => {
    const event = new window.KeyboardEvent(type, { key: name, code: name === ' ' ? 'Space' : name, bubbles: true, cancelable: true });
    await drive.run(() => void el.dispatchEvent(event));
    await drive.run(() => pause(80));

    return event;
};
const says = (el) => Object.fromEntries(['role', 'tabindex', 'aria-haspopup', 'aria-expanded', 'aria-controls', 'aria-disabled'].filter((name) => el.hasAttribute(name)).map((name) => [name, el.getAttribute(name)]));

const open = async (drive, name) => {
    const root = await drive.mount(name);
    await drive.run(() => pause(40));

    return root;
};

export const DROPDOWN_CHECKS = {
    'dropdown: Tab stops at the button it was given, which says that it opens a menu': async (drive) => {
        const root = await open(drive, 'dropdown: default');
        const button = root.querySelector('button');
        const controls = panelOf().id;
        assert.deepEqual(says(around(root)), {}, 'nothing on the element around it');
        assert.deepEqual(says(button), { 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-controls': controls });
        await drive.run(() => button.click());
        assert.deepEqual(says(button), { 'aria-haspopup': 'menu', 'aria-expanded': 'true', 'aria-controls': controls });
        await drive.run(() => button.click());
        assert.equal(button.getAttribute('aria-expanded'), 'false');
    },
    'dropdown: without a button in it, the element around is one': async (drive) => {
        const root = await open(drive, 'dropdown: position, slot attributes, wrapper class');
        const button = around(root);
        assert.deepEqual(says(button), { role: 'button', tabindex: '0', 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-controls': panelOf().id });
        await send(drive, button, 'Enter');
        assert.equal(button.getAttribute('aria-expanded'), 'true');
        assert.ok(shown());
    },
    'dropdown: disabled, it says so and stays shut': async (drive) => {
        const root = await open(drive, 'dropdown: disabled');
        const button = around(root);
        assert.equal(button.getAttribute('tabindex'), '-1');
        assert.equal(button.getAttribute('aria-disabled'), 'true');
        await send(drive, button, 'ArrowDown');
        assert.ok(!shown());
    },
    'dropdown: the arrows go into the menu, and the focus comes back to the button': async (drive) => {
        const root = await open(drive, 'dropdown: default');
        const button = root.querySelector('button');
        await drive.run(() => button.focus());
        const down = await send(drive, button, 'ArrowDown');
        assert.ok(down.defaultPrevented, 'the page does not scroll');
        assert.ok(shown(), 'the menu opens');
        assert.equal(at(), 'Rename', 'on its first item');
        await send(drive, document.activeElement, 'Escape');
        assert.ok(!shown());
        assert.ok(document.activeElement === button, `back on the button, not ${at()}`);
        await send(drive, button, 'ArrowUp');
        assert.equal(at(), 'Duplicate', 'or on its last');
        await send(drive, document.activeElement, 'Escape');
        // Open already, by Enter: the arrow only goes in.
        await send(drive, button, 'Enter');
        assert.ok(document.activeElement === button);
        await send(drive, button, 'ArrowDown');
        assert.ok(shown());
        assert.equal(at(), 'Rename');
        // Alpine's click.away minds a panel that has a size: none has one here.
        Object.defineProperty(panelOf(), 'offsetWidth', { configurable: true, value: 176 });
        await drive.run(() => document.body.click());
        assert.ok(document.activeElement === button, 'a click outside gives it back too');
    },
    'dropdown: in the body, its menu is reached with the arrows': async (drive) => {
        const root = await open(drive, 'dropdown: in a portal');
        const button = around(root);
        await drive.run(() => button.focus());
        await send(drive, button, 'ArrowDown');
        assert.equal(at(), 'Rename');
        await send(drive, document.activeElement, 'Escape');
        assert.ok(document.activeElement === button);
    },
    'dropdown: Enter and Space press an item, but not a greyed one': async (drive) => {
        await open(drive, 'dropdown: everything in the menu').then((root) => drive.run(() => root.querySelector('button').click()));
        const pressed = [];
        const listen = (event) => {
            const item = event.target.closest('[data-slot=dropdown-item]');
            if (item) pressed.push(item.textContent.trim());
            event.preventDefault();
        };
        document.addEventListener('click', listen, true);
        const [rename, archive, remove] = items();
        assert.deepEqual([rename, archive, remove].map((item) => [item.tagName, item.getAttribute('role')]), [['DIV', 'menuitem'], ['DIV', 'menuitem'], ['A', 'menuitem']]);
        const enter = await send(drive, rename, 'Enter');
        await send(drive, rename, ' ');
        await send(drive, archive, 'Enter');
        assert.deepEqual(pressed, ['Rename', 'Rename']);
        assert.ok(enter.defaultPrevented);
        const link = await send(drive, remove, 'Enter');
        assert.ok(!link.defaultPrevented, 'the browser follows a link by itself');
        await send(drive, remove, ' ');
        assert.deepEqual(pressed.slice(2), ['Delete'], 'with Space it does not');
        document.removeEventListener('click', listen, true);
    },
    'dropdown: Space is over once let go: no second click, which would shut the menu': async (drive) => {
        const root = await open(drive, 'dropdown: default');
        const button = root.querySelector('button');
        await send(drive, button, ' ');
        const up = await send(drive, button, ' ', 'keyup');
        assert.ok(up.defaultPrevented);
        assert.ok(shown());
    },
    'dropdown: what is taken off the button comes back, and what the page wrote on it stays': async (drive) => {
        const root = await open(drive, 'dropdown: default');
        const button = root.querySelector('button');
        // As a Livewire answer does: the server wrote none of it.
        await drive.run(() => ['aria-haspopup', 'aria-expanded', 'aria-controls'].forEach((name) => button.removeAttribute(name)));
        await drive.run(() => pause(10));
        assert.deepEqual(says(button), { 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-controls': panelOf().id });
        await drive.run(() => button.setAttribute('aria-haspopup', 'true'));
        await drive.run(() => button.click());
        assert.equal(button.getAttribute('aria-haspopup'), 'true');
        assert.equal(button.getAttribute('aria-expanded'), 'true');
        // The button gone, and a word in its place: the element around takes over.
        await drive.run(() => void button.setAttribute('tabindex', '-1'));
        await drive.run(() => pause(10));
        assert.equal(around(root).getAttribute('role'), 'button');
        assert.equal(around(root).getAttribute('tabindex'), '0');
        assert.equal(button.hasAttribute('aria-expanded'), false);
    },
};
