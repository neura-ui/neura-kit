import { test } from 'node:test';
import assert from 'node:assert/strict';
import { project } from '../../../packages/laravel/resources/js/features/data/map/projection.ts';
import {
  arrange,
  homeOf,
  placeFeatures,
  placePoint,
  territoriesOf,
  territoryName,
  unplacePoint,
  type Placement,
  type Rect,
} from '../../../packages/laravel/resources/js/features/data/map/territories.ts';

/** The far parts of a country beside it: where the frames go, and what is drawn in them. */

type Ring = Array<[number, number]>;
const box = (west: number, south: number, east: number, north: number): Ring[] => [[[west, south], [east, south], [east, north], [west, north], [west, south]]];
const feature = (...polygons: Ring[][]) => ({ properties: { ISO_A2: 'FR' }, polygons, lines: [], points: [] });
const WIDE = { width: 700, height: 344, scale: 64 };

/** Metropolitan France, Corsica and the five departments, each a rectangle. */
const FRANCE = [
  box(-4.8, 42.3, 8.1, 51.1), box(8.5, 41.4, 9.6, 43),
  box(-61.8, 15.9, -61.2, 16.5), box(-61.2, 14.4, -60.8, 14.9), box(-54.6, 2.1, -51.7, 5.8), box(55.2, -21.4, 55.8, -20.9), box(45, -13, 45.2, -12.7),
];
const rect = (ring: Ring): Rect => {
  const points = ring.map(([lng, lat]) => project(lat, lng, 0));
  const [x, y] = [Math.min(...points.map((p) => p.x)), Math.min(...points.map((p) => p.y))];

  return { x, y, width: Math.max(...points.map((p) => p.x)) - x, height: Math.max(...points.map((p) => p.y)) - y };
};
const inside = (one: Rect, other: Rect, slack = 1e-6) =>
  one.x >= other.x - slack && one.y >= other.y - slack && one.x + one.width <= other.x + other.width + slack && one.y + one.height <= other.y + other.height + slack;
const apart = (one: Rect, other: Rect) =>
  one.x + one.width <= other.x || other.x + other.width <= one.x || one.y + one.height <= other.y || other.y + other.height <= one.y;
const arranged = (polygons: Ring[][], country: string, room = WIDE) => {
  const found = arrange(polygons, territoriesOf(country), room);
  assert.ok(found);

  return found;
};

function sound(polygons: Ring[][], home: Ring[][], { placements, box: all }: { placements: Placement[]; box: Rect }) {
  const drawn = placeFeatures([feature(...polygons)], placements)[0].polygons;

  placements.forEach(({ frame }, index) => {
    assert.ok(inside(frame, all), 'the view holds every frame');
    placements.slice(index + 1).forEach((other) => assert.ok(apart(frame, other.frame), 'no frame on another'));
    home.forEach(([ring]) => assert.ok(apart(frame, rect(ring)), 'no frame on the country'));
  });
  home.forEach(([ring]) => assert.ok(inside(rect(ring), all), 'the view holds the country whole'));

  return drawn;
}

test('France: its islands beside it, each inside its frame, Corsica left where it is', () => {
  const found = arranged(FRANCE, 'FR');
  const drawn = sound(FRANCE, FRANCE.slice(0, 2), found);

  assert.equal(found.placements.length, 5);
  assert.deepEqual(drawn.slice(0, 2), FRANCE.slice(0, 2));
  drawn.slice(2).forEach(([ring], index) => assert.ok(inside(rect(ring), found.placements[index].frame), `territory ${index + 1} in its own frame`));
});

test('a narrow map puts the frames under the country, a wide one beside it', () => {
  const below = ({ placements }: { placements: Placement[] }) => placements.every(({ frame }) => frame.y >= rect(FRANCE[0][0]).y + rect(FRANCE[0][0]).height);

  assert.equal(below(arranged(FRANCE, 'FR')), false);
  const narrow = arranged(FRANCE, 'FR', { width: 288, height: 344, scale: 64 });
  assert.equal(below(narrow), true);
  sound(FRANCE, FRANCE.slice(0, 2), narrow);
});

test('Alaska crosses the antimeridian in one piece, west of the country', () => {
  const states = [box(-124.7, 25.1, -67, 49.4), box(-168, 55, -130, 71.4), box(172.5, 52.3, 173.5, 53), box(-156, 19, -154.8, 20.3)];
  const found = arranged(states, 'US');
  const drawn = sound(states, states.slice(0, 1), found);
  const [alaska, hawaii] = found.placements;

  assert.ok(inside(rect(drawn[1][0]), alaska.frame));
  assert.ok(inside(rect(drawn[2][0]), alaska.frame), 'the last Aleutians with it');
  assert.ok(rect(drawn[2][0]).x < rect(drawn[1][0]).x, 'at its west');
  assert.ok(inside(rect(drawn[3][0]), hawaii.frame));
  assert.ok(alaska.frame.x + alaska.frame.width <= rect(states[0][0]).x + rect(states[0][0]).width / 2);
});

test('the Chatham Islands, past the antimeridian, stay east of New Zealand', () => {
  const islands = [box(166.5, -46.6, 174.4, -40.5), box(172.7, -41.6, 178.5, -34.4), box(-176.8, -44.1, -176.2, -43.7)];
  const { placements } = arranged(islands, 'NZ');

  assert.ok(placements[0].frame.x > rect(islands[0][0]).x + rect(islands[0][0]).width / 2);
});

test('a position goes where its territory is drawn, and back', () => {
  const { placements } = arranged(FRANCE, 'FR');
  const paris = { lat: 48.86, lng: 2.35 };
  const denis = { lat: -20.95, lng: 55.45 };
  const drawn = placePoint(placements, denis);
  const point = project(drawn.lat, drawn.lng, 0);

  assert.equal(placePoint(placements, paris), paris);
  assert.equal(unplacePoint(placements, paris), paris);
  assert.ok(inside({ ...point, width: 0, height: 0 }, placements[3].frame));
  const back = unplacePoint(placements, drawn);
  assert.ok(Math.abs(back.lat - denis.lat) < 1e-6 && Math.abs(back.lng - denis.lng) < 1e-6);
});

test('the dataset is left as it was: every map of the page shares it', () => {
  const given = [feature(...FRANCE)];
  const before = JSON.stringify(given);
  const { placements } = arranged(FRANCE, 'FR');

  assert.notEqual(placeFeatures(given, placements)[0], given[0]);
  assert.equal(JSON.stringify(given), before);
  assert.equal(placeFeatures(given, []), given);
  const other = [feature(box(0, 45, 1, 46))];
  assert.equal(placeFeatures(other, placements)[0], other[0], 'what does not move is not copied');
  const ocean = [feature(box(-80, -40, 20, 60))];
  assert.equal(placeFeatures(ocean, placements)[0], ocean[0], 'a shape far larger than a territory is no part of it');
});

test('nothing to bring near: no country known, no far part in the outline, no room', () => {
  assert.deepEqual(territoriesOf('DE'), []);
  assert.deepEqual(territoriesOf('constructor'), []);
  assert.deepEqual(territoriesOf(null), []);
  assert.equal(arrange(FRANCE.slice(0, 2), territoriesOf('FR'), WIDE), null);
  assert.equal(arrange([], territoriesOf('FR'), WIDE), null);
  assert.equal(arrange(FRANCE, territoriesOf('FR'), { ...WIDE, width: 0 }), null);
  assert.equal(arrange(FRANCE, [], WIDE), null);
});

test('the home of a country: the islands close to it, then those close to them, never its territories', () => {
  const [mainland, corsica] = FRANCE;

  assert.deepEqual(homeOf(FRANCE, territoriesOf('FR')), [mainland, corsica]);
  assert.deepEqual(homeOf([corsica, mainland], []), [mainland, corsica], 'the largest first');
  assert.deepEqual(homeOf([], []), []);

  const country = box(0, 0, 10, 10);
  const chain = [box(11, 0, 12, 1), box(14, 0, 15, 1), box(17.5, 0, 18, 1)];
  assert.deepEqual(homeOf([country, chain[2], chain[1], chain[0]], []).length, 4, 'one after the other');
  assert.deepEqual(homeOf([country, chain[2]], []), [country], 'too far on its own');
  assert.deepEqual(homeOf([country, box(17, 0, 22, 5)], []).length, 2, 'a large part is waited for further away');
  assert.deepEqual(homeOf([country, box(26, 0, 31, 5)], []), [country], 'not across an ocean');

  const alaska = box(-20, 10, -5, 20);
  assert.deepEqual(homeOf([country, alaska], []).length, 2);
  assert.deepEqual(homeOf([country, alaska], [{ name: 'North', box: [-21, 9, -4, 21] }]), [country], 'close and large, and a territory');
});

test('the home of a small country: its other islands, further apart than any share of its size', () => {
  const atolls = [box(73, 4, 73.1, 4.2), box(73, 2, 73.1, 2.1), box(73, -0.5, 73.1, -0.4)];

  assert.equal(homeOf(atolls, []).length, 3, 'one after the other');
  assert.equal(homeOf([atolls[0], atolls[2]], []).length, 1, 'too far to be framed together');
  assert.equal(homeOf([box(70, 4, 71, 5), atolls[1]], []).length, 2, 'no dot, and small all the same');
  assert.equal(homeOf([box(65, 4, 70, 9), atolls[1]], []).length, 1, 'a larger country keeps to its own size');
});

test('the home of a country on both sides of the antimeridian', () => {
  const [west, east, far] = [box(177, -18.5, 179, -17), box(-179.5, -19, -179, -18), box(-170, -18, -169, -17)];

  assert.deepEqual(homeOf([east, far, west], []), [west, box(180.5, -19, 181, -18)], 'counted on from its largest part');
  assert.deepEqual(homeOf([box(-179, -18.5, -177, -17), box(179, -19, 179.5, -18)], [])[1], box(-181, -19, -180.5, -18), 'or back from it');
});

test('an outline without the smallest ones shows those it has', () => {
  assert.equal(arranged([...FRANCE.slice(0, 2), FRANCE[4]], 'FR').placements.length, 1);
});

test('their names, in the language of the page', () => {
  const names = (country: string, locale: string) => territoriesOf(country).map((territory) => territoryName(territory, locale));

  assert.deepEqual(names('FR', 'fr'), ['Guadeloupe', 'Martinique', 'Guyane', 'La Réunion', 'Mayotte']);
  assert.deepEqual(names('US', 'fr-CA'), ['Alaska', 'Hawaï']);
  assert.deepEqual(names('PT', 'ja'), ['Azores', 'Madeira'], 'in English without the language');
  assert.equal(territoryName({ name: 'Corse', box: [0, 0, 1, 1] }, 'en'), 'Corse');
  assert.equal(territoryName({ code: 'XX1', box: [0, 0, 1, 1] }, 'en'), 'XX1', 'a code no browser knows');
});
