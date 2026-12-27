import assert from 'node:assert/strict';
import { test } from 'node:test';

import { common, cut, endOf, format, insert, lookAt, numbers, plainText, readText, saveText, shape, slice, split, type } from '../../../packages/laravel/resources/js/features/data/slides/text.ts';

const at = (p: number, o: number) => ({ p, o });

test('a text is read from words, lines or paragraphs, and saved the shortest way', () => {
  assert.equal(saveText(readText('Hello')), 'Hello');
  assert.deepEqual(saveText(readText('One\nTwo')), ['One', 'Two']);
  const rich = [{ list: 'bullet', runs: [{ text: 'A ' }, { text: 'bold', bold: true }] }, { align: 'center', text: 'Middle', color: 'accent' }];
  assert.deepEqual(saveText(readText(rich)), [{ list: 'bullet', runs: [{ text: 'A ' }, { bold: true, text: 'bold' }] }, { align: 'center', color: 'accent', text: 'Middle' }]);
  assert.equal(saveText(readText(null)), '');
  assert.equal(plainText(readText(42)), '42');
});

test('what a text may not say is left out', () => {
  const [paragraph] = readText([{ align: 'url(x)', list: 'evil', level: 99, runs: [{ text: 'a', color: 'red;background:url(x)', font: 'x"}<', link: 'javascript:alert(1)', size: 'big', bold: 'yes' }] }]);
  assert.deepEqual(paragraph, { level: 4, runs: [{ text: 'a' }] });
  assert.equal(readText([{ text: 'a', link: '#next' }])[0].runs[0].link, '#next');
  assert.equal(readText([{ text: 'a', link: '//evil.example' }])[0].runs[0].link, undefined);
});

test('typing takes the look of what is before it, and new lines make paragraphs of the same kind', () => {
  const text = readText([{ list: 'bullet', runs: [{ text: 'ab', bold: true }, { text: 'cd' }] }]);
  const typed = type(text, at(0, 2), 'X\nY', lookAt(text, at(0, 2)));
  assert.deepEqual(saveText(typed.text), [{ list: 'bullet', bold: true, text: 'abX' }, { list: 'bullet', runs: [{ bold: true, text: 'Y' }, { text: 'cd' }] }]);
  assert.deepEqual(typed.end, at(1, 1));
});

test('cut, split and put back', () => {
  const text = readText('One\nTwo\nThree');
  assert.equal(plainText(cut(text, at(0, 1), at(2, 2))), 'Oree');
  assert.equal(plainText(split(text, at(1, 1)).text), 'One\nT\nwo\nThree');
  const taken = slice(text, at(0, 1), at(1, 2));
  assert.equal(plainText(taken), 'ne\nTw');
  assert.equal(plainText(insert(text, at(2, 5), taken).text), 'One\nTwo\nThreene\nTw');
  assert.deepEqual(insert(text, at(2, 5), taken).end, at(3, 2));
});

test('a look on part of a text, and what is common to it', () => {
  const text = format(readText('Hello world'), at(0, 6), at(0, 11), { bold: true, color: '#ff0000' });
  assert.equal(text[0].runs.length, 2);
  assert.deepEqual(common(text, at(0, 6), at(0, 11)), { bold: true, color: '#ff0000' });
  assert.deepEqual(common(text), {});
  // Back as it was: one run again.
  assert.equal(saveText(format(text, at(0, 0), endOf(text), { bold: null, color: null })), 'Hello world');
  // Plain in a bold box is something to say.
  assert.deepEqual(saveText(format(readText('ab'), at(0, 0), at(0, 1), { bold: false })), [{ runs: [{ bold: false, text: 'a' }, { text: 'b' }] }]);
});

test('numbered lists count by their depth and start again after a plain line', () => {
  const text = readText([{ list: 'number', text: 'a' }, { list: 'number', level: 1, text: 'b' }, { list: 'number', level: 1, text: 'c' }, { list: 'number', text: 'd' }, 'plain', { list: 'number', text: 'e' }, { list: 'bullet', text: 'f' }]);
  assert.deepEqual(numbers(text), ['1.', 'a.', 'b.', '2.', null, '1.', null]);
  assert.equal(shape(text, 0, 0, { list: null })[0].list, undefined);
});

test('one paragraph with a line break in it is still one when it is read back', () => {
  const text = readText(['One\ntwo']);
  assert.equal(text.length, 1);
  assert.deepEqual(readText(JSON.parse(JSON.stringify(saveText(text)))), text);
  assert.equal(saveText(readText(['One'])), 'One');
});
