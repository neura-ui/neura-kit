/**
 * Where everyone stands on a network map, in pixels at a zoom of 1.
 *
 * Nothing here is random and nothing is measured: the same data always gives the same map, on
 * the server's page as in the browser, and one more person moves the others as little as it can.
 */

export interface NetworkMember {
  id: string;
  name: string;
  /** What the label under the picture says; the first word of the name without it. */
  short?: string | null;
  avatar?: string | null;
  color?: string | null;
}

export interface NetworkPerson {
  id: string;
  name: string;
  role?: string | null;
  avatar?: string | null;
  color?: string | null;
  /** The id of one of the strengths. */
  strength?: string | null;
  /** A line of the tooltip: the last contact, say. */
  note?: string | null;
  /** The ids of the members in touch with this person. */
  links: string[];
}

export interface NetworkGroup {
  id: string;
  name: string;
  logo?: string | null;
  color?: string | null;
  people: NetworkPerson[];
}

export interface Point {
  x: number;
  y: number;
}

/** A node's key: a person is known within its group, two groups may both have a "ceo". */
export const memberKey = (id: string): string => `member:${id}`;
export const groupKey = (id: string): string => `group:${id}`;
export const personKey = (group: string, id: string): string => `person:${group}:${id}`;

/** The way the frame is stretched, every ring is too, by as much. */
const STRETCH = 1.12;
const TURN = Math.PI * 2;
/** From a person to the next on their ring, and from a ring to the next. */
const PERSON_STEP = 42;
const RING_GAP = 44;
const PERSON_RADIUS = 14;

const wrap = (angle: number): number => ((angle % TURN) + TURN) % TURN;
const round = (value: number): number => Math.round(value * 10) / 10;
const at = (radius: number, angle: number, tall?: boolean): Point => ({
  x: round(Math.cos(angle) * radius * (tall === false ? STRETCH : 1)),
  y: round(Math.sin(angle) * radius * (tall === true ? STRETCH : 1)),
});

/** The mean of a few directions; null when they cancel out, or when there is none. */
function heading(angles: number[]): number | null {
  const x = angles.reduce((sum, angle) => sum + Math.cos(angle), 0);
  const y = angles.reduce((sum, angle) => sum + Math.sin(angle), 0);

  return Math.hypot(x, y) < 1e-6 ? null : Math.atan2(y, x);
}

/** The members in the middle: one alone at the centre, several around it, the first at the top. */
function memberAngles(members: NetworkMember[]): Map<string, number> {
  return new Map(members.map((member, index) => [member.id, -Math.PI / 2 + (index * TURN) / members.length]));
}

/** Around a crowd they stand further apart: it is framed from further away, and they are still named. */
const hubRadius = (count: number, crowd: number): number => (count < 2 ? 0 : Math.max(104, (count * 112) / TURN, Math.min(0.5, count * 0.06) * crowd));

/** The ring of a group's people around it. */
const peopleRadius = (count: number): number => Math.max(37, (count * PERSON_STEP) / TURN);

/** A group's people around it, from the side that faces the members: a few of them stand well apart. */
function around(count: number, radius: number, facing: number): number[] {
  const step = Math.min(TURN / Math.max(1, count), Math.max(1.7, PERSON_STEP / radius));

  return Array.from({ length: count }, (_, index) => facing + (index - (count - 1) / 2) * step);
}

interface Cluster {
  group: NetworkGroup;
  radius: number;
  /** The side its members are on. */
  wish: number | null;
}

/** Everyone: the members in the middle, the groups on rings around them, the largest nearest. `tall`, for a frame that is. */
export function arrangeAll(members: NetworkMember[], groups: NetworkGroup[], tall = false): Map<string, Point> {
  const places = new Map<string, Point>();
  const angles = memberAngles(members);
  const clusters: Cluster[] = groups
    .map((group) => ({
      group,
      radius: (group.people.length ? peopleRadius(group.people.length) + PERSON_RADIUS : 20) + RING_GAP / 2,
      wish: heading(group.people.flatMap((person) => person.links.flatMap((id) => angles.get(id) ?? []))),
    }))
    .sort((a, b) => b.group.people.length - a.group.people.length);
  // The disc they would fill, one against the other.
  const middle = hubRadius(members.length, Math.hypot(...clusters.map(({ radius }) => radius)));

  members.forEach((member) => places.set(memberKey(member.id), at(middle, angles.get(member.id) as number, tall)));

  let inner = middle + 64;
  let index = 0;

  while (index < clusters.length) {
    // As many as fit side by side on this ring, the largest of them setting its depth.
    const depth = clusters[index].radius;
    const radius = inner + depth;
    const ring: Cluster[] = [];
    let taken = 0;

    while (index < clusters.length) {
      const share = 2 * Math.asin(Math.min(1, clusters[index].radius / radius));

      if (ring.length > 0 && taken + share > TURN) {
        break;
      }

      ring.push(clusters[index]);
      taken += share;
      index += 1;
    }

    placeRing(ring, radius, Math.max(0, TURN - taken), tall, places);
    inner = radius + depth + RING_GAP;
  }

  return places;
}

/** One ring: in the order of the sides they wish for, then turned as near to them as it goes. */
function placeRing(ring: Cluster[], radius: number, slack: number, tall: boolean, places: Map<string, Point>): void {
  const ordered = ring
    .map((cluster, order) => ({ cluster, wish: cluster.wish === null ? (order * TURN) / ring.length : wrap(cluster.wish) }))
    .sort((a, b) => a.wish - b.wish);
  let angle = 0;

  const spots = ordered.map(({ cluster, wish }) => {
    const half = Math.asin(Math.min(1, cluster.radius / radius)) + slack / ring.length / 2;
    const spot = { cluster, wish, angle: angle + half };
    angle += half * 2;

    return spot;
  });
  const turn = heading(spots.map((spot) => spot.wish - spot.angle)) ?? 0;

  for (const spot of spots) {
    const centre = at(radius, spot.angle + turn, tall);
    const { group } = spot.cluster;
    const reach = peopleRadius(group.people.length);
    const facing = Math.atan2(-centre.y, -centre.x);

    places.set(groupKey(group.id), centre);
    around(group.people.length, reach, facing).forEach((direction, order) => {
      const near = at(reach, direction);
      places.set(personKey(group.id, group.people[order].id), { x: round(centre.x + near.x), y: round(centre.y + near.y) });
    });
  }
}

/** One group alone: it stands in the middle, its people around it, and outside them the members in touch with them. */
export function arrangeGroup(members: NetworkMember[], group: NetworkGroup, tall = false): Map<string, Point> {
  const places = new Map<string, Point>([[groupKey(group.id), { x: 0, y: 0 }]]);
  const count = group.people.length;
  const reach = Math.max(118, (count * 88) / TURN);
  const directions = new Map<string, number>();

  group.people.forEach((person, index) => {
    const direction = -Math.PI / 2 + (index * TURN) / Math.max(1, count);
    directions.set(person.id, direction);
    places.set(personKey(group.id, person.id), at(reach, direction, tall));
  });

  const known = members
    .map((member, order) => {
      const side = heading(group.people.filter((person) => person.links.includes(member.id)).map((person) => directions.get(person.id) as number));
      const linked = group.people.some((person) => person.links.includes(member.id));

      return { member, linked, side: wrap(side ?? (order * TURN) / members.length) };
    })
    .filter(({ linked }) => linked)
    .sort((a, b) => a.side - b.side);
  const outer = Math.max(reach + 112, (known.length * 96) / TURN);
  const gap = Math.min(TURN / Math.max(1, known.length), 96 / outer);

  spread(known.map(({ side }) => side), gap).forEach((side, index) => places.set(memberKey(known[index].member.id), at(outer, side, tall)));

  return places;
}

/**
 * Directions in order around a circle, moved as little as it takes for each to be `gap` past the
 * one before: those that crowd share the middle of where they wished to be.
 */
function spread(sides: number[], gap: number): number[] {
  const count = sides.length;

  if (count < 2) {
    return sides;
  }

  // The circle is opened where it is emptiest, and read as a line from there.
  const after = sides.map((side, index) => (index + 1 < count ? sides[index + 1] - side : sides[0] + TURN - side));
  const first = (after.indexOf(Math.max(...after)) + 1) % count;
  const wishes = sides.map((_, index) => sides[(first + index) % count] + (first + index >= count ? TURN : 0) - index * gap);
  const crowds: { sum: number; size: number }[] = [];

  for (const wish of wishes) {
    let crowd = { sum: wish, size: 1 };

    for (let last = crowds.at(-1); last && last.sum / last.size > crowd.sum / crowd.size; last = crowds.at(-1)) {
      crowds.pop();
      crowd = { sum: last.sum + crowd.sum, size: last.size + crowd.size };
    }

    crowds.push(crowd);
  }

  let line = crowds.flatMap(({ sum, size }) => Array.from({ length: size }, () => sum / size)).map((place, index) => place + index * gap);

  // All the way round and into the first again: evenly, then.
  if (line[count - 1] - line[0] > TURN - gap + 1e-9) {
    const start = line.reduce((sum, place, index) => sum + place - (index * TURN) / count, 0) / count;

    line = line.map((_, index) => start + (index * TURN) / count);
  }

  return sides.map((_, index) => line[(index - first + count) % count]);
}

/** The line from a member to a person: a shallow curve, always bent the same way round. */
export function curve(from: Point, to: Point): string {
  const bend = 0.12;
  const x = (from.x + to.x) / 2 + (to.y - from.y) * bend;
  const y = (from.y + to.y) / 2 - (to.x - from.x) * bend;

  return `M${round(from.x)} ${round(from.y)}Q${round(x)} ${round(y)} ${round(to.x)} ${round(to.y)}`;
}

/** The smallest box around some places, each with `room` on every side. */
export function bounds(places: Iterable<Point>, room: number): { x: number; y: number; width: number; height: number } | null {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];

  for (const { x, y } of places) {
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }

  return left === Infinity ? null : { x: left - room, y: top - room, width: right - left + room * 2, height: bottom - top + room * 2 };
}
