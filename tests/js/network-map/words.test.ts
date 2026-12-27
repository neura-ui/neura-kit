import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mark, tone } from '../../../packages/laravel/resources/js/features/data/network-map/NativeNetwork.ts';

test('a name has one number, always the same: the colours of who has no picture', () => {
    const names = ['Ada Berg', 'Ada berg', 'Lina', 'Ferro & Sons', 'Élan Études', '3 Suisses', '李 小龙', '😀 Party Co', ''];
    const marks = names.map(mark);
    assert.deepEqual(marks, names.map(mark));
    assert.equal(new Set(marks).size, names.length);
    for (const value of marks) assert.ok(Number.isInteger(value) && value >= 0 && value < 2 ** 32, String(value));
});

test('a palette name is its colour, any other colour is itself', () => {
    assert.equal(tone('success'), 'var(--color-success-500, var(--color-success))');
    assert.equal(tone('orange-600'), 'var(--color-orange-600)');
    for (const color of ['#123456', 'rgb(1 2 3)', 'var(--mine)', 'transparent', 'white', 'currentcolor']) assert.equal(tone(color), color);
});
