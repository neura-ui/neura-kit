import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freeze } from './live.mjs';
import { makeFile, playFiles } from './file-gestures.mjs';
import { bladeRoot, compare } from './markup.mjs';

/**
 * The file manager's live states: what is done to it, how Blade's side is frozen, and how a
 * package's is held to it. Recorded by tests/js/parity/file-manager-states.test.ts, replayed by
 * packages/{react,vue}/test/file-manager.test.mjs.
 */

// The zone the states were recorded in: they hold hours, which the clock of the machine would change.
process.env.TZ = 'Europe/Paris';

/** The clock both sides are read at: the entries say how long ago they changed. */
export const NOW = new Date(2026, 4, 13, 10, 0, 0).getTime();

/** What the viewer reads of the text files, by address; the others are not found. */
export const TEXTS = { '/files/notes.txt': 'Milk\nBread <b>and</b> butter', '/files/app.ts': 'export const answer = 42;\n' };

// Where things are, on both sides.
const row = (id) => `[data-fm-list] > [data-entry="${id}"]`;
const card = (id) => `.nk-fm-cards > [data-entry="${id}"]`;
const more = (at) => `${at} [data-more]`;
const labelled = (label, within = '') => `${within} [aria-label="${label}"]`.trim();
const LIST = '[role=listbox]';
const MENU = '[data-slot=file-manager-menu]';
const FIELD = (id) => `${row(id)} [data-fm-name-input]`;
const SEARCH = 'input[type=search]';
const BAR = '[data-fm-selection-bar]';
const TOUCH = '[data-fm-touch-bar]';
const PICKER = '[data-fm-move-picker]';
const SIDE = '[data-fm-sidebar]';
const LOOK = '[data-fm-preview]';
const UPLOADS = '[data-fm-uploads]';
const FAB = '[data-fm-fab]';
const nth = (at, n, tag = '*') => `${at} > ${tag}:nth-of-type(${n})`;
const item = (n, tag = 'button') => `${MENU} > div button:nth-of-type(${n})`;
const branch = (n) => `${SIDE} [role=treeitem]:nth-of-type(${n})`;
const sortItem = (n) => `[data-side=bottom][data-align=end] > button:nth-of-type(${n})`;
const head = (n) => `.nk-fm-head button:nth-of-type(${n})`;
const chip = (n) => `[data-fm-filters] > button:nth-of-type(${n})`;
const upload = (n) => `${UPLOADS} li:nth-of-type(${n})`;
const upBtn = labelled('Go up one level');
const crumb = (n) => `nav li:nth-of-type(${n}) button`;

const A = 'file manager: default';
const GRID = 'file manager: a grid';
const KINDS = 'file manager: every kind';
const KINDS_GRID = 'file manager: every kind, in a grid, starred';
const STARS = 'file manager: starred';
const SIDED = 'file manager: a side panel';
const CUTS = 'file manager: a side panel, shortcuts';
const REMOTE = 'file manager: a search the app answers';

/** `id` dragged from where it is, to over `on` (`more`: where in it). */
const carry = (id, on, more = {}) => [{ dragItem: 'dragstart', on: row(id) }, { dragItem: 'dragover', on, ...more }];
/** Something dragged is held where it is until the folder under it opens. */
const REST = { wait: 850 };
/** A long press, then what follows it. */
const hold = (at) => [{ press: at, pointer: 'touch' }, { wait: 560 }, { pointerup: at, pointer: 'touch' }, { click: at }];
const tap = (at) => [{ press: at, pointer: 'touch' }, { pointerup: at, pointer: 'touch' }, { click: at }];
const key = (name, more = {}) => ({ key: name, on: LIST, ...more });

/**
 * Each state: the case it is drawn from (tests/fixtures/markup.json) and what is done to it, in
 * play()'s words (live.mjs), playFiles()' (file-gestures.mjs) and those of playManager() below.
 * `uploads`: replayed a second time with `upload` in the place of the window's events.
 */
export const FILE_MANAGERS = [
    // As the script draws them.
    ...[
        A, 'file manager: nothing in it', GRID, KINDS, KINDS_GRID, STARS, 'file manager: its look', 'file manager: large', 'file manager: in the order given',
        'file manager: nothing to choose or sort', 'file manager: a grid, nothing to choose or sort', 'file manager: one at a time', 'file manager: read only', 'file manager: no search, no filters, no viewer',
        'file manager: a search of its own', 'file manager: loading', 'file manager: a name for the top', SIDED, CUTS, 'file manager: the app adds and uploads', 'file manager: its attributes',
    ].map((name) => ({ name: `drawn: ${name.slice('file manager: '.length)}`, case: name, steps: [] })),

    // Choosing.
    { name: 'a row clicked', case: A, steps: [{ click: row('report') }] },
    { name: 'a folder clicked', case: A, steps: [{ click: row('docs') }] },
    { name: 'a name clicked, then another', case: A, steps: [{ click: `${row('report')} button[title]` }, { click: row('sunset') }] },
    { name: 'two chosen with Control, one let go', case: A, steps: [{ click: row('docs') }, { click: row('sunset'), ctrl: true }, { click: row('docs'), ctrl: true }] },
    { name: 'a run chosen with Shift', case: A, steps: [{ click: row('docs') }, { shiftClick: row('report') }] },
    { name: 'a run chosen upwards with Shift', case: A, steps: [{ click: row('sunset') }, { shiftClick: row('pics') }] },
    { name: 'a box ticked, another, one unticked', case: A, steps: [{ click: `${row('docs')} input[type=checkbox]` }, { click: `${row('report')} input[type=checkbox]` }, { click: `${row('docs')} input[type=checkbox]` }] },
    { name: 'all ticked', case: A, steps: [{ click: labelled('Select all') }] },
    { name: 'all ticked, then none', case: A, steps: [{ click: labelled('Select all') }, { click: labelled('Select all') }] },
    { name: 'chosen, then a click beside', case: A, steps: [{ click: row('report') }, { click: LIST }] },
    { name: 'one at a time: Control and Shift choose one', case: 'file manager: one at a time', steps: [{ click: row('docs') }, { click: row('report'), ctrl: true }, { shiftClick: row('sunset') }] },
    { name: 'nothing to choose: the row is in focus', case: 'file manager: nothing to choose or sort', steps: [{ click: row('report') }] },
    { name: 'a card clicked', case: GRID, steps: [{ click: card('sunset') }] },
    { name: 'a box ticked on a card', case: GRID, steps: [{ click: `${card('report')} input[type=checkbox]` }] },
    { name: 'a box drawn over rows', case: A, steps: [{ lay: 'list' }, { press: LIST, x: 300, y: 110 }, { move: LIST, x: 301, y: 111 }, { move: LIST, x: 20, y: 50 }] },
    { name: 'a box drawn over rows, let go, then the click that ends it', case: A, steps: [{ lay: 'list' }, { press: LIST, x: 300, y: 110 }, { move: LIST, x: 20, y: 50 }, { pointerup: LIST, x: 20, y: 50 }, { click: LIST }] },
    { name: 'a box that touches nothing', case: A, steps: [{ lay: 'list' }, { click: row('docs') }, { press: LIST, x: 300, y: 400 }, { move: LIST, x: 200, y: 300 }, { pointerup: LIST }] },

    // The keys.
    { name: 'down, down', case: A, steps: [key('ArrowDown'), key('ArrowDown')] },
    { name: 'down, then Shift and down', case: A, steps: [key('ArrowDown'), key('ArrowDown', { shift: true }), key('ArrowDown', { shift: true })] },
    { name: 'End, then up', case: A, steps: [key('End'), key('ArrowUp')] },
    { name: 'End, then Home', case: A, steps: [key('End'), key('Home')] },
    { name: 'all with Control and A, then Escape', case: A, steps: [key('a', { ctrl: true }), key('Escape')] },
    { name: 'all with Control and A', case: A, steps: [key('a', { ctrl: true })] },
    { name: 'Enter opens the folder', case: A, steps: [key('ArrowDown'), key('Enter')] },
    { name: 'Enter, then Backspace', case: A, steps: [key('ArrowDown'), key('Enter'), key('Backspace')] },
    { name: 'Space unticks a folder', case: A, steps: [key('ArrowDown'), key(' ')] },
    { name: 'Control and Space untick a file', case: A, steps: [key('End'), key(' ', { ctrl: true })] },
    { name: 'Delete asks the app', case: A, steps: [key('End'), key('Delete')] },
    { name: 'in a grid: right, right, left', case: GRID, steps: [key('ArrowRight'), key('ArrowRight'), key('ArrowLeft')] },
    { name: 'in a grid: down into the files, up to the folders', case: GRID, steps: [{ columns: 2 }, key('ArrowDown'), key('ArrowDown'), key('ArrowDown'), key('ArrowUp')] },
    { name: 'in a grid of three columns: down, down', case: KINDS_GRID, steps: [{ columns: 3 }, key('ArrowDown'), key('ArrowDown'), key('ArrowDown')] },

    // From folder to folder.
    { name: 'a folder opened with two clicks', case: A, steps: [{ dblclick: row('docs') }] },
    { name: 'a folder in a folder, its arrow', case: A, steps: [{ dblclick: row('docs') }, { click: `${row('work')} button[aria-label=Work]` }] },
    { name: 'two folders down, back by the trail', case: A, steps: [{ dblclick: row('docs') }, { dblclick: row('work') }, { click: 'nav li:nth-of-type(2) button' }] },
    { name: 'two folders down, back to the top', case: A, steps: [{ dblclick: row('docs') }, { dblclick: row('work') }, { click: 'nav li:nth-of-type(1) button' }] },
    { name: 'up a folder', case: A, steps: [{ dblclick: row('docs') }, { click: upBtn }] },
    { name: 'an empty folder', case: A, steps: [{ dblclick: row('pics') }] },

    // Names.
    { name: 'renaming: F2', case: A, steps: [{ click: row('report') }, key('F2')] },
    { name: 'renamed with Enter', case: A, steps: [{ click: row('report') }, key('F2'), { on: FIELD('report'), type: 'final.pdf' }, { key: 'Enter', on: FIELD('report') }] },
    { name: 'renaming: no name', case: A, steps: [{ click: row('report') }, key('F2'), { on: FIELD('report'), type: '  ' }, { key: 'Enter', on: FIELD('report') }] },
    { name: 'renaming: a slash', case: A, steps: [{ click: row('report') }, key('F2'), { on: FIELD('report'), type: 'a/b' }, { key: 'Enter', on: FIELD('report') }] },
    { name: 'renaming: a name taken, then typed again', case: A, steps: [{ click: row('report') }, key('F2'), { on: FIELD('report'), type: 'Sunset.JPG' }, { key: 'Enter', on: FIELD('report') }, { on: FIELD('report'), type: 'Sunset2.JPG' }] },
    { name: 'renaming: Escape', case: A, steps: [{ click: row('report') }, key('F2'), { on: FIELD('report'), type: 'x.pdf' }, { key: 'Escape', on: FIELD('report') }] },
    { name: 'renaming: the focus gone', case: A, steps: [{ click: row('report') }, key('F2'), { on: FIELD('report'), type: 'x.pdf' }, { blur: FIELD('report') }] },
    { name: 'renamed to the same name', case: A, steps: [{ click: row('report') }, key('F2'), { key: 'Enter', on: FIELD('report') }] },
    { name: 'renamed from the bar', case: A, steps: [{ click: row('pics') }, { click: labelled('Rename', BAR) }, { on: FIELD('pics'), type: 'Photos <i>' }, { key: 'Enter', on: FIELD('pics') }] },
    { name: 'a card being renamed', case: GRID, steps: [{ click: card('report') }, key('F2')] },
    { name: 'a new folder being named', case: A, steps: [{ click: '[title="New folder"]' }] },
    { name: 'a new folder named: waiting for the app', case: A, steps: [{ click: '[title="New folder"]' }, { on: FIELD('__new__'), type: 'Invoices' }, { key: 'Enter', on: FIELD('__new__') }] },
    { name: 'a new folder given up', case: A, steps: [{ click: '[title="New folder"]' }, { key: 'Escape', on: FIELD('__new__') }] },
    { name: 'a new folder: its name taken', case: A, steps: [{ click: '[title="New folder"]' }, { on: FIELD('__new__'), type: 'documents' }, { key: 'Enter', on: FIELD('__new__') }] },
    { name: 'a new folder the app names', case: 'file manager: the app adds and uploads', steps: [{ click: '[title="New folder"]' }] },
    { name: 'a new folder in a grid', case: GRID, steps: [{ click: '[title="New folder"]' }] },

    // The menu.
    { name: 'a menu on a file', case: A, steps: [{ contextmenu: row('report'), x: 40, y: 60 }] },
    { name: 'a menu on a folder', case: STARS, steps: [{ contextmenu: row('1'), x: 40, y: 60 }] },
    { name: 'a menu beside the files', case: A, steps: [{ contextmenu: LIST, x: 10, y: 20 }] },
    { name: 'a menu near the corner turns round', case: A, steps: [{ size: '[data-nk-file-manager]', width: 600, height: 400 }, { size: MENU, width: 200, height: 260 }, { contextmenu: row('report'), x: 560, y: 300 }] },
    { name: 'a menu under its button', case: A, steps: [{ click: more(row('docs')) }] },
    { name: 'a menu on several', case: A, steps: [{ click: row('docs') }, { click: row('report'), ctrl: true }, { contextmenu: row('report'), x: 5, y: 5 }] },
    { name: 'a menu shut with Escape', case: A, steps: [{ contextmenu: row('report') }, key('Escape')] },
    { name: 'a menu shut with a click', case: A, steps: [{ contextmenu: row('report') }, { click: row('sunset') }] },
    { name: 'menu: open a folder', case: A, steps: [{ contextmenu: row('docs') }, { click: item(1) }] },
    { name: 'menu: open a file', case: A, steps: [{ contextmenu: row('sunset') }, { click: item(1) }] },
    { name: 'menu: open a file, no viewer', case: 'file manager: no search, no filters, no viewer', steps: [{ contextmenu: row('sunset') }, { click: item(1) }] },
    { name: 'menu: download', case: A, steps: [{ contextmenu: row('sunset') }, { click: item(5) }] },
    { name: 'menu: rename', case: A, steps: [{ contextmenu: row('sunset') }, { click: item(6) }] },
    { name: 'menu: delete', case: A, steps: [{ contextmenu: row('sunset') }, { click: item(7) }] },
    { name: 'menu: copied, a menu beside, pasted', case: A, steps: [{ contextmenu: row('sunset') }, { click: item(3) }, { contextmenu: LIST }, { click: item(1) }] },
    { name: 'menu: cut', case: A, steps: [{ contextmenu: row('sunset') }, { click: item(4) }] },
    { name: 'menu: all chosen', case: A, steps: [{ contextmenu: LIST }, { click: item(4) }] },
    { name: 'menu: a new folder', case: A, steps: [{ contextmenu: LIST }, { click: item(2) }] },
    { name: 'menu: starred', case: STARS, steps: [{ contextmenu: row('2') }, { click: item(3) }] },
    { name: 'menu: open on a card', case: GRID, steps: [{ click: more(card('report')) }] },

    // Cut, copied, pasted.
    { name: 'cut, then pasted in a folder', case: A, steps: [{ click: row('report') }, key('x', { ctrl: true }), { dblclick: row('docs') }, key('v', { ctrl: true })] },
    { name: 'copied, then pasted in a folder', case: A, steps: [{ click: row('report') }, key('c', { ctrl: true }), { dblclick: row('docs') }, key('v', { ctrl: true })] },
    { name: 'cut, then Escape', case: A, steps: [{ click: row('report') }, key('x', { ctrl: true }), key('Escape')] },
    { name: 'a folder cut, pasted in itself', case: A, steps: [{ click: row('docs') }, key('x', { ctrl: true }), { dblclick: row('docs') }, { dblclick: row('work') }, key('v', { ctrl: true })] },

    // Moved with "Move to".
    { name: 'the folders to move to', case: A, steps: [{ click: row('report') }, { click: `${BAR} [aria-expanded]` }] },
    { name: 'the folders to move to, for a folder', case: A, steps: [{ click: row('docs') }, { click: `${BAR} [aria-expanded]` }] },
    { name: 'moved into a folder', case: A, steps: [{ click: row('report') }, { click: `${BAR} [aria-expanded]` }, { click: `${PICKER} li:nth-of-type(3) button` }] },
    { name: 'moved to the top', case: A, steps: [{ dblclick: row('docs') }, { click: row('notes') }, { click: `${BAR} [aria-expanded]` }, { click: `${PICKER} li:nth-of-type(1) button` }] },
    { name: 'the folders to move to, shut with Escape', case: A, steps: [{ click: row('report') }, { click: `${BAR} [aria-expanded]` }, { key: 'Escape', on: PICKER }] },
    { name: 'the folders to move to, shut with a click', case: A, steps: [{ click: row('report') }, { click: `${BAR} [aria-expanded]` }, { outside: true }] },
    { name: 'the bar: download', case: A, steps: [{ click: row('report') }, { click: row('sunset'), ctrl: true }, { click: labelled('Download', BAR) }] },
    { name: 'the bar: shut', case: A, steps: [{ click: row('report') }, { click: labelled('Clear selection', BAR) }] },

    // Dragged.
    { name: 'dragged over the top of a row', case: A, steps: [{ dragItem: 'dragstart', on: row('report') }, { dragItem: 'dragover', on: row('sunset'), y: 35 }] },
    { name: 'dragged onto a folder', case: A, steps: [{ dragItem: 'dragstart', on: row('report') }, { dragItem: 'dragover', on: row('docs'), y: 20 }] },
    { name: 'dragged onto a folder, then away', case: A, steps: [{ dragItem: 'dragstart', on: row('report') }, { dragItem: 'dragover', on: row('docs'), y: 20 }, { dragItem: 'dragleave', on: row('docs') }] },
    { name: 'dropped after a row: an order of its own', case: A, steps: [{ dragItem: 'dragstart', on: row('report') }, { dragItem: 'dragover', on: row('sunset'), y: 35 }, { dragItem: 'drop', on: row('sunset'), y: 35 }, { dragItem: 'dragend', on: row('report') }] },
    { name: 'dropped before a folder', case: A, steps: [{ dragItem: 'dragstart', on: row('sunset') }, { dragItem: 'dragover', on: row('docs'), y: 3 }, { dragItem: 'drop', on: row('docs'), y: 3 }] },
    { name: 'two dropped into a folder', case: A, steps: [{ click: row('report') }, { click: row('sunset'), ctrl: true }, { dragItem: 'dragstart', on: row('sunset') }, { dragItem: 'dragover', on: row('pics'), y: 20 }, { dragItem: 'drop', on: row('pics'), y: 20 }] },
    { name: 'given up', case: A, steps: [{ dragItem: 'dragstart', on: row('report') }, { dragItem: 'dragover', on: row('docs'), y: 20 }, { dragItem: 'dragend', on: row('report') }] },
    { name: 'dragged over a card', case: GRID, steps: [{ dragItem: 'dragstart', on: card('report') }, { dragItem: 'dragover', on: card('sunset'), x: 150 }] },
    { name: 'dragged onto a folder card', case: GRID, steps: [{ dragItem: 'dragstart', on: card('report') }, { dragItem: 'dragover', on: card('docs'), x: 100 }, { dragItem: 'drop', on: card('docs'), x: 100 }] },
    { name: 'nothing to sort: no drag', case: 'file manager: nothing to choose or sort', steps: [{ dragItem: 'dragstart', on: row('report') }, { dragItem: 'dragover', on: row('docs'), y: 20 }] },
    { name: 'dragged over a folder of the panel', case: SIDED, steps: [{ dragItem: 'dragstart', on: row('report') }, { dragItem: 'dragover', on: branch(1) }] },
    { name: 'dropped on a folder of the panel', case: SIDED, steps: [{ dragItem: 'dragstart', on: row('report') }, { dragItem: 'dragover', on: branch(2) }, { dragItem: 'drop', on: branch(2) }] },

    { name: 'two carried', case: A, steps: [{ click: row('report') }, { click: row('sunset'), ctrl: true }, { dragItem: 'dragstart', on: row('sunset') }] },
    { name: 'a folder dragged onto a file', case: A, steps: carry('docs', row('report'), { y: 20 }) },
    { name: 'a folder dragged after a folder', case: A, steps: carry('docs', row('pics'), { y: 38 }) },
    { name: 'a card put before another', case: GRID, steps: [{ dragItem: 'dragstart', on: card('sunset') }, { dragItem: 'dragover', on: card('report'), x: 20 }, { dragItem: 'drop', on: card('report'), x: 20 }] },
    { name: 'dragged over the path', case: A, steps: [{ dblclick: row('docs') }, ...carry('notes', crumb(1))] },
    { name: 'dragged over the path, then away', case: A, steps: [{ dblclick: row('docs') }, ...carry('notes', crumb(1)), { dragItem: 'dragleave', on: crumb(1) }] },
    { name: 'dragged over the open folder in the path', case: A, steps: [{ dblclick: row('docs') }, ...carry('notes', crumb(2))] },
    { name: 'dropped on the path', case: A, steps: [{ dblclick: row('docs') }, ...carry('notes', crumb(1)), { dragItem: 'drop', on: crumb(1) }] },
    { name: 'dragged over the button that goes up', case: A, steps: [{ dblclick: row('docs') }, { dblclick: row('work') }, ...carry('plan', upBtn)] },
    { name: 'dropped on the button that goes up', case: A, steps: [{ dblclick: row('docs') }, { dblclick: row('work') }, ...carry('plan', upBtn), { dragItem: 'drop', on: upBtn }] },
    { name: 'held on a folder: it opens', case: A, steps: [...carry('report', row('docs'), { y: 20 }), REST] },
    { name: 'held on a folder, then away: it stays shut', case: A, steps: [...carry('report', row('docs'), { y: 20 }), { dragItem: 'dragleave', on: row('docs') }, REST] },
    { name: 'held on a folder, then over its files', case: A, steps: [...carry('report', row('docs'), { y: 20 }), REST, { dragItem: 'dragover', on: LIST }] },
    { name: 'held on a folder, dropped among its files', case: A, steps: [...carry('report', row('docs'), { y: 20 }), REST, { dragItem: 'dragover', on: LIST }, { dragItem: 'drop', on: LIST }] },
    { name: 'held on a folder, dropped before one of its files', case: A, steps: [...carry('report', row('docs'), { y: 20 }), REST, { dragItem: 'dragover', on: row('notes'), y: 3 }, { dragItem: 'drop', on: row('notes'), y: 3 }] },
    { name: 'held on a folder, given up: back where it was', case: A, steps: [...carry('report', row('docs'), { y: 20 }), REST, { dragItem: 'dragend', on: LIST }] },
    { name: 'held on the path: the folder opens', case: A, steps: [{ dblclick: row('docs') }, ...carry('notes', crumb(1)), REST, { dragItem: 'dragover', on: LIST }] },
    { name: 'held on a folder card: it opens', case: GRID, steps: [{ dragItem: 'dragstart', on: card('report') }, { dragItem: 'dragover', on: card('docs'), x: 100 }, REST, { dragItem: 'dragover', on: LIST }] },

    // Sorted, filtered, searched.
    { name: 'sorted by size', case: A, steps: [{ click: head(3) }] },
    { name: 'sorted by size, the other way', case: A, steps: [{ click: head(3) }, { click: head(3) }] },
    { name: 'sorted by name, the other way', case: KINDS, steps: [{ click: head(1) }] },
    { name: 'sorted by date', case: KINDS, steps: [{ click: head(4) }] },
    { name: 'the menu of orders', case: A, steps: [{ click: labelled('Sort by') }] },
    { name: 'the menu of orders: by type', case: KINDS, steps: [{ click: labelled('Sort by') }, { click: sortItem(4) }] },
    { name: 'the menu of orders: as given', case: A, steps: [{ click: labelled('Sort by') }, { click: sortItem(5) }] },
    { name: 'the menu of orders shut with Escape', case: A, steps: [{ click: labelled('Sort by') }, { key: 'Escape', on: labelled('Sort by') }] },
    { name: 'the menu of orders shut with a click', case: A, steps: [{ click: labelled('Sort by') }, { outside: true }] },
    { name: 'pictures only', case: KINDS, steps: [{ click: chip(3) }] },
    { name: 'pictures only, then all', case: KINDS, steps: [{ click: chip(3) }, { click: chip(1) }] },
    { name: 'documents only, one chosen before', case: KINDS, steps: [{ click: row('5') }, { click: chip(4) }] },
    { name: 'the search open', case: A, steps: [{ click: labelled('Search') }] },
    { name: 'a search', case: A, steps: [{ on: SEARCH, type: 'sun' }] },
    { name: 'a search that finds nothing', case: A, steps: [{ on: SEARCH, type: 'zzz' }] },
    { name: 'a search emptied', case: A, steps: [{ on: SEARCH, type: 'sun' }, { click: labelled('Clear search') }] },
    { name: 'a search everywhere', case: A, steps: [{ focus: SEARCH }, { on: SEARCH, type: 'plan' }, { click: '[role=group][aria-label="Search scope"] button:nth-of-type(2)' }] },
    { name: 'a search everywhere, shown in its folder', case: A, steps: [{ click: '[role=group][aria-label="Search scope"] button:nth-of-type(2)' }, { on: SEARCH, type: 'plan' }, { click: `${row('plan')} [title="Reveal in folder"]` }] },
    { name: 'a search everywhere, opened', case: 'file manager: a search of its own', steps: [{ on: SEARCH, type: 'work' }, { dblclick: row('work') }] },
    { name: 'a search left', case: A, steps: [{ focus: SEARCH }, { blur: SEARCH }] },
    { name: 'a search the app answers: asked', case: REMOTE, steps: [{ on: SEARCH, type: ' sun ' }, { wait: 80 }] },

    // Views.
    { name: 'list to grid', case: A, steps: [{ click: labelled('Grid view') }] },
    { name: 'grid to list', case: GRID, steps: [{ click: labelled('List view') }] },
    { name: 'larger cards', case: GRID, steps: [{ slide: 'input[type=range]', to: 5 }] },
    { name: 'a star given, one taken', case: STARS, steps: [{ click: `${row('2')} [aria-pressed]` }, { click: `${row('4')} [aria-pressed]` }] },

    // The details.
    { name: 'details shut', case: A, steps: [{ click: `[aria-pressed]${labelled('Details').trim()}` }] },
    { name: 'details shut by their own button', case: A, steps: [{ click: 'aside [aria-label=Close]' }] },
    { name: 'details of a picture', case: KINDS, steps: [{ click: row('2') }] },
    { name: 'details of a file with markup in its name', case: KINDS, steps: [{ click: row('8') }] },
    { name: 'details of a folder', case: KINDS, steps: [{ click: row('1') }] },
    { name: 'details of a video without a picture', case: KINDS, steps: [{ click: row('3') }] },
    { name: 'details: a folder opened', case: A, steps: [{ click: row('docs') }, { click: 'aside dl + div button:nth-of-type(1)' }] },
    { name: 'details: a file downloaded', case: A, steps: [{ click: row('report') }, { click: 'aside dl + div button:nth-of-type(2)' }] },

    // The side panel.
    { name: 'panel: a folder unfolded', case: SIDED, steps: [{ click: `${branch(1)} button:nth-of-type(1)` }] },
    { name: 'panel: a folder in a folder opened', case: SIDED, steps: [{ click: `${branch(1)} button:nth-of-type(1)` }, { click: `${branch(2)} button:nth-of-type(2)` }] },
    { name: 'panel: home', case: SIDED, steps: [{ click: `${branch(1)} button:nth-of-type(2)` }, { click: `${SIDE} > button` }] },
    { name: 'panel: over home', case: SIDED, steps: [{ dblclick: row('docs') }, ...carry('notes', `${SIDE} > button`)] },
    { name: 'panel: dropped on home', case: SIDED, steps: [{ dblclick: row('docs') }, ...carry('notes', `${SIDE} > button`), { dragItem: 'drop', on: `${SIDE} > button` }] },
    { name: 'panel: over home, at the top already', case: SIDED, steps: carry('report', `${SIDE} > button`) },
    { name: 'panel: dropped on the first shortcut', case: CUTS, steps: [{ click: `${branch(1)} button:nth-of-type(2)` }, ...carry('notes', `${SIDE} > button:nth-of-type(1)`), { dragItem: 'drop', on: `${SIDE} > button:nth-of-type(1)` }] },
    { name: 'panel: the first shortcut, in a view that is not the folders', case: CUTS, steps: [{ click: `${SIDE} > button:nth-of-type(2)` }, ...carry('report', `${SIDE} > button:nth-of-type(1)`)] },
    { name: 'panel: another shortcut', case: CUTS, steps: [{ click: `${SIDE} > button:nth-of-type(2)` }] },
    { name: 'panel: another shortcut, then a folder', case: CUTS, steps: [{ click: `${SIDE} > button:nth-of-type(2)` }, { click: `${branch(1)} button:nth-of-type(2)` }] },
    { name: 'panel: drawn out', case: SIDED, steps: [{ click: labelled('Show folders') }] },
    { name: 'panel: drawn out, shut with Escape', case: SIDED, steps: [{ click: labelled('Show folders') }, { key: 'Escape', on: SIDE }] },
    { name: 'panel: drawn out, shut with a click', case: SIDED, steps: [{ click: labelled('Show folders') }, { click: '.nk-fm-scrim' }] },

    // By touch.
    { name: 'touch: a tap opens', case: A, steps: tap(row('docs')) },
    { name: 'touch: a long press chooses', case: A, steps: hold(row('report')) },
    { name: 'touch: a long press, then two taps', case: A, steps: [...hold(row('report')), ...tap(row('docs')), ...tap(row('sunset'))] },
    { name: 'touch: a finger that moves', case: A, steps: [{ press: row('report'), pointer: 'touch' }, { move: row('report'), y: 20, pointer: 'touch' }, { wait: 560 }] },
    { name: 'touch: the last one let go', case: A, steps: [...hold(row('report')), ...tap(row('report'))] },
    { name: 'touch: the selection shut', case: A, steps: [...hold(row('report')), { click: labelled('Clear selection', TOUCH) }] },
    { name: 'touch: delete', case: A, steps: [...hold(row('report')), { click: labelled('Delete', TOUCH) }] },
    { name: 'touch: what can be added', case: A, steps: [{ click: `${FAB} > button` }] },
    { name: 'touch: what can be added, shut', case: A, steps: [{ click: `${FAB} > button` }, { outside: true }] },
    { name: 'touch: a new folder', case: A, steps: [{ click: `${FAB} > button` }, { click: `${FAB} [role=menuitem]:nth-of-type(1)` }] },

    // The viewer.
    { name: 'viewer: a picture', case: A, steps: [{ dblclick: row('sunset') }] },
    { name: 'viewer: a picture larger, then as it was', case: A, steps: [{ dblclick: row('sunset') }, { click: labelled('Zoom in') }, { click: labelled('Zoom in') }, { click: `${LOOK} [aria-label="Zoom in"] + button` }] },
    { name: 'viewer: a picture larger, pushed', case: A, steps: [{ dblclick: row('sunset') }, { key: '+', on: LOOK }, { key: '+', on: LOOK }, { key: '-', on: LOOK }, { press: `${LOOK} img[draggable]`, x: 10, y: 10 }, { move: `${LOOK} img[draggable]`, x: 60, y: 35 }, { pointerup: `${LOOK} img[draggable]` }] },
    { name: 'viewer: a picture not found', case: A, steps: [{ dblclick: row('sunset') }, { broken: `${LOOK} img[draggable]` }] },
    { name: 'viewer: the one before', case: A, steps: [{ dblclick: row('sunset') }, { key: 'ArrowLeft', on: LOOK }] },
    { name: 'viewer: the last has none after', case: A, steps: [{ dblclick: row('sunset') }, { click: labelled('Next', LOOK) }, { key: 'ArrowRight', on: LOOK }] },
    { name: 'viewer: picked from the strip', case: KINDS, steps: [{ dblclick: row('11') }, { click: `${LOOK} [role=list] > button:nth-of-type(1)` }] },
    { name: 'viewer: a film', case: KINDS, steps: [{ dblclick: row('2') }] },
    { name: 'viewer: a sound', case: KINDS, steps: [{ dblclick: row('4') }] },
    { name: 'viewer: a PDF', case: A, steps: [{ dblclick: row('report') }] },
    { name: 'viewer: some code', case: KINDS, steps: [{ dblclick: row('7') }, { wait: 60 }] },
    { name: 'viewer: a text', case: A, steps: [{ dblclick: row('docs') }, { dblclick: row('notes') }, { wait: 60 }] },
    { name: 'viewer: nothing to show', case: KINDS, steps: [{ dblclick: row('6') }] },
    { name: 'viewer: an address that is not one', case: KINDS, steps: [{ dblclick: row('10') }] },
    { name: 'viewer: opened for good', case: A, steps: [{ dblclick: row('sunset') }, { click: `${LOOK} button:nth-of-type(2)` }] },
    { name: 'viewer: shut with Escape', case: A, steps: [{ dblclick: row('sunset') }, { key: 'Escape', on: LOOK }] },
    { name: 'viewer: Space opens, Space shuts', case: A, steps: [key('End'), key(' '), { key: ' ', on: LOOK }] },
    { name: 'viewer: a card', case: GRID, steps: [{ dblclick: card('sunset') }] },

    // Uploads.
    { name: 'uploads: two picked', case: A, steps: [{ pick: ['photo.png', '<img src=x onerror=alert(1)>.png'] }], uploads: true },
    { name: 'uploads: on their way', case: A, steps: [{ pick: ['photo.png', 'report.pdf'] }, { sent: 1, progress: 40 }], uploads: true },
    { name: 'uploads: one there, one failed', case: A, steps: [{ pick: ['photo.png', 'report.pdf'] }, { sent: 1, progress: 100 }, { sent: 1, uploaded: true }, { sent: 2, failed: 'Too heavy' }], uploads: true },
    { name: 'uploads: failed without a word', case: A, steps: [{ pick: ['photo.png'] }, { sent: 1, failed: '' }], uploads: true },
    { name: 'uploads: failed, tried again, there', case: A, steps: [{ pick: ['photo.png'] }, { sent: 1, failed: 'No' }, { click: `${upload(1)} button:nth-of-type(2)` }, { sent: 2, id: 1, uploaded: true }], uploads: true },
    { name: 'uploads: one cancelled', case: A, steps: [{ pick: ['photo.png', 'report.pdf'] }, { sent: 1, progress: 10 }, { click: `${upload(1)} button:nth-of-type(1)` }], uploads: true },
    { name: 'uploads: folded', case: A, steps: [{ pick: ['photo.png'] }, { click: labelled('Collapse', UPLOADS) }], uploads: true },
    { name: 'uploads: all there, the list shut', case: A, steps: [{ pick: ['photo.png'] }, { sent: 1, uploaded: true }, { click: labelled('Close', UPLOADS) }], uploads: true },
    { name: 'uploads: a second batch', case: A, steps: [{ pick: ['photo.png'] }, { sent: 1, uploaded: true }, { pick: ['notes.txt'] }], uploads: true },
    { name: 'uploads: files held over the list', case: A, steps: [{ dragenter: LIST }] },
    { name: 'uploads: files held over, across a child, gone', case: A, steps: [{ dragenter: LIST }, { dragenter: row('docs') }, { dragleave: LIST }, { dragleave: row('docs') }, { wait: 200 }] },
    { name: 'uploads: a text held over is nothing', case: A, steps: [{ dragenter: LIST, text: 'hello' }] },
    { name: 'uploads: dropped in a folder', case: A, steps: [{ dblclick: row('docs') }, { dragenter: LIST }, { drop: ['photo.png', 'notes.txt'], on: LIST }, { wait: 200 }], uploads: true },
    { name: 'uploads: files held over a folder', case: A, steps: [{ dragenter: LIST }, { dragover: row('docs') }, { wait: 200 }] },
    { name: 'uploads: files held over a folder, then beside it', case: A, steps: [{ dragenter: LIST }, { dragover: row('docs') }, { dragleave: row('docs') }, { dragenter: LIST }, { wait: 200 }] },
    { name: 'uploads: files held over a folder card', case: GRID, steps: [{ dragenter: LIST }, { dragover: card('pics') }, { wait: 200 }] },
    { name: 'uploads: dropped on a folder', case: A, steps: [{ dragenter: LIST }, { dragover: row('docs') }, { drop: ['photo.png', 'notes.txt'], on: row('docs') }, { wait: 200 }], uploads: true },
    { name: 'uploads: dropped on a file, in the open folder', case: A, steps: [{ dragenter: LIST }, { dragover: row('report') }, { drop: ['photo.png'], on: row('report') }, { wait: 200 }], uploads: true },
    { name: 'uploads: asked of the app', case: 'file manager: the app adds and uploads', steps: [{ click: '[data-fm-toolbar-add]:last-of-type' }] },
];

/** What each `file-manager:*` event of the script is called in the packages. */
export const FILE_MANAGER_EVENTS = {
    open: 'open', preview: 'preview', navigate: 'navigate', select: 'select', download: 'download', delete: 'delete', rename: 'rename', 'new-folder': 'newFolder', move: 'move', reorder: 'reorder', copy: 'copy',
    star: 'star', upload: 'upload', 'upload-cancel': 'uploadCancel', 'upload-retry': 'uploadRetry', 'upload-request': 'uploadRequest', search: 'search', 'search-scope': 'searchScope', sort: 'sort', view: 'view',
    filter: 'filter', shortcut: 'shortcut', 'thumb-size': 'thumbSize',
};

/** The uploads' ids, made at random: told by the order they came in. */
export function idNames() {
    const ids = [];
    const told = (text) => String(text).replace(/(?<![\w-])fm-[a-z0-9]{4,}\b/g, (id) => {
        if (!ids.includes(id)) ids.push(id);
        return `fm-ID${ids.indexOf(id) + 1}`;
    });
    return { ids, told };
}

/** What was heard, as it reads in the fixture: a file by its name. */
export const heard = (detail, told) =>
    JSON.parse(told(JSON.stringify(detail ?? null, function (key, held) {
        const given = key === '' ? held : this[key];
        return typeof File !== 'undefined' && given instanceof File ? `file ${given.name}` : held;
    })));

/** Where the focus is: the list, the viewer, a field or a button by its name. */
export function managerFocus(root) {
    const active = root.ownerDocument.activeElement;
    if (!active || !root.contains(active)) return null;
    const range = active.matches('[data-fm-name-input]') ? ` ${active.selectionStart}-${active.selectionEnd}` : '';
    return `${active.tagName.toLowerCase()} ${active.getAttribute('role') ?? ''} ${active.getAttribute('aria-label') ?? active.textContent.trim()}${range}`.replace(/\s+/g, ' ');
}

/** Boxes for what nothing lays out: each entry seen, 40 pixels high and 200 wide, under the list's head. */
function layList(root) {
    const list = root.querySelector(LIST);
    const box = (left, top, width, height) => ({ x: left, y: top, left, top, width, height, right: left + width, bottom: top + height, toJSON() {} });
    list.getBoundingClientRect = () => box(0, 0, 600, 500);
    [...list.querySelectorAll('[data-fm-list] > [data-entry]')].forEach((el, index) => {
        el.getBoundingClientRect = () => box(0, 40 + index * 40, 200, 40);
        Object.defineProperty(el, 'offsetParent', { value: list, configurable: true });
    });
}

const MOVING = ['from', 'to', 'leaving', 'out'].map((name) => `.nk-menu-${name}:not(${MENU})`).join(', ');

/**
 * playFiles() with the gestures of a file manager: a click with Shift, two clicks, an entry
 * dragged (`dragItem`, `x` and `y` in a box of 200 by 40), the entries laid out, the grid's
 * columns, a range slid and let go, a picture that does not load, and what becomes of the nth
 * file sent (`sent`: `progress`, `uploaded`, `failed`), told by `options.tell`.
 */
export async function playManager(root, steps, options) {
    const window = root.ownerDocument.defaultView;
    const wrap = options.wrap ?? (async (fn) => fn());
    const find = (selector) => {
        const el = root.matches(selector) ? root : root.querySelector(selector);
        if (!el) throw new Error(`no ${selector}`);
        return el;
    };
    const drags = [];
    // The menu of a right click keeps one of the transition's classes: only the others are waited for.
    const given = { ...options, moving: MOVING };
    let rest = [];
    const others = async () => {
        if (rest.length) drags.push(...(await playFiles(root, rest, given)));
        rest = [];
    };
    for (const step of steps) {
        const mine = { shiftClick: step.shiftClick, dblclick: step.dblclick, dragItem: step.dragItem, lay: step.lay, columns: step.columns, slide: step.slide, broken: step.broken, sent: step.sent };
        if (Object.values(mine).every((value) => value === undefined)) {
            rest.push(step);
            continue;
        }
        await others();
        await wrap(async () => {
            if (step.shiftClick) find(step.shiftClick).dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, shiftKey: true }));
            else if (step.dblclick) {
                // A browser clicks twice first.
                for (const type of ['click', 'click', 'dblclick']) find(step.dblclick).dispatchEvent(new window.MouseEvent(type, { bubbles: true, cancelable: true, detail: 1 }));
            } else if (step.dragItem) {
                const el = find(step.on);
                el.getBoundingClientRect = () => ({ x: 0, y: 0, left: 0, top: 0, width: 200, height: 40, right: 200, bottom: 40, toJSON() {} });
                const event = new window.MouseEvent(step.dragItem, { bubbles: true, cancelable: true, clientX: step.x ?? 0, clientY: step.y ?? 0, relatedTarget: null });
                const held = {};
                const dataTransfer = { types: step.dragItem === 'dragstart' ? [] : ['application/x-nk-file-manager', 'text/plain'], files: [], dropEffect: 'none', effectAllowed: 'all', setData: (type, value) => void (held[type] = value), getData: () => '' };
                Object.defineProperty(event, 'dataTransfer', { value: dataTransfer });
                el.dispatchEvent(event);
                drags.push(`${step.dragItem} ${event.defaultPrevented ? 'taken' : 'left'} ${dataTransfer.dropEffect} ${dataTransfer.effectAllowed} ${Object.values(held).join(' ')}`.trim());
            } else if (step.lay) layList(root);
            else if (step.columns) for (const grid of root.querySelectorAll('.nk-fm-cards')) grid.style.gridTemplateColumns = Array(step.columns).fill('100px').join(' ');
            else if (step.slide) {
                const input = find(step.slide);
                Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(input, String(step.to));
                input.dispatchEvent(new window.Event('input', { bubbles: true }));
                input.dispatchEvent(new window.Event('change', { bubbles: true }));
            } else if (step.broken) find(step.broken).dispatchEvent(new window.Event('error'));
            else options.tell(step);
        });
        await options.wait(20);
    }
    // The menu is measured a frame later (playFiles() waits by itself).
    if (rest.length) await others();
    else await options.wait(60);

    return drags;
}

/** What Blade's page tells the window of an upload, as the app would. */
export function tellWindow(window, ids) {
    return (step) => {
        const [type, detail] = step.progress !== undefined ? ['progress', { progress: step.progress }] : step.uploaded ? ['uploaded', {}] : ['failed', step.failed ? { message: step.failed } : {}];
        window.dispatchEvent(new window.CustomEvent(`file-manager:${type}`, { detail: { id: ids[(step.id ?? step.sent) - 1], ...detail } }));
    };
}

/** The same through the packages' `upload`: what the nth call to it is answered. */
export const tellServer = (server) => (step) => server.answer({ upload: step.sent, ...(step.progress !== undefined ? { progress: step.progress } : step.uploaded ? { done: {} } : { fail: [500, step.failed] }) });

/** A copy with what changes from run to run set down the same way, without what only Alpine reads. */
export function freezeManager(root, told) {
    const copy = freeze(root);
    for (const el of [copy, ...copy.querySelectorAll('*')]) {
        for (const { name, value } of [...el.attributes]) {
            if (/nk-fm-/.test(value) && (name === 'id' || name === 'href')) el.setAttribute(name, value.replace(/nk-fm-\w+(?=-)/, 'nk-fm-ID'));
            else if (/^(x-(?!show$)|@|:)/.test(name)) el.removeAttribute(name);
        }
    }
    for (const template of copy.querySelectorAll('template')) template.innerHTML = '';

    return copy;
}

/**
 * The states in one file: the markup of each cut at its tags, each different piece written once
 * (`pieces`) and named by its place. A state's markup is some 100 KB, most of it said by the others.
 */
export function pack(states) {
    const pieces = [];
    const places = new Map();
    const cut = (html) =>
        html.split(/(?<=>)|(?=<)/).map((piece) => {
            if (!places.has(piece)) {
                places.set(piece, pieces.length);
                pieces.push(piece);
            }
            return places.get(piece);
        });
    const packed = states.map((state) => ({ ...state, html: cut(state.html).join(' ') }));

    return `{"pieces":[\n${pieces.map((piece) => JSON.stringify(piece)).join(',\n')}\n],"states":[\n${packed.map((state) => JSON.stringify(state)).join(',\n')}\n]}\n`;
}

export function fileManagerStates() {
    const { pieces, states } = JSON.parse(readFileSync(new URL('../../../tests/fixtures/file-manager-states.json', import.meta.url), 'utf8'));

    return states.map((state) => ({ ...state, html: state.html.split(' ').map((at) => pieces[at]).join('') }));
}

/** One state against Blade's: the markup in live mode, what the app heard, the drags, the focus. */
export function checkManagerState(state, mine, caught, told) {
    const blade = bladeRoot(state.html);
    const copy = bladeRoot(told(freezeManager(mine).outerHTML));
    compare(blade, copy, { live: true, svg: 'exact' });
    const mineToo = JSON.parse(JSON.stringify(caught));
    assert.deepEqual(mineToo.events, state.events, 'events');
    assert.deepEqual(mineToo.drags, state.drags, 'drags');
    assert.equal(mineToo.focus, state.focus, 'the focus');
}

export { LIST, LOOK, MENU, BAR, TOUCH, PICKER, SIDE, UPLOADS, FAB, SEARCH, FIELD, row, card, more, labelled, branch, hold, tap, key, makeFile };
