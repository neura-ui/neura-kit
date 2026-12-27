import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dragEvent, hearBoard, keyEvent, moveButton, place, playKanban, transfer } from './kanban.mjs';

/**
 * What the kanban does that a Blade state can't hold, the same for React and Vue: the app's
 * columns changed under it, the arguments of what the app hears, and the end of it all. `drive`
 * mounts a component with its props (an app holding them), updates them, wraps what is
 * dispatched, and unmounts it.
 */

const fr = JSON.parse(readFileSync(new URL('../../laravel/resources/lang/fr.json', import.meta.url), 'utf8'));
const board = () => [
    { title: 'To do', cards: [{ id: 1, title: 'Plan' }, { id: 2, title: 'Write' }, { id: 3, title: 'Draw' }] },
    { title: 'Doing', cards: [{ id: 4, title: 'Build' }, { id: 5, title: 'Test' }] },
    { title: 'Done', cards: [] },
];
export const titles = (root) => [...root.querySelectorAll('.nk-kanban-col')].map((el) => [...el.querySelectorAll('.nk-kanban-card-title')].map((p) => p.textContent).join());
const heads = (root) => [...root.querySelectorAll('.nk-kanban-title')].map((p) => p.textContent);
const marks = (root) => [...root.querySelectorAll('.is-over, .is-col-over, .is-dragging')].map((el) => el.className);
const status = (root) => root.querySelector('[role=status]').textContent;
const steps = (drive, el, list) => playKanban(el, list, { wrap: drive.wrap, wait: drive.pause });

/** A drag given up ends: nothing stays faded or lit, and the columns still move. */
async function givenUp(drive) {
    const sent = [];
    const kanban = await drive.mount('Kanban', { defaultValue: board(), onChange: (value) => sent.push(value) });
    await steps(drive, kanban.current(), [{ drag: [0, 1], over: [[1]], end: 'cancelled' }]);
    assert.deepEqual(marks(kanban.current()), []);
    await steps(drive, kanban.current(), [{ drag: [0, 'head'], over: [[1]] }]);
    assert.deepEqual(marks(kanban.current()), [], 'a column dropped off the headings');
    assert.deepEqual(sent, []);
    await steps(drive, kanban.current(), [{ drag: [0, 'head'], over: [[1, 'head']] }]);
    assert.deepEqual(heads(kanban.current()), ['Doing', 'To do', 'Done']);
    assert.deepEqual(titles(kanban.current()), ['Build,Test', 'Plan,Write,Draw', '']);
    await kanban.unmount();
}

/** Two boards: a card of one dropped on the other moves nothing, and leaves nothing lit. */
async function twoBoards(drive) {
    const sent = [];
    const props = { defaultValue: board(), onChange: (value) => sent.push(value) };
    const one = await drive.mount('Kanban', props);
    const two = await drive.mount('Kanban', { ...props, defaultValue: board() });
    const data = transfer();
    const from = place(one.current(), [0, 0]);
    await drive.wrap(() => dragEvent(from, 'dragstart', data));
    for (const at of [[1], [1, 0], [1, 'head']]) {
        const target = place(two.current(), at);
        await drive.wrap(() => dragEvent(target, 'dragover', data));
        await drive.wrap(() => dragEvent(target, 'drop', data));
        assert.deepEqual(marks(two.current()), [], `dropped at ${at}`);
    }
    await drive.wrap(() => dragEvent(from, 'dragend', data));
    assert.deepEqual(marks(one.current()), []);
    assert.deepEqual(sent, []);
    // The same id in both: each board moves its own.
    await steps(drive, two.current(), [{ move: [0, 0], way: 'on' }]);
    assert.deepEqual(titles(one.current()), ['Plan,Write,Draw', 'Build,Test', '']);
    assert.deepEqual(titles(two.current()), ['Write,Draw', 'Build,Test,Plan', '']);
    await one.unmount();
    await two.unmount();
}

/** The focus follows a card moved by its buttons: the same button, or the only one left. */
async function focusFollows(drive, window) {
    const kanban = await drive.mount('Kanban', { defaultValue: board() });
    const active = () => window.document.activeElement;
    await steps(drive, kanban.current(), [{ move: [0, 0], way: 'on' }]);
    assert.equal(active(), moveButton(kanban.current(), [1, 2], 'on'), 'the same button');
    assert.equal(active().getAttribute('aria-label'), 'Move to Done');
    await drive.wrap(() => active().click());
    await drive.pause(30);
    assert.equal(active(), moveButton(kanban.current(), [2, 0], 'back'), 'the only one left, in the last column');
    assert.equal(active().getAttribute('aria-label'), 'Move to Doing');
    assert.equal(status(kanban.current()), 'Plan moved to Done, 1 of 1');
    // A button pressed without the focus (Safari) takes none.
    active().blur();
    await drive.wrap(() => moveButton(kanban.current(), [2, 0], 'back').click());
    await drive.pause(30);
    assert.ok(!kanban.current().contains(active()));
    await kanban.unmount();
}

/** Alt and the arrows: the card moves with the focus on it, never past an edge, and what is typed in it is its own. */
async function movedWithKeys(drive, window) {
    const moves = [];
    const props = { defaultValue: board(), onCardMove: ({ columns, card, ...detail }) => moves.push([card.id, ...Object.values(detail)]) };
    const kanban = await drive.mount('Kanban', props);
    const active = () => window.document.activeElement;
    const press = async (key, how) => {
        let event;
        await drive.wrap(() => (event = keyEvent(active(), key, how)));
        await drive.pause(30);
        return event.defaultPrevented;
    };
    place(kanban.current(), [0, 2]).focus();
    for (const [key, at] of [['ArrowUp', [0, 1]], ['ArrowRight', [1, 1]], ['ArrowRight', [2, 0]], ['ArrowLeft', [1, 0]]]) {
        assert.equal(await press(key), true);
        assert.equal(active(), place(kanban.current(), at), `${key}: the focus on the card, in its new place`);
    }
    // From, to, the place it left, the one it has: the last column was empty.
    assert.deepEqual(moves, [[3, 0, 0, 2, 1], [3, 0, 1, 1, 1], [3, 1, 2, 1, 0], [3, 2, 1, 0, 0]]);
    assert.equal(status(kanban.current()), 'Draw moved to Doing, 1 of 3');
    // At the top: nothing moves, and the browser does not go back a page either.
    assert.equal(await press('ArrowUp'), true);
    assert.equal(await press('ArrowDown', {}), false, 'without Alt, the page scrolls');
    assert.equal(await press('ArrowDown', { altKey: true, shiftKey: true }), false);
    assert.equal(await press('Home'), false);
    assert.equal(moves.length, 4);
    // From one of its buttons, the card takes the focus with it.
    moveButton(kanban.current(), [1, 0], 'on').focus();
    await press('ArrowDown');
    assert.equal(active(), place(kanban.current(), [1, 1]));
    assert.equal(moves.length, 5);
    await kanban.update({ ...props, draggable: false });
    moveButton(kanban.current(), [1, 0], 'on').focus();
    assert.equal(await press('ArrowDown'), false, 'cards that stay');
    assert.equal(moves.length, 5);
    await kanban.unmount();
}

/** The line under a held card: one at most, where it would land, gone with the drag. */
async function dropLine(drive) {
    const kanban = await drive.mount('Kanban', { value: board(), onChange: () => {} });
    const line = () => [...kanban.current().querySelectorAll('.is-before, .is-after')].map((el) => [el.querySelector('.nk-kanban-card-title').textContent, el.className.match(/is-(before|after)/)[1]].join());
    const data = transfer();
    const over = (at) => drive.wrap(() => dragEvent(place(kanban.current(), at), 'dragover', data, null, at[2]));
    const from = place(kanban.current(), [0, 1]);
    await drive.wrap(() => dragEvent(from, 'dragstart', data));
    for (const [at, seen] of [[[1, 0], ['Build,before']], [[1, 0, 'after'], ['Test,before']], [[1], ['Test,after']], [[2], []], [[0, 0], ['Plan,before']], [[0, 0, 'after'], []], [[0, 1], []], [[0, 2], []], [[0], ['Draw,after']]]) {
        await over(at);
        assert.deepEqual(line(), seen, `held over ${at}`);
    }
    await drive.wrap(() => dragEvent(from, 'dragend', data));
    assert.deepEqual(line(), []);
    // Nor for a file, which has no place on the board.
    await over([1, 0]);
    assert.deepEqual(line(), []);
    await kanban.unmount();
}

/** What the app hears of a click: the card it gave, where it is; Enter too, and no button's. */
async function cardClicked(drive, window) {
    const heard = [];
    const columns = board();
    const kanban = await drive.mount('Kanban', { defaultValue: columns, onCardClick: (...args) => heard.push(args) });
    await steps(drive, kanban.current(), [{ click: [1, 1] }]);
    assert.equal(heard[0][0], columns[1].cards[1], "the app's own object");
    assert.deepEqual(heard[0].slice(1), [1, 1]);
    const card = place(kanban.current(), [0, 2]);
    assert.equal(card.getAttribute('tabindex'), '0');
    const press = (el, key) => drive.wrap(() => el.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })));
    await press(card, 'Enter');
    assert.deepEqual(heard[1], [columns[0].cards[2], 0, 2]);
    await press(card, 'a');
    await press(card.querySelector('button'), 'Enter');
    assert.equal(heard.length, 2, "a button's Enter is the button's");
    await steps(drive, kanban.current(), [{ move: [0, 2], way: 'on' }]);
    assert.equal(heard.length, 2, "nor is a button's click the card's");
    await kanban.update({ defaultValue: columns });
    assert.equal(place(kanban.current(), [0, 0]).getAttribute('tabindex'), '0', 'reached, to be moved with Alt and the arrows');
    await kanban.update({ defaultValue: columns, draggable: false });
    assert.equal(place(kanban.current(), [0, 0]).getAttribute('tabindex'), null, 'no one hears, and it stays: not reached');
    await kanban.unmount();
}

/** What the app hears of a move: the event from where it was dropped, then the prop, then the columns; the app's own arrays untouched. */
async function movesHeard(drive, window) {
    const order = [];
    const events = hearBoard(window);
    const columns = board();
    const before = JSON.stringify(columns);
    const kanban = await drive.mount('Kanban', {
        defaultValue: columns,
        onCardMove: (detail) => order.push(['card', detail]),
        onColumnMove: (detail) => order.push(['column', detail]),
        onChange: (value) => order.push(['change', value]),
    });
    await steps(drive, kanban.current(), [{ drag: [0, 0], over: [[1, 0, 'after']] }]);
    assert.deepEqual(order.map(([name]) => name), ['card', 'change']);
    const { columns: now, ...detail } = order[0][1];
    assert.equal(detail.card, columns[0].cards[0], "the app's own card");
    assert.deepEqual(detail, { card: columns[0].cards[0], fromColumn: 0, toColumn: 1, fromIndex: 0, toIndex: 1 });
    assert.deepEqual(now, order[1][1]);
    assert.deepEqual(now[1].cards.map((card) => card.id), [4, 1, 5]);
    await steps(drive, kanban.current(), [{ drag: [2, 'head'], over: [[0, 'head']] }]);
    assert.deepEqual(order.slice(2).map(([name]) => name), ['column', 'change']);
    assert.equal(order[2][1].column.title, 'Done');
    assert.deepEqual([order[2][1].fromIndex, order[2][1].toIndex], [2, 0]);
    assert.deepEqual(events.slice(-2).map(([name, , from]) => [name, from]), [['kanban:card-moved', 'nk-kanban-col'], ['kanban:column-moved', 'nk-kanban-head']]);
    assert.equal(JSON.stringify(columns), before);
    await kanban.unmount();
}

/** The app's columns: the same ones again undo no move, the old ones after others do (a server that refuses), new ones are drawn. */
async function appColumns(drive) {
    const props = { value: board(), onChange: () => {} };
    const kanban = await drive.mount('Kanban', props);
    await steps(drive, kanban.current(), [{ move: [0, 0], way: 'on' }]);
    await kanban.update({ ...props, value: board(), showCount: false });
    assert.deepEqual(titles(kanban.current()), ['Write,Draw', 'Build,Test,Plan', ''], 'an app that does not answer keeps the move');
    // An app that takes the move, then takes it back.
    const moved = board();
    moved[1].cards.push(moved[0].cards.shift());
    const card = place(kanban.current(), [1, 2]);
    await kanban.update({ ...props, value: moved });
    assert.equal(place(kanban.current(), [1, 2]), card, 'taken: nothing drawn anew');
    await kanban.update({ ...props, value: board() });
    assert.deepEqual(titles(kanban.current()), ['Plan,Write,Draw', 'Build,Test', ''], 'refused: back where it was');
    await kanban.update({ ...props, value: [] });
    assert.equal(kanban.current().querySelector('.nk-kanban-board-empty').textContent, 'No cards yet.');
    await kanban.update({ ...props, value: [{ title: 'New', cards: [{ title: 'One' }] }] });
    assert.deepEqual(titles(kanban.current()), ['One'], 'a board that was empty, filled');
    await kanban.unmount();
}

/** The app changes its columns in the middle of a drag: the card is followed; gone, the drag is over. */
async function changedInDrag(drive, window) {
    const moves = [];
    const props = { onCardMove: ({ columns, ...detail }) => moves.push(detail), onColumnMove: ({ columns, ...detail }) => moves.push(detail) };
    const kanban = await drive.mount('Kanban', { ...props, value: board() });
    const data = transfer();
    const drop = async (at) => {
        await drive.wrap(() => dragEvent(place(kanban.current(), at), 'dragover', data));
        await drive.wrap(() => dragEvent(place(kanban.current(), at), 'drop', data));
        await drive.pause(30);
    };
    // Another card put before it: the one dragged is still the one moved.
    await drive.wrap(() => dragEvent(place(kanban.current(), [0, 1]), 'dragstart', data));
    const longer = board();
    longer[0].cards.unshift({ id: 9, title: 'First' });
    await kanban.update({ ...props, value: longer });
    assert.ok(place(kanban.current(), [0, 2]).classList.contains('is-dragging'), 'followed');
    await drop([2]);
    assert.deepEqual(moves.splice(0), [{ card: { id: 2, title: 'Write' }, fromColumn: 0, toColumn: 2, fromIndex: 2, toIndex: 0 }]);
    // Taken away: nothing is moved in its place.
    await drive.wrap(() => dragEvent(place(kanban.current(), [1, 0]), 'dragstart', data));
    const shorter = board();
    shorter[1].cards.shift();
    await kanban.update({ ...props, value: shorter });
    assert.deepEqual(marks(kanban.current()), []);
    await drop([2]);
    assert.deepEqual(moves, []);
    assert.deepEqual(titles(kanban.current()), ['Plan,Write,Draw', 'Test', '']);
    // Put in another column, so drawn anew: its `dragend` may never come; the first pointer event ends the drag.
    await drive.wrap(() => dragEvent(place(kanban.current(), [0, 0]), 'dragstart', data));
    const elsewhere = board();
    elsewhere[2].cards.push(elsewhere[0].cards.shift());
    await kanban.update({ ...props, value: elsewhere });
    assert.ok(place(kanban.current(), [2, 0]).classList.contains('is-dragging'));
    await drive.wrap(() => window.document.body.dispatchEvent(new window.Event('pointermove', { bubbles: true })));
    assert.deepEqual(marks(kanban.current()), []);
    // A column, among others.
    await drive.wrap(() => dragEvent(place(kanban.current(), [1, 'head']), 'dragstart', data));
    await kanban.update({ ...props, value: [{ title: 'Before', cards: [] }, ...board()] });
    assert.deepEqual(marks(kanban.current()).length, 1);
    assert.ok(kanban.current().querySelectorAll('.nk-kanban-col')[2].classList.contains('is-dragging'));
    await drop([0, 'head']);
    assert.deepEqual(heads(kanban.current()), ['Doing', 'Before', 'To do', 'Done']);
    await kanban.unmount();
}

/** Cards without an id, two alike among them, and two cards with one id. */
async function withoutIds(drive) {
    const kanban = await drive.mount('Kanban', { value: [{ title: 'A', cards: [{ title: 'Same' }, { title: 'Same' }, { title: 'Last' }] }, { title: 'B', cards: [{ id: 7, title: 'x' }, { id: 7, title: 'y' }] }], onChange: () => {} });
    const ids = [...kanban.current().querySelectorAll('[data-kb-card]')].map((el) => el.getAttribute('data-kb-card'));
    assert.equal(new Set(ids.slice(0, 3)).size, 3);
    assert.deepEqual(ids.slice(3), ['id:7', 'id:7']);
    const last = place(kanban.current(), [0, 2]);
    await steps(drive, kanban.current(), [{ drag: [0, 2], over: [[0, 0, 'after']] }]);
    assert.deepEqual(titles(kanban.current()), ['Same,Last,Same', 'x,y']);
    assert.equal(place(kanban.current(), [0, 1]), last, 'the same element, moved');
    await kanban.unmount();
}

/** Text is text: a title, a chip, a name that hold HTML; `$&` and `{column}` in a title; an initial on two UTF-16 units. */
async function textIsText(drive) {
    const columns = [
        { title: '<i>A</i>', description: '<u>d</u>', cards: [{ id: 1, title: '<img src=x onerror=alert(1)> $& {column}', subtitle: '<b>s</b>', description: '<b>d</b>', badge: '<b>', meta: '<b>m</b>', footer: '<b>f</b>', assignee: '𝒜da 𝒵oe' }] },
        { title: '{title}', cards: [] },
    ];
    const kanban = await drive.mount('Kanban', { defaultValue: columns });
    const card = place(kanban.current(), [0, 0]);
    assert.equal(card.querySelectorAll('img, b, i, u').length, 0);
    assert.equal(card.querySelector('.nk-kanban-card-title').textContent, columns[0].cards[0].title);
    assert.equal(card.querySelector('.nk-kanban-avatar').textContent, '𝒜𝒵');
    await steps(drive, kanban.current(), [{ move: [0, 0], way: 'on' }]);
    assert.equal(status(kanban.current()), '<img src=x onerror=alert(1)> $& {column} moved to {title}, 1 of 1');
    assert.equal(kanban.current().querySelector('[role=status]').children.length, 0);
    const data = transfer();
    await drive.wrap(() => dragEvent(place(kanban.current(), [1, 0]), 'dragstart', data));
    assert.deepEqual(data.data, { 'text/plain': columns[0].cards[0].title });
    assert.equal(data.effectAllowed, 'move');
    await kanban.unmount();
}

/** A column's button: heard with its column, its attributes written, no code in text among them. */
async function columnAction(drive, window) {
    const heard = [];
    window.ran = 0;
    const attributes = { onclick: 'window.ran++', 'wire:click': 'add', 'x-on:click': 'window.ran++', '@click': 'window.ran++', 'data-column': 'a', title: 'New', disabled: false, 'aria-expanded': false, class: 'w-full' };
    const column = (extra = {}) => [{ title: 'A', cards: [], action: { label: 'Add', icon: true, attributes: { ...attributes, ...extra } } }];
    const props = { onColumnAction: (...args) => heard.push(args) };
    const kanban = await drive.mount('Kanban', { ...props, value: column() });
    const button = () => kanban.current().querySelector('.nk-kanban-add');
    await steps(drive, kanban.current(), [{ action: 0 }]);
    assert.equal(window.ran, 0, 'text is not run');
    assert.equal(heard.length, 1);
    assert.equal(heard[0][0].title, 'A');
    assert.equal(heard[0][1], 0);
    assert.deepEqual([...button().attributes].map(({ name, value }) => [name, value]).sort(), [['aria-expanded', 'false'], ['class', 'nk-kanban-add w-full'], ['data-column', 'a'], ['title', 'New'], ['type', 'button']]);
    await kanban.update({ ...props, value: column({ 'data-column': 'b', title: null }) });
    assert.equal(button().getAttribute('data-column'), 'b');
    assert.equal(button().hasAttribute('title'), false, 'taken off with what the app no longer gives');
    // "Add a card", as an app does it: the new card in the columns.
    await kanban.update({ ...props, value: [{ ...column()[0], cards: [{ id: 'new', title: 'Added' }] }] });
    assert.deepEqual(titles(kanban.current()), ['Added']);
    // It goes with its column.
    const two = [{ title: 'A', action: { label: 'Add', attributes: { 'data-column': 'a' } } }, { title: 'B', action: { label: 'Add', attributes: { 'data-column': 'b', title: 'To B' } } }];
    await kanban.update({ ...props, value: two });
    await steps(drive, kanban.current(), [{ drag: [1, 'head'], over: [[0, 'head']] }, { action: 0 }]);
    assert.deepEqual([...kanban.current().querySelectorAll('.nk-kanban-add')].map((el) => [el.getAttribute('data-column'), el.getAttribute('title')]), [['b', 'To B'], ['a', null]]);
    assert.deepEqual([heard.at(-1)[0].title, heard.at(-1)[1]], ['B', 0]);
    await kanban.unmount();
}

/** In French, by the provider. */
async function french(drive) {
    const kanban = await drive.mount('Kanban', { defaultValue: [...board()] }, { locale: 'fr', messages: fr });
    assert.equal(kanban.current().querySelector('.nk-kanban-empty').textContent, 'Aucune carte pour le moment.');
    assert.equal(moveButton(kanban.current(), [0, 0], 'on').getAttribute('aria-label'), 'Déplacer vers Doing');
    await steps(drive, kanban.current(), [{ move: [0, 0], way: 'on' }]);
    assert.equal(status(kanban.current()), 'Plan déplacée vers Doing, 3 sur 3');
    await kanban.unmount();
}

/** With reduced motion, a move and no slide. */
async function reduced(drive, window, slides) {
    const matchMedia = window.matchMedia;
    window.matchMedia = (query) => ({ matches: /prefers-reduced-motion: reduce/.test(query), media: query, addEventListener() {}, removeEventListener() {} });
    try {
        slides.length = 0;
        const kanban = await drive.mount('Kanban', { defaultValue: board() });
        await steps(drive, kanban.current(), [{ move: [0, 0], way: 'on' }]);
        assert.deepEqual(titles(kanban.current()), ['Write,Draw', 'Build,Test,Plan', '']);
        assert.deepEqual(slides, []);
        await kanban.unmount();
    } finally {
        window.matchMedia = matchMedia;
    }
}

/** Frames held, none run by itself: `run()` plays the ones not cancelled since. */
function heldFrames(window) {
    const own = [window.requestAnimationFrame, window.cancelAnimationFrame];
    const queue = new Map();
    let id = 0;
    const set = (ask, cancel) => {
        for (const page of [window, globalThis]) Object.assign(page, { requestAnimationFrame: ask, cancelAnimationFrame: cancel });
    };
    set((fn) => (queue.set(++id, fn), id), (held) => queue.delete(held));

    return {
        queue,
        run() {
            const now = [...queue.values()];
            queue.clear();
            now.forEach((fn) => fn(performance.now()));
        },
        restore: () => set(...own),
    };
}

/** Taken away in the middle of a drag, a slide pending: what it listened to goes with it, and nothing runs after. */
async function unmounted(drive, window, slides) {
    const listening = new Set();
    const { addEventListener, removeEventListener } = window;
    const kanban = await drive.mount('Kanban', { value: board(), onChange: () => {} });
    let frames = null;
    window.addEventListener = function (type, fn, options) {
        listening.add(fn);
        return addEventListener.call(window, type, fn, options);
    };
    window.removeEventListener = function (type, fn, options) {
        listening.delete(fn);
        return removeEventListener.call(window, type, fn, options);
    };
    try {
        await drive.wrap(() => dragEvent(place(kanban.current(), [0, 0]), 'dragstart', transfer()));
        const elsewhere = board();
        elsewhere[2].cards.push(elsewhere[0].cards.shift());
        await kanban.update({ value: elsewhere, onChange: () => {} });
        assert.equal(listening.size, 1, 'the end of a drag awaited on the page');
        slides.length = 0;
        frames = heldFrames(window);
        await drive.wrap(() => moveButton(kanban.current(), [1, 0], 'on').click());
        assert.equal(listening.size, 0, 'over with the move');
        assert.ok(frames.queue.size > 0, 'a slide pending');
        await drive.wrap(() => dragEvent(place(kanban.current(), [0, 0]), 'dragstart', transfer()));
        await kanban.unmount();
        assert.equal(frames.queue.size, 0, 'its frame is given back');
        frames.run();
        await drive.pause(80);
        assert.equal(listening.size, 0);
        assert.deepEqual(slides, [], 'no slide of what is gone');
    } finally {
        frames?.restore();
        Object.assign(window, { addEventListener, removeEventListener });
    }
}

/** A null among the cards is no card: the others are drawn, counted and moved. */
async function nullCard(drive) {
    const sent = [];
    const columns = [{ title: 'To do', cards: [null, { id: 1, title: 'Plan' }, undefined, { id: 2, title: 'Write' }] }, { title: 'Doing', cards: [null] }];
    const kanban = await drive.mount('Kanban', { defaultValue: columns, onChange: (value) => sent.push(value) });
    assert.deepEqual(titles(kanban.current()), ['Plan,Write', '']);
    await drive.wrap(() => moveButton(kanban.current(), [0, 1], 'on').click());
    assert.deepEqual(titles(kanban.current()), ['Plan', 'Write']);
    assert.deepEqual(sent.at(-1).map(({ cards }) => cards.map(({ id }) => id)), [[1], [2]]);
    await kanban.unmount();
}

export const CHECKS = {
    'a drag given up ends': givenUp,
    'two boards in one page': twoBoards,
    'the focus follows a card moved by its buttons': focusFollows,
    'a card moved with Alt and the arrows': movedWithKeys,
    'the line where a card would land': dropLine,
    'a card clicked, or opened with Enter': cardClicked,
    'what the app hears of a move': movesHeard,
    "the app's columns": appColumns,
    'the columns changed in the middle of a drag': changedInDrag,
    'cards without an id': withoutIds,
    'a card that is nothing': nullCard,
    'text is text': textIsText,
    "a column's button": columnAction,
    'in French': french,
    'reduced motion': reduced,
    'taken away, all goes with it': unmounted,
};
