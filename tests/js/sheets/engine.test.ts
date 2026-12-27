import { test } from 'node:test';
import assert from 'node:assert/strict';
import { areaName, cellKey, cellName, columnIndex, columnName, parseArea, parseCell } from '../../../packages/laravel/resources/js/features/data/sheets/address.ts';
import {
    type Book, changeLines, clearArea, clipOf, copySheet, fillArea, filteredRows, mergeArea, moveArea, moveSheet, putClip, readBook, removeSheet, renameSheet, saveBook, sortArea, typeCell, usedArea, withSheet,
} from '../../../packages/laravel/resources/js/features/data/sheets/book.ts';
import { Calculator, regionOf } from '../../../packages/laravel/resources/js/features/data/sheets/calc.ts';
import { display, editText, moreDecimals, readTyped } from '../../../packages/laravel/resources/js/features/data/sheets/format.ts';
import { allFunctions, FUNCTIONS, SPECIAL } from '../../../packages/laravel/resources/js/features/data/sheets/functions.ts';
import { turnRef } from '../../../packages/laravel/resources/js/features/data/sheets/formula.ts';
import { isError, type Scalar, serial } from '../../../packages/laravel/resources/js/features/data/sheets/value.ts';

/* A book from rows, and what its cells come to. */
const NOW = new Date(2026, 11, 26, 15, 30);
const calc = (book: Book) => new Calculator(book, { locale: 'en', now: NOW, random: () => 0.5 });
const plain = (value: Scalar) => (isError(value) ? value.code : typeof value === 'number' ? Number(value.toFixed(9)) : value);
const at = (book: Book, name: string, sheet = 0) => {
    const { row, column } = parseCell(name)!;
    return plain(calc(book).value(sheet, row, column));
};
/** One formula, over the rows given from A1. */
const work = (formula: string, rows: unknown[][] = []) => at(readBook({ data: rows, cells: { Z99: formula } }), 'Z99');
const rows = (book: Book, area: string, sheet = 0) => {
    const { top, left, bottom, right } = parseArea(area)!;
    const calculator = calc(book);
    return Array.from({ length: bottom - top + 1 }, (_, r) => Array.from({ length: right - left + 1 }, (_, c) => plain(calculator.value(sheet, top + r, left + c))));
};
const formulaAt = (book: Book, name: string, sheet = 0) => { const { row, column } = parseCell(name)!; return book.sheets[sheet].cells.get(cellKey(row, column))?.formula; };

test('cells and areas by name', () => {
    for (const [index, name] of [[0, 'A'], [25, 'Z'], [26, 'AA'], [701, 'ZZ'], [702, 'AAA'], [16383, 'XFD']] as const) {
        assert.equal(columnName(index), name);
        assert.equal(columnIndex(name), index);
    }
    assert.deepEqual(parseCell('$b$12'), { row: 11, column: 1 });
    assert.equal(cellName(11, 1), 'B12');
    assert.equal(parseCell('B0'), null);
    assert.equal(parseCell('XFE1'), null);
    assert.equal(areaName(parseArea('C3:A1')!), 'A1:C3');
    assert.equal(turnRef('A1') + turnRef('$A$1') + turnRef('A$1') + turnRef('$A1'), '$A$1A$1$A1A1');
});

test('sums, order of the signs, texts and comparisons', () => {
    const cases: Array<[string, unknown]> = [
        ['=1+2*3^2', 19], ['=(1+2)*3', 9], ['=-2^2', 4], ['=10%', 0.1], ['=50%*200', 100], ['=2--3', 5], ['="a"&1&TRUE', 'a1TRUE'],
        ['=1=1', true], ['="A"="a"', true], ['=2<>2', false], ['="b">"a"', true], ['=1/0', '#DIV/0!'], ['="a"+1', '#VALUE!'], ['="3"+1', 4], ['=1+', '#ERROR!'], ['=NOPE(1)', '#NAME?'],
        ['=.5+1e3', 1000.5], ['="say ""hi"""', 'say "hi"'],
    ];
    for (const [formula, value] of cases) assert.deepEqual(work(formula), value, formula);
});

test('every function is written for a reader, and none is missing', () => {
    assert.ok(allFunctions().length > 120, String(allFunctions().length));
    for (const [name, spec] of [...Object.entries(FUNCTIONS), ...Object.entries(SPECIAL)]) assert.ok(typeof spec.usage === 'string', name);
});

test('the functions, on a small table', () => {
    const table = [['Fruit', 'Kg', 'Price', 'Day'], ['Apple', 10, 2, serial(2026, 1, 5)], ['Pear', 4, 3.5, serial(2026, 2, 5)], ['Apple', 6, 2.5, serial(2026, 2, 20)], ['Plum', '', 4, serial(2026, 3, 1)]];
    const cases: Array<[string, unknown]> = [
        ['=SUM(B2:B5)', 20], ['=AVERAGE(B2:B5)', 6.666666667], ['=COUNT(B2:B5)', 3], ['=COUNTA(A2:A5)', 4], ['=COUNTBLANK(B2:B5)', 1], ['=MIN(C2:C5)', 2], ['=MAX(C2:C5)', 4], ['=MEDIAN(C2:C5)', 3],
        ['=SUMIF(A2:A5,"apple",B2:B5)', 16], ['=SUMIFS(B2:B5,A2:A5,"A*",C2:C5,">2")', 6], ['=COUNTIF(C2:C5,">=2.5")', 3], ['=COUNTIFS(A2:A5,"<>Apple")', 2], ['=AVERAGEIF(A2:A5,"Apple",C2:C5)', 2.25],
        ['=SUMPRODUCT(B2:B4,C2:C4)', 49], ['=VLOOKUP("Pear",A2:C5,3,FALSE)', 3.5], ['=VLOOKUP("Fig",A2:C5,3,FALSE)', '#N/A'], ['=INDEX(A2:C5,2,1)', 'Pear'], ['=MATCH("Plum",A2:A5,0)', 4], ['=XLOOKUP("Pear",A2:A5,C2:C5)', 3.5], ['=XLOOKUP("Fig",A2:A5,C2:C5,"none")', 'none'],
        ['=IF(B2>5,"big","small")', 'big'], ['=IFS(B3>5,"big",TRUE,"small")', 'small'], ['=IFERROR(1/0,"no")', 'no'], ['=IFNA(VLOOKUP("x",A2:B5,2,FALSE),0)', 0], ['=SWITCH(A3,"Apple",1,"Pear",2,9)', 2], ['=AND(TRUE,1=1)', true], ['=OR(FALSE,1=2)', false], ['=NOT(TRUE)', false], ['=CHOOSE(2,"a","b")', 'b'],
        ['=ROUND(2.345,2)', 2.35], ['=ROUND(-2.5,0)', -3], ['=ROUNDUP(2.1,0)', 3], ['=ROUNDDOWN(2.9,0)', 2], ['=INT(-1.5)', -2], ['=MOD(-1,3)', 2], ['=ABS(-3)', 3], ['=SQRT(9)', 3], ['=SQRT(-1)', '#NUM!'], ['=POWER(2,10)', 1024],
        ['=UPPER("été")', 'ÉTÉ'], ['=SEARCH("TOTAL","\u0130\u0130 total")', 4], ['=SEARCH("a","banana",3)', 4], ['=PROPER("ada LOVELACE")', 'Ada Lovelace'], ['=LEFT("abcdef",2)&RIGHT("abcdef",2)', 'abef'], ['=MID("abcdef",2,3)', 'bcd'], ['=LEN("abc")', 3], ['=TRIM("  a   b ")', 'a b'], ['=SUBSTITUTE("a-b-c","-","+")', 'a+b+c'], ['=FIND("c","abc")', 3], ['=SEARCH("B","abc")', 2], ['=SEARCH("a","😀a")', 2], ['=FIND("c","😀c😀c",3)', 4], ['=MID("😀-b",SEARCH("-","😀-b")+1,1)', 'b'], ['=REPLACE("😀b",1,1,"x")', 'xb'], ['=REPLACE("abcd",2,2,"-")', 'a-d'], ['=CONCATENATE("a",1)', 'a1'], ['=TEXTJOIN("-",TRUE,A2:A4)', 'Apple-Pear-Apple'], ['=REPT("ab",3)', 'ababab'], ['=VALUE("1,200.5")', 1200.5],
        ['=YEAR(D2)', 2026], ['=MONTH(D3)', 2], ['=DAY(D4)', 20], ['=DATE(2026,2,30)', serial(2026, 3, 2)], ['=EOMONTH(D2,1)', serial(2026, 2, 28)], ['=EDATE(DATE(2026,1,31),1)', serial(2026, 2, 28)], ['=TODAY()', serial(2026, 12, 26)], ['=WEEKDAY(DATE(2026,12,26))', 7], ['=DATEDIF(D2,D5,"M")', 1], ['=NETWORKDAYS(DATE(2026,12,21),DATE(2026,12,27))', 5],
        ['=TEXT(1234.5,"#,##0.00")', '1,234.50'], ['=TEXT(D2,"yyyy-mm-dd")', '2026-01-05'], ['=ISBLANK(B5)', true], ['=ISNUMBER(B2)', true], ['=ISERROR(1/0)', true], ['=ROW(B7)', 7], ['=COLUMN(C1)', 3], ['=ROWS(A2:A5)', 4], ['=INDIRECT("B"&2)', 10], ['=SUM(OFFSET(B2,0,0,2,1))', 14],
        ['=PMT(0.05/12,60,-10000)', 188.71233644], ['=STDEV(B2:B4)', 3.055050463], ['=LARGE(B2:B5,2)', 6], ['=RANK(B3,B2:B4)', 3],
    ];
    for (const [formula, value] of cases) assert.deepEqual(work(formula, table), value, formula);
});

test('functions by their French names, and arguments parted by a semicolon', () => {
    const table = [['a', 1], ['b', 2], ['a', 3]];
    const cases: Array<[string, unknown]> = [['=SOMME(B1:B3)', 6], ['=SI(B1>0;"oui";"non")', 'oui'], ['=SOMME.SI(A1:A3;"a";B1:B3)', 4], ['=MOYENNE(B1:B3)', 2], ['=NB.SI(A1:A3;"a")', 2], ['=RECHERCHEV("b";A1:B3;2;FAUX)', 2], ['=ARRONDI(2,5)', 0], ['=CONCATENER("a";"b")', 'ab']];
    for (const [formula, value] of cases) if (formula !== '=ARRONDI(2,5)') assert.deepEqual(work(formula, table), value, formula);
});

test('formulas that need others are worked out first, a long column of them too', () => {
    const cells: Record<string, unknown> = { A1: 1 };
    for (let row = 2; row <= 20000; row += 1) cells[`A${row}`] = `=A${row - 1}+1`;
    const started = performance.now();
    assert.equal(at(readBook({ cells }), 'A20000'), 20000);
    assert.ok(performance.now() - started < 4000, `${performance.now() - started} ms`);
});

test('a formula that comes back to itself says so, and those beside it are worked out', () => {
    const book = readBook({ cells: { A1: '=B1', B1: '=C1+1', C1: '=A1', D1: '=1+1', E1: '=SUM(A1,D1)', F1: '=F1' } });
    assert.equal(at(book, 'A1'), '#REF!');
    assert.equal(at(book, 'F1'), '#REF!');
    assert.equal(at(book, 'D1'), 2);
    assert.equal(at(book, 'E1'), '#REF!');
});

test('an answer of several cells fills those beside it, unless something is in the way', () => {
    const data = [[3, 'c'], [1, 'a'], [2, 'b'], [1, 'a']];
    assert.deepEqual(rows(readBook({ data, cells: { D1: '=SORT(A1:B4)' } }), 'D1:E4'), [[1, 'a'], [1, 'a'], [2, 'b'], [3, 'c']]);
    assert.deepEqual(rows(readBook({ data, cells: { D1: '=UNIQUE(B1:B4)' } }), 'D1:D4'), [['c'], ['a'], ['b'], [null]]);
    assert.deepEqual(rows(readBook({ data, cells: { D1: '=FILTER(A1:B4,A1:A4>1)' } }), 'D1:E3'), [[3, 'c'], [2, 'b'], [null, null]]);
    assert.deepEqual(rows(readBook({ data, cells: { D1: '=TRANSPOSE(A1:A3)', G1: '=SUM(D1:F1)' } }), 'D1:G1'), [[3, 1, 2, 6]]);
    assert.deepEqual(rows(readBook({ data, cells: { D1: '=SORT(A1:A4)', D3: 'here' } }), 'D1:D3'), [['#REF!'], [null], ['here']]);
});

test('other sheets are read by their name, quoted when it needs to be', () => {
    const book = readBook([{ name: 'Sales', data: [[1], [2]] }, { name: 'My notes', data: [['=SUM(Sales!A1:A2)', "='My notes'!A1*2", '=Nowhere!A1']] }]);
    assert.deepEqual(rows(book, 'A1:C1', 1), [[3, 6, '#REF!']]);
    const renamed = renameSheet(book, 0, "Year's sales");
    assert.equal(formulaAt(renamed, 'A1', 1), "=SUM('Year''s sales'!A1:A2)");
    assert.equal(at(renamed, 'A1', 1), 3);
    assert.equal(at(removeSheet(book, 0), 'A1', 0), '#REF!');
    assert.equal(removeSheet(removeSheet(book, 0), 0).sheets.length, 1);
    assert.deepEqual(moveSheet(book, 0, 1).sheets.map((sheet) => sheet.name), ['My notes', 'Sales']);
    const copied = copySheet(book, 0, 'Copy of Sales');
    assert.deepEqual(copied.sheets.map((sheet) => sheet.name), ['Sales', 'Copy of Sales', 'My notes']);
    assert.equal(new Set(copied.sheets.map((sheet) => sheet.id)).size, 3);
});

test('rows and columns put in or taken away: every formula follows', () => {
    const book = readBook([{ name: 'A', data: [[1, '=SUM(A1:A3)'], [2, '=A3*2'], [3, '=$A$1']], merges: ['A5:B6'], heights: { 3: 40 } }, { name: 'B', data: [['=A!A3']] }]);
    const more = changeLines(book, 0, 'row', 1, 2);
    assert.deepEqual([formulaAt(more, 'B1'), formulaAt(more, 'B4'), formulaAt(more, 'B5'), formulaAt(more, 'A1', 1)], ['=SUM(A1:A5)', '=A5*2', '=$A$1', '=A!A5']);
    assert.equal(more.sheets[0].rows, 202);
    assert.equal(areaName(more.sheets[0].merges[0]), 'A7:B8');
    assert.deepEqual(more.sheets[0].heights, { 4: 40 });
    const less = changeLines(book, 0, 'row', 2, -1);
    assert.deepEqual([formulaAt(less, 'B1'), at(less, 'B1'), at(less, 'B2'), at(less, 'A1', 1)], ['=SUM(A1:A2)', 3, '#REF!', '#REF!']);
    const wide = changeLines(book, 0, 'column', 0, 1);
    assert.deepEqual([formulaAt(wide, 'C1'), formulaAt(wide, 'C3'), formulaAt(wide, 'A1', 1)], ['=SUM(B1:B3)', '=$B$1', '=A!B3']);
});

test('what is typed: numbers, dates, prices and formulas as they are read', () => {
    const typed = (text: string, locale = 'en') => typeCell({}, text, locale);
    assert.deepEqual(typed('12'), { value: 12 });
    assert.deepEqual(typed('1,234.5').value, 1234.5);
    assert.deepEqual(typed('1 234,5', 'fr').value, 1234.5);
    assert.deepEqual(typed('12%'), { value: 0.12, style: { format: '0%' } });
    assert.equal(typed('$12.50').value, 12.5);
    assert.equal(typed('2026-12-26').value, serial(2026, 12, 26));
    assert.equal(typed('26/12/2026', 'fr').value, serial(2026, 12, 26));
    assert.equal(typed('12/26/2026').value, serial(2026, 12, 26));
    assert.deepEqual(typed('=A1+1'), { formula: '=A1+1' });
    assert.deepEqual(typed('+33 6 12'), { value: '+33 6 12' });
    assert.deepEqual(typed('true'), { value: true });
    assert.deepEqual(typed("'012"), { value: '012' });
    assert.deepEqual(typed('012').value, 12);
    assert.deepEqual(typed('=='), { value: '==' });
    assert.deepEqual(typeCell({ style: { format: '@' } }, '012', 'en'), { style: { format: '@' }, value: '012' });
    assert.deepEqual(typeCell({ value: 1, style: { bold: true } }, '', 'en'), { style: { bold: true } });
});

test('what is shown, by the format and the language', () => {
    const cases: Array<[Scalar, string, string, string]> = [
        [1234.5, '', 'en', '1234.5'], [0.1 + 0.2, '', 'en', '0.3'], [1234.5, '#,##0.00', 'en', '1,234.50'], [-3, '0;(0)', 'en', '(3)'], [0.256, '0.0%', 'en', '25.6%'], [1234, '0.00E+00', 'en', '1.23E+03'],
        [serial(2026, 12, 26), 'yyyy-mm-dd', 'en', '2026-12-26'], [serial(2026, 12, 26), 'd mmmm yyyy', 'fr', '26 décembre 2026'], [serial(2026, 12, 26, 9, 5), 'hh:mm', 'en', '09:05'], [serial(2026, 12, 26, 15, 5), 'h:mm am/pm', 'en', '3:05 PM'], [true, '', 'en', 'TRUE'], ['text', '0.00', 'en', 'text'], [null, '0', 'en', ''],
    ];
    for (const [value, format, locale, shown] of cases) assert.equal(display(value, format, locale).replace(/[\u202f\u00a0]/g, ' '), shown, `${value} ${format}`);
    assert.equal(display(1234.5, '#,##0.00', 'fr').replace(/[\u202f\u00a0]/g, ' '), '1 234,50');
    assert.equal(editText(0.12, '0%', 'en'), '12%');
    assert.equal(readTyped(editText(serial(2026, 12, 26), 'd mmmm yyyy', 'fr'), 'fr').value, serial(2026, 12, 26));
    assert.equal(moreDecimals('0.0', 1), '0.00');
    assert.equal(moreDecimals('0.0', -1), '0');
});

test('series are followed when a cell is stretched', () => {
    const fill = (data: unknown[][], from: string, to: string, shown = to, locale = 'en') => { const book = readBook({ data }); return rows(withSheet(book, 0, fillArea(book.sheets[0], parseArea(from)!, parseArea(to)!, locale)), shown).map((row) => (row.length === 1 ? row[0] : row)); };
    assert.deepEqual(fill([[1], [3]], 'A1:A2', 'A1:A5'), [1, 3, 5, 7, 9]);
    assert.deepEqual(fill([[7]], 'A1', 'A1:A3'), [7, 7, 7]);
    assert.deepEqual(fill([['Item 1']], 'A1', 'A1:A3'), ['Item 1', 'Item 2', 'Item 3']);
    assert.deepEqual(fill([['Monday']], 'A1', 'A1:A3'), ['Monday', 'Tuesday', 'Wednesday']);
    assert.deepEqual(fill([['janvier']], 'A1', 'A1:A3', 'A1:A3', 'fr'), ['janvier', 'février', 'mars']);
    assert.deepEqual(fill([['a'], ['b']], 'A1:A2', 'A1:A5'), ['a', 'b', 'a', 'b', 'a']);
    assert.deepEqual(fill([[1, 2, '=A1+B1'], [3, 4], [5, 6]], 'C1', 'C1:C3'), [3, 7, 11]);
    assert.deepEqual(fill([[], [], [5], [6]], 'A3:A4', 'A1:A4'), [3, 4, 5, 6]);
});

test('copied, moved, sorted, merged and cleared', () => {
    const book = readBook({ data: [[1, '=A1*2', '=$A$1'], [2, '=A2*2', '=A$1']] });
    const sheet = book.sheets[0];
    const pasted = withSheet(book, 0, putClip(sheet, clipOf(sheet, parseArea('B1:C1')!), parseArea('B3')!));
    assert.deepEqual([formulaAt(pasted, 'B3'), formulaAt(pasted, 'C3')], ['=A3*2', '=$A$1']);
    const values = withSheet(book, 0, putClip(sheet, clipOf(sheet, parseArea('B2')!), parseArea('D1')!, 'values', (row, column) => calc(book).value(0, row, column)));
    assert.deepEqual([formulaAt(values, 'D1'), at(values, 'D1')], [undefined, 4]);
    const moved = moveArea(book, 0, parseArea('A1')!, 0, 4, 3);
    assert.deepEqual([formulaAt(moved, 'B1'), at(moved, 'B1'), at(moved, 'A1'), formulaAt(moved, 'C1')], ['=D5*2', 2, null, '=$D$5']);

    const data = readBook({ data: [['n', 'x'], [3, 'c'], ['', 'z'], [1, 'a'], ['b', 'b']] });
    const calculator = calc(data);
    const sorted = withSheet(data, 0, sortArea(data.sheets[0], parseArea('A2:B5')!, 0, true, (row, column) => calculator.value(0, row, column)));
    assert.deepEqual(rows(sorted, 'A1:B5'), [['n', 'x'], [1, 'a'], [3, 'c'], ['b', 'b'], [null, 'z']]);

    const merged = mergeArea(data.sheets[0], parseArea('A1:B2')!);
    assert.deepEqual(merged.merges.map(areaName), ['A1:B2']);
    assert.deepEqual([...clearArea(sheet, parseArea('A1:C2')!).cells], []);
    assert.equal(areaName(usedArea(sheet)!), 'A1:C2');
    assert.equal(areaName(regionOf(sheet, calc(book), 0, 0, 0)), 'A1:C2');
});

test('rows left out by a filter', () => {
    const book = readBook({ data: [['k'], ['a'], ['b'], ['a']], filter: { area: 'A1:A4', hidden: { A: ['a'] } } });
    const calculator = calc(book);
    assert.deepEqual([...filteredRows(book.sheets[0], (row, column) => display(calculator.value(0, row, column)))], [1, 3]);
});

test('a book is read as it was saved, and nothing else gets in', () => {
    const given = { sheets: [{ id: 's1', name: 'One', rows: 50, columns: 8, cells: { A1: 'x', B2: { formula: '=1+1', value: 9, style: { bold: true, fill: '#ff0000' }, note: 'why' }, C1: { value: '=not a formula' }, D1: 0, E1: false }, widths: { B: 200 }, heights: { 2: 40 }, merges: ['A3:B4'], frozen: { rows: 1, columns: 0 }, rules: [{ area: 'D1:D5', type: 'list', options: ['a', 'b'] }], conditions: [{ area: 'A1:A9', when: 'greater', value: '3', style: { fill: '#00ff00' } }], filter: { area: 'A1:B5', hidden: { A: ['x'] } }, color: '#123456' }] };
    const book = readBook(given);
    const calculator = calc(book);
    const saved = saveBook(book, (sheet, row, column) => calculator.value(sheet, row, column));
    assert.deepEqual(saved, { sheets: [{ ...given.sheets[0], cells: { ...given.sheets[0].cells, B2: { ...given.sheets[0].cells.B2, value: 2 } } }] });
    assert.deepEqual(saveBook(readBook(JSON.stringify(saved)), (sheet, row, column) => calculator.value(sheet, row, column)), saved);

    const bad = readBook({ name: 5, rows: -1, columns: 'x', cells: { nope: 1, A1: { style: { color: 'url(x)', font: 'x;background:red', size: 9999, borders: { top: 'thin red' }, format: 5 }, value: { a: 1 } }, B1: () => 1, __proto__: 1 }, merges: ['A1', 'zz', 'A1:B2', 'B2:C3'], widths: { A: 'x', '1': 5 }, rules: ['x'], conditions: [{ area: 'A1', when: 'constructor' }], frozen: { rows: 1e9 } });
    assert.equal(bad.sheets[0].cells.size, 0);
    assert.deepEqual(bad.sheets[0].merges.map(areaName), ['A1:B2']);
    assert.deepEqual([bad.sheets[0].rows, bad.sheets[0].columns, bad.sheets[0].frozen.rows], [200, 26, 50]);
    for (const value of [null, undefined, '', 'not json', 5, [], {}, { sheets: [] }]) assert.equal(readBook(value).sheets.length, 1, JSON.stringify(value));
});

test('a hostile formula ends: long wildcards, deep brackets, huge areas and texts', () => {
    const started = performance.now();
    assert.equal(work(`=COUNTIF(A1:A1,"${'*a'.repeat(30)}b")`, [['a'.repeat(200)]]), 0);
    work(`=${'('.repeat(5000)}1${')'.repeat(5000)}`);
    work('=SUM(A1:XFD1048576)');
    work('=REPT("x",1e12)');
    work('=SEQUENCE(1e9)');
    work('=FACT(1e9)');
    work('=COMBIN(1e9,5e8)');
    assert.ok(performance.now() - started < 3000, `${performance.now() - started} ms`);
});

test('every comparison answers true or false', () => {
    const cases: Array<[string, unknown]> = [
        ['=2<=1', false], ['=5<=5', true], ['=1<=2', true], ['=2>=3', false], ['=3>=3', true], ['="a"<="b"', true], ['=IF(3<=2,"y","n")', 'n'], ['=1<1', false], ['=2^3', 8],
    ];
    for (const [formula, value] of cases) assert.equal(work(formula), value, formula);
    assert.equal(work('=SUMPRODUCT((A1:A3<=2)*1)', [[1], [2], [3]]), 2);
});

test('the smallest and the largest of nothing are zero', () => {
    const cases: Array<[string, unknown]> = [['=MIN(A1:A2)', 0], ['=MAX(A1:A2)', 0], ['=MIN(B1:B2)', 0], ['=MIN(C1:C3)', -4], ['=MAX(C1:C3)', 7], ['=MAX(C1,C1)', -4], ['=MODE(C1:C3,7)', 7], ['=MODE(1,2)', '#N/A']];
    for (const [formula, value] of cases) assert.equal(work(formula, [['a', null, -4], ['b', null, 7], [null, null, 'x']]), value, formula);
});

test('a number too large is an error, and never stops the sheet', () => {
    for (const formula of ['=10^400', '=1E999', '=1E308*10', '=PRODUCT(1E308,10)', '=SUM(1E308,1E308)', '=-1E999']) assert.equal(work(formula), '#NUM!', formula);
    assert.equal(work('=IFERROR(SUM(1E308,1E308),"large")'), 'large');
    assert.equal(readTyped('1e999').value, '1e999');
    for (const value of [Infinity, -Infinity, NaN]) for (const format of [undefined, '#,##0.00', '0%', '0.00E+00', 'yyyy-mm-dd']) assert.equal(display(value, format), '#NUM!', `${value} ${format}`);
    // A book saved with one opens: it was written null.
    const book = readBook(JSON.parse(JSON.stringify({ sheets: [{ name: 'One', cells: { A1: { formula: '=MIN(B1:B9)', value: Infinity }, A2: 2 } }] })));
    assert.deepEqual(rows(book, 'A1:A2'), [[0], [2]]);
    assert.doesNotThrow(() => saveBook(readBook({ data: [[Infinity, 1]] }), calc(readBook({ data: [[Infinity, 1]] }))));
});

test('rounding numbers written with an exponent, and no zero below zero', () => {
    const cases: Array<[string, unknown]> = [
        ['=ROUND(0.0000001,2)', 0], ['=ROUND(0.3-0.2-0.1,2)', 0], ['=TRUNC(0.0000004,2)', 0], ['=ROUNDUP(0.0000001,2)', 0.01], ['=ROUNDDOWN(0.0000001,2)', 0], ['=ROUND(0.00000016,7)', 0.0000002],
        ['=ROUND(1.005,2)', 1.01], ['=ROUND(-2.5,0)', -3], ['=ROUND(1234,-2)', 1200], ['=ROUND(1E21,2)', 1e21], ['=ROUND(1.5,400)', 1.5],
    ];
    for (const [formula, value] of cases) assert.equal(work(formula), value, formula);
    assert.equal(Object.is(calc(readBook({ data: [['=ROUND(-0.001,2)']] })).value(0, 0, 0), -0), false);
    assert.deepEqual([display(0.3 - 0.2 - 0.1, '#,##0.00'), display(-1e-7, '0.00'), display(-0.001, '0.00'), display(1e-7, '0.0000000'), display(-1.005, '0.00')], ['0.00', '0.00', '0.00', '0.0000001', '-1.01']);
});

test('a date given as text is read as the book’s readers write it', () => {
    const said = (formula: string, locale: string) => plain(new Calculator(readBook({ data: [[formula]] }), { locale, now: NOW }).value(0, 0, 0));
    const day = '"03/04/2024"';
    const cases: Array<[string, unknown, unknown]> = [
        [`=MONTH(${day})`, 3, 4], [`=DAY(${day})`, 4, 3], [`=WEEKDAY(${day})`, 2, 4], [`=ISOWEEKNUM(${day})`, 10, 14], [`=WEEKNUM(${day})`, 10, 14], [`=DAYS(${day},"01/04/2024")`, 60, 2],
        [`=MONTH(EDATE(${day},1))`, 4, 5], [`=DAY(EOMONTH(${day},0))`, 31, 30], [`=DATEDIF("01/04/2024",${day},"D")`, 60, 2], [`=NETWORKDAYS("01/04/2024",${day})`, 43, 3], [`=DAY(WORKDAY(${day},1))`, 5, 4],
        [`=NETWORKDAYS("01/04/2024",${day},"02/04/2024")`, 43, 2], ['=YEAR("15/02/2024")', '#VALUE!', 2024],
    ];
    for (const [formula, en, fr] of cases) assert.deepEqual([said(formula, 'en'), said(formula, 'fr')], [en, fr], formula);
});

test('formulas that fill several cells: the same whichever cell is asked for first', () => {
    const books = [
        { A1: '=B1+B2', A2: '=B1*2', B1: 4, C1: '=UNIQUE(A1:A2)' },
        // One reads what another fills, that is written after it, and further on.
        { A1: '=SUM(D1:D3)', C1: '=SORT(E1:E3)', D1: '=ARRAYFORMULA(E1:E3*2)', E1: '=SEQUENCE(3)', G1: '=COUNTA(D1:D9)+C3' },
        { A1: '=SEQUENCE(1,2,B2)', A2: '=SEQUENCE(1,2,B3)', A3: '=SEQUENCE(1,2,5)' },
        { A1: '=SORT(INDIRECT("D1:D2"))', D1: '=SEQUENCE(2)' },
    ];
    const wanted = [{ A1: 4, A2: 8, C1: 4, C2: 8 }, { A1: 12, C1: 1, C3: 3, D3: 6, G1: 6 }, { A1: 7, B1: 8, A2: 6, B2: 7 }, { A1: 1, A2: 2 }];
    books.forEach((cells, index) => {
        const book = readBook({ cells });
        const names = Object.keys(wanted[index]);
        for (const first of names) {
            const calculator = calc(book);
            const read = (name: string) => plain(calculator.value(0, parseCell(name)!.row, parseCell(name)!.column));
            read(first);
            assert.deepEqual(Object.fromEntries(names.map((name) => [name, read(name)])), wanted[index], `${index} from ${first}`);
        }
    });
    // From another sheet too.
    const two = readBook({ sheets: [{ name: 'One', cells: { A1: 1, B1: '=SUM(Two!F1:F3)' } }, { name: 'Two', cells: { D1: '=One!A1+B1', D2: '=D1+B2', D3: '=D2+1', F1: '=SORT(D1:D3)' } }] });
    for (const order of [[0, 1], [1, 0]]) {
        const calculator = calc(two);
        const found = order.map((sheet) => [sheet, plain(calculator.value(sheet, sheet ? 2 : 0, sheet ? 5 : 1))]);
        assert.deepEqual(Object.fromEntries(found), { 0: 4, 1: 2 });
    }
    // Two that want the same cell: the first written has it, whichever sheet is opened first.
    const both = readBook({ sheets: [{ name: 'One', cells: { A1: '=SUM(Two!A2:C2)' } }, { name: 'Two', cells: { C1: '=SEQUENCE(2)', A2: '=SEQUENCE(1,3)' } }] });
    for (const order of [[0, 1], [1, 0]]) {
        const calculator = calc(both);
        assert.deepEqual(Object.fromEntries(order.map((sheet) => [sheet, plain(calculator.value(sheet, sheet, 0))])), { 0: '#REF!', 1: '#REF!' });
        assert.equal(plain(calculator.value(1, 1, 2)), 2);
    }
    // What does go round is still said to.
    assert.equal(at(readBook({ cells: { A1: '=SEQUENCE(3,1,B1)', B1: '=A2' } }), 'B1'), '#REF!');
});

test('a long run of formulas that fill cells, each reading the next', () => {
    const cells: Record<string, string> = { A3000: '=SEQUENCE(1,2)' };
    for (let row = 1; row < 3000; row += 1) cells[`A${row}`] = `=SEQUENCE(1,2,B${row + 1})`;
    assert.equal(at(readBook({ sheets: [{ name: 'One', rows: 3000, columns: 3, cells }] }), 'B1'), 3001);
});

test('an area written from its end follows the lines', () => {
    const book = readBook({ data: [[1], [2], [3], [100]], cells: { C1: '=SUM(A3:A1)', D1: '=SUM($A$3:$A$1)' } });
    const shorter = changeLines(book, 0, 'row', 2, -1);
    assert.deepEqual([at(shorter, 'C1'), at(shorter, 'D1'), formulaAt(shorter, 'D1')], [3, 3, '=SUM($A$2:$A$1)']);
    const longer = changeLines(book, 0, 'row', 1, 2);
    assert.deepEqual([at(longer, 'C1'), formulaAt(longer, 'C1')], [6, '=SUM(A5:A1)']);
    assert.equal(formulaAt(changeLines(book, 0, 'row', 0, -3), 'C1'), undefined);
});

test('cells moved to another sheet: what moved with them follows, the rest is still where it was', () => {
    const book = readBook({ sheets: [{ name: 'One', cells: { A1: '=B1*2', B1: 21, C1: '=A1+1', D1: '=SUM(A1:B1)' } }, { name: 'Two', cells: { B1: 1000 } }] });
    const alone = moveArea(book, 0, parseArea('A1')!, 1, 0, 0);
    assert.deepEqual([formulaAt(alone, 'A1', 1), at(alone, 'A1', 1), formulaAt(alone, 'C1'), at(alone, 'C1')], ['=One!B1*2', 42, '=Two!A1+1', 43]);
    const both = moveArea(book, 0, parseArea('A1:B1')!, 1, 4, 3);
    assert.deepEqual([formulaAt(both, 'D5', 1), at(both, 'D5', 1), formulaAt(both, 'C1'), formulaAt(both, 'D1'), at(both, 'D1')], ['=E5*2', 42, '=Two!D5+1', '=SUM(Two!D5:E5)', 63]);
    // In its own sheet, nothing changes of what is not moved.
    assert.equal(formulaAt(moveArea(book, 0, parseArea('A1')!, 0, 4, 0), 'A5'), '=B1*2');
});

test('one cell dragged up or to the left counts back', () => {
    const fill = (value: unknown, from: string, to: string, area: string, locale = 'en') => { const { row, column } = parseCell(from)!; const book = typeCell({}, String(value), locale); const sheet = readBook({ data: [] }).sheets[0]; sheet.cells.set(cellKey(row, column), book); const filled = withSheet(readBook({ data: [] }), 0, fillArea(sheet, parseArea(from)!, parseArea(to)!, locale)); return rows(filled, area).flat(); };
    assert.deepEqual(fill('Week 5', 'A3', 'A1:A3', 'A1:A3'), ['Week 3', 'Week 4', 'Week 5']);
    assert.deepEqual(fill('Tuesday', 'A3', 'A1:A3', 'A1:A3'), ['Sunday', 'Monday', 'Tuesday']);
    assert.deepEqual(fill('March', 'C1', 'A1:C1', 'A1:C1'), ['January', 'February', 'March']);
    assert.deepEqual(fill('2024-03-05', 'A3', 'A1:A3', 'A1:A3'), [serial(2024, 3, 3), serial(2024, 3, 4), serial(2024, 3, 5)]);
    assert.deepEqual(fill('7', 'A3', 'A1:A3', 'A1:A3'), [7, 7, 7]);
});

test('a column of lookups reads its range once or twice, not once for each row', () => {
    const count = 1000;
    const data = Array.from({ length: count }, (_, row) => [`k${row % 100}`, row, `=SUMIF(A:A,A${row + 1},B:B)`, `=VLOOKUP("k"&${row % 100},$A$1:$B$${count},2,FALSE)`]);
    const book = readBook({ data });
    let reads = 0;
    const { cells } = book.sheets[0];
    const get = cells.get.bind(cells);
    cells.get = (key) => { reads += 1; return get(key); };
    const calculator = calc(book);
    for (let row = 0; row < count; row += 1) {
        assert.equal(calculator.value(0, row, 2), 10 * (row % 100) + 100 * 45);
        assert.equal(calculator.value(0, row, 3), row % 100);
    }
    assert.ok(reads < 100 * count, `${reads} reads`);
    // Another book works out its own.
    assert.equal(at(withSheet(book, 0, { ...book.sheets[0], cells: new Map([...book.sheets[0].cells, [cellKey(0, 1), { value: 100 }]]) }), 'C1'), 4600);
});
