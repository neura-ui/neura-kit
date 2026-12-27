import assert from 'node:assert/strict';
import test from 'node:test';

import { dropPosition, edgeSpeed, type DropPlace } from '../../../packages/laravel/resources/js/features/forms/file-manager/drag';

/** Where dragged files would go, and how a list scrolls near its edges. */

const place = (over: Partial<DropPlace>): DropPlace => ({ view: 'grid', isFolder: false, nestable: true, dragged: 'files', x: 0.5, y: 0.5, ...over });

test('in the list, the middle of a folder takes what is dropped and its edges put beside it', () => {
  const at = (y: number, isFolder = true, nestable = true) => dropPosition(place({ view: 'list', isFolder, nestable, y }));
  assert.deepEqual([at(0.1), at(0.5), at(0.9)], ['before', 'inside', 'after']);
  assert.deepEqual([at(0.4, false), at(0.6, false)], ['before', 'after']);
  assert.equal(at(0.5, true, false), 'after', 'never into itself');
});

test('in the grid, files go among files and the whole of a folder takes them', () => {
  const at = (x: number, over: Partial<DropPlace>) => dropPosition(place({ x, ...over }));
  assert.deepEqual([at(0.2, {}), at(0.8, {})], ['before', 'after']);
  assert.deepEqual([at(0.01, { isFolder: true }), at(0.99, { isFolder: true })], ['inside', 'inside']);
  assert.equal(at(0.2, { dragged: 'folders' }), null, 'a folder has no place among files');
  assert.equal(at(0.2, { dragged: 'both' }), null);
});

test('in the grid, a folder goes beside another by its edges, into it by the rest', () => {
  const at = (x: number, nestable = true) => dropPosition(place({ isFolder: true, dragged: 'folders', x, nestable }));
  assert.deepEqual([at(0.1), at(0.5), at(0.9)], ['before', 'inside', 'after']);
  assert.deepEqual([at(0.4, false), at(0.6, false)], ['before', 'after'], 'one of its own is only put beside');
});

test('a list scrolls near its top and its bottom, faster at the very edge', () => {
  assert.equal(edgeSpeed(300, 100, 500), 0);
  assert.equal(edgeSpeed(90, 100, 500), 0);
  assert.ok(edgeSpeed(140, 100, 500) < 0 && edgeSpeed(101, 100, 500) < edgeSpeed(140, 100, 500));
  assert.ok(edgeSpeed(460, 100, 500) > 0 && edgeSpeed(499, 100, 500) > edgeSpeed(460, 100, 500));
});
