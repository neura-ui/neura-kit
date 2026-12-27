/** Where things are on a slide: turned boxes, their corners, and the lines a moved one settles on. */

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
  /** In degrees, around its middle. */
  rotation?: number;
}
export interface Point {
  x: number;
  y: number;
}
export type Handle = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

const rad = (degrees = 0): number => (degrees * Math.PI) / 180;
export const middle = (box: Box): Point => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
export function turn(point: Point, around: Point, degrees = 0): Point {
  if (!degrees) return point;
  const [cos, sin] = [Math.cos(rad(degrees)), Math.sin(rad(degrees))];
  const [x, y] = [point.x - around.x, point.y - around.y];
  return { x: around.x + x * cos - y * sin, y: around.y + x * sin + y * cos };
}
/** The upright box that holds a turned one. */
export function bounds(box: Box): Box {
  if (!box.rotation) return { x: box.x, y: box.y, width: box.width, height: box.height };
  const around = middle(box);
  const corners = [[box.x, box.y], [box.x + box.width, box.y], [box.x, box.y + box.height], [box.x + box.width, box.y + box.height]].map(([x, y]) => turn({ x, y }, around, box.rotation));
  const [xs, ys] = [corners.map(({ x }) => x), corners.map(({ y }) => y)];
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}
export function around(boxes: Box[]): Box {
  const all = boxes.map(bounds);
  const [x, y] = [Math.min(...all.map((box) => box.x)), Math.min(...all.map((box) => box.y))];
  return { x, y, width: Math.max(...all.map((box) => box.x + box.width)) - x, height: Math.max(...all.map((box) => box.y + box.height)) - y };
}
export const touches = (a: Box, b: Box): boolean => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** A box pulled by a handle to a point: the side across stays where it is, a turned box too. */
export function resize(box: Box, handle: Handle, to: Point, options: { ratio?: boolean; middle?: boolean; least?: number } = {}): Box {
  const least = options.least ?? 8;
  const centre = middle(box);
  const local = turn(to, centre, -(box.rotation ?? 0));
  let [left, top, right, bottom] = [box.x, box.y, box.x + box.width, box.y + box.height];
  if (handle.includes('w')) left = Math.min(local.x, right - least);
  if (handle.includes('e')) right = Math.max(local.x, left + least);
  if (handle.includes('n')) top = Math.min(local.y, bottom - least);
  if (handle.includes('s')) bottom = Math.max(local.y, top + least);
  if (options.middle) {
    if (handle.includes('w')) right = 2 * centre.x - left;
    if (handle.includes('e')) left = 2 * centre.x - right;
    if (handle.includes('n')) bottom = 2 * centre.y - top;
    if (handle.includes('s')) top = 2 * centre.y - bottom;
  }
  if (options.ratio && box.width && box.height) {
    const corner = handle.length === 2;
    const scale = corner ? Math.max((right - left) / box.width, (bottom - top) / box.height) : handle === 'e' || handle === 'w' ? (right - left) / box.width : (bottom - top) / box.height;
    const [width, height] = [box.width * scale, box.height * scale];
    if (options.middle) [left, right, top, bottom] = [centre.x - width / 2, centre.x + width / 2, centre.y - height / 2, centre.y + height / 2];
    else {
      if (handle.includes('w')) left = right - width;
      else if (handle.includes('e')) right = left + width;
      else [left, right] = [centre.x - width / 2, centre.x + width / 2];
      if (handle.includes('n')) top = bottom - height;
      else if (handle.includes('s')) bottom = top + height;
      else [top, bottom] = [centre.y - height / 2, centre.y + height / 2];
    }
  }
  const next = { ...box, x: left, y: top, width: right - left, height: bottom - top };
  if (!box.rotation) return next;
  // Turned around another middle now: put it so that the side across has not moved.
  const moved = turn(middle(next), centre, box.rotation);
  return { ...next, x: moved.x - next.width / 2, y: moved.y - next.height / 2 };
}

/** The boxes of a selection when the box around them goes from one place to another. */
export function follow(box: Box, from: Box, to: Box): Box {
  const [across, down] = [from.width ? to.width / from.width : 1, from.height ? to.height / from.height : 1];
  // A box on its side is as wide as the frame is high.
  const quarter = Math.abs(((box.rotation ?? 0) % 180) - 90) < 45 || Math.abs(((box.rotation ?? 0) % 180) + 90) < 45;
  const at = middle(box);
  const [width, height] = [box.width * (quarter ? down : across), box.height * (quarter ? across : down)];
  return { ...box, width, height, x: to.x + (at.x - from.x) * across - width / 2, y: to.y + (at.y - from.y) * down - height / 2 };
}

export interface Guide {
  axis: 'x' | 'y';
  at: number;
  from: number;
  to: number;
}
/** Where a moved box settles: the edges and the middles of the slide and of what is on it. */
export function settle(moving: Box, others: Box[], slide: { width: number; height: number }, near: number, sides: { x: Array<0 | 0.5 | 1>; y: Array<0 | 0.5 | 1> } = { x: [0, 0.5, 1], y: [0, 0.5, 1] }): { x: number; y: number; guides: Guide[] } {
  const page: Box = { x: 0, y: 0, ...slide };
  const guides: Guide[] = [];
  const shift = { x: 0, y: 0 };
  for (const axis of ['x', 'y'] as const) {
    const [long, across, deep] = axis === 'x' ? (['width', 'y', 'height'] as const) : (['height', 'x', 'width'] as const);
    let best: { by: number; at: number; box: Box } | null = null;
    for (const box of [page, ...others]) for (const mine of sides[axis]) for (const theirs of [0, 0.5, 1]) {
      // The middle of one thing against the edge of another says little.
      if (box !== page && (mine === 0.5) !== (theirs === 0.5)) continue;
      if (box === page && theirs !== 0.5 && mine === 0.5) continue;
      const at = box[axis] + box[long] * theirs;
      const by = at - (moving[axis] + moving[long] * mine);
      if (Math.abs(by) <= near && (!best || Math.abs(by) < Math.abs(best.by) - 0.01)) best = { by, at, box };
    }
    if (!best) continue;
    shift[axis] = best.by;
    const { box, at } = best;
    guides.push({ axis, at, from: Math.min(box[across], moving[across]), to: Math.max(box[across] + box[deep], moving[across] + moving[deep]) });
  }
  return { ...shift, guides };
}
