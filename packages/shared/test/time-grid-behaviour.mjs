import assert from 'node:assert/strict';
import { cellAt, focused, gesture } from './time-grids.mjs';

/**
 * What the time grid does beside its Blade states, the same for React and Vue: what the app is
 * told, its slots held or not, another layout, what a drag survives, and the end of it all.
 * `drive` mounts the grid with its props, updates them, plays gestures on it and unmounts it.
 */

const OFFICE = { days: ['mon', 'tue', 'wed'], firstDay: 'mon', start: 8, end: 13 };
const MONDAY = [{ day: 'mon', start: '08:00', end: '10:00' }];

/** Each column's cells: full, part (p), add, erase or free (·), `!` when blocked. */
export function painted(root) {
    const columns = [];
    for (const cell of root.querySelectorAll('[role=gridcell]')) {
        const sign = { full: 'f', partial: 'p', add: 'a', erase: 'e', free: '·' }[cell.getAttribute('data-state')];
        (columns[Number(cell.getAttribute('data-ci'))] ??= [])[Number(cell.getAttribute('data-si'))] = (cell.hasAttribute('data-blocked') ? '!' : '') + sign;
    }

    return columns.map((column) => column.join('')).join(' ');
}
const heads = (root) => [...root.querySelectorAll('[data-tg-column]')].map((el) => el.textContent);
const hours = (root) => [...root.querySelectorAll('[data-tg-slot]')].map((el) => el.textContent.trim());
const status = (root) => root.querySelector('[data-tg-status]').textContent;
const fields = (root) => Object.fromEntries([...root.querySelectorAll('input[type=hidden]')].map((el) => [el.name, el.value]));

/** The slots, in the format asked for, each time they change and only then. */
async function told(drive) {
    const heard = [];
    const grid = await drive.mount({ ...OFFICE, defaultValue: MONDAY, onChange: (value) => heard.push(value) });
    assert.deepEqual(heard, [], 'its first slots are the app’s own');
    await grid.play({ down: [2, 0] }, { move: [2, 1] });
    assert.deepEqual(heard, [], 'nothing before the drag is let go');
    await grid.play({ up: true });
    assert.deepEqual(heard.splice(0), [[...MONDAY, { day: 'wed', start: '08:00', end: '10:00' }]]);
    // Erasing where there is nothing: Alpine's x-model says nothing either.
    await grid.play({ down: [0, 0] }, { move: [1, 0] }, ...[{ move: [0, 0] }, { key: 'Escape' }]);
    assert.deepEqual(heard, []);
    await grid.play({ click: '[data-tg-clear]' });
    await grid.play({ click: '[data-tg-clear]' });
    assert.deepEqual(heard.splice(0), [[]], 'cleared once, though pressed twice');
    await grid.update({ ...OFFICE, format: 'days', onChange: (value) => heard.push(value) });
    await grid.play({ down: [1, 4] }, { up: true });
    assert.deepEqual(heard.splice(0), [{ mon: [], tue: [{ start: '12:00', end: '13:00' }], wed: [] }]);
    await grid.unmount();
}

/** The app's slots: read when they change; what the app does not take stays, until it gives a list again. */
async function held(drive) {
    const heard = [];
    const props = { ...OFFICE, onChange: (value) => heard.push(value) };
    const grid = await drive.mount({ ...props, value: MONDAY });
    await grid.play({ down: [1, 0] }, { up: true });
    assert.equal(heard.length, 1);
    assert.equal(painted(grid.current()), 'ff··· f···· ·····');
    await grid.update({ ...props, value: MONDAY, id: 'same' });
    assert.equal(painted(grid.current()), 'ff··· f···· ·····', 'the same list is no answer');
    await grid.update({ ...props, value: [...MONDAY] });
    assert.equal(painted(grid.current()), 'ff··· ····· ·····', 'given again, the app’s slots win');
    await grid.update({ ...props, value: null });
    assert.equal(painted(grid.current()), '····· ····· ·····');
    await grid.update({ ...props, value: { wed: [{ start: '12:00', end: '13:00' }] } });
    assert.equal(painted(grid.current()), '····· ····· ····f', 'the other shape is read too');
    assert.equal(heard.length, 1, 'the app is not told of its own');
    await grid.unmount();
}

/** The app limits what it is given: its own answer shows. */
async function answered(drive) {
    let props = { ...OFFICE, value: [] };
    let grid = null;
    props.onChange = (value) => grid.answer({ ...props, value: value.slice(0, 1) });
    grid = await drive.mount(props);
    await grid.play({ down: [1, 2] }, { move: [2, 2] }, { up: true });
    assert.equal(painted(grid.current()), '····· ··f·· ·····');
    await grid.unmount();
}

/** Another layout starts the grid again: its slots stay, its brush and its stroke do not. */
async function layouts(drive) {
    const heard = [];
    const props = { ...OFFICE, onChange: (value) => heard.push(value), levels: { on: 'Live', boost: 'Boost' } };
    const grid = await drive.mount(props);
    await grid.play({ click: '[data-tg-level=boost]' }, { down: [0, 0] }, { move: [0, 1] }, { up: true }, { down: [1, 1] });
    assert.match(status(grid.current()), /^Add Tue · 9 AM/);
    const before = cellAt(grid.current(), [0, 0]);
    await grid.update({ ...props, step: 30 });
    assert.notEqual(cellAt(grid.current(), [0, 0]), before);
    assert.equal(painted(grid.current()), 'ffff······ ·········· ··········');
    assert.equal(cellAt(grid.current(), [0, 0]).style.getPropertyValue('--nk-tg-fill'), 'var(--nk-tg-level-1)');
    assert.deepEqual([...grid.current().querySelectorAll('[data-tg-level]')].map((el) => el.getAttribute('aria-pressed')), ['true', 'false']);
    assert.equal(status(grid.current()), '');
    heard.length = 0;
    await grid.play({ up: true }, { down: [2, 0] }, { up: true });
    assert.deepEqual(heard, [[{ day: 'mon', start: '08:00', end: '10:00', level: 'boost' }, { day: 'wed', start: '08:00', end: '08:30', level: 'on' }]], 'one grid heard it, from where it was');
    await grid.update({ ...props, disabled: [{ day: 'wed', start: '08:00', end: '09:00' }] });
    assert.equal(painted(grid.current()), 'ff··· ····· !p····');
    await grid.update({ ...props, readOnly: true });
    assert.equal(grid.current().querySelector('[data-tg-toolbar]'), null);
    assert.equal(painted(grid.current()), 'ff··· ····· p····');
    await grid.unmount();
}

/** Drawn again under way: a new look, a new text or a new handler touches no cell. */
async function redrawn(drive) {
    const heard = [];
    const props = { ...OFFICE, defaultValue: MONDAY, onChange: () => heard.push('old') };
    const grid = await drive.mount(props);
    await grid.play({ down: [1, 1] }, { move: [2, 2] });
    const cells = [...grid.current().querySelectorAll('[role=gridcell]')];
    const drawing = painted(grid.current());
    assert.equal(drawing, 'ff··· ·aa·· ·aa··');
    await grid.update({ ...props, size: 'lg', rounded: 'xl', invalid: true, onChange: (value) => heard.push(value) });
    assert.deepEqual([...grid.current().querySelectorAll('[role=gridcell]')], cells, 'the same cells');
    assert.equal(painted(grid.current()), drawing);
    assert.deepEqual(focused(grid.current()), [1, 1]);
    assert.equal(cells.filter((cell) => cell.tabIndex === 0).length, 1);
    assert.equal(grid.current().getAttribute('data-invalid'), '');
    assert.equal(grid.current().style.getPropertyValue('--nk-tg-cell'), '1.75rem');
    await grid.play({ up: true });
    assert.deepEqual(heard, [[...MONDAY, { day: 'tue', start: '09:00', end: '11:00' }, { day: 'wed', start: '09:00', end: '11:00' }]]);
    await grid.unmount();
}

/** Two grids of a page know nothing of each other. */
async function two(drive) {
    const one = await drive.mount({ ...OFFICE });
    const other = await drive.mount({ ...OFFICE, 'data-top': 300 });
    await one.play({ down: [0, 0] }, { move: [0, 1] });
    await other.play({ move: [2, 2] }, { up: true });
    assert.equal(painted(one.current()), 'aa··· ····· ·····');
    assert.equal(painted(other.current()), '····· ····· ·····');
    await one.unmount();
    await other.unmount();
}

/** Gone in the middle of a drag, or with a finger held: no listener, no timer, no frame, nothing told. */
async function gone(drive, window) {
    const heard = [];
    const kept = new Set();
    const { addEventListener, removeEventListener } = window;
    window.addEventListener = function (type, handler, options) {
        if (type === 'blur') kept.add(handler);
        return addEventListener.call(this, type, handler, options);
    };
    window.removeEventListener = function (type, handler, options) {
        kept.delete(handler);
        return removeEventListener.call(this, type, handler, options);
    };
    const problems = [];
    const failed = (event) => problems.push(event);
    window.addEventListener('error', failed);
    try {
        const grid = await drive.mount({ ...OFFICE, onChange: (value) => heard.push(value) });
        assert.equal(kept.size, 1, 'the window is watched once, though the page mounts twice');
        await grid.play({ down: [0, 0] }, { move: [1, 1] });
        const root = grid.current();
        await grid.unmount();
        assert.equal(kept.size, 0);
        gesture(root, { up: true });
        window.dispatchEvent(new window.Event('blur'));

        const held = await drive.mount({ ...OFFICE, onChange: (value) => heard.push(value) });
        await held.play({ down: [0, 0], type: 'touch' });
        const cell = cellAt(held.current(), [0, 0]);
        await held.unmount();
        await drive.pause(340);
        assert.equal(cell.getAttribute('data-state'), 'free');
        assert.deepEqual(heard, []);
        assert.deepEqual(problems, []);
    } finally {
        Object.assign(window, { addEventListener, removeEventListener });
        window.removeEventListener('error', failed);
    }
}

/** The days, their order and the clock are the locale's, whatever the machine's zone. */
async function locales(drive) {
    const cases = [
        ['en', ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], ['8a', '9a'], 'Sunday, 8 AM – 9 AM'],
        ['en_GB', ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], ['08', '09'], 'Monday, 08:00 – 09:00'],
        ['fr', ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'], ['08', '09'], 'lundi, 08:00 – 09:00'],
        ['ar-EG', null, ['8a', '9a'], null],
    ];
    for (const [locale, days, clock, label] of cases) {
        const grid = await drive.mount({ locale, start: 8, end: 10 });
        const root = grid.current();
        if (days) assert.deepEqual(heads(root), days, locale);
        assert.deepEqual(hours(root), clock, locale);
        if (label) assert.equal(cellAt(root, [0, 0]).getAttribute('aria-label'), label);
        await grid.play({ down: [0, 0] }, { up: true });
        await grid.unmount();
    }
    const heard = [];
    const grid = await drive.mount({ locale: 'ar-EG', start: 8, end: 10, onChange: (value) => heard.push(...value) });
    await grid.play({ down: [0, 0] }, { up: true });
    assert.deepEqual(heard, [{ day: 'sat', start: '08:00', end: '09:00' }], 'the week starts on a Saturday in Egypt');
    await grid.unmount();
}

/** Words of the app's hold no markup, and a form gets the slots. */
async function inAForm(drive) {
    const html = '<b>Room</b> & "more"';
    const grid = await drive.mount({ name: 'plan', days: { a: html, b: 'B' }, levels: { x: html, y: 'Y' }, start: 8, end: 10, defaultValue: { b: [{ start: '08:00', end: '09:00', level: 'y' }], gone: [{ start: '01:00', end: '02:00' }] } });
    const root = grid.current();
    assert.deepEqual(heads(root), [html, 'B']);
    assert.equal(root.querySelector('b'), null);
    assert.equal(root.querySelector('[data-tg-level=x]').textContent.trim(), html);
    assert.equal(cellAt(root, [0, 0]).getAttribute('aria-label'), `${html}, 8 AM – 9 AM`);
    assert.deepEqual(fields(root), { 'plan[0][column]': 'b', 'plan[0][start]': '08:00', 'plan[0][end]': '09:00', 'plan[0][level]': 'y', 'plan[1][column]': 'gone', 'plan[1][start]': '01:00', 'plan[1][end]': '02:00', 'plan[1][level]': 'x' });
    await grid.play({ down: [0, 1] });
    assert.equal(status(root), `Add ${html} · 9 AM – 10 AM`);
    await grid.play({ up: true });
    assert.equal(fields(root)['plan[0][column]'], 'a');
    assert.equal(Object.keys(fields(root)).length, 12);
    await grid.unmount();
}

export const CHECKS = {
    'the app is told its slots, when they change': told,
    'the app holds the slots': held,
    'the app answers with other slots': answered,
    'another layout keeps the slots': layouts,
    'drawn again during a drag': redrawn,
    'two grids on a page': two,
    'removed during a drag, nothing is left': gone,
    'the days and the clock of the locale': locales,
    'names as text, slots in a form': inAForm,
};

/** In a French app: the words of the kit are the provider's, the days and the clock those of `locale`. */
export async function checkFrench(root, play, plain) {
    assert.deepEqual(heads(plain).slice(0, 2), ['Sun', 'Mon'], 'without `locale`, English days, as in the view');
    assert.equal(plain.querySelector('[data-tg-clear]').textContent.trim(), 'Tout effacer');
    assert.deepEqual(heads(root), ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.']);
    assert.equal(root.querySelector('[data-tg-clear]').textContent.trim(), 'Tout effacer');
    assert.equal(root.querySelector('[role=group]').getAttribute('aria-label'), 'Niveau');
    await play({ down: [0, 8] }, { move: [1, 8] });
    assert.equal(status(root), 'Ajouter lun. – mar. · 08:00 – 09:00');
    await play({ up: true }, { down: [0, 8] });
    assert.equal(status(root), 'Effacer lun. · 08:00 – 09:00');
}
/** The provider's look: `components: { 'time-grid': … }`. */
export const LOOK = { components: { 'time-grid': { size: 'lg', rounded: 'none', color: 'success' } } };
export function checkLook(root) {
    assert.equal(root.style.getPropertyValue('--nk-tg-cell'), '1.75rem');
    assert.equal(root.style.getPropertyValue('--nk-tg-level-0'), 'var(--color-success-500, var(--color-success))');
    assert.ok(root.querySelector('.nk-time-grid-frame').classList.contains('rounded-none'));
}
