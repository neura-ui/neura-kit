/**
 * Cells as text for other programs, and back: what the clipboard holds, and
 * CSV files.
 */

import type { CellStyle } from './book';
import { cleanStyle } from './book';

/** Rows as text: a cell that holds the separator, a line or a quote is quoted. */
export const writeRows = (rows: string[][], separator: string): string =>
  rows.map((row) => row.map((cell) => (cell.includes(separator) || /["\r\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell)).join(separator)).join('\r\n');

/** Rows read from text. A quote opens a cell only when it comes first in it. */
export function readRows(text: string, separator: string): string[][] {
  const rows: string[][] = [[]];
  let cell = '';
  let at = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  let quoted = false;
  const put = () => {
    rows[rows.length - 1].push(cell);
    cell = '';
  };
  for (; at < text.length; at += 1) {
    const char = text[at];
    if (quoted) {
      if (char !== '"') cell += char;
      else if (text[at + 1] === '"') {
        cell += '"';
        at += 1;
      } else quoted = false;
    } else if (char === '"' && cell === '') quoted = true;
    else if (char === separator) put();
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[at + 1] === '\n') at += 1;
      put();
      rows.push([]);
    } else cell += char;
  }
  put();
  // A file ends with a line: it is no row.
  if (rows.length > 1 && rows[rows.length - 1].length === 1 && rows[rows.length - 1][0] === '') rows.pop();
  return rows;
}

/** Commas, semicolons or tabs: the one the first line holds the most, outside quotes. */
export function separatorOf(text: string): string {
  const line = (/^(?:"(?:[^"]|"")*"|[^"\r\n])*/.exec(text)?.[0] ?? '').replace(/"(?:[^"]|"")*"/g, '');
  return [',', ';', '\t'].reduce((best, one) => (line.split(one).length > line.split(best).length ? one : best));
}

export interface Pasted {
  text: string;
  style?: CellStyle;
  rows?: number;
  columns?: number;
}

const escaped = (text: string): string => text.replace(/[&<>"]/g, (sign) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[sign]!);

/** A colour let through, as it shows on white: other programs know no other. */
const flat = (color: string): string => {
  if (color.length !== 9) return color;
  const part = parseInt(color.slice(7), 16) / 255;
  return `#${[1, 3, 5].map((at) => Math.round(255 + (parseInt(color.slice(at, at + 2), 16) - 255) * part).toString(16).padStart(2, '0')).join('')}`;
};

/** A table another program can paste with its look. */
export function writeTable(rows: Array<Array<Pasted | null>>): string {
  const css = (style: CellStyle = {}): string =>
    [
      style.bold && 'font-weight:bold', style.italic && 'font-style:italic',
      (style.underline || style.strike) && `text-decoration:${[style.underline && 'underline', style.strike && 'line-through'].filter(Boolean).join(' ')}`,
      style.color && `color:${style.color}`, style.fill && `background-color:${flat(style.fill)}`, style.size && `font-size:${style.size}pt`, style.font && `font-family:${style.font}`, style.align && `text-align:${style.align}`,
    ].filter(Boolean).join(';');
  const cell = (one: Pasted | null) => {
    if (!one) return '';
    const look = css(one.style);
    const span = `${(one.rows ?? 1) > 1 ? ` rowspan="${one.rows}"` : ''}${(one.columns ?? 1) > 1 ? ` colspan="${one.columns}"` : ''}`;
    return `<td${span}${look ? ` style="${escaped(look)}"` : ''}>${escaped(one.text).replace(/\n/g, '<br>')}</td>`;
  };
  return `<table><tbody>${rows.map((row) => `<tr>${row.map(cell).join('')}</tr>`).join('')}</tbody></table>`;
}

const hex = (color: string): string | undefined => {
  const found = /^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/.exec(color);
  if (!found) return /^#[0-9a-f]{6}$/i.test(color) ? color : undefined;
  if (found[4] === '0') return undefined;
  return `#${[found[1], found[2], found[3]].map((part) => Number(part).toString(16).padStart(2, '0')).join('')}`;
};

/** The first table of a page copied elsewhere: its texts, its spans and the looks a sheet knows. Null without one. */
export function readTable(html: string): Array<Array<Pasted | null>> | null {
  const table = new DOMParser().parseFromString(html, 'text/html').querySelector('table');
  if (!table) return null;
  const rows: Array<Array<Pasted | null>> = [];
  Array.from(table.rows).slice(0, 20000).forEach((line, r) => {
    const row = (rows[r] ??= []);
    let column = 0;
    for (const cell of Array.from(line.cells)) {
      while (row[column] !== undefined) column += 1;
      const [down, across] = [Math.min(cell.rowSpan || 1, 200), Math.min(cell.colSpan || 1, 200)];
      const { style } = cell;
      const bold = style.fontWeight === 'bold' || Number(style.fontWeight) >= 600 || cell.tagName === 'TH' || (cell.children.length === 1 && /^(B|STRONG)$/.test(cell.children[0].tagName));
      const line2 = style.textDecorationLine || style.textDecoration || '';
      for (const more of Array.from(cell.querySelectorAll('br'))) more.replaceWith('\n');
      const look = cleanStyle({
        bold, italic: style.fontStyle === 'italic', underline: line2.includes('underline'), strike: line2.includes('line-through'),
        color: hex(style.color), fill: hex(style.backgroundColor), align: style.textAlign,
        size: /pt$/.test(style.fontSize) ? parseFloat(style.fontSize) : undefined,
      });
      // A plain text around the lines of the page's source is no line of the cell.
      const text = (cell.textContent ?? '').replace(/[ \t\u00a0]*\n[ \t]*/g, '\n').trim();
      for (let d = 0; d < down; d += 1) for (let a = 0; a < across; a += 1) (rows[r + d] ??= [])[column + a] = null;
      row[column] = { text, ...(look ? { style: look } : {}), ...(down > 1 ? { rows: down } : {}), ...(across > 1 ? { columns: across } : {}) };
      column += across;
    }
  });
  return rows.length ? rows.map((row) => Array.from(row, (cell) => cell ?? null)) : null;
}
