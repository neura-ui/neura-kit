import '../support/alpine-dom.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const JS = '../../../packages/laravel/resources/js/features/';
const { chosen, Gallery } = await import(`${JS}gallery/gallery.ts`);
const { books } = await import(`${JS}gallery/books.ts`);
const { decks } = await import(`${JS}gallery/decks.ts`);
const { documents } = await import(`${JS}gallery/documents.ts`);
const { Session: Book } = await import(`${JS}data/sheets/session.ts`);
const { drawBook } = await import(`${JS}data/sheets/picture.ts`);
const { Session: Deck } = await import(`${JS}data/slides/session.ts`);
const { readDeck } = await import(`${JS}data/slides/deck.ts`);
const { drawSlide } = await import(`${JS}data/slides/draw.ts`);
const { sanitizeHtml } = await import(`${JS}editor/native/sanitize.ts`);

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const errors = (session: any): string[] => session.book.sheets.flatMap((sheet: any, index: number) => {
    session.open(index);
    return [...sheet.cells.keys()].map((key: number) => [Math.floor(key / 16384), key % 16384]).filter(([row, column]) => /^#[A-Z]/.test(session.shown(row, column))).map(([row, column]) => `${sheet.name}!${row + 1},${column + 1} ${session.shown(row, column)}`);
});

test('an app has them all, none, some, or its own', () => {
    const ready = [{ id: 'a', name: 'A', value: 1 }, { id: 'b', name: 'B', value: 2 }];
    assert.deepEqual(chosen(true, ready), ready);
    assert.deepEqual(chosen(undefined, ready), ready);
    assert.deepEqual(chosen(false, ready), []);
    assert.deepEqual(chosen(['b', 'none', { name: 'Ours', value: 3 }, { value: 4 }, null], ready), [ready[1], { id: 'own-2', name: 'Ours', text: undefined, value: 3 }]);
});

for (const language of ['en', 'fr', 'de']) {
    test(`every workbook works out, in ${language}`, () => {
        const list = books(language, '\u20ac', new Date(2026, 11, 26));
        assert.deepEqual(list.map(({ id }: any) => id), ['budget', 'tasks', 'invoice', 'planning', 'expenses', 'stock', 'sales', 'timesheet']);
        for (const { id, value } of list) {
            const session = new Book(value, { locale: language });
            assert.deepEqual(errors(session), [], id);
            assert.equal(session.book.sheets.reduce((sum: number, sheet: any) => sum + sheet.tables.length, 0), value.sheets.flatMap((sheet: any) => sheet.tables).length, `${id}: its tables`);
            assert.deepEqual(new Book(session.save(), { locale: language }).save(), session.save(), `${id}: the same once kept`);
            assert.equal(drawBook(value, language).length, value.sheets.length);
        }
        const budget = new Book(list[0].value, { locale: language });
        assert.equal(budget.save().sheets[0].cells.C8.value, 273.05);
    });

    test(`every deck is read whole, in ${language}`, () => {
        for (const { id, value } of decks(language)) {
            const deck = readDeck(value);
            assert.equal(deck.slides.length, value.slides.length, id);
            for (const slide of deck.slides) {
                const drawn = drawSlide(deck, slide);
                assert.ok(drawn.textContent!.trim(), `${id}: a slide with nothing to read`);
                for (const item of slide.items) assert.ok(item.x >= -400 && item.y >= -400 && (item.type === 'line' || (item.width > 0 && item.height > 0)), `${id}: ${JSON.stringify([item.x, item.y, item.width, item.height])}`);
            }
        }
    });

    test(`every document is kept whole by the editor, in ${language}`, () => {
        for (const { id, value } of documents(language, new Date(2026, 11, 26))) {
            const box = document.createElement('div');
            box.innerHTML = value;
            const words = box.textContent;
            box.replaceChildren(sanitizeHtml(value));
            assert.equal(box.textContent, words, id);
            assert.ok(box.querySelector('h1, p'), id);
            assert.equal(box.querySelectorAll('[style]').length, (value.match(/ style="/g) ?? []).length, `${id}: a look the editor does not know`);
        }
    });
}

test('one language a word: no English left in the French ones, nor the other way', () => {
    const [english, french] = ['en', 'fr'].map((language) => [books, decks, documents].flatMap((make) => make(language).map(({ name, text }: any) => [name, text])));
    for (const [at, [name, text]] of english.entries()) assert.notEqual(text, french[at][1], `${name}: ${text}`);
});

test('the scripts hold no letter a page in another charset would spoil', () => {
    for (const file of ['books', 'decks', 'documents', 'gallery']) assert.doesNotMatch(readFileSync(new URL(`${JS}gallery/${file}.ts`, import.meta.url), 'utf8'), /[^\x00-\x7f]/, file);
});

test('a workbook is added beside the others in one step, its formulas following the names it takes', () => {
    const session = new Book({ sheets: [{ name: 'Budget', data: [['x']] }, { name: 'Spending' }] }, { locale: 'en' });
    assert.equal(session.blank, false);
    session.useBook(books('en')[0].value, 'add');
    assert.deepEqual(session.book.sheets.map(({ name }: any) => name), ['Budget', 'Budget 2', 'Spending 2', 'Spending']);
    assert.deepEqual([session.index, errors(session)], [1, []]);
    session.open(1);
    assert.equal(session.save().sheets[1].cells.C8.value, 273.05);
    session.undo();
    assert.deepEqual(session.book.sheets.map(({ name }: any) => name), ['Budget', 'Spending']);
    session.useBook(books('en')[1].value, 'replace');
    assert.deepEqual(session.book.sheets.map(({ name }: any) => name), ['Tasks']);
    assert.equal(new Book(null).blank, true);
});

test('a deck is added after the slide that is open, or takes the place of all, with its theme', () => {
    const session = new Deck([{ title: 'One' }, { title: 'Two' }]);
    const [pitch] = decks('en');
    session.useDeck(pitch.value, 'add');
    assert.deepEqual([session.deck.slides.length, session.index, new Set(session.deck.slides.map(({ id }: any) => id)).size], [10, 1, 10]);
    session.undo();
    assert.equal(session.deck.slides.length, 2);
    session.setRatio('4:3');
    session.useDeck(pitch.value, 'replace');
    assert.deepEqual([session.deck.slides.length, session.deck.ratio, session.index], [8, '4:3', 0]);
    assert.ok(session.deck.slides.every(({ items }: any) => items.filter(({ type }: any) => type === 'table').every(({ x, width }: any) => x + width <= 961)), 'made for the narrower slide');
    assert.deepEqual([new Deck(null).blank, session.blank], [true, false]);
});

test('the gallery: arrows, Enter, a double click, Escape', async () => {
    const said: string[] = [];
    const make = () => new Gallery({
        host: document.body, title: 'Templates', close: 'Close', size: { width: 100, height: 50 },
        templates: ['One', 'Two', 'Three'].map((name) => ({ id: name, name, text: `About ${name}`, pages: () => [1, 2].map((page) => Object.assign(document.createElement('p'), { textContent: `${name} ${page}` })) })),
        actions: [{ label: 'Add', run: ({ id }: any) => said.push(`add ${id}`) }, { label: 'Replace', run: ({ id }: any) => said.push(`replace ${id}`) }],
        onClose: () => said.push('closed'),
    });
    let { element } = make();
    const list = () => element.querySelector<HTMLElement>('[role=listbox]')!;
    const press = (key: string) => list().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    const picked = () => element.querySelector('[aria-selected=true] b')!.textContent;
    assert.equal(element.getAttribute('aria-labelledby'), element.querySelector('h2')!.id);
    assert.deepEqual([picked(), document.activeElement === list(), element.querySelector('.nk-gallery-shown')!.textContent], ['One', true, 'One 1One 2']);
    press('ArrowRight');
    assert.deepEqual([picked(), list().getAttribute('aria-activedescendant'), element.querySelector('.nk-gallery-shown')!.textContent, element.querySelector('footer b')!.textContent], ['Two', element.querySelectorAll('[role=option]')[1].id, 'Two 1Two 2', 'Two']);
    press('End');
    press('ArrowRight');
    assert.equal(picked(), 'Three');
    press('Enter');
    assert.deepEqual(said, ['closed', 'add Three']);
    await wait(220);
    assert.equal(document.querySelector('.nk-gallery'), null);

    ({ element } = make());
    let heard = 0;
    document.body.addEventListener('keydown', () => (heard += 1), { once: true });
    press('Home');
    assert.equal(heard, 0, 'its keys are not for the document under it');
    element.querySelectorAll('[role=option]')[1].dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    assert.equal(said.at(-1), 'add One');
    ({ element } = make());
    (element.querySelectorAll('[role=option]')[1] as HTMLElement).click();
    Array.from(element.querySelectorAll('button')).find((one) => one.textContent === 'Replace')!.click();
    assert.equal(said.at(-1), 'replace Two');
    ({ element } = make());
    element.dispatchEvent(new Event('cancel', { cancelable: true }));
    assert.equal(said.at(-1), 'closed');
});
