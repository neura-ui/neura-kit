import { test } from 'node:test';
import assert from 'node:assert/strict';
import '../support/transform-ts.mjs';
import { createWindowManager } from '../../../packages/shared/src/floating-window.ts';

/**
 * The windows an app opens from code, as React and Vue hold them: one component with the same props
 * is one window. What they draw of it is in packages/{react,vue}/test/floating-window.test.mjs.
 */
const Note = {};
const make = () => {
    const manager = createWindowManager<object>({ find: () => Note, notify: () => {} });
    const told: string[] = [];

    return { ...manager, told, open: (more = {}, by = '') => manager.api.open(Note, { label: 'A' }, { onClose: () => told.push(by), ...more }), only: () => manager.entries()[0] };
};

test('one that was closed takes what it is opened again with, and keeps the rest', () => {
    const windows = make();
    const id = windows.open({ destroyOnClose: false, width: 300, placement: 'top-left' }, 'first');
    windows.api.close(id);
    assert.equal(windows.open({ width: 420 }, 'second'), id);
    const { width, placement, destroyOnClose } = windows.only().attributes;
    assert.deepEqual([windows.entries().length, width, placement, destroyOnClose], [1, 420, 'top-left', false]);
    windows.api.close(id);
    assert.deepEqual(windows.told, ['first', 'second'], 'each opening told of its own end');
});

test('one still open comes to the front as it is', () => {
    const windows = make();
    const id = windows.open({ width: 300 }, 'first');
    windows.api.open(Note, { label: 'B' });
    windows.open({ width: 420 }, 'second');
    assert.deepEqual([windows.opened().active, windows.only().attributes.width, windows.only().asked], [id, 300, 1]);
    windows.api.close(id);
    assert.deepEqual(windows.told, ['first']);
});

test('one that leaves the page starts afresh', () => {
    const windows = make();
    const id = windows.open({ width: 300, placement: 'top-left' });
    windows.api.close(id);
    windows.gone(windows.only().key);
    windows.open({ height: 200 });
    assert.deepEqual([windows.only().attributes.width, windows.only().attributes.placement, windows.only().attributes.height], [undefined, undefined, 200]);
});
