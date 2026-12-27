import type { GeoFeature, Ring } from './geo';
import { project, unproject, worldSize, type LatLng, type Point } from './projection';

/**
 * The far parts of a country (Réunion, Hawaii, the Canary Islands…), drawn beside it: each in a
 * frame of its own, at its own scale. Which parts they are is geography, not data: a box each,
 * so that a coarse outline, a fine one, its subdivisions, its cities and the markers all agree.
 */

export interface Territory {
  /** Its name, or its names by language; without one, the browser's own for `code`. */
  name?: string | Record<string, string>;
  /** Its ISO or CLDR region: datasets file its cities under it. */
  code?: string;
  /** West, south, east, north. A west greater than its east crosses the antimeridian. */
  box: [number, number, number, number];
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A territory where it is drawn: positions are pixels of the world at zoom 0. */
export interface Placement {
  territory: Territory;
  frame: Rect;
  scale: number;
  /** The middle of its shape in the world, and in its frame. */
  from: Point;
  to: Point;
}

/** What the map can show, in pixels, and the most pixels one of the world at zoom 0 may take. */
export interface Room {
  width: number;
  height: number;
  scale: number;
}

const TERRITORIES: Record<string, Territory[]> = {
  CL: [{ name: { en: 'Easter Island', fr: 'Île de Pâques' }, box: [-109.6, -27.3, -109.1, -27.0] }],
  EC: [{ name: { en: 'Galápagos', fr: 'Galápagos' }, box: [-92.2, -1.6, -89.1, 1.8] }],
  ES: [{ code: 'IC', box: [-18.3, 27.5, -13.3, 29.5] }],
  FR: [
    { code: 'GP', box: [-61.9, 15.75, -60.9, 16.6] },
    { code: 'MQ', box: [-61.3, 14.3, -60.7, 15.0] },
    { name: { en: 'French Guiana', fr: 'Guyane' }, code: 'GF', box: [-54.8, 2.0, -51.5, 5.95] },
    { code: 'RE', box: [55.1, -21.5, 55.95, -20.8] },
    { code: 'YT', box: [44.9, -13.1, 45.4, -12.5] },
  ],
  JP: [{ name: { en: 'Ryukyu Islands', fr: 'Îles Ryūkyū' }, box: [122.8, 24.0, 131.5, 28.6] }],
  NL: [
    { name: { en: 'Bonaire', fr: 'Bonaire' }, code: 'BQ', box: [-68.6, 11.9, -68.1, 12.4] },
    { name: { en: 'Saba, Statia', fr: 'Saba, St-Eustache' }, code: 'BQ', box: [-63.4, 17.4, -62.8, 17.8] },
  ],
  NO: [{ name: { en: 'Svalbard', fr: 'Svalbard' }, code: 'SJ', box: [10, 76, 34.5, 81] }],
  NZ: [{ name: { en: 'Chatham Islands', fr: 'Îles Chatham' }, box: [-177.2, -44.6, -175.6, -43.4] }],
  PT: [
    { name: { en: 'Azores', fr: 'Açores' }, box: [-31.5, 36.8, -24.9, 39.9] },
    { name: { en: 'Madeira', fr: 'Madère' }, box: [-17.4, 32.3, -16.2, 33.2] },
  ],
  US: [
    { name: { en: 'Alaska', fr: 'Alaska' }, box: [172, 51, -129.9, 72] },
    { name: { en: 'Hawaii', fr: 'Hawaï' }, box: [-160.7, 18.7, -154.6, 22.5] },
  ],
};

/** The far territories known of a country, by its ISO code. */
export function territoriesOf(country: string | null): Territory[] {
  return (country && Object.prototype.hasOwnProperty.call(TERRITORIES, country) && TERRITORIES[country]) || [];
}

export function territoryName({ name, code }: Territory, locale: string): string {
  if (typeof name === 'string') {
    return name;
  }

  if (name) {
    return name[locale.split(/[-_]/)[0]] ?? name.en ?? Object.values(name)[0] ?? '';
  }

  try {
    return (code && new Intl.DisplayNames([locale || 'en'], { type: 'region' }).of(code)) || code || '';
  } catch {
    return code ?? '';
  }
}

/** A longitude counted as the box counts it: one that crosses the antimeridian starts under -180. */
const along = ([west, , east]: Territory['box'], lng: number): number => (west > east && lng > east ? lng - 360 : lng);

const holds = (box: Territory['box'], lng: number, lat: number): boolean => {
  const [west, south, east, north] = box;
  const x = along(box, lng);

  return x >= (west > east ? west - 360 : west) && x <= east && lat >= south && lat <= north;
};

const at0 = (box: Territory['box'], lng: number, lat: number): Point => project(lat, along(box, lng), 0);

function around(points: Point[]): Rect | null {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];

  for (const { x, y } of points) {
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }

  return points.length > 0 ? { x: left, y: top, width: right - left, height: bottom - top } : null;
}

const joined = (rects: Rect[]): Rect =>
  around(rects.flatMap(({ x, y, width, height }) => [{ x, y }, { x: x + width, y: y + height }])) as Rect;

/** The territory a shape lies in: by the middle of it, one much larger than the box being no part of it. */
function indexOf(territories: Territory[], ring: Ring): number {
  return territories.findIndex(({ box }) => {
    const [west, south, east, north] = box;
    let [left, bottom, right, top] = [Infinity, Infinity, -Infinity, -Infinity];

    for (const [lng, lat] of ring) {
      const x = along(box, lng);
      left = Math.min(left, x);
      right = Math.max(right, x);
      bottom = Math.min(bottom, lat);
      top = Math.max(top, lat);
    }

    return holds(box, (left + right) / 2, (bottom + top) / 2)
      && right - left <= (east - (west > east ? west - 360 : west)) * 1.5
      && top - bottom <= (north - south) * 1.5;
  });
}

/**
 * How far an island may lie from the country to be framed with it, in lengths of what is framed
 * already: Corsica from France, then one island after the other along a chain. A part of some size
 * is waited for further away, such as Borneo from the peninsula of Malaysia.
 */
const REACH = 0.2;
const LARGE = 0.1;
const LARGE_REACH = 1;

/**
 * The islands of a small country are looked for some 400 km around: two atolls of the Maldives,
 * or Tobago and Trinidad, lie further apart than any share of their own size. Small is 220 pixels
 * at zoom 6 for its largest part, where no country is on one side in the first outline and on the
 * other in the next.
 */
const SMALL = 220 / 64;
const SMALL_REACH = 2.5;

const areaOf = ({ width, height }: Rect): number => width * height;

/**
 * Of a country, what is no territory: the mainland and the islands that belong to its picture,
 * those across the antimeridian counted on from it: Fiji lies on both sides.
 */
export function homeOf(polygons: Ring[][], territories: Territory[]): Ring[][] {
  const parts = polygons
    .filter(([ring]) => ring?.length > 0 && indexOf(territories, ring) < 0)
    .map((polygon) => ({ polygon, box: around(polygon[0].map(([lng, lat]) => project(lat, lng, 0))) as Rect, turns: 0 }))
    .sort((a, b) => areaOf(b.box) - areaOf(a.box));

  if (parts.length === 0) {
    return [];
  }

  const [main, ...others] = parts;
  const home = [main];
  const least = Math.max(main.box.width, main.box.height) < SMALL ? SMALL_REACH : 0;
  const world = worldSize(0);
  let { box } = main;

  for (const part of others) {
    part.turns = Math.round((main.box.x + main.box.width / 2 - part.box.x - part.box.width / 2) / world);
    part.box.x += part.turns * world;
  }

  let left = others;
  let before = -1;

  while (left.length !== before) {
    before = left.length;
    left = left.filter((part) => {
      const dx = Math.max(box.x - (part.box.x + part.box.width), 0, part.box.x - (box.x + box.width));
      const dy = Math.max(box.y - (part.box.y + part.box.height), 0, part.box.y - (box.y + box.height));
      const reach = areaOf(part.box) >= areaOf(main.box) * LARGE ? LARGE_REACH : REACH;

      if (Math.hypot(dx, dy) > Math.max(least, Math.max(box.width, box.height) * reach)) {
        return true;
      }

      home.push(part);
      box = joined([box, part.box]);

      return false;
    });
  }

  return home.map(({ polygon, turns }) =>
    turns === 0 ? polygon : polygon.map((ring) => ring.map(([lng, lat]): [number, number] => [lng + turns * 360, lat])));
}

/** The box and the points of that home, a long straight border given some between its ends. */
function outlineOf(home: Ring[][]): { points: Point[]; box: Rect } | null {
  const rings = home.map(([ring]) => ring.map(([lng, lat]) => project(lat, lng, 0)));
  const box = around(rings.flat());

  if (!box) {
    return null;
  }

  const main = around(rings[0]) as Rect;
  const step = Math.max(main.width, main.height) / 80;

  return {
    box,
    points: rings.flatMap((points) =>
      points.flatMap((point, index) => {
        const next = points[index + 1] ?? point;
        const cuts = Math.min(200, Math.floor(Math.hypot(next.x - point.x, next.y - point.y) / step));

        return [point, ...Array.from({ length: cuts }, (_, cut) => {
          const t = (cut + 1) / (cuts + 1);

          return { x: point.x + (next.x - point.x) * t, y: point.y + (next.y - point.y) * t };
        })];
      })),
  };
}

/** Width over height of a frame; the largest part of the country's height one takes; pixels inside it. */
const RATIO = 1.5;
const TALLEST = 0.3;
const READABLE = 84;
/** The most a territory is enlarged beside its country: a few points of outline make no island. */
const LARGEST = 36;
const INSIDE = 7;
export const TITLE = 18;

/**
 * Where the frames go. Beside the country or under it, in one line or two, against each edge and
 * as close as its shape lets them: the place that leaves the country the largest wins, the first of
 * equal ones. Frames too small to be read count against theirs, and so does the side opposite to
 * where the territories really are: Alaska is not looked for in the Atlantic.
 */
export function arrange(polygons: Ring[][], territories: Territory[], room: Room): { placements: Placement[]; box: Rect } | null {
  const shapes: Point[][] = territories.map(() => []);

  for (const [ring] of polygons) {
    const index = ring ? indexOf(territories, ring) : -1;

    if (index >= 0) {
      ring.forEach(([lng, lat]) => shapes[index].push(at0(territories[index].box, lng, lat)));
    }
  }

  const home = outlineOf(homeOf(polygons, territories));
  const present = territories
    .map((territory, index) => ({ territory, box: around(shapes[index]) }))
    .filter((entry): entry is { territory: Territory; box: Rect } => entry.box !== null);

  if (!home || present.length === 0 || room.width <= 0 || room.height <= 0) {
    return null;
  }

  const { box, points } = home;
  const gap = Math.max(box.width, box.height) * 0.018;
  const margin = gap * 1.6;
  const count = present.length;
  const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const world = worldSize(0);
  /** The way rects lie from the middle of the country, across the antimeridian when it is shorter. */
  const towards = (rects: Rect[]): Point => {
    const ways = rects.map(({ x, y, width, height }) => {
      const across = x + width / 2 - middle.x;
      const way = { x: across - Math.round(across / world) * world, y: y + height / 2 - middle.y };
      const length = Math.hypot(way.x, way.y) || 1;

      return { x: way.x / length, y: way.y / length };
    });

    return { x: ways.reduce((sum, way) => sum + way.x, 0) / count, y: ways.reduce((sum, way) => sum + way.y, 0) / count };
  };
  const real = towards(present.map((entry) => entry.box));
  let best: { score: number; scale: number; frames: Rect[]; all: Rect } | null = null;

  const consider = (columns: number, rows: number, height: number, place: (width: number, height: number) => Point) => {
    const width = height * RATIO;
    const start = place(columns * width + (columns - 1) * gap, rows * height + (rows - 1) * gap);
    const frames = present.map((_, index) => ({
      x: start.x + (index % columns) * (width + gap),
      y: start.y + Math.floor(index / columns) * (height + gap),
      width,
      height,
    }));
    const all = joined([box, ...frames]);
    const scale = Math.min(room.scale, room.width / all.width, room.height / all.height);
    const drawn = towards(frames);
    const lean = real.x * drawn.x + real.y * drawn.y;
    const score = scale * Math.min(1, (width * scale) / READABLE) * (lean < -0.2 ? 0.75 : 1 + lean * 0.04);

    if (!best || score > best.score * 1.02) {
      best = { score, scale, frames, all };
    }
  };

  /** The land met on the way in, between two bounds across it. */
  const met = (axis: 'x' | 'y', from: number, to: number): number[] => {
    const across = axis === 'x' ? 'y' : 'x';

    return points.filter((point) => point[across] >= from - margin && point[across] <= to + margin).map((point) => point[axis]);
  };
  const least = (values: number[]) => values.reduce((a, b) => Math.min(a, b), Infinity);
  const most = (values: number[]) => values.reduce((a, b) => Math.max(a, b), -Infinity);
  const right = box.x + box.width;
  const bottom = box.y + box.height;

  for (const lines of count > 2 ? [1, 2] : [1]) {
    const long = Math.ceil(count / lines);
    const tall = Math.min((box.height - (long - 1) * gap) / long, box.height * TALLEST);
    const flat = Math.min((box.width - (long - 1) * gap) / long / RATIO, box.height * TALLEST);

    for (const share of [1, 0, 0.5]) {
      consider(lines, long, tall, (width, height) => {
        const y = box.y + (box.height - height) * share;

        return { x: Math.min(least(met('x', y, y + height)) - margin - width, box.x), y };
      });
    }

    for (const share of [0, 1, 0.5]) {
      consider(long, lines, flat, (width, height) => {
        const x = box.x + (box.width - width) * share;

        return { x, y: Math.max(most(met('y', x, x + width)) + margin, bottom - height) };
      });
    }

    for (const share of [1, 0, 0.5]) {
      consider(lines, long, tall, (width, height) => {
        const y = box.y + (box.height - height) * share;

        return { x: Math.max(most(met('x', y, y + height)) + margin, right - width), y };
      });
    }
  }

  const { frames, scale, all } = best as unknown as { scale: number; frames: Rect[]; all: Rect };

  return {
    box: all,
    placements: present.map(({ territory, box: shape }, index) => {
      const frame = frames[index];
      // What the name and the edges leave of the frame, at the scale the map opens at.
      const title = Math.min(TITLE / scale, frame.height * 0.4);
      const inside = Math.min(INSIDE / scale, frame.height * 0.12);
      const free = { width: frame.width - inside * 2, height: frame.height - title - inside * 1.5 };

      return {
        territory,
        frame,
        scale: Math.min(LARGEST, free.width / Math.max(shape.width, 1e-9), free.height / Math.max(shape.height, 1e-9)),
        from: { x: shape.x + shape.width / 2, y: shape.y + shape.height / 2 },
        to: { x: frame.x + frame.width / 2, y: frame.y + title + inside * 0.5 + free.height / 2 },
      };
    }),
  };
}

const moved = ({ territory, scale, from, to }: Placement, lng: number, lat: number): LatLng => {
  const point = at0(territory.box, lng, lat);

  return unproject(to.x + (point.x - from.x) * scale, to.y + (point.y - from.y) * scale, 0);
};

/** The territory a position lies in, -1 for none. */
export const placementAt = (placements: Placement[], { lat, lng }: LatLng): number =>
  placements.findIndex(({ territory }) => holds(territory.box, lng, lat));

/** Where a position is drawn. */
export function placePoint(placements: Placement[], at: LatLng): LatLng {
  const placement = placements[placementAt(placements, at)];

  return placement ? moved(placement, at.lng, at.lat) : at;
}

/** The position drawn at a place: the way back, for a click in a frame. */
export function unplacePoint(placements: Placement[], at: LatLng): LatLng {
  const point = project(at.lat, at.lng, 0);
  const placement = placements.find(({ frame }) =>
    point.x >= frame.x && point.x <= frame.x + frame.width && point.y >= frame.y && point.y <= frame.y + frame.height);

  if (!placement) {
    return at;
  }

  const { scale, from, to } = placement;

  return unproject(from.x + (point.x - to.x) / scale, from.y + (point.y - to.y) / scale, 0);
}

/** The features as they are drawn. What moves is a copy: a dataset is shared by every map of the page. */
export function placeFeatures(features: GeoFeature[], placements: Placement[]): GeoFeature[] {
  if (placements.length === 0) {
    return features;
  }

  const territories = placements.map(({ territory }) => territory);
  const place = (ring: Ring, placement: Placement): Ring =>
    ring.map(([lng, lat]) => {
      const at = moved(placement, lng, lat);

      return [at.lng, at.lat];
    });

  return features.map((feature) => {
    let changed = false;
    const by = (ring: Ring | undefined): Placement | undefined => {
      const placement = ring && ring.length > 0 ? placements[indexOf(territories, ring)] : undefined;
      changed ||= placement !== undefined;

      return placement;
    };
    const polygons = feature.polygons.map((polygon) => {
      const placement = by(polygon[0]);

      return placement ? polygon.map((ring) => place(ring, placement)) : polygon;
    });
    const lines = feature.lines.map((line) => {
      const placement = by(line);

      return placement ? place(line, placement) : line;
    });

    return changed ? { ...feature, polygons, lines } : feature;
  });
}
