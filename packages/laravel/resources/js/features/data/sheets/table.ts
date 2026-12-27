/**
 * The look of a table: its header, a row in two shaded, its totals. Kept apart
 * from the cells, which it follows as they are sorted, added or taken away, so
 * that another look is a choice and not a table to paint again. No page here.
 */

import { type Area, inArea } from './address';
import type { CellStyle, Side } from './book';

export const TABLE_LOOKS = ['solid', 'soft', 'line', 'band', 'grid', 'ink'] as const;
export type TableLook = (typeof TABLE_LOOKS)[number];
export interface SheetTable {
  area: Area;
  look: TableLook;
  /** `#rrggbb`: the header, the lines and the shades are drawn from it. */
  color: string;
  /** A row in two is shaded. */
  bands: boolean;
  /** The last row is the totals. */
  total: boolean;
  /** The first column names the rows. */
  first: boolean;
}
export const TABLE_COLORS = ['#2563eb', '#0d9488', '#16a34a', '#d97706', '#dc2626', '#db2777', '#7c3aed', '#475569'];
export const usualTable = (area: Area): SheetTable => ({ area, look: 'solid', color: TABLE_COLORS[0], bands: true, total: false, first: false });

/** A colour let through, over whatever the sheet's own is: light or dark. */
const tint = (color: string, part: number): string => `${color}${Math.round(part * 255).toString(16).padStart(2, '0')}`;
const isDark = (color: string): boolean => {
  const [red, green, blue] = [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16));
  return red * 0.299 + green * 0.587 + blue * 0.114 < 150;
};
const INK = '#1f2937';

/** What a table gives to one of its cells, under what the cell says of itself. */
export function tableStyle(table: SheetTable, row: number, column: number): CellStyle | undefined {
  const { area, look, color } = table;
  if (!inArea(area, row, column)) return undefined;
  const style: CellStyle = {};
  const borders: Partial<Record<Side, string>> = {};
  const head = row === area.top;
  const last = table.total && row === area.bottom && !head;
  const on = isDark(color) ? '#ffffff' : INK;

  // Each line once: let through, two over each other would be darker.
  if (look === 'grid') {
    const line = `thin ${tint(color, 0.45)}`;
    Object.assign(borders, { right: line, bottom: line, ...(head ? { top: line } : {}), ...(column === area.left ? { left: line } : {}) });
  }
  if (head) {
    style.bold = true;
    if (look === 'solid' || look === 'grid') Object.assign(style, { fill: color, color: on });
    else if (look === 'ink') {
      Object.assign(style, { fill: INK, color: '#ffffff' });
      borders.bottom = `thick ${color}`;
    } else if (look === 'soft') {
      style.fill = tint(color, 0.2);
      borders.bottom = `thin ${tint(color, 0.6)}`;
    } else if (look === 'line') borders.bottom = `medium ${color}`;
    else {
      borders.top = `thick ${color}`;
      borders.bottom = `thin ${tint(color, 0.6)}`;
    }
  } else if (last) {
    style.bold = true;
    if (look === 'soft') style.fill = tint(color, 0.12);
    borders.top = look === 'line' ? `double ${color}` : `medium ${look === 'ink' ? '#000000' : color}`;
  } else {
    if (table.bands && (row - area.top) % 2 === 0) style.fill = tint(look === 'ink' ? '#6b7280' : color, look === 'soft' ? 0.07 : 0.09);
    if ((look === 'line' || look === 'band') && !table.bands) borders.bottom = `thin ${tint(color, 0.22)}`;
  }
  if (table.first && column === area.left) style.bold = true;
  if (Object.keys(borders).length) style.borders = borders;
  return Object.keys(style).length ? style : undefined;
}
/** The cell's own look over the table's. */
export function dressed(under: CellStyle | undefined, own: CellStyle | undefined): CellStyle | undefined {
  if (!under) return own;
  if (!own) return under;
  // A colour chosen for the cell is not written in the ink of the header's.
  const { color, ...rest } = under;
  return { ...rest, ...(color && !own.fill ? { color } : {}), ...own, ...(under.borders || own.borders ? { borders: { ...under.borders, ...own.borders } } : {}) };
}
