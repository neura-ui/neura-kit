import assert from 'node:assert/strict';

/**
 * What a dialog does with the keyboard, and what a screen reader is told, in React and in Vue:
 * the focus goes into the one in front and stays in it, Escape is for that one, the focus goes
 * back to what opened it, and each dialog, field and switch has a name. A package gives a
 * `drive`: `show(draw)`, where `draw({ el, state, set, dialog })` returns the page: el(type,
 * props, ...children), the state and what changes it, the API of useDialog(); `run(fn)` acts
 * and lets the page draw; `items(draw)`, a Dropdown's items; `kit`.
 */
/** The one in front: a question goes over the rest. */
const front = () => ['alertdialog', 'dialog'].flatMap((role) => [...document.querySelectorAll(`[role="${role}"]`)].filter((el) => !el.closest('[inert]')).at(-1) ?? [])[0] ?? null;
const nameOf = (el) => {
    const ids = el.getAttribute('aria-labelledby')?.split(' ');

    return ids ? ids.map((id) => document.getElementById(id)?.textContent.trim() ?? `no #${id}`).join(' ') : el.getAttribute('aria-label');
};
const button = (label) => [...document.querySelectorAll('button, [tabindex="0"]')].find((el) => el.textContent.trim() === label);
const at = () => document.activeElement?.id || document.activeElement?.textContent.trim() || document.activeElement?.tagName;
const rest = (drive, ms = 60) => drive.run(() => new Promise((resolve) => setTimeout(resolve, ms)));
const key = async (drive, name, init = {}) => {
    await drive.run(() => document.activeElement.dispatchEvent(new window.KeyboardEvent('keydown', { key: name, code: name, keyCode: { Tab: 9, Escape: 27 }[name], bubbles: true, cancelable: true, ...init })));
    await rest(drive);
};
/** As from the keyboard: the button has the focus, then it is pressed. */
const press = async (drive, label) => {
    await drive.run(() => (button(label).focus(), button(label).click()));
    await rest(drive, 120);
};
const closed = async (drive) => {
    await rest(drive, 300);
    await rest(drive);
};

const page = ({ el, state, set, dialog }, kit) =>
    el('main', {},
        el('button', { type: 'button', id: 'opener', onClick: () => set({ modal: true }) }, 'Edit'),
        el('button', { type: 'button', id: 'other', onClick: () => set({ dialog: true }) }, 'Remove'),
        el(kit.Modal, { open: Boolean(state.modal), onClose: () => set({ modal: false }) },
            el(kit.ModalHeader, {}, el('h2', {}, 'Edit profile')),
            el(kit.ModalBody, {}, el('input', { id: 'name' }), el('button', { type: 'button', id: 'ask', onClick: () => dialog.confirm({ title: 'Leave?', message: 'It is not saved.' }) }, 'Ask')),
        ),
        el(kit.Dialog, { open: Boolean(state.dialog), title: 'Remove it', onClose: () => set({ dialog: false }) }, el('button', { type: 'button', id: 'yes' }, 'Yes')),
    );

const held = async (drive) => {
    await drive.show((tools) => page(tools, drive.kit));
    await press(drive, 'Edit');
    const modal = front();
    assert.equal(nameOf(modal), 'Edit profile', 'its header names it');
    assert.ok(modal.contains(document.activeElement), `the focus goes in, not ${at()}`);

    // The first and the last thing to press: Tab goes round.
    const items = [...modal.querySelectorAll('button, input')];
    await drive.run(() => items.at(-1).focus());
    await key(drive, 'Tab');
    assert.ok(document.activeElement === items[0], `Tab, from the last: the first, not ${at()}`);
    await key(drive, 'Tab', { shiftKey: true });
    assert.ok(document.activeElement === items.at(-1), `Shift and Tab, from the first: the last, not ${at()}`);

    await key(drive, 'Escape');
    await closed(drive);
    assert.ok(front() === null, 'Escape shuts it');
    assert.equal(at(), 'opener', 'and the focus is back on what opened it');
};

const question = async (drive) => {
    await drive.show((tools) => page(tools, drive.kit));
    await press(drive, 'Edit');
    await press(drive, 'Ask');
    const asked = front();
    assert.deepEqual([asked.getAttribute('role'), nameOf(asked)], ['alertdialog', 'Leave?']);
    assert.ok(asked.closest('[aria-hidden="true"]') === null, 'a screen reader sees it, over a modal that hides the rest');
    assert.ok(asked.contains(document.activeElement), `the focus goes to the question, not ${at()}`);
    await key(drive, 'Escape');
    await closed(drive);
    assert.equal(nameOf(front()), 'Edit profile', 'Escape was for the question alone');
    assert.equal(at(), 'ask', 'and the focus is back in the modal');
};

const titled = async (drive) => {
    await drive.show((tools) => page(tools, drive.kit));
    await press(drive, 'Remove');
    assert.equal(nameOf(front()), 'Remove it');
    await key(drive, 'Escape');
    await closed(drive);
    assert.equal(at(), 'other');
};

/** Without a header, the first heading; and always what the app says. */
const names = async (drive) => {
    const { Modal, ModalBody, Dialog } = drive.kit;
    const set = await drive.show(({ el, state }) => [
        el(Modal, { key: 1, open: state.which === 'heading' }, el(ModalBody, {}, el('h3', {}, 'Only a heading'))),
        el(Modal, { key: 2, open: state.which === 'given', 'aria-label': 'By the app' }, el(ModalBody, {}, el('h3', {}, 'Not this'))),
        el(Dialog, { key: 3, open: state.which === 'dialog', 'aria-label': 'Welcome' }, el('p', {}, 'Hello')),
    ]);
    for (const [which, name] of [['heading', 'Only a heading'], ['given', 'By the app'], ['dialog', 'Welcome']]) {
        await set({ which });
        await rest(drive, 120);
        assert.equal(nameOf(front()), name);
        await set({ which: null });
        await closed(drive);
    }
};

/** A Dropdown drawn in the body is outside the modal: it has the focus all the same. */
const menu = async (drive) => {
    const { Modal, ModalBody, Dropdown, DropdownItem } = drive.kit;
    await drive.show(({ el, state, set }) => [
        el('button', { key: 1, type: 'button', onClick: () => set({ open: true }) }, 'Edit'),
        el(Modal, { key: 2, open: Boolean(state.open), onClose: () => set({ open: false }) },
            el(ModalBody, {}, el('input', { id: 'name' }), drive.items(Dropdown, { portal: true, button: 'More' }, () => el(DropdownItem, {}, 'Rename'))),
        ),
    ]);
    await press(drive, 'Edit');
    await press(drive, 'More');
    const list = [...document.querySelectorAll('[role="menu"]')].find((el) => el.textContent.includes('Rename'));
    assert.ok(front().contains(list) === false, 'it is out of the modal');
    await key(drive, 'ArrowDown');
    assert.ok(list.contains(document.activeElement), `the arrows go to its items, not ${at()}`);
    await key(drive, 'Escape');
    await closed(drive);
    assert.equal(at(), 'More', 'Escape shuts the menu, and its button has the focus again');
    assert.ok(front() !== null, 'the modal stays');
};

/** A label beside a field names it; what the app names is left alone. */
const fields = async (drive) => {
    const { Field, Label, Input, Switch } = drive.kit;
    await drive.show(({ el }) => [
        el(Field, { key: 1 }, el(Label, {}, 'Email'), el(Input, { id: 'mail' })),
        el(Field, { key: 2 }, el(Label, {}, 'Named by the label'), el(Input, { id: 'given', 'aria-label': 'By the app' })),
        el(Field, { key: 3 }, el(Label, {}, 'News'), el(Switch, {})),
        el(Switch, { key: 4, 'aria-label': 'Night mode' }),
    ]);
    await rest(drive);
    assert.deepEqual(['mail', 'given'].map((id) => nameOf(document.getElementById(id))), ['Email', 'By the app']);
    assert.deepEqual([...document.querySelectorAll('[role="switch"]')].map(nameOf), ['News', 'Night mode']);
};

export const DIALOG_CHECKS = {
    'the focus stays in a modal, and goes back': held,
    'a question over a modal': question,
    'a dialog is named by its title': titled,
    'a dialog without a title': names,
    'a menu drawn out of its modal': menu,
    'a label names its field': fields,
};
