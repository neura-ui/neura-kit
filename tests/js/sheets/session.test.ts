import '../support/alpine-dom.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const JS = '../../../packages/laravel/resources/js/features/data/sheets/';
const { Session, meets, mix } = await import(`${JS}session.ts`);
const { Axis } = await import(`${JS}axis.ts`);
const { areaName, cellName, parseArea, parseCell } = await import(`${JS}address.ts`);
const { readRows, readTable, separatorOf, writeRows, writeTable } = await import(`${JS}exchange.ts`);
const { placesIn } = await import(`${JS}formula.ts`);

const open = (data: unknown[][], more: Record<string, unknown> = {}, locale = 'en') => new Session({ data, ...more }, { locale });
const pick = (session: any, name: string, active?: string) => session.select(parseArea(name)!, active ? parseCell(active)! : undefined);
const text = (session: any, name: string) => { const { row, column } = parseCell(name)!; return session.shown(row, column); };
const now = (session: any) => [cellName(session.active.row, session.active.column), session.ranges.map(areaName).join(' ')];
const table = (session: any, name: string) => { const area = parseArea(name)!; return Array.from({ length: area.bottom - area.top + 1 }, (_, r) => Array.from({ length: area.right - area.left + 1 }, (_, c) => session.shown(area.top + r, area.left + c)).join('|')); };

test('where rows stand, with their own sizes and hidden ones', () => {
    const axis = new Axis(1_000_000, 20, new Map([[2, 50], [3, 0], [10, 5]]));
    assert.deepEqual([axis.start(0), axis.start(2), axis.start(3), axis.start(4), axis.start(11)], [0, 40, 90, 90, 90 + 6 * 20 + 5]);
    assert.deepEqual([axis.at(0), axis.at(39), axis.at(40), axis.at(89), axis.at(90), axis.at(1e12)], [0, 1, 2, 2, 4, 999_999]);
    assert.equal(axis.next(2, 1), 4);
    assert.equal(axis.next(4, -1), 2);
    assert.equal(axis.next(0, -1), 0);
    assert.equal(axis.total, 20_000_000 + 30 - 20 - 15);
});

test('the arrows, their jumps, and Shift', () => {
    const session = open([['a', 'b', '', 'd'], ['1'], ['2'], [], ['3']]);
    session.move('down');
    assert.deepEqual(now(session), ['A2', 'A2']);
    session.move('down', { jump: true });
    assert.equal(now(session)[0], 'A3');
    session.move('down', { jump: true });
    assert.equal(now(session)[0], 'A5');
    session.move('down', { jump: true });
    assert.equal(now(session)[0], 'A200');
    session.selectCell({ row: 0, column: 0 });
    session.move('right', { jump: true, extend: true });
    assert.deepEqual(now(session), ['A1', 'A1:B1']);
    session.move('right', { jump: true, extend: true });
    session.move('down', { extend: true });
    assert.deepEqual(now(session), ['A1', 'A1:D2']);
    session.move('up');
    assert.deepEqual(now(session), ['A1', 'A1']);
});

test('a merged cell is one cell to go through, and an area takes it whole', () => {
    const session = open([['a', 'b', 'c']], { merges: ['B1:C2'] });
    session.move('right');
    assert.deepEqual(now(session), ['B1', 'B1:C2']);
    session.move('right');
    assert.equal(now(session)[0], 'D1');
    session.move('left');
    assert.equal(now(session)[0], 'B1');
    pick(session, 'A2:B2');
    assert.equal(now(session)[1], 'A1:C2');
});

test('Tab and Enter: back under where the row began, and round inside what is picked', () => {
    const session = open([]);
    session.selectCell({ row: 0, column: 1 });
    session.advance('right');
    session.advance('right');
    session.advance('down');
    assert.equal(now(session)[0], 'B2');
    pick(session, 'B2:C3');
    const went = [];
    for (let i = 0; i < 4; i += 1) { session.advance('down'); went.push(now(session)[0]); }
    assert.deepEqual(went, ['B3', 'C2', 'C3', 'B2']);
    session.advance('left');
    assert.equal(now(session)[0], 'C3');
});

test('what is typed, taken back and put again', () => {
    const session = open([[1], [2]]);
    const told: boolean[] = [];
    session.listen(({ book }: any) => told.push(book));
    session.selectCell({ row: 2, column: 0 });
    session.type('=SUM(A1:A2)');
    assert.equal(text(session, 'A3'), '3');
    session.selectCell({ row: 0, column: 0 });
    session.type('10');
    assert.equal(text(session, 'A3'), '12');
    session.undo();
    assert.equal(text(session, 'A3'), '3');
    session.undo();
    assert.equal(text(session, 'A3'), '');
    session.redo();
    session.redo();
    assert.equal(text(session, 'A3'), '12');
    assert.equal(session.canRedo, false);
    assert.deepEqual(told, [false, true, false, true, true, true, true, true]);
});

test('typed in all the cells picked: a formula follows each, the looks stay', () => {
    const session = open([[1], [2], [3]]);
    pick(session, 'B2');
    session.setStyle({ bold: true });
    pick(session, 'B1:B3');
    session.type('=A1*2', true);
    assert.deepEqual(table(session, 'B1:B3'), ['2', '4', '6']);
    assert.equal(session.style(1, 1).bold, true);
    assert.equal(session.style(0, 1).bold, undefined);
});

test('looks, borders and decimals', () => {
    const session = open([[1.5, 2]]);
    pick(session, 'A1:B1');
    session.toggleStyle('bold');
    session.setStyle({ format: '0.0%', fill: '#ff0000' });
    assert.equal(text(session, 'A1'), '150.0%');
    session.decimals(1);
    assert.equal(text(session, 'B1'), '200.00%');
    session.toggleStyle('bold');
    session.setStyle({ format: null, fill: null });
    assert.deepEqual(session.style(0, 0), {});
    pick(session, 'A1:B2');
    session.setBorders('outer', 'thin #000000');
    assert.deepEqual(Object.keys(session.style(0, 0).borders).sort(), ['left', 'top']);
    session.setBorders('none');
    assert.equal(session.sheet.cells.get(1)?.style, undefined);
});

test('a long text in a wrapped cell makes its row higher', () => {
    const session = open([['a long text that takes several lines in a narrow column'], ['b']]);
    assert.equal(session.rows.size(0), 26);
    session.setStyle({ wrap: 'wrap' });
    assert.ok(session.rows.size(0) > 60, String(session.rows.size(0)));
    session.resizeLines('row', [0], 30);
    assert.equal(session.rows.size(0), 30);
    session.fitLines('row', [0]);
    assert.ok(session.rows.size(0) > 60);
});

test('rows hidden and shown again are skipped, left out of what is copied and summed', () => {
    const session = open([[1], [2], [3], [4]]);
    pick(session, 'A2:A3');
    session.hideLines('row');
    session.selectCell({ row: 0, column: 0 });
    session.move('down');
    assert.equal(now(session)[0], 'A4');
    pick(session, 'A1:A4');
    assert.equal(session.summary()!.sum, 5);
    const taken = session.taken();
    assert.deepEqual(taken.rows, [['1'], ['4']]);
    assert.equal(taken.clip, null);
    assert.deepEqual(session.hiddenLines('row'), [1, 2]);
    session.showLines('row');
    assert.deepEqual(session.taken().rows.length, 4);
    assert.deepEqual(session.save().sheets[0].heights, undefined);
});

test('copied inside the book, a formula follows; from another program, texts are read as typed', () => {
    const session = open([[1, '=A1+1'], [5]]);
    pick(session, 'B1');
    const { clip } = session.taken();
    pick(session, 'B2:B3');
    session.paste(clip);
    assert.deepEqual(table(session, 'B2:B3'), ['6', '1']);
    pick(session, 'D1');
    session.paste(clip, 'values');
    assert.equal(session.written(0, 3), '2');
    pick(session, 'E1');
    session.pasteCells([[{ text: '1,5' }, { text: '=1+1' }], [{ text: '2026-01-05', style: { bold: true } }, null]]);
    assert.deepEqual(table(session, 'E1:F2'), ['1,5|2', '01/05/2026|']);
    assert.equal(session.style(1, 4).bold, true);
    assert.equal(now(session)[1], 'E1:F2');
});

test('sorted under its headings, filtered, and freed of doubles', () => {
    const rows = [['Name', 'Kg'], ['Pear', 3], ['apple', 10], ['Fig', 1], ['pear', 3]];
    const session = open(rows);
    session.selectCell({ row: 2, column: 1 });
    session.sort(true);
    assert.deepEqual(table(session, 'A1:B5'), ['Name|Kg', 'Fig|1', 'Pear|3', 'pear|3', 'apple|10']);
    session.sort(false, 0);
    assert.deepEqual(table(session, 'A1:A5').map((name) => name.toLowerCase()), ['name', 'pear', 'pear', 'fig', 'apple']);
    session.toggleFilter();
    assert.equal(areaName(session.sheet.filter!.area), 'A1:B5');
    session.setFilter(1, ['3']);
    assert.deepEqual(session.filterValues(1).map(({ text, count, shown }: any) => [text, count, shown]), [['1', 1, true], ['3', 2, false], ['10', 1, true]]);
    assert.equal(session.rows.size(1), 0);
    session.toggleFilter();
    session.selectCell({ row: 0, column: 0 });
    assert.equal(session.removeDuplicates(), 1);
    assert.deepEqual(table(session, 'A4:A5').map((name) => name.toLowerCase()), ['apple', '']);
    assert.equal(session.removeDuplicates(), 0);
});

test('boxes, lists, and looks that follow what a cell holds', () => {
    const session = open([[1], [5], [10], ['x']]);
    pick(session, 'B1:B2');
    session.setRule({ type: 'checkbox' });
    assert.equal(session.look(0, 1)!.box, true);
    session.toggleBoxes();
    assert.deepEqual([session.value(0, 1), session.value(1, 1)], [true, true]);
    session.selectCell({ row: 0, column: 0 });
    assert.equal(session.toggleBoxes(), false);
    session.setConditions([{ area: parseArea('A1:A4')!, when: 'greater', value: '4', style: { fill: '#ff0000' } }, { area: parseArea('A1:A3')!, when: 'scale', colors: ['#000000', '#ffffff'] }]);
    assert.deepEqual([0, 1, 2, 3].map((row) => session.look(row, 0)!.style?.fill), ['#000000', '#717171', '#ffffff', undefined]);
    assert.equal(mix('#000', '#ffffff', 0.5), '#808080');
    assert.equal(meets({ when: 'contains', value: 'EL' }, 'hello', 'hello', 'en'), true);
    assert.equal(meets({ when: 'between', value: '5', and: '1' }, 3, '3', 'en'), true);
    assert.equal(meets({ when: 'greater', value: '' }, 3, '3', 'en'), false);
    assert.equal(meets({ when: 'less', value: '01/01/2027' }, 46000, '', 'en'), true);
});

test('found and replaced, in what is written', () => {
    const session = open([['Total', '=LEN("total")'], ['subtotal', 'a.b']]);
    assert.deepEqual(session.find('total').map((cell: any) => cellName(cell.row, cell.column)), ['A1', 'A2']);
    assert.deepEqual(session.find('Total', { exact: true }).length, 1);
    assert.deepEqual(session.find('total', { formulas: true }).length, 3);
    assert.equal(session.replace(session.find('total'), 'total', '$& sum'), 2);
    assert.deepEqual(table(session, 'A1:A2'), ['$& sum', 'sub$& sum']);
    assert.equal(session.find('.').length, 1);
});

test('lines put in and taken out, whole areas moved, and another sheet opened', () => {
    const session = open([[1, '=A1'], [2, '=A2']]);
    pick(session, 'A1:A2');
    session.insertLines('row', 'before');
    assert.deepEqual(table(session, 'A1:B4'), ['|', '|', '1|1', '2|2']);
    assert.equal(now(session)[1], 'A1:Z2');
    session.deleteLines('row');
    assert.deepEqual(table(session, 'A1:B2'), ['1|1', '2|2']);
    session.moveCells(0, parseArea('A1')!, 4, 4);
    assert.deepEqual([text(session, 'E5'), text(session, 'B1'), session.written(0, 1)], ['1', '1', '=E5']);
    session.addSheet('Sheet 1');
    assert.deepEqual([session.index, session.sheet.name], [1, 'Sheet 2']);
    session.type("='Sheet 1'!E5*2");
    assert.equal(text(session, 'A1'), '2');
    session.removeSheet(0);
    assert.equal(text(session, 'A1'), '#REF!');
    session.undo();
    session.undo();
    session.undo();
    assert.deepEqual([session.index, session.book.sheets.length], [0, 1]);
});

test('Ctrl D and Ctrl R', () => {
    const session = open([[1, '=A1*2'], [2], [3]]);
    pick(session, 'B1:B3');
    session.spread('down');
    assert.deepEqual(table(session, 'B1:B3'), ['2', '4', '6']);
    pick(session, 'C1');
    session.spread('right');
    assert.equal(text(session, 'C1'), '4');
});

test('texts for other programs, and back', () => {
    const rows = [['a', 'say "hi"', 'x;y'], ['1,5', 'two\nlines', '']];
    for (const separator of [',', ';', '\t']) assert.deepEqual(readRows(writeRows(rows, separator), separator), rows);
    assert.deepEqual(readRows('\ufeffa,b\r\n1,2\r\n', ','), [['a', 'b'], ['1', '2']]);
    assert.deepEqual(readRows('5" wide,b', ','), [['5" wide', 'b']]);
    assert.equal(separatorOf('"a,b,c";2;3\n1,2'), ';');
    assert.equal(separatorOf('a'), ',');
    const html = writeTable([[{ text: 'a <b>', style: { bold: true, fill: '#ff0000' }, columns: 2 }, null], [{ text: '1' }, { text: 'x\ny' }]]);
    assert.match(html, /a &lt;b&gt;/);
    const back = readTable(`<p>x</p>${html}<script>alert(1)</script>`)!;
    assert.equal(back[0][0]!.text, 'a <b>');
    assert.equal(back[0][0]!.columns, 2);
    assert.equal(back[0][0]!.style!.bold, true);
    assert.equal(back[0][1], null);
    assert.equal(back[1][1]!.text, 'x\ny');
    assert.equal(readTable('<p>no table</p>'), null);
});

test('the places a formula points at, finished or not', () => {
    const at = (formula: string) => placesIn(formula).map(({ start, end, sheet, area }: any) => [formula.slice(start, end), sheet, areaName(area)]);
    assert.deepEqual(at("=SUM(A1:B2, 'My s'!$C$3) + \"D4"), [['A1:B2', null, 'A1:B2'], ["'My s'!$C$3", 'My s', 'C3']]);
    assert.deepEqual(at('=SUM('), []);
    assert.deepEqual(at('=B2+'), [['B2', null, 'B2']]);
});

/* Rows 3 and 5 are left out: their column A says "no". */
const FILTERED = { filter: { area: 'A1:A6', hidden: { A: ['no'] } } };
const lines = () => [['k', 'n'], ['a', 1], ['no', 2], ['b', 3], ['no', 4], ['c', 5], ['d', 6]];
const column = (session: any, name = 'B', from = 1, to = 7) => Array.from({ length: to - from + 1 }, (_, at) => text(session, `${name}${from + at}`));

test('what is done to an area leaves alone the rows a filter hides', () => {
    const doing = (area: string, what: (session: any) => void, more: Record<string, unknown> = {}) => {
        const session = open(lines(), { ...FILTERED, ...more });
        pick(session, area);
        what(session);
        const done = column(session);
        session.undo();
        assert.deepEqual(column(session), ['n', '1', '2', '3', '4', '5', '6'], 'taken back at once');
        return done;
    };
    assert.deepEqual(doing('B2:B6', (session) => session.clear()), ['n', '', '2', '', '4', '', '6']);
    assert.deepEqual(doing('B2:B6', (session) => session.type('9', true)), ['n', '9', '2', '9', '4', '9', '6']);
    assert.deepEqual(doing('B2:B6', (session) => session.spread('down')), ['n', '1', '2', '1', '4', '1', '6']);
    assert.deepEqual(doing('B4', (session) => session.spread('down')), ['n', '1', '2', '1', '4', '5', '6']);
    assert.deepEqual(doing('B2', (session) => session.fill(parseArea('B2:B6'))), ['n', '1', '2', '1', '4', '1', '6']);
    assert.deepEqual(doing('B2:B4', (session) => session.fill(parseArea('B2:B7'))), ['n', '1', '2', '3', '4', '5', '7']);
    assert.deepEqual(doing('B2', (session) => session.pasteCells([[{ text: 'x' }], [{ text: 'y' }], [{ text: 'z' }]])), ['n', 'x', '2', 'y', '4', 'z', '6']);
    assert.deepEqual(doing('B2:B6', (session) => session.pasteCells([[{ text: 'x' }]])), ['n', 'x', '2', 'x', '4', 'x', '6']);
    assert.deepEqual(doing('B3:B4', (session) => session.type('9', true)), ['n', '1', '2', '9', '4', '5', '6'], 'even when the active cell is one of them');
    const doubles = open([['k', 'n'], ['a', 1], ['no', 1], ['b', 1], ['no', 1], ['c', 5]], FILTERED);
    pick(doubles, 'B2:B6');
    assert.equal(doubles.removeDuplicates(), 1);
    assert.deepEqual(column(doubles, 'B', 1, 6), ['n', '1', '1', '5', '1', '']);
});

test('copied, moved and formatted: the rows a filter hides stay as they are', () => {
    const session = open(lines(), { ...FILTERED, cells: { B3: { value: 2, style: { bold: true } }, D1: 'x', D2: 'y' } });
    pick(session, 'D1:D2');
    const { clip } = session.taken();
    pick(session, 'B2');
    session.paste(clip);
    assert.deepEqual([column(session), session.ranges.map(areaName)], [['n', 'x', '2', 'y', '4', '5', '6'], ['B2:B4']]);
    session.undo();
    session.moveCells(0, parseArea('D1:D2'), 1, 1);
    assert.deepEqual([column(session), text(session, 'D1')], [['n', 'x', '2', 'y', '4', '5', '6'], '']);
    session.undo();
    // Taken from filtered rows, those that do not show stay.
    session.moveCells(0, parseArea('B2:B6'), 7, 3);
    assert.deepEqual([column(session), column(session, 'D', 8, 10)], [['n', '', '2', '', '4', '', '6'], ['1', '3', '5']]);
    session.undo();
    pick(session, 'B2:B6');
    session.setStyle({ italic: true });
    assert.deepEqual([1, 2, 3, 4, 5].map((row) => session.style(row, 1).italic ?? false), [true, false, true, false, true]);
    session.clear('style');
    assert.deepEqual([session.style(1, 1).italic, session.style(2, 1).bold], [undefined, true]);
    session.setBorders('all', 'thin #000000');
    assert.deepEqual([1, 2].map((row) => Boolean(session.style(row, 1).borders)), [true, false]);
    session.merge();
    assert.deepEqual(session.sheet.merges, [], 'not made one with rows nobody sees');
});

test('deleting rows takes those that show, in one step', () => {
    const session = open([...lines(), ['=SUM(B2:B7)']], FILTERED);
    pick(session, 'A2:A4');
    session.deleteLines('row');
    assert.deepEqual([column(session, 'A', 1, 5), column(session, 'B', 1, 5)], [['k', 'no', 'no', 'c', 'd'], ['n', '2', '4', '5', '6']]);
    assert.equal(text(session, 'A6'), '17');
    assert.equal(areaName(session.sheet.filter!.area), 'A1:A4');
    assert.equal(session.rows.size(session.active.row) > 0, true, 'the cell picked shows');
    session.undo();
    assert.deepEqual(column(session), ['n', '1', '2', '3', '4', '5', '6']);
    assert.equal(text(session, 'A8'), '21');
    // Without a filter, all of them.
    const plain = open([[1], [2], [3], [4]]);
    pick(plain, 'A2:A3');
    plain.deleteLines('row');
    assert.deepEqual(column(plain, 'A', 1, 3), ['1', '4', '']);
});

test('one value on merged cells: once, and they stay as they were', () => {
    const merged = (area: string, what: (session: any) => void, data: unknown[][] = [], merges = ['A1:B2']) => {
        const session = open(data, { merges, cells: { D1: 5 } });
        pick(session, area);
        what(session);
        return [session.sheet.merges.map(areaName).join(' '), [...session.sheet.cells].filter(([, cell]: any) => cell.value !== undefined && cell.value !== 5).length, session.sheet.cells.size];
    };
    assert.deepEqual(merged('A1:B2', (session) => session.pasteCells([[{ text: '100' }]])), ['A1:B2', 1, 2]);
    assert.deepEqual(merged('A1:B2', (session) => session.type('100', true)), ['A1:B2', 1, 2]);
    assert.deepEqual(merged('A1:B4', (session) => session.type('7', true), [], ['A1:B1']), ['A1:B1', 7, 8]);
    assert.deepEqual(merged('A2:B2', (session) => { pick(session, 'D1'); const { clip } = session.taken(); pick(session, 'A1:B2'); session.paste(clip); }), ['A1:B2', 0, 2]);
    // Down from a merged cell: as many whole ones as there is room for.
    const session = open([['x']], { merges: ['A1:B2'] });
    pick(session, 'A1:B6');
    session.spread('down');
    assert.deepEqual([session.sheet.merges.map(areaName), column(session, 'A', 1, 6)], [['A1:B2', 'A3:B4', 'A5:B6'], ['x', '', 'x', '', 'x', '']]);
    pick(session, 'A3:B4');
    session.type('y');
    session.spread('down');
    assert.deepEqual([session.sheet.merges.map(areaName).sort(), text(session, 'A3')], [['A1:B2', 'A3:B4', 'A5:B6'], 'x']);
});

test('a paste of more rows than a call takes', () => {
    const session = open([]);
    session.pasteCells(Array.from({ length: 200_000 }, (_, row) => [{ text: String(row) }]));
    assert.deepEqual([text(session, 'A1'), text(session, 'A200000'), session.sheet.rows >= 200_000], ['0', '199999', true]);
});

test('a formula that comes to nothing or to too much does not stop the book', () => {
    const session = open([[1]]);
    pick(session, 'B1');
    session.type('=MIN(H1:H9)');
    pick(session, 'B2');
    session.type('1e999');
    pick(session, 'B3');
    session.type('=10^999');
    assert.deepEqual([text(session, 'B1'), text(session, 'B2'), text(session, 'B3')], ['0', '1e999', '#NUM!']);
    const again = new Session(JSON.parse(JSON.stringify(session.save())), { locale: 'en' });
    assert.deepEqual([text(again, 'B1'), text(again, 'B2'), text(again, 'B3')], ['0', '1e999', '#NUM!']);
});
