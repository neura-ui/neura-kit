import '../support/alpine-dom.ts';
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const JS = '../../../packages/laravel/resources/js/features/data/sheets/';
const { Sheets } = await import(`${JS}view.ts`);
const catalogue = JSON.parse(readFileSync(new URL('../../../packages/laravel/resources/lang/en.json', import.meta.url), 'utf8'));
const words: Record<string, string> = {};
for (const name of ['office', 'sheets']) for (const [key, text] of Object.entries<string>(catalogue)) if (key.startsWith(name) && /[A-Z]/.test(key[name.length] ?? '')) words[key[name.length].toLowerCase() + key.slice(name.length + 1)] = text;

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const opened: any[] = [];
after(() => opened.forEach((sheets) => sheets.destroy()));

function open(value: unknown, options: Record<string, unknown> = {}) {
    const host = document.createElement('div');
    document.body.append(host);
    const changes: any[] = [];
    const sheets = new Sheets(host, value, { words, locale: 'en', debounce: 5, onChange: (book: unknown) => changes.push(book), ...options });
    opened.push(sheets);
    const press = (key: string, more: Record<string, unknown> = {}, target: HTMLElement = sheets.input) => {
        const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more });
        target.dispatchEvent(event);
        return event.defaultPrevented;
    };
    const type = (text: string, field: HTMLTextAreaElement = sheets.input) => {
        field.focus();
        for (const sign of text) {
            field.value += sign;
            field.setSelectionRange(field.value.length, field.value.length);
            field.dispatchEvent(new Event('input', { bubbles: true }));
        }
    };
    const cell = (name: string) => host.querySelector(`[data-cell="${name}"]`)?.textContent ?? null;
    const click = (label: string) => {
        const button = Array.from(host.querySelectorAll<HTMLElement>('button')).filter((one) => !one.closest('[inert]')).find((one) => one.getAttribute('aria-label') === label || one.textContent!.trim() === label || one.querySelector('.nk-office-label')?.textContent === label);
        assert.ok(button, `no button “${label}”`);
        button.click();
    };
    const name = () => host.querySelector<HTMLInputElement>('.nk-sheets-name')!.value;
    return { host, sheets, changes, press, type, cell, click, name };
}

test('its parts are drawn, or left out', () => {
    const { host, cell } = open({ data: [['a', 1.5], ['b', '=B1*2']] }, { title: 'Prices' });
    assert.deepEqual([cell('A1'), cell('B1'), cell('B2'), cell('C3')], ['a', '1.5', '3', null]);
    assert.deepEqual(Array.from(host.querySelectorAll('.nk-doc-menu'), (one) => one.textContent), ['File', 'Edit', 'View', 'Insert', 'Format', 'Data']);
    assert.equal(host.querySelector('[role=grid]')!.getAttribute('aria-label'), 'Prices \u2014 Sheet 1');
    const buttons = Array.from(host.querySelectorAll('button')).filter((one) => !one.hidden && !one.getAttribute('aria-label') && !one.textContent!.trim());
    assert.deepEqual(buttons.map((one) => one.className), [], 'every button has a name');

    const bare = open(null, { menubar: false, toolbar: false, formulaBar: false, tabs: false }).host;
    assert.equal(bare.querySelector('.nk-office-chrome, .nk-sheets-bar, .nk-sheets-tab'), null);
    assert.ok(bare.querySelector('[role=grid]'));
});

test('typing writes in the cell, Enter goes down, and the app is told once', async () => {
    const { changes, press, type, cell, name, sheets } = open({ data: [[1], [2]] });
    press('ArrowRight');
    assert.equal(name(), 'B1');
    type('=SUM(A1:A2');
    assert.equal(sheets.bar.value, '=SUM(A1:A2');
    press('Enter');
    assert.deepEqual([cell('B1'), name()], ['3', 'B2']);
    type('x');
    press('Escape');
    assert.equal(cell('B2'), null);
    press('ArrowUp');
    press('Delete');
    assert.equal(cell('B1'), null);
    press('z', { ctrlKey: true });
    assert.equal(cell('B1'), '3');
    await wait(20);
    assert.equal(changes.length, 1);
    assert.deepEqual(changes[0].sheets[0].cells.B1, { formula: '=SUM(A1:A2)', value: 3 });
});

test('the app is told while another cell is being written, that goes on', async () => {
    const { sheets, changes, press, type, cell } = open({ data: [] });
    type('1');
    press('Enter');
    type('2');
    await wait(20);
    assert.equal(changes.length, 1);
    assert.equal(sheets.isWriting, true);
    type('3');
    sheets.flush();
    assert.equal(cell('A2'), '23');
    assert.equal(changes.length, 2);
});

test('F2 keeps what was there, the arrows then stay in the text', () => {
    const { press, sheets, cell } = open({ data: [['old']] });
    press('F2');
    assert.equal(sheets.input.value, 'old');
    assert.equal(press('ArrowLeft'), false);
    assert.equal(sheets.isWriting, true);
    sheets.input.value = 'older';
    press('Tab');
    assert.equal(cell('A1'), 'older');
});

test('the arrows point at cells in a formula, F4 pins them', () => {
    const { press, type, sheets, cell } = open({ data: [[4], [5]] });
    press('ArrowRight');
    type('=');
    press('ArrowLeft');
    press('F4');
    assert.equal(sheets.input.value, '=$A$1');
    type('+');
    press('ArrowLeft');
    press('ArrowDown', { shiftKey: true });
    assert.equal(sheets.input.value, '=$A$1+A1:A2');
    press('Escape');
    type('=ma');
    assert.equal(sheets.host.querySelector('.nk-sheets-helper [aria-selected=true] span')!.textContent, 'MAX');
    press('Tab');
    assert.equal(sheets.input.value, '=MAX(');
    assert.equal(sheets.host.querySelector('.nk-sheets-usage strong')!.textContent, 'value1');
    type('A1:A2');
    press('Enter');
    assert.equal(cell('B1'), '5');
});

test('the formula bar writes the same cell', () => {
    const { sheets, press, type, cell } = open({ data: [[4]] });
    sheets.bar.focus();
    assert.equal(sheets.isWriting, true);
    type('2', sheets.bar);
    assert.equal(sheets.input.value, '42');
    press('Enter', {}, sheets.bar);
    assert.equal(cell('A1'), '42');
    assert.equal(document.activeElement, sheets.input);
});

test('copied, cut and pasted through the clipboard', () => {
    const { sheets, press, cell } = open({ data: [[1, '=A1+1'], [5]] });
    const clip = (name: string, given: Record<string, string> = {}) => {
        const held = new Map(Object.entries(given));
        const event = Object.assign(new Event(name, { bubbles: true, cancelable: true }), { clipboardData: { setData: (type: string, text: string) => held.set(type, text), getData: (type: string) => held.get(type) ?? '' } });
        sheets.input.dispatchEvent(event);
        return Object.fromEntries(held);
    };
    press('ArrowRight');
    const held = clip('copy');
    assert.equal(held['text/plain'], '2');
    press('ArrowDown');
    clip('paste', held);
    assert.equal(cell('B2'), '6');
    const cut = clip('cut');
    press('ArrowRight');
    clip('paste', cut);
    assert.deepEqual([cell('B2'), cell('C2'), sheets.session.written(1, 2)], [null, '6', '=A2+1']);
    clip('paste', { 'text/plain': 'x\t7\r\ny\t8' });
    assert.deepEqual([cell('C2'), cell('D3')], ['x', '8']);
});

test('the menus and the tools do what they say', () => {
    const { host, sheets, click, cell, press } = open({ data: [[2, 'b'], [1, 'a']] });
    click('Bold');
    assert.equal(sheets.session.style(0, 0).bold, true);
    assert.equal(host.querySelector('[aria-label=Bold]')!.getAttribute('aria-pressed'), 'true');
    click('Data');
    click('Sort by A, A to Z');
    assert.deepEqual([cell('A1'), cell('B1')], ['1', 'a']);
    click('Insert');
    click('Insert rows above (1)');
    assert.equal(cell('A2'), '1');
    click('Undo');
    assert.equal(cell('A1'), '1');
    click('Format');
    click('Number format');
    click('Percent');
    assert.equal(cell('A1'), '100.00%');
    press('f', { ctrlKey: true });
    const find = host.querySelector<HTMLInputElement>('.nk-find input')!;
    find.value = 'b';
    find.dispatchEvent(new Event('input'));
    assert.equal(host.querySelector('.nk-find-count')!.textContent, '1 / 1');
    assert.equal(sheets.session.active.row, 1);
});

test('sheets are added, named and gone through', () => {
    const { host, sheets, click, type, press } = open({ data: [[1]] });
    const tabs = () => Array.from(host.querySelectorAll('.nk-sheets-tab'), (tab) => tab.textContent);
    click('Add a sheet');
    assert.deepEqual(tabs(), ['Sheet 1', 'Sheet 2']);
    host.querySelectorAll('.nk-sheets-tab')[1].dispatchEvent(new Event('dblclick'));
    const field = host.querySelector<HTMLInputElement>('.nk-sheets-rename')!;
    field.value = 'Plan';
    press('Enter', {}, field);
    assert.deepEqual(tabs(), ['Sheet 1', 'Plan']);
    type("='Sheet 1'!A1+1");
    press('Enter');
    assert.equal(sheets.session.shown(0, 0), '2');
});

test('read only: looked at, copied, not changed', () => {
    const { host, sheets, press, type, cell } = open({ data: [[1, true]], sheets: undefined }, { editable: false });
    assert.equal(host.querySelector('.nk-native-toolbar'), null);
    assert.deepEqual(Array.from(host.querySelectorAll('.nk-doc-menu'), (one) => one.textContent), ['File', 'Edit', 'View']);
    type('5');
    press('Delete');
    press('Enter');
    assert.equal(sheets.isWriting, false);
    assert.equal(cell('A1'), '1');
});

test('a book from the app replaces this one and is not sent back', async () => {
    const { sheets, changes, cell, type } = open({ data: [[1]] });
    type('9');
    sheets.load({ data: [['new']] });
    assert.equal(cell('A1'), 'new');
    assert.equal(sheets.isWriting, false);
    await wait(20);
    assert.equal(changes.length, 0);
});

test('hostile values stay texts', () => {
    const evil = '<img src=x onerror=alert(1)>';
    const { host, sheets } = open({ sheets: [{ name: evil, cells: { A1: { value: evil, note: evil, style: { color: 'red;background:url(//x)', font: 'x;}' } }, 'A1:B2': 3, ZZZZ1: 1 }, rules: [{ area: 'A1', type: 'list', options: [evil] }] }] }, { title: evil });
    assert.equal(host.querySelector('img'), null);
    assert.equal(sheets.session.style(0, 0).color, undefined);
    sheets.tools.openList({ x: 1, y: 1 }, { row: 0, column: 0 });
    assert.equal(host.querySelector('img'), null);
});

test('the name is changed over the menus, and any command is found by its name', async () => {
    const titles: string[] = [];
    const { host, sheets } = open({ data: [['a']] }, { title: 'Budget', onTitle: (title: string) => titles.push(title) });
    const name = host.querySelector<HTMLInputElement>('input.nk-doc-name')!;
    const key = (target: Element, one: string, more = {}) => target.dispatchEvent(new KeyboardEvent('keydown', { key: one, bubbles: true, cancelable: true, ...more }));

    name.focus();
    name.value = ' Budget 2027 ';
    key(name, 'Enter');
    assert.deepEqual([titles, sheets.title, name.value], [['Budget 2027'], 'Budget 2027', 'Budget 2027']);
    assert.equal(host.getAttribute('aria-label'), 'Budget 2027');
    name.focus();
    name.value = 'zzz';
    key(name, 'Escape');
    name.focus();
    name.value = '';
    key(name, 'Enter');
    assert.deepEqual([titles.length, name.value], [1, 'Budget 2027']);

    key(host.querySelector('.nk-sheets-input')!, '/', { altKey: true });
    const field = host.querySelector<HTMLInputElement>('.nk-office-find input')!;
    const shown = () => Array.from(host.querySelectorAll('.nk-office-find .nk-slash-item'), (one) => one.querySelector('span span')!.textContent);
    assert.equal(document.activeElement, field);
    field.value = 'form GRÍD';
    field.dispatchEvent(new Event('input'));
    assert.deepEqual(shown(), []);
    assert.ok(host.querySelector('.nk-office-find .nk-slash-empty'));
    field.value = 'grid';
    field.dispatchEvent(new Event('input'));
    assert.deepEqual(shown(), ['Gridlines']);
    assert.equal(sheets.lines, true);
    key(field, 'Enter');
    assert.equal(sheets.lines, false);
});

test('without a title the menus stand alone, and a reader does not rename', () => {
    const plain = open({ data: [['a']] });
    assert.equal(plain.host.querySelector('.nk-doc-name, .nk-doc-mark'), null);
    assert.ok(plain.host.querySelector('.nk-doc-bar.is-plain .nk-doc-search'));
    const reader = open({ data: [['a']] }, { title: 'Budget', editable: false });
    assert.equal(reader.host.querySelector('.nk-doc-name')!.tagName, 'SPAN');
    assert.equal(reader.sheets.tools.head.named, false);
});

test('drawn far down a page, a spreadsheet does not move the page to itself', () => {
    let asked = 0;
    const before = HTMLElement.prototype.scrollIntoView;
    HTMLElement.prototype.scrollIntoView = () => void asked++;
    const { host, sheets } = open({ sheets: [{ name: 'One' }, { name: 'Two' }] });
    const tabs = host.querySelector<HTMLElement>('.nk-sheets-tabs')!;
    const box = (element: Element, left: number, right: number) => (element.getBoundingClientRect = () => ({ left, right }) as DOMRect);
    box(tabs, 0, 100);
    const draw = tabs.replaceChildren.bind(tabs);
    tabs.replaceChildren = (...nodes: any[]) => {
        draw(...nodes);
        nodes.forEach((node, at) => box(node, at * 90, at * 90 + 90));
    };
    sheets.session.open(1);
    HTMLElement.prototype.scrollIntoView = before;
    assert.deepEqual([asked, tabs.scrollLeft], [0, 80]);
});

test('the ready-made workbooks: some, the app\u2019s own, or none, and the grid has the keys again', async () => {
    const own = { name: 'Our quote', text: 'For customers', value: { data: [['Desk', 240]] } };
    const { host, sheets, cell, type } = open(null, { title: 'Book', templates: ['budget', own], currency: '\u20ac' });
    const bar = host.querySelector<HTMLElement>('.nk-doc-side .nk-tool[aria-label="Templates"]')!;
    bar.click();
    bar.click();
    await wait(60);
    const gallery = () => document.querySelectorAll<HTMLElement>('.nk-gallery');
    assert.equal(gallery().length, 1, 'one at a time');
    const cards = Array.from(gallery()[0].querySelectorAll<HTMLElement>('.nk-gallery-card'));
    assert.deepEqual(cards.map((card) => card.querySelector('b')!.textContent), ['Monthly budget', 'Our quote']);
    assert.ok(cards[0].querySelector('[data-cell=B7]')!.textContent!.includes('\u20ac950.00'));
    cards[1].click();
    const buttons = () => Array.from(gallery()[0].querySelectorAll<HTMLElement>('footer button'));
    assert.deepEqual(buttons().map((one) => one.textContent), ['Use this template'], 'nothing is written yet');
    buttons()[0].click();
    assert.deepEqual([cell('A1'), document.activeElement === sheets.input], ['Desk', true]);
    type('!');
    assert.equal(sheets.writing !== null, true);
    sheets.finish();
    await wait(200);

    await sheets.openTemplates();
    assert.deepEqual(buttons().map((one) => one.textContent), ['Replace everything', 'Add as a sheet']);
    buttons()[1].click();
    assert.equal(sheets.session.book.sheets.length, 3);
    for (const options of [{ templates: false }, { templates: [] }, { editable: false }]) assert.equal(open(null, { title: 'x', ...options }).host.querySelector('[aria-label="Templates"]'), null);
});

test('taken away, the sheet takes its templates with it, those still on their way too', async () => {
    const shown = () => document.querySelectorAll('.nk-gallery[open]').length;
    const { sheets } = open(null, { title: 'Book' });
    await sheets.openTemplates();
    assert.equal(shown(), 1);
    sheets.destroy();
    assert.equal(shown(), 0);
    const other = open(null, { title: 'Book' }).sheets;
    const asked = other.openTemplates();
    other.destroy();
    await asked;
    assert.equal(shown(), 0);
    await wait(200);
    assert.equal(document.querySelector('.nk-gallery'), null);
});

test('the style of a table is chosen in its panel, and shows at once', () => {
    const { host, sheets, click, press } = open({ data: [['Name', 'Price'], ['a', 1], ['b', 2]] });
    click('Header and table style');
    const panel = () => host.querySelector<HTMLElement>('.nk-sheets-tablelook')!;
    const pick = (key: string) => panel().querySelector<HTMLElement>(`[data-key="${key}"]`)!.click();
    assert.equal(panel().querySelector('header span')!.textContent, 'A1:B3');
    assert.equal(panel().querySelectorAll('[aria-pressed=true]').length, 0);
    assert.equal(panel().querySelector<HTMLButtonElement>('[data-key=remove]')!.disabled, true);
    pick('soft');
    pick('#dc2626');
    pick('total');
    pick('kept');
    pick('filter');
    const [table] = sheets.save().sheets[0].tables;
    assert.deepEqual(table, { area: 'A1:B3', look: 'soft', color: '#dc2626', bands: true, total: true, first: false });
    assert.deepEqual([sheets.session.sheet.frozen.rows, sheets.session.sheet.filter !== null], [1, true]);
    assert.deepEqual(Array.from(panel().querySelectorAll('[aria-pressed=true]'), (one) => (one as HTMLElement).dataset.key), ['soft', '#dc2626']);
    assert.ok(host.querySelector<HTMLElement>('[data-cell=A1] .nk-sheets-fill')!.style.background);
    pick('remove');
    assert.equal('tables' in sheets.save().sheets[0], false);
    press('Escape', {}, panel());
    assert.equal(panel().inert, true, 'on its way out');
});

test('a panel with nothing to press shuts with Escape too, and no two panels share a name', () => {
    const { host, click, press } = open({ data: [['alone']] });
    click('Header and table style');
    const panel = host.querySelector<HTMLElement>('.nk-sheets-tablelook')!;
    assert.ok(panel.querySelector('.nk-office-note'));
    assert.equal(document.activeElement === panel, true);
    press('Escape', {}, panel);
    assert.equal(panel.inert, true);
    click('Format');
    click('Conditional look');
    const looks = host.querySelector<HTMLElement>('.nk-sheets-lookone')!.parentElement!;
    assert.equal(looks.className, 'nk-sheets-looks');
    const css = readFileSync(new URL('../../../packages/laravel/resources/css/themes/sheets.css', import.meta.url), 'utf8');
    assert.equal(css.split('.nk-sheets-looks {').length, 2, 'laid out once');
});

test('cells and headers are in the font of the page, until they are given one', () => {
    const data = [['Name', 'Price'], ['a', 1], ['b', 2]];
    const { host, sheets, click } = open({ data, tables: [{ area: 'A1:B3', look: 'solid', color: '#1d4ed8' }], filter: { area: 'A1:B3' } });
    const { session } = sheets;
    const box = (name: string) => host.querySelector<HTMLElement>(`[data-cell="${name}"]`)!;
    const text = (name: string) => box(name).querySelector<HTMLElement>('.nk-sheets-text')!.style;
    assert.deepEqual(['A1', 'A2'].map((name) => text(name).fontFamily), ['', '']);
    assert.equal(text('A1').fontWeight, 'var(--font-weight-semibold, 600)');
    assert.equal(box('A1').querySelector<HTMLElement>('[data-filter]')!.style.color, '#ffffff', 'the arrow is in the ink of the header');
    const font = () => host.querySelector('.is-font .nk-office-name')!.textContent;
    const choose = (label: string) => { host.querySelector<HTMLElement>('.is-font')!.click(); Array.from(host.querySelectorAll<HTMLElement>('[role^=menuitem]')).find((one) => !one.closest('[inert]') && one.textContent === label)!.click(); };
    session.select({ top: 0, left: 0, bottom: 1, right: 0 });
    assert.equal(font(), 'Automatic');
    choose('Arial');
    assert.deepEqual([text('A1').fontFamily, text('A2').fontFamily].map((family) => family.startsWith('Arial')), [true, true]);
    assert.deepEqual([font(), text('A1').fontWeight], ['Arial', '700']);
    choose('Automatic');
    assert.deepEqual([font(), text('A2').fontFamily, session.style(1, 0).font], ['Automatic', '', undefined]);
    click('Undo');
    assert.equal(font(), 'Arial');
    assert.ok(!/"head"/.test(JSON.stringify(sheets.save())), 'what makes a header is not kept in the cells');

    const plain = open({ data: [[{ value: 'Name', style: { bold: true } }]], filter: { area: 'A1:A1' } });
    assert.equal(plain.host.querySelector<HTMLElement>('[data-cell=A1] .nk-sheets-text')!.style.fontWeight, 'var(--font-weight-semibold, 600)', 'the row of a filter is a header too');
});

/* What a clipboard holds after one event, given to the next. */
const clipboard = (sheets: any) => (name: string, given: Record<string, string> = {}) => {
    const held = new Map(Object.entries(given));
    sheets.input.dispatchEvent(Object.assign(new Event(name, { bubbles: true, cancelable: true }), { clipboardData: { setData: (type: string, text: string) => held.set(type, text), getData: (type: string) => held.get(type) ?? '' } }));
    return Object.fromEntries(held);
};
const at = (sheets: any, row: number, column: number) => sheets.session.selectCell({ row, column });

test('what was cut is taken from where it is now', () => {
    const start = () => {
        const { sheets } = open({ sheets: [{ name: 'One', cells: { A1: 'a', A2: 'b', C1: '=A2' } }, { name: 'Two', cells: { A1: 'other', A2: 'one' } }, { name: 'Three' }] });
        const clip = clipboard(sheets);
        at(sheets, 1, 0);
        return { sheets, clip, held: clip('cut'), text: (row: number, column: number) => sheets.session.shown(row, column) };
    };
    // A row came in above it.
    const lines = start();
    at(lines.sheets, 0, 0);
    lines.sheets.session.insertLines('row', 'before');
    at(lines.sheets, 0, 4);
    lines.clip('paste', lines.held);
    assert.deepEqual([lines.text(0, 4), lines.text(1, 0), lines.text(2, 0), lines.sheets.session.written(1, 2)], ['b', 'a', '', '=E1']);
    // The tabs were put in another order.
    const tabs = start();
    tabs.sheets.session.moveSheet(0, 2);
    tabs.sheets.session.open(1);
    at(tabs.sheets, 5, 0);
    tabs.clip('paste', tabs.held);
    assert.deepEqual(tabs.sheets.session.book.sheets.map((sheet: any) => [sheet.name, [...sheet.cells.values()].map((cell: any) => cell.formula ?? cell.value)]), [['Two', ['other', 'one']], ['Three', ['b']], ['One', ['a', '=Three!A6']]]);
    // Its sheet went: what was cut is put down as a copy.
    const gone = start();
    gone.sheets.session.removeSheet(0);
    gone.sheets.session.open(0);
    at(gone.sheets, 5, 0);
    gone.clip('paste', gone.held);
    assert.deepEqual([gone.text(5, 0), gone.text(0, 0), gone.text(1, 0)], ['b', 'other', 'one']);
    // It was written over since: that stays.
    const over = start();
    over.sheets.session.type('new');
    at(over.sheets, 4, 4);
    over.clip('paste', over.held);
    assert.deepEqual([over.text(4, 4), over.text(1, 0)], ['b', 'new']);
});

test('the values of a copied formula are those it had', () => {
    const { sheets } = open({ data: [[4, '=A1*2']] });
    const clip = clipboard(sheets);
    at(sheets, 0, 1);
    clip('copy');
    at(sheets, 0, 0);
    sheets.session.insertLines('row', 'before');
    at(sheets, 4, 4);
    sheets.pasteText('8', '', 'values');
    assert.deepEqual([sheets.session.written(4, 4), sheets.session.shown(1, 1)], ['8', '8']);
});
