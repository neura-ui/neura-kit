/** The shapes a slide may hold, each drawn for its own width and height. */

const point = (x: number, y: number) => `${Number(x.toFixed(2))} ${Number(y.toFixed(2))}`;
const line = (...points: Array<[number, number]>) => `M${points.map(([x, y]) => point(x, y)).join('L')}Z`;
/** A figure of the unit square, stretched. */
const figure = (points: Array<[number, number]>) => (w: number, h: number) => line(...points.map(([x, y]): [number, number] => [x * w, y * h]));
const regular = (sides: number, turn = -Math.PI / 2, inner = 0) => {
  const points: Array<[number, number]> = [];
  for (let at = 0; at < sides * (inner ? 2 : 1); at += 1) {
    const angle = turn + (at * Math.PI * 2) / (sides * (inner ? 2 : 1));
    const far = inner && at % 2 ? inner : 1;
    points.push([Math.cos(angle) * far, Math.sin(angle) * far]);
  }
  const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
  const [left, top, width, height] = [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
  return figure(points.map(([x, y]) => [(x - left) / width, (y - top) / height]));
};
const round = (w: number, h: number, r: number) => {
  const c = Math.min(r, w / 2, h / 2);
  return `M${point(c, 0)}H${w - c}A${c} ${c} 0 0 1 ${point(w, c)}V${h - c}A${c} ${c} 0 0 1 ${point(w - c, h)}H${c}A${c} ${c} 0 0 1 ${point(0, h - c)}V${c}A${c} ${c} 0 0 1 ${point(c, 0)}Z`;
};
/** An arrow's head is as long as the shape is high, never more than half of it. */
const arrow = (w: number, h: number) => {
  const head = Math.min(h * 0.6, w / 2);
  return line([0, h * 0.27], [w - head, h * 0.27], [w - head, 0], [w, h / 2], [w - head, h], [w - head, h * 0.73], [0, h * 0.73]);
};
const chevron = (w: number, h: number) => {
  const tip = Math.min(h * 0.45, w / 2);
  return line([0, 0], [w - tip, 0], [w, h / 2], [w - tip, h], [0, h], [tip, h / 2]);
};

export const SHAPES = {
  rectangle: (w: number, h: number, r = 0) => (r ? round(w, h, r) : line([0, 0], [w, 0], [w, h], [0, h])),
  rounded: (w: number, h: number, r = 0) => round(w, h, r || Math.min(w, h) * 0.16),
  pill: (w: number, h: number) => round(w, h, Math.min(w, h) / 2),
  ellipse: (w: number, h: number) => `M0 ${h / 2}A${w / 2} ${h / 2} 0 1 1 ${w} ${h / 2}A${w / 2} ${h / 2} 0 1 1 0 ${h / 2}Z`,
  triangle: figure([[0.5, 0], [1, 1], [0, 1]]),
  corner: figure([[0, 0], [1, 1], [0, 1]]),
  diamond: figure([[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]]),
  parallelogram: (w: number, h: number) => { const lean = Math.min(w * 0.4, h * 0.4); return line([lean, 0], [w, 0], [w - lean, h], [0, h]); },
  trapezoid: (w: number, h: number) => { const lean = Math.min(w * 0.4, h * 0.4); return line([lean, 0], [w - lean, 0], [w, h], [0, h]); },
  pentagon: regular(5),
  hexagon: (w: number, h: number) => { const lean = Math.min(w / 2, h * 0.29); return line([lean, 0], [w - lean, 0], [w, h / 2], [w - lean, h], [lean, h], [0, h / 2]); },
  star: regular(5, -Math.PI / 2, 0.42),
  arrow,
  chevron,
  banner: (w: number, h: number) => { const tip = Math.min(h * 0.45, w / 2); return line([0, 0], [w - tip, 0], [w, h / 2], [w - tip, h], [0, h]); },
  plus: (w: number, h: number) => { const arm = Math.min(w, h) * 0.3; return line([(w - arm) / 2, 0], [(w + arm) / 2, 0], [(w + arm) / 2, (h - arm) / 2], [w, (h - arm) / 2], [w, (h + arm) / 2], [(w + arm) / 2, (h + arm) / 2], [(w + arm) / 2, h], [(w - arm) / 2, h], [(w - arm) / 2, (h + arm) / 2], [0, (h + arm) / 2], [0, (h - arm) / 2], [(w - arm) / 2, (h - arm) / 2]); },
  speech: (w: number, h: number) => {
    const [body, r] = [h * 0.8, Math.min(w, h) * 0.12];
    return `M${point(r, 0)}H${w - r}A${r} ${r} 0 0 1 ${point(w, r)}V${body - r}A${r} ${r} 0 0 1 ${point(w - r, body)}H${w * 0.42}L${point(w * 0.2, h)}L${point(w * 0.24, body)}H${r}A${r} ${r} 0 0 1 ${point(0, body - r)}V${r}A${r} ${r} 0 0 1 ${point(r, 0)}Z`;
  },
  heart: (w: number, h: number) => `M${point(w / 2, h)}C${point(-w * 0.35, h * 0.42)} ${point(w * 0.12, -h * 0.2)} ${point(w / 2, h * 0.24)}C${point(w * 0.88, -h * 0.2)} ${point(w * 1.35, h * 0.42)} ${point(w / 2, h)}Z`,
} satisfies Record<string, (width: number, height: number, radius?: number) => string>;

export type ShapeName = keyof typeof SHAPES;
export const isShape = (name: unknown): name is ShapeName => typeof name === 'string' && Object.prototype.hasOwnProperty.call(SHAPES, name);
export const pathOf = (name: ShapeName, width: number, height: number, radius = 0): string => (SHAPES[name] as (w: number, h: number, r?: number) => string)(Math.max(1, width), Math.max(1, height), radius);
