import test from 'node:test';
import assert from 'node:assert/strict';
import { openedAtAntimeridian, type Ring } from '../../../packages/laravel/resources/js/features/data/map/geo.ts';

/** An outline as datasets write it: its first point again at the end. */
const closed = (...points: Ring): Ring => [...points, points[0]];

test('an outline cut at the antimeridian is opened there, whichever point it starts at', () => {
  const island: Ring = [[179, -17], [180, -17], [180, -16], [179, -16]];
  const opened: Ring = [[180, -16], [179, -16], [179, -17], [180, -17]];

  for (let start = 0; start < island.length; start++) {
    assert.deepEqual(openedAtAntimeridian(closed(...island.slice(start), ...island.slice(0, start))), [opened], `from ${start}`);
  }

  assert.deepEqual(openedAtAntimeridian(closed([-180, -17], [-179, -17], [-179, -16], [-180, -16])), [[[-180, -17], [-179, -17], [-179, -16], [-180, -16]]], 'its other half');
  assert.deepEqual(openedAtAntimeridian(island), [opened], 'a ring not closed by its data');
});

test('a coast that comes back to the cut is opened each time, points along it left out', () => {
  const coast = closed([180, 60], [175, 61], [180, 62], [180, 63], [180, 64], [174, 65], [180, 66], [179.9999, 67], [170, 60]);

  assert.deepEqual(openedAtAntimeridian(coast), [
    [[180, 64], [174, 65], [180, 66]],
    [[179.9999, 67], [170, 60], [180, 60], [175, 61], [180, 62]],
  ]);
});

test('what is not cut there is left as it is', () => {
  assert.equal(openedAtAntimeridian(closed([0, 0], [10, 0], [10, 10])), null);
  assert.equal(openedAtAntimeridian(closed([170, 0], [180, 5], [170, 10])), null, 'a cape that touches it');
  assert.equal(openedAtAntimeridian(closed([-180, -90], [-180, -84], [0, -70], [180, -84], [180, -90])), null, 'Antarctica');
  assert.equal(openedAtAntimeridian(closed([181, 0], [187, 0], [187, 5], [181, 5])), null, 'a territory brought near, drawn past it');
  assert.equal(openedAtAntimeridian([]), null);
});
