/** `<neura::sheets>`: the spreadsheet of `view.ts`, given to Alpine and Livewire. */

import { register } from '../../office/alpine';
import { Sheets, type SheetsOptions } from './view';

register<SheetsOptions>('neuraSheets', 'sheets-change', (root, value, options, told) => new Sheets(root, value, {
  ...options,
  onChange: told.change,
  onSelect: (detail) => told.event('sheets-select', detail),
  onTitle: (title) => told.event('title-change', title),
}));
