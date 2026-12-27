/** A workbook as a picture: its first cells, with nothing to press. */

import { el } from '../../office/dom';
import { Grid } from './grid';
import { Session } from './session';

export const PICTURE = { width: 860, height: 540 };

/** One picture a sheet. */
export function drawBook(value: unknown, locale: string): HTMLElement[] {
  const session = new Session(value, { locale });
  return session.book.sheets.map((sheet, index) => {
    session.open(index);
    const grid = new Grid(() => {}, PICTURE);
    grid.update({
      rows: session.rows, columns: session.columns, frozen: sheet.frozen, merges: sheet.merges, look: (row, column) => session.look(row, column),
      active: { row: -1, column: -1 }, ranges: [], marks: [], lines: true, handle: false, version: 0, label: sheet.name,
    });
    return el('div', { class: 'nk-sheets nk-sheets-picture' }, grid.element);
  });
}
