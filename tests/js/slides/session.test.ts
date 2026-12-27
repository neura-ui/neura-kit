import assert from 'node:assert/strict';
import { test } from 'node:test';

import { applyLayout, readDeck, readItem, saveDeck, THEMES } from '../../../packages/laravel/resources/js/features/data/slides/deck.ts';
import { bounds, resize, settle } from '../../../packages/laravel/resources/js/features/data/slides/geometry.ts';
import { Session } from '../../../packages/laravel/resources/js/features/data/slides/session.ts';
import { pathOf, SHAPES } from '../../../packages/laravel/resources/js/features/data/slides/shapes.ts';
import { plainText } from '../../../packages/laravel/resources/js/features/data/slides/text.ts';

const box = (id: string, x: number, y: number, width = 100, height = 100, more = {}) => ({ id, type: 'shape', shape: 'rectangle', x, y, width, height, ...more });
const deck = (...items: object[]) => ({ slides: [{ id: 's1', items }] });
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.01, `${a} is not ${b}`);

test('a deck is read from the shortest thing that says it', () => {
  const read = readDeck([{ title: 'Launch', subtitle: 'May' }, { title: 'Why', body: ['Fast', 'Simple'] }, { number: '42 %', caption: 'more' }, { title: 'Look', picture: '/a.jpg', body: 'One line' }, 'Only a title']);
  assert.deepEqual(read.slides.map((slide) => slide.layout), ['title', 'content', 'number', 'picture', 'heading']);
  const points = read.slides[1].items.find((item) => item.role === 'body')!.text!;
  assert.deepEqual(points.map((paragraph) => paragraph.list), ['bullet', 'bullet']);
  assert.equal(read.slides[3].items.find((item) => item.role === 'picture')!.src, '/a.jpg');
  assert.equal(readDeck(null).slides.length, 1);
  assert.equal(readDeck('{"slides":[{"title":"Json"}]}').slides[0].layout, 'heading');
  assert.equal(readDeck('not json').slides.length, 1);
});

test('saved and read again, a deck is the same', () => {
  const first = readDeck({ theme: 'ocean', ratio: '4:3', slides: [{ title: 'A', notes: 'Say hello', transition: 'fade', hidden: true }, { items: [box('a', 1.234567, 2), { id: 't', type: 'table', cells: [['a', 'b'], ['c']], header: true }, { id: 'l', type: 'line', x: 0, y: 0, width: 10, height: 0, flipY: true, end: 'arrow' }], motions: [{ item: 'a', kind: 'rise' }, { item: 'gone' }] }] });
  const saved = saveDeck(first);
  assert.deepEqual(saveDeck(readDeck(JSON.parse(JSON.stringify(saved)))), saved);
  assert.equal(saved.theme, 'ocean');
  assert.deepEqual((saved.slides as Array<{ motions?: unknown }>)[1].motions, [{ item: 'a', kind: 'rise', when: 'click' }]);
});

test('what could do harm does not come in', () => {
  assert.equal(readItem({ type: 'image', src: 'javascript:alert(1)' }), null);
  assert.equal(readItem({ type: 'image', src: 'data:text/html,<script>' }), null);
  assert.equal(readItem({ type: 'script' }), null);
  const item = readItem({ type: 'shape', shape: 'constructor', fill: 'red}', stroke: 'url(x)', link: 'javascript:1', x: 'NaN', width: 1e9, opacity: 7, id: 4 })!;
  assert.equal(item.shape, 'rectangle');
  assert.deepEqual([item.fill, item.stroke, item.link, item.opacity], [undefined, undefined, undefined, undefined]);
  assert.equal(item.width, 10_000);
  const { theme } = readDeck({ theme: { base: 'ink', colors: { accent: 'red;x', text: '#abc' }, heading: '</style>' } });
  assert.equal(theme.colors.accent, THEMES[1].colors.accent);
  assert.equal(theme.colors.text, '#abc');
  assert.equal(theme.heading, THEMES[1].heading);
});

test('two things or two slides never share a name', () => {
  const read = readDeck({ slides: [{ id: 'x', items: [box('a', 0, 0), box('a', 1, 1)] }, { id: 'x', items: [] }] });
  assert.notEqual(read.slides[0].items[0].id, read.slides[0].items[1].id);
  assert.notEqual(read.slides[0].id, read.slides[1].id);
});

test('another layout keeps all that is written', () => {
  const [slide] = readDeck([{ title: 'T', body: 'Left', body2: 'Right' }]).slides;
  const next = applyLayout(slide, 'content', '16:9');
  assert.deepEqual(next.items.map((item) => [item.role, plainText(item.text!)]), [['title', 'T'], ['body', 'Left'], [undefined, 'Right']]);
  assert.equal(applyLayout(slide, 'section', '16:9').background, 'accent');
  assert.equal(applyLayout(applyLayout(slide, 'section', '16:9'), 'content', '16:9').background, undefined);
});

test('undo goes back to the slide it was done on; what is typed is one step', () => {
  const session = new Session([{ title: 'A' }, { title: 'B' }]);
  const [title] = session.slide.items;
  for (const words of ['A1', 'A12', 'A123']) session.setText(title.id, [{ runs: [{ text: words }] }], { key: 'type' });
  session.open(1);
  session.undo();
  assert.equal(session.index, 0);
  assert.equal(plainText(session.slide.items[0].text!), 'A');
  assert.equal(session.canUndo, false);
  session.redo();
  assert.equal(plainText(session.slide.items[0].text!), 'A123');
});

test('a gesture is shown, then kept in one step or dropped', () => {
  const session = new Session(deck(box('a', 0, 0)));
  session.choose(['a']);
  for (const x of [10, 20, 30]) session.update((item) => ({ ...item, x: item.x + x }), { draft: true });
  assert.equal(session.shown.items[0].x, 30);
  assert.equal(session.slide.items[0].x, 0);
  session.keep();
  assert.equal(session.slide.items[0].x, 30);
  session.update((item) => ({ ...item, x: 500 }), { draft: true });
  session.drop();
  assert.equal(session.shown.items[0].x, 30);
  session.undo();
  assert.equal(session.slide.items[0].x, 0);
});

test('slides are added, copied, moved, hidden and removed', () => {
  const session = new Session([{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }, { id: 'c', title: 'C' }]);
  const order = () => session.deck.slides.map((slide) => plainText(slide.items[0].text!)).join('');
  session.open(0);
  session.open(1, 'add');
  session.moveSlides(3);
  assert.equal(order(), 'CAB');
  assert.equal(session.picked.size, 2);
  session.duplicateSlides();
  assert.equal(order(), 'CABAB');
  assert.equal(new Set(session.deck.slides.map((slide) => slide.id)).size, 5);
  session.open(0);
  session.hideSlides();
  assert.equal(session.slide.hidden, true);
  session.open(4, 'to');
  session.removeSlides();
  assert.equal(session.deck.slides.length, 1);
  assert.equal(session.slide.layout, 'title');
});

test('order, groups, alignment and even spacing', () => {
  const session = new Session(deck(box('a', 0, 0), box('b', 300, 50), box('c', 900, 200), box('d', 500, 500)));
  const ids = () => session.slide.items.map((item) => item.id).join('');
  const x = (id: string) => session.find(id)!.x;
  session.choose(['a']);
  session.order('forward');
  assert.equal(ids(), 'bacd');
  session.order('front');
  assert.equal(ids(), 'bcda');
  session.order('back');
  assert.equal(ids(), 'abcd');
  session.choose(['a', 'b', 'c']);
  session.distribute('x');
  assert.deepEqual([x('a'), x('b'), x('c')], [0, 450, 900]);
  session.choose(['a', 'b']);
  session.group();
  session.choose(['a']);
  assert.deepEqual([...session.chosen].sort(), ['a', 'b']);
  session.align('right');
  // One group: against the slide, and its parts keep their distance.
  assert.deepEqual([x('a'), x('b')], [730, 1180]);
  session.ungroup();
  session.align('left');
  assert.deepEqual([x('a'), x('b')], [730, 730]);
});

test('a copy has names of its own, its group too', () => {
  const session = new Session(deck(box('a', 0, 0, 100, 100, { group: 'g' }), box('b', 200, 0, 100, 100, { group: 'g' })));
  session.choose(['a']);
  session.duplicate();
  assert.equal(session.slide.items.length, 4);
  const [, , c, d] = session.slide.items;
  assert.equal(c.group, d.group);
  assert.notEqual(c.group, 'g');
  assert.equal(c.x, 24);
});

test('Delete empties a place of the layout, then takes it away; its motions go with it', () => {
  const session = new Session([{ title: 'A', body: 'B' }]);
  const [title] = session.slide.items;
  session.choose([title.id]);
  session.addMotion('fade');
  session.remove();
  assert.equal(plainText(session.find(title.id)!.text!), '');
  assert.equal(session.slide.motions?.length, 1);
  session.choose([title.id]);
  session.remove();
  assert.equal(session.find(title.id), undefined);
  assert.equal(session.slide.motions, undefined);
});

test('another layout takes the motions of the empty places it takes away', () => {
  const session = new Session([{ title: 'A', body: '' }]);
  const [title, body] = session.slide.items;
  session.choose([title.id]);
  session.addMotion('fade');
  session.choose([body.id]);
  session.addMotion('fade');
  session.setLayout('heading');
  assert.equal(session.find(body.id), undefined);
  assert.deepEqual(session.slide.motions?.map(({ item }) => item), [title.id]);
});

test('rows and columns of a table, and the edge between them', () => {
  const session = new Session(deck({ id: 't', type: 'table', x: 0, y: 0, width: 400, height: 100, cells: [['a', 'b'], ['c', 'd']] }));
  session.changeTable('t', 'column', 1, 1);
  const read = () => session.find('t')!.cells!.map((row) => row.map(plainText).join('|')).join('/');
  assert.equal(read(), 'a||b/c||d');
  assert.equal(session.find('t')!.width, 600);
  session.changeTable('t', 'row', 0, -1);
  session.changeTable('t', 'row', 0, -1);
  assert.equal(read(), 'c||d');
  session.moveEdge('t', 'column', 0, 0.5, false);
  assert.deepEqual(session.find('t')!.columns, [1.5, 0.5, 1]);
});

test('a large table comes back whole; rows and columns are added up to what can be read again', () => {
  const cells = (rows: number, columns: number) => Array.from({ length: rows }, (_, row) => Array.from({ length: columns }, (_, column) => `${row}-${column}`));
  const table = (rows: number, columns: number) => new Session(deck({ id: 't', type: 'table', x: 0, y: 0, width: 900, height: 600, cells: cells(rows, columns) }));
  const size = (session: Session) => [session.find('t')!.cells!.length, session.find('t')!.cells![0].length, session.find('t')!.rows!.length, session.find('t')!.columns!.length];
  const session = table(64, 34);
  session.changeTable('t', 'row', 64, 1);
  session.changeTable('t', 'column', 34, 1);
  const again = new Session(session.save());
  assert.deepEqual(size(again), [65, 35, 65, 35]);
  assert.equal(plainText(again.find('t')!.cells![63][33]), '63-33');
  assert.equal(Math.round(again.find('t')!.height), Math.round(session.find('t')!.height));
  const full = table(500, 100);
  full.changeTable('t', 'row', 500, 1);
  full.changeTable('t', 'column', 0, 1);
  assert.deepEqual(size(full), [500, 100, 500, 100]);
  assert.deepEqual(size(new Session(full.save())), [500, 100, 500, 100]);
  assert.deepEqual(size(table(2000, 300)), [500, 100, 500, 100], 'what a hostile deck says is not all drawn');
});

test('a look on all that is picked replaces what its words said', () => {
  const session = new Session(deck({ id: 'a', type: 'text', text: [{ runs: [{ text: 'x', color: '#ff0000', bold: true }, { text: 'y' }] }] }));
  session.choose(['a']);
  session.setLook({ color: 'accent' });
  const { look, text } = session.find('a')!;
  assert.equal(look!.color, 'accent');
  assert.deepEqual(text![0].runs, [{ bold: true, text: 'x' }, { text: 'y' }]);
});

test('found everywhere, replaced with the look it had', () => {
  const session = new Session([{ title: 'Plan for the plan' }, { items: [{ id: 't', type: 'table', cells: [['A plan', 'x']] }] }]);
  const found = session.search('plan');
  assert.equal(found.length, 3);
  assert.equal(session.search('plan', true).length, 2);
  session.replace(found, 'road');
  assert.equal(plainText(session.deck.slides[0].items[0].text!), 'road for the road');
  assert.equal(plainText(session.deck.slides[1].items[0].cells![0][0]), 'A road');
  session.undo();
  assert.equal(session.search('plan').length, 3);
});

test('letters longer in lower case leave the places where they are', () => {
  const session = new Session([{ title: '\u0130\u0130\u0130 Total sum (a+b)' }]);
  session.replace(session.search('total'), 'NEW');
  const read = () => plainText(session.deck.slides[0].items[0].text!);
  assert.equal(read(), '\u0130\u0130\u0130 NEW sum (a+b)');
  session.replace(session.search('(A+B)'), '$&');
  assert.equal(read(), '\u0130\u0130\u0130 NEW sum $&');
  assert.deepEqual([session.search('new', true).length, session.search('\u0130\u0130').length], [0, 1]);
});

test('another ratio keeps shapes as they were', () => {
  const session = new Session(deck(box('a', 590, 0), { id: 't', type: 'text', x: 0, y: 0, width: 1280, height: 50, text: 'x' }));
  session.setRatio('4:3');
  assert.deepEqual([session.find('a')!.x, session.find('a')!.width, session.find('t')!.width], [430, 100, 960]);
});

test('a turned box pulled by a side keeps the one across where it is', () => {
  const from = { x: 100, y: 100, width: 200, height: 100, rotation: 90 };
  const before = bounds(from);
  // Turned a quarter, its east side looks down.
  const after = bounds(resize(from, 'e', { x: 200, y: 350 }));
  near(after.y, before.y);
  near(after.height, 300);
  near(after.x, before.x);
  assert.deepEqual(resize({ x: 0, y: 0, width: 200, height: 100 }, 'se', { x: 400, y: 100 }, { ratio: true }), { x: 0, y: 0, width: 400, height: 200 });
  assert.equal(resize({ x: 0, y: 0, width: 200, height: 100 }, 'e', { x: -50, y: 0 }).width, 8);
});

test('a moved box settles on the slide and on its neighbours', () => {
  const slide = { width: 1280, height: 720 };
  assert.equal(settle({ x: 586, y: 40, width: 100, height: 100 }, [], slide, 6).x, 4);
  const beside = settle({ x: 203, y: 300, width: 100, height: 100 }, [{ x: 200, y: 0, width: 50, height: 50 }], slide, 6);
  assert.equal(beside.x, -3);
  assert.deepEqual(beside.guides, [{ axis: 'x', at: 200, from: 0, to: 400 }]);
  assert.equal(settle({ x: 210, y: 300, width: 100, height: 100 }, [{ x: 200, y: 0, width: 50, height: 50 }], slide, 6).x, 0);
});

test('every shape draws a closed path of numbers', () => {
  for (const name of Object.keys(SHAPES) as Array<keyof typeof SHAPES>) for (const [width, height] of [[200, 100], [1, 1], [30, 400]]) {
    const path = pathOf(name, width, height, 12);
    assert.match(path, /^M[\d\s.,MLHVACZ-]+Z$/, `${name}: ${path}`);
  }
});
