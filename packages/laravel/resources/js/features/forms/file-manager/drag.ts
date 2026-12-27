/**
 * Dragging files: where the pointer would drop them, and how fast a list scrolls near its
 * edges. No DOM and no local import, so it runs in Node.
 */

export type DropPosition = 'before' | 'after' | 'inside';

export interface DropPlace {
  view: 'list' | 'grid';
  /** Of the entry under the pointer. */
  isFolder: boolean;
  /** The folder may hold what is dragged: it is neither one of them nor under one. */
  nestable: boolean;
  /** What is dragged: folders alone, files alone, or both. */
  dragged: 'folders' | 'files' | 'both';
  /** Where the pointer is over the entry, from 0 to 1; `x` in the reading direction. */
  x: number;
  y: number;
}

/**
 * Into a folder, or between two entries; null where nothing can go. The grid keeps folders
 * and files in sections of their own: a file is put beside files, a folder beside folders,
 * so the whole of a folder takes the files dropped on it.
 */
export function dropPosition({ view, isFolder, nestable, dragged, x, y }: DropPlace): DropPosition | null {
  const at = view === 'grid' ? x : y;
  const beside: DropPosition = at < 0.5 ? 'before' : 'after';

  if (view === 'list') {
    return isFolder && nestable && at >= 0.25 && at <= 0.75 ? 'inside' : beside;
  }

  if (!isFolder) return dragged === 'files' ? beside : null;
  if (dragged === 'folders' && (!nestable || at < 0.16 || at > 0.84)) return beside;

  return nestable ? 'inside' : null;
}

/** The band along the top and the bottom of a list where dragging scrolls it, in px. */
const EDGE = 48;

/** How far a list scrolls at each frame, for a pointer at `y` between `top` and `bottom`. */
export function edgeSpeed(y: number, top: number, bottom: number): number {
  const band = Math.min(EDGE, (bottom - top) / 4);
  if (y < top || y > bottom || band <= 0) return 0;
  if (y < top + band) return -Math.ceil(((top + band - y) / band) * 14);
  if (y > bottom - band) return Math.ceil(((y - (bottom - band)) / band) * 14);

  return 0;
}
