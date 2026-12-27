/**
 * Where a cell is: `B3`, `$B$3`, `A1:C9`, `A:A`, `Sheet 2!B3`. Rows and columns
 * are counted from 0 here, and written from 1 and from A. No imports, so it
 * runs in Node.
 */

export interface Cell {
  row: number;
  column: number;
}
/** Both corners kept: `top` ≤ `bottom` and `left` ≤ `right`. */
export interface Area {
  top: number;
  left: number;
  bottom: number;
  right: number;
}

export const MOST_COLUMNS = 16384;
export const MOST_ROWS = 1048576;

/** 0 → A, 25 → Z, 26 → AA. */
export function columnName(column: number): string {
  let name = '';
  for (let at = column + 1; at > 0; at = Math.floor((at - 1) / 26)) name = String.fromCharCode(65 + ((at - 1) % 26)) + name;
  return name;
}

export function columnIndex(name: string): number {
  let at = 0;
  for (const letter of name.toUpperCase()) at = at * 26 + letter.charCodeAt(0) - 64;
  return at - 1;
}

export const cellName = (row: number, column: number): string => `${columnName(column)}${row + 1}`;

/** One number for a cell, to key what is kept of it. */
export const cellKey = (row: number, column: number): number => row * MOST_COLUMNS + column;
export const keyRow = (key: number): number => Math.floor(key / MOST_COLUMNS);
export const keyColumn = (key: number): number => key % MOST_COLUMNS;

export function parseCell(text: string): Cell | null {
  const found = /^\$?([A-Z]{1,3})\$?([1-9]\d{0,6})$/i.exec(text.trim());
  if (!found) return null;
  const cell = { row: Number(found[2]) - 1, column: columnIndex(found[1]) };
  return cell.row < MOST_ROWS && cell.column < MOST_COLUMNS ? cell : null;
}

export const areaOf = (a: Cell, b: Cell = a): Area => ({
  top: Math.min(a.row, b.row),
  left: Math.min(a.column, b.column),
  bottom: Math.max(a.row, b.row),
  right: Math.max(a.column, b.column),
});

/** `A1:B2` or `A1`; null for anything else. */
export function parseArea(text: string): Area | null {
  const [from, to, more] = text.split(':');
  const a = parseCell(from ?? '');
  const b = to === undefined ? a : parseCell(to);
  return a && b && more === undefined ? areaOf(a, b) : null;
}

export function areaName(area: Area): string {
  const from = cellName(area.top, area.left);
  return area.top === area.bottom && area.left === area.right ? from : `${from}:${cellName(area.bottom, area.right)}`;
}

export const inArea = (area: Area, row: number, column: number): boolean => row >= area.top && row <= area.bottom && column >= area.left && column <= area.right;
export const overlap = (a: Area, b: Area): boolean => a.top <= b.bottom && b.top <= a.bottom && a.left <= b.right && b.left <= a.right;
export const sameArea = (a: Area, b: Area): boolean => a.top === b.top && a.left === b.left && a.bottom === b.bottom && a.right === b.right;
export const areaSize = (area: Area): number => (area.bottom - area.top + 1) * (area.right - area.left + 1);

/** The area, grown until no merged one is cut by its edge. */
export function growOver(area: Area, merges: Area[]): Area {
  let grown = area;
  for (let again = true; again; ) {
    again = false;
    for (const merge of merges) {
      if (!overlap(grown, merge)) continue;
      const next = { top: Math.min(grown.top, merge.top), left: Math.min(grown.left, merge.left), bottom: Math.max(grown.bottom, merge.bottom), right: Math.max(grown.right, merge.right) };
      if (sameArea(next, grown)) continue;
      grown = next;
      again = true;
    }
  }
  return grown;
}

/** A sheet's name as a formula writes it: quoted when it is more than letters and digits. */
export const sheetPrefix = (name: string): string => (/^[A-Za-z_\u00c0-\u024f][\w\u00c0-\u024f.]*$/.test(name) && !parseCell(name) ? `${name}!` : `'${name.replace(/'/g, "''")}'!`);
