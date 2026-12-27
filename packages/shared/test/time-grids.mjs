import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bladeRoot, compare } from './markup.mjs';
import { freeze } from './live.mjs';

/**
 * The time grid's live states, one list for the recorder (tests/js/parity/time-grid-states.test.ts,
 * the Blade view and its script under Alpine) and for its replays in React and Vue: a case of
 * tests/fixtures/markup.json, the slots the app holds, and what is done to the grid. Each stroke
 * says where the pointer is; the cells are laid out here, for a DOM that lays nothing out.
 */

const byName = Object.fromEntries(JSON.parse(readFileSync(new URL('../../../tests/fixtures/markup.json', import.meta.url), 'utf8')).map((entry) => [entry.name, entry]));

/* --------------------------------------------------------------- the page */

/** A cell is 20px wide and high, 4px apart, after a 40px heading, in a grid at 100, 100 (or `data-top` lower). */
const [SIZE, STEP, START] = [20, 24, 140];
const box = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top });

function cellBox(cell) {
    const byRows = cell.closest('[data-tg-grid]').getAttribute('data-orientation') === 'rows';
    const [ci, si] = [Number(cell.getAttribute('data-ci')), Number(cell.getAttribute('data-si'))];

    return box(START + (byRows ? si : ci) * STEP, START + (byRows ? ci : si) * STEP + lower(cell), SIZE, SIZE);
}
const lower = (el) => Number(el.closest('[data-top]')?.getAttribute('data-top') ?? 0);

/** The grid laid out, and what lies under a point: a cell, or the frame, or the page. */
export function layGrid(window) {
    const { getBoundingClientRect } = window.Element.prototype;
    window.Element.prototype.getBoundingClientRect = function () {
        if (this.getAttribute('role') === 'gridcell') return cellBox(this);
        if (this.classList.contains('nk-time-grid-frame')) {
            const cells = [...this.querySelectorAll('[role=gridcell]')].map(cellBox);

            return box(100, 100 + lower(this), Math.max(...cells.map(({ right }) => right)) - 92, Math.max(...cells.map(({ bottom }) => bottom)) - 92 - lower(this));
        }

        return getBoundingClientRect.call(this);
    };
    const inside = (el, x, y) => {
        const { left, top, right, bottom } = el.getBoundingClientRect();

        return x >= left && x < right && y >= top && y < bottom;
    };
    window.document.elementFromPoint = (x, y) => [...window.document.querySelectorAll('[role=gridcell], .nk-time-grid-frame')].reverse().find((el) => inside(el, x, y)) ?? window.document.body;
}

export const cellAt = (root, [ci, si]) => root.querySelector(`[role=gridcell][data-ci="${ci}"][data-si="${si}"]`);
const middle = (root, at) => {
    const { left, top } = cellBox(cellAt(root, at));

    return { clientX: left + SIZE / 2, clientY: top + SIZE / 2 };
};
/** The cell with the focus, as [column, slot]. */
export const focused = (root) => {
    const el = root.ownerDocument.activeElement;

    return el?.getAttribute('role') === 'gridcell' && root.contains(el) ? [Number(el.getAttribute('data-ci')), Number(el.getAttribute('data-si'))] : null;
};

/**
 * One gesture on the grid, as a browser sends it: `down` on a cell, `move` to a cell or a point,
 * `up`, `cancel` or `lost` (the capture), `key` where the focus is, `focus` a cell or a selector,
 * `click` a selector, `blur` the window. Returns what the event's default was: true, prevented.
 */
export function gesture(root, step) {
    const window = root.ownerDocument.defaultView;
    const grid = root.querySelector('[data-tg-grid]');
    const pointer = (type, target, at, more = {}) => {
        const place = Array.isArray(at) ? middle(root, at) : (at ?? {});
        const event = new window.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, pointerType: step.type ?? 'mouse', button: 0, ...place, ...more });
        target.dispatchEvent(event);

        return event.defaultPrevented;
    };
    if (step.down) return pointer('pointerdown', cellAt(root, step.down), step.down, { button: step.button ?? 0 });
    if (step.move) {
        const point = Array.isArray(step.move) ? middle(root, step.move) : step.move;
        pointer('pointermove', grid, point);
        // A finger's own event: prevented while it draws, so that the page stays still.
        if (step.type !== 'touch') return undefined;
        const touch = new window.Event('touchmove', { bubbles: true, cancelable: true });
        grid.dispatchEvent(touch);

        return touch.defaultPrevented;
    }
    if (step.up) return void pointer('pointerup', grid);
    if (step.cancel) return void pointer('pointercancel', grid);
    if (step.lost) return void pointer('lostpointercapture', grid);
    if (step.blur) return void window.dispatchEvent(new window.Event('blur'));
    if (step.key) {
        const event = new window.KeyboardEvent('keydown', { key: step.key, shiftKey: step.shift === true, bubbles: true, cancelable: true });
        (root.ownerDocument.activeElement ?? root).dispatchEvent(event);

        return event.defaultPrevented;
    }
    if (step.focus) return void (Array.isArray(step.focus) ? cellAt(root, step.focus) : root.querySelector(step.focus)).focus();
    if (step.click) return void root.querySelector(step.click).click();
    if (step.menu) {
        const event = new window.MouseEvent('contextmenu', { bubbles: true, cancelable: true });
        cellAt(root, step.menu).dispatchEvent(event);

        return event.defaultPrevented;
    }

    return undefined;
}

/** A frame, for the cells the script paints in the next one. */
export const FRAME = 25;

/* ------------------------------------------------------------- the states */

const THREE = 'time grid: three days';
const DOWN = 'time grid: three days, down the page, by day';
const BLOCKED = 'time grid: three days, some hours blocked';
const LEVELS = 'time grid: three days, two levels';
const PAINT = 'time grid: three days, painted';
const ROOMS = 'time grid: two rooms, two levels, painted';

const slot = (day, start, end, level) => ({ day, start, end, ...(level ? { level } : {}) });
const MORNINGS = [slot('mon', '08:00', '10:00'), slot('tue', '09:00', '12:00')];
const drag = (from, ...to) => [{ down: from }, ...to.map((at) => ({ move: at }))];
const drop = (from, ...to) => [...drag(from, ...to), { up: true }];
const keys = (...list) => list.map((key) => (key.startsWith('Shift+') ? { key: key.slice(6), shift: true } : { key }));
const touch = (...steps) => steps.map((step) => ({ ...step, type: 'touch' }));
const HELD = { wait: 340 };

const state = (name, from, value, steps = [], more = {}) => ({ name, case: from, value, steps, ...more });

export const STATES = [
    state('empty', THREE, []),
    state('ranges', THREE, MORNINGS),
    state('ranges by day', THREE, { mon: [{ start: '08:00', end: '10:00' }], wed: [{ start: '9:00:00', end: '10:00' }, { start: '12:00', end: '00:00' }] }),
    state('a list with holes in its keys', THREE, { 1: slot('mon', '08:00', '09:00'), 4: slot('wed', '12:00', '13:00') }),
    state('stretches off the hour', THREE, [slot('mon', '08:30', '09:15'), slot('tue', '07:00', '08:00'), slot('tue', '12:59', '20:00')]),
    state('stretches that overlap, that touch, that make no sense', THREE, [slot('mon', '08:00', '10:00'), slot('mon', '09:00', '11:00'), slot('mon', '11:00', '12:00'), slot('tue', '10:00', '09:00'), slot('tue', 'noon', '13:00'), slot('wed', '08:61', '09:00'), slot('odd', '08:00', '09:00'), null, 'x']),
    state('two levels in a cell, a level it does not have', LEVELS, [slot('mon', '08:00', '08:30', 'on'), slot('mon', '08:30', '09:00', 'boost'), slot('tue', '08:00', '09:00', 'gone'), slot('wed', '08:00', '08:30', 'boost'), slot('wed', '10:00', '12:00', 'boost'), slot('wed', '12:00', '13:00')]),
    state('slots under blocked hours', BLOCKED, [slot('tue', '08:00', '10:00'), slot('wed', '12:00', '13:00'), slot('mon', '08:30', '09:00')]),
    state('read only', 'time grid: three days, read only', MORNINGS, [...drop([0, 3], [2, 4]), { focus: [0, 0] }, ...keys('ArrowRight', ' '), { click: '[data-tg-column="2"]' }]),
    state('locked', 'time grid: three days, locked', MORNINGS, [...drop([0, 3], [2, 4]), { focus: [0, 0] }, ...keys('Enter'), { click: '[data-tg-slot="0"]' }]),

    state('a press', THREE, MORNINGS, [{ down: [2, 1] }]),
    state('a click', THREE, MORNINGS, drop([2, 1])),
    state('a click on a full cell', THREE, MORNINGS, drop([1, 2])),
    state('a click on a cell filled in part', THREE, [slot('mon', '08:30', '09:15')], drop([0, 0])),
    state('the other button', THREE, MORNINGS, [{ down: [2, 1], button: 2 }, { move: [2, 3] }, { up: true }]),
    state('a drag', THREE, MORNINGS, drag([0, 1], [1, 2], [2, 4])),
    state('a drag over full and part cells', THREE, [slot('mon', '08:30', '09:15'), slot('tue', '08:00', '09:00')], drag([2, 1], [0, 0])),
    state('a drag that comes back', THREE, [], drag([1, 1], [2, 4], [0, 0])),
    state('a drag let go', THREE, MORNINGS, drop([0, 3], [2, 4])),
    state('a drag that erases', THREE, MORNINGS, drag([0, 1], [1, 2])),
    state('a drag that erased', THREE, MORNINGS, drop([0, 1], [1, 2])),
    state('a drag that erases nothing else', THREE, [slot('mon', '08:00', '09:00')], drag([0, 0], [2, 2])),
    state('a drag past the end', THREE, [], drag([1, 1], { clientX: 900, clientY: 600 })),
    state('a drag past the start', THREE, [], drag([1, 1], { clientX: 0, clientY: 0 })),
    state('a drag let go outside', THREE, [], drop([1, 1], [1, 2], { clientX: 900, clientY: 190 })),
    state('a drag in the gap between two cells', THREE, [], drag([0, 0], { clientX: 162, clientY: 162 })),
    state('Escape during a drag', THREE, MORNINGS, [...drag([0, 3], [2, 4]), ...keys('Escape'), { move: [1, 1] }, { up: true }]),
    state('the pointer taken away during a drag', THREE, MORNINGS, [...drag([0, 3], [2, 4]), { lost: true }, { up: true }]),
    state('the pointer cancelled during a drag', THREE, MORNINGS, [...drag([0, 3], [2, 4]), { cancel: true }]),
    state('the window left during a drag', THREE, MORNINGS, [...drag([0, 3], [2, 4]), { blur: true }]),
    state('a drag down the page', DOWN, [], drag([0, 1], [2, 3])),
    state('a drag down the page, let go', DOWN, { mon: [{ start: '08:00', end: '09:00' }], sat: [{ start: '08:00', end: '09:00' }] }, drop([0, 1], [2, 3])),

    state('a press on a blocked cell', BLOCKED, [], drag([1, 1], [2, 3])),
    state('a drag over blocked cells', BLOCKED, [], drag([1, 0], [2, 4])),
    state('a drag over blocked cells, let go', BLOCKED, [], drop([1, 0], [2, 4])),
    state('Clear all with slots under blocked hours', BLOCKED, [slot('tue', '08:00', '10:00'), slot('fri', '08:00', '10:00'), slot('wed', '06:00', '09:00')], [{ click: '[data-tg-clear]' }]),

    state('another level', LEVELS, [], [{ click: '[data-tg-level=boost]' }]),
    state('another level drawn over the first', LEVELS, [slot('mon', '08:00', '12:00', 'on')], [{ click: '[data-tg-level=boost]' }, ...drag([0, 1], [1, 2])]),
    state('another level drawn over the first, let go', LEVELS, [slot('mon', '08:00', '12:00', 'on')], [{ click: '[data-tg-level=boost]' }, ...drop([0, 1], [1, 2])]),
    state('a level erased', LEVELS, [slot('mon', '08:00', '10:00', 'on'), slot('mon', '10:00', '12:00', 'boost')], [{ click: '[data-tg-level=boost]' }, ...drop([0, 3], [0, 1])]),
    state('back to the first level', LEVELS, [], [{ click: '[data-tg-level=boost]' }, { click: '[data-tg-level=on]' }, ...drop([1, 1])]),

    state('painted: a stroke under way', PAINT, [], drag([0, 0], [1, 1], [1, 3])),
    state('painted: a quick stroke', PAINT, [], drop([0, 0], [2, 4])),
    state('painted: a stroke outside', PAINT, [], drop([0, 0], [0, 1], { clientX: 900, clientY: 150 }, [1, 4])),
    state('painted: a stroke that erases', PAINT, MORNINGS, drop([0, 0], [1, 1], [1, 3])),
    state('painted: Escape', PAINT, MORNINGS, [...drag([2, 0], [2, 2]), ...keys('Escape'), { move: [2, 4] }, { up: true }]),
    state('painted: the pointer taken away', PAINT, [], [...drag([2, 0], [2, 2]), { lost: true }]),
    state('painted: rooms and levels', ROOMS, [{ column: 'a', start: '08:00', end: '10:00', level: '0' }], [{ click: '[data-tg-level="1"]' }, ...drop([0, 1], [1, 2])]),

    state('a heading fills its day', THREE, MORNINGS, [{ click: '[data-tg-column="0"]' }]),
    state('a heading empties its day', THREE, [slot('mon', '08:00', '13:00'), slot('tue', '09:00', '12:00')], [{ click: '[data-tg-column="0"]' }]),
    state('a heading fills its hour', THREE, MORNINGS, [{ click: '[data-tg-slot="1"]' }, { click: '[data-tg-slot="3"]' }]),
    state('the headings and the blocked cells', BLOCKED, [], [{ click: '[data-tg-column="0"]' }, { click: '[data-tg-column="1"]' }, { click: '[data-tg-slot="4"]' }]),
    state('a heading and a level', LEVELS, [slot('mon', '08:00', '13:00', 'on')], [{ click: '[data-tg-level=boost]' }, { click: '[data-tg-column="0"]' }]),
    state('Clear all', THREE, [...MORNINGS, slot('fri', '08:00', '10:00'), slot('mon', '12:30', '14:00')], [{ click: '[data-tg-clear]' }]),
    state('Clear all, with nothing to clear', THREE, [], [{ click: '[data-tg-clear]' }]),

    state('the arrows', THREE, [], [{ focus: [0, 0] }, ...keys('ArrowRight', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowLeft', 'ArrowUp')]),
    state('End and Home', THREE, [], [{ focus: [1, 1] }, ...keys('End', 'ArrowRight', 'ArrowDown', 'Home')]),
    state('the arrows down the page', DOWN, {}, [{ focus: [0, 0] }, ...keys('ArrowRight', 'ArrowDown', 'ArrowDown', 'End', 'ArrowDown', 'Home', 'ArrowUp')]),
    state('Space and Enter', THREE, MORNINGS, [{ focus: [0, 0] }, ...keys(' ', 'ArrowDown', 'Enter', 'ArrowRight', ' ')]),
    state('Space on a blocked cell', BLOCKED, [], [{ focus: [1, 1] }, ...keys(' ')]),
    state('Shift and the arrows', THREE, MORNINGS, [{ focus: [1, 3] }, ...keys('Shift+ArrowRight', 'Shift+ArrowDown')]),
    state('Shift and the arrows, then Space', THREE, MORNINGS, [{ focus: [2, 0] }, ...keys('Shift+ArrowRight', 'Shift+ArrowUp', ' ')]),
    state('Shift and the arrows erase', THREE, MORNINGS, [{ focus: [0, 0] }, ...keys('Shift+End', 'Shift+ArrowDown', 'Enter')]),
    state('Shift and the arrows, then Escape', THREE, MORNINGS, [{ focus: [2, 0] }, ...keys('Shift+ArrowRight', 'Escape')]),
    state('Shift and the arrows, then an arrow', THREE, MORNINGS, [{ focus: [2, 0] }, ...keys('Shift+ArrowRight', 'ArrowRight')]),
    state('Shift and the arrows, then out of the grid', THREE, MORNINGS, [{ focus: [2, 0] }, ...keys('Shift+ArrowRight'), { focus: '[data-tg-clear]' }]),
    state('Shift and the arrows from a blocked cell', BLOCKED, [], [{ focus: [1, 1] }, ...keys('Shift+ArrowRight', 'Shift+ArrowRight')]),
    state('the keys the grid leaves alone', THREE, [], [{ focus: [1, 1] }, ...keys('Tab', 'a', 'Escape', 'PageDown', 'Delete')]),

    state('a finger taps', THREE, MORNINGS, touch({ down: [2, 1] }, { up: true })),
    state('a finger taps, not quite still', THREE, MORNINGS, touch({ down: [0, 0] }, { move: { clientX: 154, clientY: 153 } }, { up: true })),
    state('a finger scrolls', THREE, MORNINGS, [...touch({ down: [2, 1] }, { move: [2, 2] }), HELD, ...touch({ move: [2, 4] }, { cancel: true })]),
    state('a finger held', THREE, MORNINGS, [...touch({ down: [2, 1] }), HELD]),
    state('a finger held, then drawn', THREE, MORNINGS, [...touch({ down: [2, 1] }), HELD, ...touch({ move: [0, 3] })]),
    state('a finger held, drawn and lifted', THREE, MORNINGS, [...touch({ down: [2, 1] }), HELD, { menu: [2, 1] }, ...touch({ move: [0, 3] }, { up: true })]),
    state('a finger held on a blocked cell', BLOCKED, [], [...touch({ down: [1, 1] }), HELD, ...touch({ move: [1, 3] }, { up: true })]),

    state('the app gives other slots', THREE, MORNINGS, [{ give: [slot('wed', '08:00', '13:00')] }]),
    state('the app gives none', THREE, MORNINGS, [{ give: null }]),
    state('the app gives other slots during a drag', THREE, MORNINGS, [...drag([0, 3], [2, 4]), { give: [slot('wed', '08:00', '13:00')] }, { up: true }]),
];

/* --------------------------------------------------------------- the check */

/** The states as recorded, each with its drawing (`as`: the one it ends as). */
export function timeGridStates() {
    const recorded = JSON.parse(readFileSync(new URL('../../../tests/fixtures/time-grid-states.json', import.meta.url), 'utf8'));
    const drawings = new Map(recorded.map(({ name, html }) => [name, html]));
    assert.deepEqual(recorded.map(({ name }) => name), STATES.map(({ name }) => name), 'the fixture holds other states');

    return recorded.map((entry) => ({ ...entry, html: entry.html ?? drawings.get(entry.as) }));
}

/** The view's props for a state, as the packages take them. */
export function gridProps({ case: name }) {
    const { class: _class, value: _value, ...props } = byName[name].props;

    return props;
}
/** A state's markup, as the server sends it. */
export const gridMarkup = ({ case: name }) => byName[name].html;

/** The grid as it shows, the scripts' own marks left out. */
export const shownGrid = (root) => freeze(root);

/** One state of the grid, against Blade's: what shows, the slots the app was told, the focus, the keys kept from the page. */
export function checkTimeGridState(state, root, { told, prevented }) {
    compare(bladeRoot(state.html), shownGrid(root), { live: true });
    assert.deepEqual(told, state.told, 'the slots given');
    assert.deepEqual(prevented, state.prevented, 'what the page is kept from doing');
    assert.deepEqual(focused(root), state.focus, 'the cell with the focus');
}
