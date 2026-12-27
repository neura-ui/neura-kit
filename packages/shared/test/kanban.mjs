import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bladeRoot, compare } from './markup.mjs';

/**
 * The kanban's states: tests/fixtures/kanban-states.json, from
 * tests/js/parity/kanban-states.test.ts (its cases in tests/fixtures/markup.json, run by
 * Alpine), played and checked here by packages/{react,vue}/test/kanban.test.mjs.
 */

export const kanbanStates = () => JSON.parse(readFileSync(new URL('../../../tests/fixtures/kanban-states.json', import.meta.url), 'utf8'));

/** Before anything runs, the columns are Alpine's (x-for): left to the live states. */
export const KANBAN_OPTIONS = { xFor: '.nk-kanban-col' };

/* ------------------------------------------------------------------- a page */

/**
 * A board laid out (happy-dom lays nothing out): each card at its column's and its own place,
 * and what is animated written down, card by card.
 */
export function stubBoard(window) {
    const slides = [];
    const element = window.Element.prototype;
    const rect = element.getBoundingClientRect;
    element.getBoundingClientRect = function () {
        if (!this.matches?.('[data-kb-card]') || !this.isConnected) return rect.call(this);
        const column = [...this.closest('.nk-kanban-board').querySelectorAll(':scope > .nk-kanban-col')].indexOf(this.closest('.nk-kanban-col'));
        const index = [...this.parentElement.querySelectorAll(':scope > [data-kb-card]')].indexOf(this);
        const [left, top] = [20 + column * 300, 100 + index * 90];
        return { left, top, width: 260, height: 80, right: left + 260, bottom: top + 80, x: left, y: top };
    };
    element.getAnimations = () => [];
    element.animate = function (keyframes, options) {
        slides.push([this.getAttribute('data-kb-card'), keyframes, options]);
        return { cancel() {}, finished: Promise.resolve() };
    };
    return slides;
}

const column = (root, index) => root.querySelectorAll('.nk-kanban-col')[index];
/** A place on the board: `[column, card]` (its upper half; `[column, card, 'after']`, the lower), `[column, 'head']`, or `[column]`, below its cards. */
export function place(root, [at, part]) {
    if (part === undefined) return column(root, at).querySelector('.nk-kanban-cards');
    if (part === 'head') return column(root, at).querySelector('.nk-kanban-head');
    return column(root, at).querySelectorAll('[data-kb-card]')[part];
}
export const moveButton = (root, [at, card], way) => {
    const buttons = place(root, [at, card]).querySelectorAll('.nk-kanban-move');
    return way === 'back' ? buttons[0] : buttons[buttons.length - 1];
};

/** What a drag carries. */
export function transfer(files = []) {
    const data = {};
    return { data, files, effectAllowed: 'uninitialized', dropEffect: 'none', setData: (type, value) => (data[type] = value), getData: (type) => String(data[type] ?? '') };
}

/** How far down the page the pointer is there. */
function height(target, half) {
    if (target.closest('.nk-kanban-head')) return 0;
    if (!target.matches('[data-kb-card]')) return 9999;
    const rect = target.getBoundingClientRect();

    return rect.top + rect.height * (half === 'after' ? 0.75 : 0.25);
}

/** A drag event as a browser sends it. */
export function dragEvent(target, type, dataTransfer, relatedTarget = null, half = 'before') {
    const event = new window.Event(type, { bubbles: true, cancelable: type !== 'dragend' && type !== 'dragleave', composed: true });
    for (const [name, value] of Object.entries({ dataTransfer, relatedTarget, clientX: 0, clientY: height(target, half) })) Object.defineProperty(event, name, { value, configurable: true });
    target.dispatchEvent(event);
    return event;
}

/** A key pressed with Alt, or with what `how` says. */
export function keyEvent(target, key, how = { altKey: true }) {
    const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...how });
    target.dispatchEvent(event);
    return event;
}

/**
 * Steps played as a browser plays them. `drag` (a place), over each of `over`, then dropped on
 * the last one, or, with `end`: 'held' (still going on), 'cancelled' (Escape: `dragleave`,
 * then `dragend`); `move`: a card's button, focused and clicked; `press`: a card, `key` with
 * Alt; `click`: a card; `action`: a column's button; `wait`.
 */
export async function playKanban(root, steps, { wrap = async (fn) => fn(), wait }) {
    for (const step of steps) {
        if (step.wait) {
            await wait(step.wait);
        } else if (step.drag) {
            const data = transfer();
            const from = place(root, step.drag);
            await wrap(() => dragEvent(from, 'dragstart', data));
            let last = null;
            for (const at of step.over ?? []) {
                const next = place(root, at);
                await wrap(() => dragEvent(next, 'dragenter', data, last));
                if (last) await wrap(() => dragEvent(last, 'dragleave', data, next));
                await wrap(() => dragEvent(next, 'dragover', data, null, at[2]));
                last = next;
            }
            const half = step.over?.at(-1)[2];
            if (step.end === 'held') continue;
            if (last) await wrap(() => dragEvent(last, step.end === 'cancelled' ? 'dragleave' : 'drop', data, null, half));
            await wrap(() => dragEvent(from, 'dragend', data));
        } else if (step.move) {
            const button = moveButton(root, step.move, step.way);
            await wrap(() => {
                button.focus();
                button.click();
            });
        } else if (step.press) {
            await wrap(() => keyEvent(place(root, step.press), step.key));
        } else if (step.click) {
            await wrap(() => place(root, step.click).click());
        } else if (step.action !== undefined) {
            await wrap(() => column(root, step.action).querySelector('.nk-kanban-add').click());
        }
        await wait(step.settle ?? 60);
    }
}

/* ----------------------------------------------------------------- the states */

const THREE = 'kanban: three columns';
const RICH = 'kanban: everything a card holds';
const CLICKED = 'kanban: its cards clicked';

/**
 * [name, case, steps, extra]: `model`, the app's value (x-model or wire:model); `slid`, the
 * cards that slide when a button moves one, step by step.
 */
const MODEL = [
    { title: 'Now', cards: [{ id: 'n1', title: 'One' }, { id: 'n2', title: 'Two' }] },
    { title: 'Later', cards: [{ title: 'Three' }] },
];
export const KANBANS = [
    ['no column', 'kanban: no column', []],
    ['no column, its words, its attributes', 'kanban: no column, its words, its attributes', []],
    ['at rest', THREE, []],
    ['one column', 'kanban: one column', []],
    ['everything a card holds', RICH, []],
    ['colorful', 'kanban: colorful', []],
    ['compact, all stays', 'kanban: compact, cards and columns that stay', []],
    ['flat, columns that stay', 'kanban: flat, columns that stay', []],
    ['outlined, cards that stay', 'kanban: outlined, cards that stay', []],
    ['columns that scroll', 'kanban: columns that scroll', []],
    ['clicked cards', CLICKED, []],
    ['clicked cards that stay', 'kanban: its cards clicked, that stay', []],
    ['a card held', THREE, [{ drag: [0, 1], end: 'held' }]],
    ['a card held over another column', THREE, [{ drag: [0, 1], over: [[0], [1]], end: 'held' }]],
    ['a card held over a heading', THREE, [{ drag: [0, 1], over: [[1, 'head']], end: 'held' }]],
    ['a card held over the first of another column', THREE, [{ drag: [0, 1], over: [[1, 0]], end: 'held' }]],
    ['a card held over the lower half of a card', THREE, [{ drag: [0, 1], over: [[1, 0, 'after']], end: 'held' }]],
    ['a card held up its column', THREE, [{ drag: [0, 2], over: [[0, 0, 'after']], end: 'held' }]],
    ['a card held down its column', THREE, [{ drag: [0, 0], over: [[0, 2]], end: 'held' }]],
    ['a card held at the end of its column', THREE, [{ drag: [0, 0], over: [[0]], end: 'held' }]],
    ['a card held over its own place: no line', THREE, [{ drag: [0, 1], over: [[0, 0, 'after']], end: 'held' }]],
    ['a card held over a card, then off the board', THREE, [{ drag: [0, 1], over: [[1, 0], [2]], end: 'held' }]],
    ['a card between two others', THREE, [{ drag: [0, 0], over: [[1], [1, 0, 'after']] }]],
    ['a card first in another column', THREE, [{ drag: [0, 1], over: [[1, 0]] }]],
    ['a card on the last of another column', THREE, [{ drag: [0, 1], over: [[1, 1, 'after']] }]],
    ['a card at the end of another column', THREE, [{ drag: [0, 2], over: [[1]] }]],
    ['a card on a heading: first', THREE, [{ drag: [0, 2], over: [[1, 'head']] }]],
    ['a card in an empty column', THREE, [{ drag: [1, 0], over: [[2]] }]],
    ['a card on itself', THREE, [{ drag: [0, 1], over: [[0, 1]] }]],
    ['a card in its own column, off the cards: at the end', THREE, [{ drag: [0, 0], over: [[0]] }]],
    ['a card down its column', THREE, [{ drag: [0, 0], over: [[0, 2, 'after']] }]],
    ['a card one down', THREE, [{ drag: [0, 0], over: [[0, 1, 'after']] }]],
    ['a card up its column: after the first', THREE, [{ drag: [0, 2], over: [[0, 0, 'after']] }]],
    ['a card up its column: first', THREE, [{ drag: [0, 2], over: [[0, 0]] }]],
    ['a card under the one before it: nothing moves', THREE, [{ drag: [0, 1], over: [[0, 0, 'after']] }]],
    ['a card over the one after it: nothing moves', THREE, [{ drag: [0, 1], over: [[0, 2]] }]],
    ['cards one after another', THREE, [{ drag: [0, 0], over: [[1, 1, 'after']] }, { drag: [1, 2], over: [[2]] }, { drag: [1, 0], over: [[2, 0, 'after']] }]],
    ['a card without an id', RICH, [{ drag: [2, 0], over: [[0, 0, 'after']] }]],
    ['a card in a column whose cards are null', RICH, [{ drag: [0, 1], over: [[1]] }]],
    ['a card in a column with no title', RICH, [{ drag: [0, 0], over: [[2]] }]],
    ['a column held', THREE, [{ drag: [0, 'head'], end: 'held' }]],
    ['a column held over a heading', THREE, [{ drag: [0, 'head'], over: [[1, 'head']], end: 'held' }]],
    ['a column held over cards', THREE, [{ drag: [0, 'head'], over: [[1, 'head'], [1]], end: 'held' }]],
    ['a column to the right', THREE, [{ drag: [0, 'head'], over: [[2, 'head']] }]],
    ['a column to the left', THREE, [{ drag: [2, 'head'], over: [[0, 'head']] }]],
    ['a column on itself', THREE, [{ drag: [1, 'head'], over: [[1, 'head']] }]],
    ['a column, then a card', THREE, [{ drag: [0, 'head'], over: [[1, 'head']] }, { drag: [1, 0], over: [[0]] }]],
    ['a card given up', THREE, [{ drag: [0, 1], over: [[1]], end: 'cancelled' }]],
    ['a card given up, then a column moved', THREE, [{ drag: [0, 1], over: [[1]], end: 'cancelled' }, { drag: [0, 'head'], over: [[1, 'head']] }]],
    ['a column given up, then a card moved', THREE, [{ drag: [0, 'head'], over: [[1, 'head']], end: 'cancelled' }, { drag: [0, 1], over: [[1]] }]],
    ['a column on cards: nothing moves', THREE, [{ drag: [0, 'head'], over: [[1]] }]],
    ['the button on', THREE, [{ move: [0, 1], way: 'on' }], { slid: ['id:3', 'id:2'] }],
    ['the button back', THREE, [{ move: [1, 0], way: 'back' }], { slid: ['id:4', 'id:5'] }],
    ['the buttons, to the last column', THREE, [{ move: [0, 0], way: 'on' }, { move: [1, 2], way: 'on' }], { slid: ['id:2', 'id:3', 'id:1', 'id:1'] }],
    ['the button, all that stays', 'kanban: compact, cards and columns that stay', [{ move: [0, 0], way: 'on' }], { slid: ['id:2', 'id:3', 'id:1'] }],
    ['Alt and the arrows, up and down', THREE, [{ press: [0, 0], key: 'ArrowDown' }, { press: [0, 1], key: 'ArrowDown' }, { press: [0, 2], key: 'ArrowUp' }]],
    ['Alt and the arrows, from column to column', THREE, [{ press: [0, 2], key: 'ArrowRight' }, { press: [1, 2], key: 'ArrowRight' }, { press: [2, 0], key: 'ArrowLeft' }]],
    ['Alt and the arrows, at the edges: nothing moves', THREE, [{ press: [0, 0], key: 'ArrowUp' }, { press: [0, 0], key: 'ArrowLeft' }, { press: [0, 2], key: 'ArrowDown' }]],
    ['Alt and the arrows, cards that stay', 'kanban: outlined, cards that stay', [{ press: [0, 0], key: 'ArrowDown' }]],
    ['cards that stay are not dragged', 'kanban: outlined, cards that stay', [{ drag: [0, 0], over: [[1]] }]],
    ['columns that stay are not dragged', 'kanban: flat, columns that stay', [{ drag: [0, 'head'], over: [[1, 'head']], end: 'cancelled' }]],
    ['cards that stay, a column moved', 'kanban: outlined, cards that stay', [{ drag: [0, 'head'], over: [[1, 'head']] }]],
    ['a card clicked', CLICKED, [{ click: [0, 1] }]],
    ['a card clicked, no one hears', THREE, [{ click: [0, 1] }]],
    ['a card moved, then clicked', CLICKED, [{ drag: [0, 1], over: [[2]] }, { click: [2, 0] }]],
    ['the buttons do not click the card', CLICKED, [{ move: [0, 1], way: 'on' }], { slid: ['id:3', 'id:2'] }],
    ['x-model: at rest', 'kanban: x-model', [], { model: MODEL }],
    ['x-model: a card moved', 'kanban: x-model', [{ drag: [0, 0], over: [[1]] }], { model: MODEL }],
    ['x-model: a column moved', 'kanban: x-model', [{ drag: [0, 'head'], over: [[1, 'head']] }], { model: MODEL }],
    ['wire: at rest', 'kanban: wire:model', [], { model: MODEL }],
    ['wire: a card moved twice', 'kanban: wire:model', [{ move: [0, 0], way: 'on' }, { move: [1, 1], way: 'back' }], { model: MODEL, slid: ['id:n2', 'id:n1', 'id:n1'] }],
    ['wire: at rest, no columns given', 'kanban: wire:model, no columns', [], { model: MODEL }],
    ['wire: a card moved, no columns given', 'kanban: wire:model, no columns', [{ drag: [0, 0], over: [[1]] }], { model: MODEL }],
    ['wire: a card clicked', 'kanban: wire:model', [{ click: [1, 0] }], { model: MODEL }],
].map(([name, kase, steps, extra = {}]) => ({ name: `kanban: ${name}`, case: kase, steps, ...extra }));

/** The string cases, whose board an app holds: the columns they start with, and their props. */
export const KANBAN_MODELLED = { 'kanban: x-model': {}, 'kanban: wire:model': { onCardClick: true }, 'kanban: wire:model, no columns': {} };

/**
 * One state against Blade's: the markup in live mode, the events the board sent, what the app
 * was sent, the cards clicked and the slides.
 */
export function checkKanbanState(state, mine, caught) {
    compare(bladeRoot(state.html), mine, { live: true, svg: 'exact', bladeOnly: { root: ['value'] } });
    assert.deepEqual(caught.events, state.events, 'the events the board sent');
    assert.deepEqual(caught.clicks, state.clicks, 'the cards clicked');
    if (state.slid) assert.deepEqual(caught.slides.map(([card]) => card), state.slid, 'the cards that slid');
    assert.deepEqual(caught.slides, state.slides, 'the slides');
    if ('model' in state) assert.deepEqual(caught.sets, state.sets, 'what the app was sent');
}

/** Listens to the board's events, on the page: each with its detail and the element it left from. */
export function hearBoard(window) {
    const events = [];
    const listen = (event) => events.push([event.type, JSON.parse(JSON.stringify(event.detail)), event.target.classList[0]]);
    for (const name of ['kanban:card-moved', 'kanban:column-moved']) window.addEventListener(name, listen);
    return events;
}
