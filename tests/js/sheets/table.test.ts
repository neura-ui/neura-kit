import '../support/alpine-dom.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const JS = '../../../packages/laravel/resources/js/features/data/sheets/';
const { Session } = await import(`${JS}session.ts`);
const { areaName, parseArea, parseCell } = await import(`${JS}address.ts`);
const { writeTable } = await import(`${JS}exchange.ts`);
const { dressed, TABLE_LOOKS, tableStyle, usualTable } = await import(`${JS}table.ts`);

const DATA = [['Name', 'Price', 'Twice'], ['b', 2, '=B2*2'], ['a', 3, '=B3*2'], ['c', 1, '=B4*2']];
const open = (more: Record<string, unknown> = {}, data: unknown[][] = DATA) => new Session({ data, ...more }, { locale: 'en' });
const pick = (session: any, name: string) => session.select(parseArea(name)!, parseCell(name.split(':')[0])!);
const look = (session: any, name: string) => { const { row, column } = parseCell(name)!; return session.look(row, column)?.style ?? {}; };
const type = (session: any, name: string, text: string) => { pick(session, name); session.type(text); };
const areas = (session: any) => session.sheet.tables.map((table: any) => areaName(table.area));
const TABLE = { area: 'A1:C4', look: 'solid', color: '#0d9488' };

test('a table is read, kept and written, what is not one left out', () => {
    const session = open({ tables: [TABLE, { area: 'B2:D9', look: 'solid' }, { area: 'nowhere' }, null, { area: 'E1:F3', look: 'neon', color: 'url(x)', bands: false, total: true, first: true }] });
    assert.deepEqual(session.save().sheets[0].tables, [
        { area: 'A1:C4', look: 'solid', color: '#0d9488', bands: true, total: false, first: false },
        { area: 'E1:F3', look: 'solid', color: '#2563eb', bands: false, total: true, first: true },
    ]);
    assert.equal('tables' in open().save().sheets[0], false);
});

test('each look dresses the header, one row in two and the totals, under what the cell has of its own', () => {
    for (const name of TABLE_LOOKS) {
        const table = { ...usualTable(parseArea('A1:C4')!), look: name, total: true, first: true };
        assert.equal(tableStyle(table, 0, 1)!.bold, true, `${name}: header`);
        assert.equal(tableStyle(table, 3, 1)!.bold, true, `${name}: totals`);
        assert.equal(tableStyle(table, 1, 0)!.bold, true, `${name}: first column`);
        assert.ok(tableStyle(table, 2, 1)!.fill, `${name}: shaded`);
        assert.equal(tableStyle(table, 1, 1)?.fill, undefined, `${name}: not shaded`);
        assert.equal(tableStyle(table, 4, 0), undefined, `${name}: outside`);
    }
    assert.equal(tableStyle({ ...usualTable(parseArea('A1:B2')!), color: '#fde68a' }, 0, 0)!.color, '#1f2937', 'dark ink on a light header');
    assert.deepEqual(dressed({ fill: '#2563eb', color: '#ffffff', bold: true }, { fill: '#fef9c3' }), { fill: '#fef9c3', bold: true });
    assert.deepEqual(dressed({ borders: { top: 'thin #000000', left: 'thin #000000' } }, { borders: { top: 'thick #ff0000' } }), { borders: { top: 'thick #ff0000', left: 'thin #000000' } });

    const session = open({ tables: [TABLE], cells: undefined });
    assert.deepEqual([look(session, 'A1').fill, look(session, 'A3').fill, look(session, 'A2').fill], ['#0d9488', '#0d948817', undefined]);
    pick(session, 'A3');
    session.setStyle({ fill: '#ffff00' });
    assert.equal(look(session, 'A3').fill, '#ffff00');
});

test('a first look is given to the table around the cell, in place of what was painted', () => {
    const session = open();
    pick(session, 'A1:C1');
    session.setStyle({ fill: '#000000', color: '#ffffff', bold: true, borders: { top: 'thin #000000' } });
    pick(session, 'B3');
    assert.deepEqual([areaName(session.tableHere.table.area), session.tableHere.own], ['A1:C4', false]);
    session.setTable({ look: 'soft' });
    assert.equal(session.style(0, 0).fill, undefined);
    assert.equal(look(session, 'A1').fill, '#2563eb33');
    session.setTable({ color: '#dc2626' });
    session.setTable({ total: true });
    assert.deepEqual(session.sheet.tables.map(({ look, color, total }: any) => [look, color, total]), [['soft', '#dc2626', true]]);
    session.setTable(null);
    assert.deepEqual(areas(session), []);
    session.undo();
    session.undo();
    session.undo();
    session.undo();
    assert.deepEqual([areas(session), session.style(0, 0).fill], [[], '#000000']);
    const totals = open({}, [['a', 'b'], [1, 2], [3, 4], ['=SUM(A2:A3)', '=SUM(B2:B3)']]);
    assert.equal(totals.tableHere.table.total, true, 'a row of sums is known');
});

test('it follows its cells: rows and columns, a move, a copy, another sheet', () => {
    const session = open({ tables: [TABLE] });
    pick(session, 'A3');
    session.insertLines('row', 'before');
    assert.deepEqual(areas(session), ['A1:C5']);
    pick(session, 'A1');
    session.insertLines('column', 'before');
    assert.deepEqual(areas(session), ['B1:D5']);
    pick(session, 'B1');
    session.deleteLines('row');
    assert.deepEqual(areas(session), [], 'without its header, it is one no more');
    session.undo();
    assert.deepEqual(areas(session), ['B1:D5']);
    session.copySheet(0, 'Copy');
    assert.deepEqual(areas(session), ['B1:D5']);
});

test('sorting leaves the header and the totals, and takes the area of the table', () => {
    const session = open({ tables: [{ ...TABLE, area: 'A1:C5', total: true }] }, [...DATA, ['Total', '=SUM(B2:B4)', null]]);
    pick(session, 'B2');
    assert.equal(areaName(session.region()), 'A1:C4');
    session.sort(true);
    assert.deepEqual([0, 1, 2, 3, 4].map((row) => session.shown(row, 0)), ['Name', 'c', 'b', 'a', 'Total']);
});

test('a row written under the table joins it, with its formulas, its lists and its formats', () => {
    const session = open({ tables: [TABLE], rules: [{ area: 'A2:A4', type: 'list', options: ['a', 'b', 'c'] }], conditions: [{ area: 'B2:B4', when: 'greater', value: '2', style: { bold: true } }], filter: { area: 'A1:C4' } });
    pick(session, 'B2:B4');
    session.setStyle({ format: '0.00' });
    type(session, 'B5', '7');
    const { sheet } = session;
    assert.deepEqual([areas(session)[0], areaName(sheet.rules[0].area), areaName(sheet.conditions[0].area), areaName(sheet.filter.area)], ['A1:C5', 'A2:A5', 'B2:B5', 'A1:C5']);
    assert.deepEqual([session.shown(4, 1), session.shown(4, 2)], ['7.00', '14']);
    session.undo();
    assert.deepEqual([areas(session), session.shown(4, 1), session.shown(4, 2)], [['A1:C4'], '', ''], 'one step');
    type(session, 'B5', '=SUM(B2:B4)');
    assert.deepEqual(areas(session), ['A1:C4'], 'a sum under it is not one of its rows');
    type(session, 'D1', 'More');
    assert.deepEqual(areas(session), ['A1:D4']);
    type(session, 'F2', 'x');
    assert.deepEqual(areas(session), ['A1:D4']);
    const total = open({ tables: [{ ...TABLE, total: true }] });
    type(total, 'A5', 'after');
    assert.deepEqual(areas(total), ['A1:C4'], 'nothing goes under the totals');
});

test('a header can be made thin, and other programs are given plain colours', () => {
    const session = open({ tables: [{ ...TABLE, look: 'soft' }] });
    pick(session, 'A1');
    session.toggleStyle('bold');
    assert.equal(look(session, 'A1').bold, false);
    assert.equal(session.save().sheets[0].cells.A1.style.bold, false);
    session.toggleStyle('bold');
    assert.equal(look(session, 'A1').bold, true);
    session.setStyle({ bold: null, fill: null, borders: null });
    assert.equal(look(session, 'A1').bold, true, 'cleared, it is as its table says');
    const html = writeTable([[{ value: 'x', text: 'x', style: { fill: '#2563eb33' } }]]);
    assert.ok(!/#[0-9a-f]{8}/i.test(html), html);
});
