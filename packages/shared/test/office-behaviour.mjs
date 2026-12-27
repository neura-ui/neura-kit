import assert from 'node:assert/strict';

/**
 * The spreadsheet and the deck in React and in Vue: what an app gives them and hears of them. What
 * they do themselves has tests of its own (tests/js/sheets, tests/js/slides), and their box is held to
 * Blade's. A package gives a `drive`: run(fn), and one(kind, props, { french, form }) → { host, told,
 * handle(), set(props), leave() }, where `told` holds the values, the selections and the titles heard,
 * and `hold` makes the app keep the value it hears.
 */
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const plain = (value) => JSON.parse(JSON.stringify(value));

async function drawn(drive, host) {
    for (let turn = 0; turn < 100 && !host.querySelector('.nk-sheets-stage, .nk-slides-body'); turn++) await drive.run(() => wait(10));
    assert.ok(host.querySelector('.nk-sheets-stage, .nk-slides-body'), 'its script has drawn it');
}
async function shown(drive, kind, props, more) {
    const one = await drive.one(kind, { debounce: 20, ...props }, more);
    await drawn(drive, one.host);

    return one;
}
const cell = (host, name) => host.querySelector(`[data-cell="${name}"]`)?.textContent ?? null;
const press = (host, key, more = {}) => host.querySelector('.nk-sheets-input').dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more }));
/** Written in the cell picked, and left with Enter. */
async function write(drive, host, text) {
    await drive.run(() => {
        const field = host.querySelector('.nk-sheets-input');
        field.focus();
        field.value = text;
        field.setSelectionRange(text.length, text.length);
        field.dispatchEvent(new window.Event('input', { bubbles: true }));
        press(host, 'Enter');
    });
}
const settled = (drive) => drive.run(() => wait(60));
const field = (host) => host.querySelector('input[type="hidden"]');
const cellsOf = (book) => plain(book).sheets[0].cells;

const BOOK = { data: [['Desk', 240], ['Lamp', 60]] };

/** The app is told of the whole book once, and the form's field has it. */
const change = async (drive) => {
    const { host, told } = await shown(drive, 'sheets', { value: BOOK, name: 'budget', title: 'Budget' }, { hold: true });
    assert.deepEqual([cell(host, 'A1'), cell(host, 'B2')], ['Desk', '60']);
    assert.deepEqual(JSON.parse(field(host).value), BOOK, 'before any change, the field has what was given');
    await write(drive, host, 'Table');
    await settled(drive);
    assert.equal(told.values.length, 1);
    assert.equal(cellsOf(told.values[0]).A1.value ?? cellsOf(told.values[0]).A1, 'Table');
    assert.deepEqual(JSON.parse(field(host).value), plain(told.values[0]));
    assert.deepEqual(told.selections.at(-1), { sheet: 'Sheet 1', cell: 'A2', ranges: ['A2'] });
};

/** Our own change coming back is not another book: what was done can still be undone. */
const undo = async (drive) => {
    const { host, told, set } = await shown(drive, 'sheets', { value: BOOK }, { hold: true });
    await write(drive, host, 'Table');
    await settled(drive);
    // As a server gives it back: another object, its keys in another order.
    await set({ value: Object.fromEntries(Object.entries(plain(told.values[0])).reverse()) });
    assert.equal(cell(host, 'A1'), 'Table');
    await drive.run(() => press(host, 'z', { ctrlKey: true }));
    assert.equal(cell(host, 'A1'), 'Desk', 'undone');
};

/** The app changes the book; one it gives again as it was changes nothing. */
const given = async (drive) => {
    const { host, set } = await shown(drive, 'sheets', { value: BOOK });
    await write(drive, host, 'Table');
    await settled(drive);
    await set({ value: plain(BOOK), title: 'Prices' });
    assert.equal(cell(host, 'A1'), 'Table', 'the same book in another object');
    await set({ value: { data: [['Chair']] } });
    assert.deepEqual([cell(host, 'A1'), cell(host, 'A2')], ['Chair', null]);
};

/** Without `value`, it keeps its book; other options draw it again on it. */
const options = async (drive) => {
    const { host, set, told, handle } = await shown(drive, 'sheets', { defaultValue: BOOK, title: 'Budget' });
    await write(drive, host, 'Table');
    await set({ readOnly: true, toolbar: false });
    assert.equal(cell(host, 'A1'), 'Table', 'on the same book');
    assert.equal(told.values.length, 1, 'and the app has what was not told yet');
    assert.equal(host.querySelectorAll('.nk-sheets-stage').length, 1);
    assert.ok(host.querySelector('.nk-sheets-input').readOnly);
    assert.equal(host.querySelector('.nk-doc-name').localName, 'span', 'a name to read');
    await set({ readOnly: false });
    const name = host.querySelector('input.nk-doc-name');
    const engine = handle().engine();
    await drive.run(() => {
        name.focus();
        name.value = 'Prices';
        name.dispatchEvent(new window.Event('input', { bubbles: true }));
        name.blur();
    });
    assert.deepEqual(told.titles, ['Prices']);
    // The app takes the name: nothing is drawn again.
    await set({ title: 'Prices' });
    assert.ok(handle().engine() === engine);
    await set({ title: 'Costs' });
    assert.equal(host.querySelector('input.nk-doc-name').value, 'Costs');
    await set({ menubar: false });
    assert.equal(host.querySelector('.nk-doc-name'), null);
};

/** A form sent at once has the last keystrokes. */
const form = async (drive) => {
    const { host } = await shown(drive, 'sheets', { defaultValue: BOOK, name: 'budget', debounce: 5000 }, { form: true });
    await write(drive, host, 'Table');
    assert.equal(cellsOf({ sheets: [{ cells: {} }], ...JSON.parse(field(host).value) }).A1, undefined, 'not told yet');
    await drive.run(() => host.closest('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true })));
    const sent = new window.FormData(host.closest('form')).get('budget');
    assert.match(sent, /Table/);
};

/** What a page may ask of it, and what it says as it goes. */
const handle = async (drive) => {
    const { host, told, handle: it, leave } = await shown(drive, 'sheets', { defaultValue: BOOK, debounce: 5000 });
    await write(drive, host, 'Table');
    assert.match(JSON.stringify(it().value()), /Table/);
    assert.equal(told.values.length, 0);
    await drive.run(() => it().flush());
    assert.equal(told.values.length, 1);
    assert.equal(typeof it().engine().openTemplates, 'function');
    await write(drive, host, 'Rug');
    await leave();
    assert.match(JSON.stringify(told.values[1]), /Rug/, 'taken off the page, it tells its last change');
};

/** Gone before its script came: it draws nothing, and says nothing. */
const early = async (drive) => {
    const { host, told, leave } = await drive.one('sheets', { defaultValue: BOOK });
    await leave();
    await drive.run(() => wait(50));
    assert.equal(host.querySelector('.nk-sheets-stage'), null);
    assert.equal(told.values.length, 0);
};

/** In the page's language, its numbers too. */
const french = async (drive) => {
    const { host } = await shown(drive, 'sheets', { defaultValue: { data: [[1.5]] } }, { french: true });
    assert.deepEqual(Array.from(host.querySelectorAll('.nk-doc-menu'), (one) => one.textContent).slice(0, 2), ['Fichier', 'Modifier']);
    assert.equal(cell(host, 'A1'), '1,5');
};

/** The deck: given as a list of slides, told as a deck. */
const deck = async (drive) => {
    const { host, told, handle: it, set } = await shown(drive, 'slides', { value: [{ title: 'Launch', subtitle: 'May' }, { title: 'Why' }], title: 'Launch', name: 'deck' }, { hold: true });
    const box = host.querySelector('[data-slot="slides"]');
    assert.equal(box.getAttribute('aria-label'), 'Launch');
    assert.match(host.querySelector('.nk-slides-room').textContent, /Launch/);
    const notes = host.querySelector('.nk-slides-notes');
    await drive.run(() => {
        notes.value = 'Say hello';
        notes.dispatchEvent(new window.Event('input', { bubbles: true }));
        notes.dispatchEvent(new window.Event('change', { bubbles: true }));
    });
    await settled(drive);
    assert.equal(told.values.length, 1);
    assert.equal(told.values[0].slides.length, 2);
    assert.equal(told.values[0].slides[0].notes, 'Say hello');
    assert.deepEqual(plain(it().value()), plain(told.values[0]));
    await set({ strip: false, notes: false });
    assert.ok(box.hasAttribute('data-no-strip') && box.hasAttribute('data-no-notes'));
    await set({ strip: true, notes: true });
    assert.ok(!box.hasAttribute('data-no-strip') && !box.hasAttribute('data-no-notes'));
    assert.equal(host.querySelectorAll('.nk-slides-body').length, 1);
};

export const OFFICE_CHECKS = {
    'a change is told once, with the whole book, and is in the form field': change,
    'our own change coming back keeps what can be undone': undo,
    'another book is loaded, the same one is not': given,
    'other options draw it again on the same book': options,
    'a form has the last keystrokes': form,
    'its handle': handle,
    'gone before its script came': early,
    'in French': french,
    'a deck': deck,
};
