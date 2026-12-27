import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { likeABrowser } from '../../../packages/shared/test/live.mjs';
import { untilStill } from '../../../packages/shared/test/still.mjs';
import { KANBANS, dragEvent, hearBoard, keyEvent, moveButton, place, playKanban, stubBoard, transfer } from '../../../packages/shared/test/kanban.mjs';

/**
 * The kanban (<neura::kanban>, its inline Alpine) as Alpine runs it: each state of KANBANS
 * drawn from its case in tests/fixtures/markup.json, then played (cards and columns dragged
 * with a browser's drag events, cards moved by their buttons, clicked). x-model states sit in
 * an x-data that holds the app's value; wire:model states on a $wire bound as Livewire binds
 * it. Recorded with the board as drawn: the events it sent, what the app was sent, the cards
 * clicked, the slides. Frozen in tests/fixtures/kanban-states.json (rewritten with
 * NEURA_KIT_UPDATE_FIXTURES=1); packages/{react,vue}/test/kanban.test.mjs replay each state.
 */

const FIXTURE = new URL('../../fixtures/kanban-states.json', import.meta.url);
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;
const plain = (value: unknown) => JSON.parse(JSON.stringify(value ?? null));

likeABrowser(window);
// happy-dom writes a textContent of 0 (the count of an empty column) as nothing, a browser as "0".
const textContent = Object.getOwnPropertyDescriptor(window.Element.prototype, 'textContent')!;
Object.defineProperty(window.Element.prototype, 'textContent', {
    ...textContent,
    set(this: Element, value: unknown) {
        textContent.set!.call(this, value === null || value === undefined ? '' : String(value));
    },
});
const slides = stubBoard(window) as any[];
const events = hearBoard(window) as any[];

// $wire as Livewire gives it: each value set on the property is one sent, each method called one heard.
// Read in an effect, a property is followed, as Livewire's are. `requests`: a set that asks for one at once.
const wire: Record<string, unknown> = Alpine.reactive({});
const sets: unknown[] = [];
const requests: unknown[] = [];
const forget = () => [sets, requests].forEach((list) => (list.length = 0));
const clicks: unknown[] = [];
let withWire = false;
Alpine.magic('wire', () =>
    withWire
        ? {
              get: (name: string) => wire[name],
              set: (name: string, value: unknown, live = true) => {
                  sets.push(plain(value));
                  if (live) requests.push(name);
                  wire[name] = value;
              },
              call: (method: string, ...given: unknown[]) => clicks.push([method, ...plain(given)]),
          }
        : undefined,
);
window.addEventListener('kanban-card-clicked', (event: any) => clicks.push(['openCard', event.detail.card, event.detail.columnIndex, event.detail.cardIndex].map(plain)));
start();
after(teardown);

const pause = async (ms: number) => {
    await new Promise((resolve) => setTimeout(resolve, ms));
    await settle();
};
const wait = (ms: number) => untilStill(document, pause, ms);

(window as any).boardSets = sets;
/** The case, in an x-data that holds the app's value for x-model. */
const page = (kase: string, model?: unknown) => {
    if (!kase.endsWith('x-model')) return blade(kase);
    const data = `{ held: ${JSON.stringify(model ?? null)}, get board() { return this.held }, set board(value) { window.boardSets.push(JSON.parse(JSON.stringify(value ?? null))); this.held = value } }`;
    return `<div x-data='${data}'>${blade(kase)}</div>`;
};
const draw = async (kase: string, model?: unknown) => {
    withWire = kase.includes('wire:model');
    if (withWire) wire.board = plain(model);
    forget();
    const host = await mount(page(kase, model));
    await wait(20);
    // Nothing is sent back of what was just read: a value sent as the board starts would show here.
    assert.deepEqual([sets, requests], [[], []], 'nothing sent as it starts');
    for (const list of [clicks, events, slides]) list.length = 0;
    return host.matches('.nk-kanban') ? host : (host.querySelector('.nk-kanban') as HTMLElement);
};

async function kanbanStates() {
    const states: Array<Record<string, unknown>> = [];
    for (const state of KANBANS as any[]) {
        const root = await draw(state.case, state.model);
        await playKanban(root, state.steps, { wait }).catch((error: Error) => {
            throw new Error(`${state.name}: ${error.message}`);
        });
        states.push({
            ...state,
            html: root.outerHTML,
            events: plain(events),
            clicks: plain(clicks),
            slides: plain(slides),
            ...('model' in state ? { sets: plain(sets) } : {}),
        });
        await cleanup();
    }
    return states;
}

/** The markup without what Alpine read and the templates it draws from: what is on the page. */
const drawn = (html: string) => {
    const host = document.createElement('div');
    host.innerHTML = html;
    host.querySelectorAll('template').forEach((template) => template.remove());
    host.querySelectorAll('*').forEach((el) => {
        for (const { name } of [...el.attributes]) if (/^(x-|@|:|wire:)/.test(name) && name !== 'x-show') el.removeAttribute(name);
    });
    return host.innerHTML;
};

test('the Blade kanban, as Alpine runs it, is frozen in kanban-states.json', async () => {
    const states = (await kanbanStates()).map((state: any) => ({ ...state, html: drawn(state.html) }));
    assert.deepEqual(errors, []);

    const json = `${JSON.stringify(states, null, 1)}\n`;
    if (process.env.NEURA_KIT_UPDATE_FIXTURES) {
        writeFileSync(FIXTURE, json);
        return;
    }

    const known = JSON.parse(readFileSync(FIXTURE, 'utf8'));
    assert.deepEqual(states.map((s) => s.name), known.map((s: any) => s.name), 'The states changed: rewrite the fixture.');
    states.forEach((state, i) => assert.deepEqual(state, known[i], `${state.name}: the Blade view or its Alpine code changed; rewrite the fixture (NEURA_KIT_UPDATE_FIXTURES=1) and bring React and Vue in line.`));
});

// What a state can't hold.

const THREE = 'kanban: three columns';
const over = (root: Element) => [...root.querySelectorAll('.nk-kanban-col')].map((el) => el.className.replace(/nk-kanban-col|rounded-\S+/g, '').trim());
const heads = (root: Element) => [...root.querySelectorAll('.nk-kanban-title')].map((p) => p.textContent);
const titles = (root: Element) => [...root.querySelectorAll('.nk-kanban-col')].map((el) => [...el.querySelectorAll('.nk-kanban-card-title')].map((p) => p.textContent).join());
const faded = (root: Element) => [...root.querySelectorAll('.is-over, .is-col-over, .is-dragging')].map((el) => el.className);
const shown = (root: Element, part: string) => {
    const el = root.querySelector(part) as HTMLElement | null;
    return el !== null && el.style.display !== 'none';
};

test("a file dropped on a column, or another board's card, moves nothing and leaves nothing lit", async () => {
    const root = await draw(THREE);
    for (const at of [[1], [1, 0], [1, 'head']]) {
        const target = place(root, at);
        dragEvent(target, 'dragover', transfer());
        dragEvent(target, 'drop', transfer());
        await settle();
        assert.deepEqual(over(root), ['', '', ''], `dropped at ${at}`);
    }
    assert.deepEqual(titles(root), ['Plan,Write,Draw', 'Build,Test', '']);
    await cleanup();
});

test('a button that moves a card keeps the focus, and the cards slide to their places', async () => {
    const root = await draw(THREE);
    const button = moveButton(root, [0, 0], 'on') as HTMLElement;
    button.focus();
    button.click();
    await wait(60);
    assert.ok(document.activeElement === moveButton(root, [1, 2], 'on'), 'the same button, on the card in its new place');
    // The button is no longer in the page as the cards slide: the board is found before.
    assert.deepEqual(slides.map(([card]) => card), ['id:2', 'id:3', 'id:1']);
    (document.activeElement as HTMLElement).click();
    await wait(60);
    assert.ok(document.activeElement === moveButton(root, [2, 0], 'back'), 'the only one left, in the last column');
    (document.activeElement as HTMLElement).blur();
    moveButton(root, [2, 0], 'back').click();
    await wait(60);
    assert.ok(!root.contains(document.activeElement), 'a button pressed without the focus takes none');
    await cleanup();
});

test('a clicked card is reached with Tab and opened with Enter, and keeps the focus when it is dragged', async () => {
    const root = await draw('kanban: its cards clicked');
    const press = (el: Element, key: string) => el.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true }));
    const card = place(root, [0, 0]) as HTMLElement;
    assert.equal(card.getAttribute('tabindex'), '0');
    press(card, 'Enter');
    assert.deepEqual(clicks, [['openCard', { id: 1, title: 'Plan' }, 0, 0]]);
    press(card, 'a');
    press(moveButton(root, [0, 0], 'on'), 'Enter');
    assert.equal(clicks.length, 1, "a button's Enter is the button's");
    card.focus();
    await playKanban(root, [{ drag: [0, 0], over: [[0, 2, 'after']] }], { wait });
    assert.ok(document.activeElement === place(root, [0, 2]));
    await playKanban(root, [{ drag: [0, 2], over: [[2]] }], { wait });
    assert.ok(document.activeElement === place(root, [2, 0]));
    await cleanup();

    assert.equal(place(await draw(THREE), [0, 0]).getAttribute('tabindex'), '0', 'reached, to be moved with Alt and the arrows');
    await cleanup();
    assert.equal(place(await draw('kanban: outlined, cards that stay'), [0, 0]).getAttribute('tabindex'), null, 'no one hears, and it stays: not reached');
    await cleanup();
});

test('Alt and the arrows move a card with the focus on it, never past an edge', async () => {
    const root = await draw(THREE);
    const active = () => document.activeElement as HTMLElement;
    const press = async (key: string, how?: object) => {
        const event = keyEvent(active(), key, how);
        await wait(60);
        return event.defaultPrevented;
    };
    (place(root, [0, 2]) as HTMLElement).focus();
    for (const [key, at] of [['ArrowUp', [0, 1]], ['ArrowRight', [1, 1]], ['ArrowRight', [2, 0]], ['ArrowLeft', [1, 0]]] as const) {
        assert.equal(await press(key), true);
        assert.ok(active() === place(root, at), `${key}: the focus on the card, in its new place`);
    }
    assert.deepEqual(events.map(([, { fromColumn, toColumn, fromIndex, toIndex }]) => [fromColumn, toColumn, fromIndex, toIndex]), [[0, 0, 2, 1], [0, 1, 1, 1], [1, 2, 1, 0], [2, 1, 0, 0]]);
    assert.equal(root.querySelector('[role=status]')!.textContent, 'Draw moved to Doing, 1 of 3');
    assert.equal(await press('ArrowUp'), true, 'at the top: nothing moves, nor does the browser go back a page');
    for (const [key, how] of [['ArrowDown', {}], ['ArrowDown', { altKey: true, shiftKey: true }], ['Home', undefined]] as const) assert.equal(await press(key, how), false);
    assert.equal(events.length, 4);
    moveButton(root, [1, 0], 'on').focus();
    await press('ArrowDown');
    assert.ok(active() === place(root, [1, 1]), 'from one of its buttons, the card takes the focus with it');
    await cleanup();
});

test("a card drawn by the app, and the moves its component's methods are told, once the columns are its own", async () => {
    const root = await draw('kanban: wire:model, its own cards, its moves called', [{ title: 'Now', cards: [{ id: 1, title: 'One' }, { id: 2, title: 'Two' }] }, { title: 'Later', cards: [] }]);
    const own = () => [...root.querySelectorAll('.own')].map((el) => el.textContent);
    assert.deepEqual(own(), ['One 00', 'Two 01']);
    assert.equal(root.querySelector('.nk-kanban-row, .nk-kanban-card-top'), null, 'nothing of ours in it');
    assert.equal(root.querySelectorAll('.nk-kanban-move').length, 2, 'but its buttons');

    await playKanban(root, [{ move: [0, 0], way: 'on' }], { wait });
    assert.deepEqual(own(), ['Two 00', 'One 10']);
    await playKanban(root, [{ drag: [0, 'head'], over: [[1, 'head']] }], { wait });
    assert.deepEqual(clicks, [
        ['cardMoved', { id: 1, title: 'One' }, 0, 1, 0, 0],
        ['columnMoved', { title: 'Now', cards: [{ id: 2, title: 'Two' }] }, 0, 1],
    ]);
    assert.equal(sets.length, 2);

    // What is typed in a card is its own.
    const note = place(root, [0, 0]).querySelector('.note') as HTMLElement;
    note.focus();
    assert.equal(keyEvent(note, 'ArrowRight').defaultPrevented, false);
    assert.equal(sets.length, 2);
    await cleanup();
});

test("an action's attributes go with its column, and a click it names is heard", async () => {
    const root = await draw('kanban: everything a card holds');
    const buttons = () => [...root.querySelectorAll('.nk-kanban-add')] as HTMLElement[];
    const written = () => buttons().map((el) => [el.textContent!.trim(), el.getAttribute('data-column'), el.getAttribute('title')]);
    assert.deepEqual(written(), [['Add a card', null, null], ['New', 'review', 'New card']]);
    await playKanban(root, [{ drag: [1, 'head'], over: [[0, 'head']] }], { wait });
    assert.deepEqual(written(), [['New', 'review', 'New card'], ['Add a card', null, null]]);

    (window as any).added = [];
    const action = (name: string, attributes = {}) => ({ title: name, cards: [], action: { label: 'Add', attributes: { 'x-on:click': `window.added.push('${name}')`, disabled: false, 'aria-expanded': false, ...attributes } } });
    (Alpine as any).$data(root).columns = [action('a', { type: 'submit' }), action('b')];
    await wait(20);
    const now = () => buttons().map((el) => ['type', 'disabled', 'aria-expanded', 'x-on:click'].map((name) => el.getAttribute(name)));
    assert.deepEqual(now(), [['submit', null, 'false', "window.added.push('a')"], ['button', null, 'false', "window.added.push('b')"]]);
    await playKanban(root, [{ action: 0 }, { action: 1 }], { wait });
    assert.deepEqual((window as any).added, ['a', 'b']);
    // Only the attributes from here: happy-dom gives Alpine no old value, so it keeps the listener of the one replaced.
    await playKanban(root, [{ drag: [1, 'head'], over: [[0, 'head']] }], { wait });
    assert.deepEqual(now(), [['button', null, 'false', "window.added.push('b')"], ['submit', null, 'false', "window.added.push('a')"]]);
    await cleanup();
});

test('a drag carries the title out of the page, as text', async () => {
    const root = await draw(THREE);
    const data = transfer() as any;
    dragEvent(place(root, [0, 0]), 'dragstart', data);
    assert.deepEqual(data.data, { 'text/plain': 'Plan' });
    dragEvent(place(root, [0, 0]), 'dragend', data);
    dragEvent(place(root, [1, 'head']), 'dragstart', data);
    assert.deepEqual(data.data, { 'text/plain': 'Doing' });
    await cleanup();
});

test("the app's columns are followed, and never sent back to it", async () => {
    const now = [{ title: 'Now', cards: [{ id: 1, title: 'One' }] }, { title: 'Later', cards: [] }];
    const boards = [
        ['kanban: x-model', (root: Element, value: unknown) => ((Alpine as any).$data(root.parentElement).held = value)],
        ['kanban: wire:model', (root: Element, value: unknown) => (wire.board = value)],
        ['kanban: wire:model, no columns', (root: Element, value: unknown) => (wire.board = value)],
    ] as const;
    for (const [kase, give] of boards) {
        const root = await draw(kase, now);
        assert.deepEqual(titles(root), ['One', ''], kase);
        give(root, [{ title: 'Other', cards: [{ id: 2, title: 'Two' }] }]);
        await wait(20);
        assert.deepEqual([heads(root), titles(root)], [['Other'], ['Two']], kase);
        give(root, [{ title: 'Holes', cards: [null, { id: 2, title: 'Two' }, null] }]);
        await wait(20);
        assert.deepEqual(titles(root), ['Two'], `${kase}: a null is no card`);
        for (const none of [[], null]) {
            give(root, none);
            await wait(20);
            assert.equal(shown(root, '.nk-kanban-board-empty'), true, `${kase}: no column`);
            assert.equal(shown(root, '.nk-kanban-scroll'), false);
            give(root, now);
            await wait(20);
            assert.equal(shown(root, '.nk-kanban-board-empty'), false, `${kase}: filled`);
            assert.deepEqual(titles(root), ['One', '']);
        }
        assert.deepEqual([sets, requests], [[], []], `${kase}: nothing sent back`);

        // A move is sent; the old columns given back refuse it.
        await playKanban(root, [{ move: [0, 0], way: 'on' }], { wait });
        assert.deepEqual(sets.at(-1), [{ title: 'Now', cards: [] }, { title: 'Later', cards: [{ id: 1, title: 'One' }] }]);
        forget();
        give(root, now);
        await wait(20);
        assert.deepEqual(titles(root), ['One', ''], `${kase}: refused`);
        assert.deepEqual(sets, []);
        await cleanup();
    }
});

test('an app that holds no columns yet leaves the ones the board was given', async () => {
    const root = await draw('kanban: x-model');
    assert.deepEqual(heads(root), ['Now']);
    await cleanup();
});

test('a move asks for a request with wire:model.live only', async () => {
    const now = [{ title: 'Now', cards: [{ id: 1, title: 'One' }] }, { title: 'Later', cards: [] }];
    for (const [name, asked] of [['wire:model', 0], ['wire:model.live', 1]] as const) {
        withWire = true;
        wire.board = plain(now);
        forget();
        const root = await mount(blade('kanban: wire:model').replace('wire:model=', `${name}=`));
        await wait(20);
        assert.deepEqual([sets, requests], [[], []]);
        await playKanban(root, [{ move: [0, 0], way: 'on' }], { wait });
        assert.deepEqual([sets.length, requests.length], [1, asked], name);
        await cleanup();
    }
});

test('the columns changed in the middle of a drag: what is dragged is followed, or let go', async () => {
    const board = () => [
        { title: 'To do', cards: [{ id: 1, title: 'Plan' }, { id: 2, title: 'Write' }, { title: 'Draw' }] },
        { title: 'Doing', cards: [{ id: 4, title: 'Build' }] },
        { title: 'Done', cards: [] },
    ];
    const root = await draw('kanban: x-model', board());
    const give = async (value: unknown) => {
        (Alpine as any).$data(root.parentElement).held = value;
        await wait(20);
    };
    const data = transfer();
    const drag = async (at: unknown[]) => {
        dragEvent(place(root, at), 'dragstart', data);
        await settle();
    };
    const drop = async (at: unknown[]) => {
        dragEvent(place(root, at), 'dragover', data);
        dragEvent(place(root, at), 'drop', data);
        await wait(60);
    };

    // A card put before it: the one dragged is still the one moved, with an id or without.
    for (const [index, title] of [[1, 'Write'], [2, 'Draw']] as const) {
        await give(board());
        await drag([0, index]);
        const longer = board();
        longer[0].cards.unshift({ id: 9, title: 'First' });
        await give(longer);
        assert.ok(place(root, [0, index + 1]).classList.contains('is-dragging'));
        await drop([2]);
        assert.equal(titles(root)[2], title);
    }

    // Taken away: nothing is moved in its place.
    await give(board());
    await drag([1, 0]);
    const shorter = board();
    shorter[1].cards = [{ id: 5, title: 'Test' }];
    await give(shorter);
    assert.deepEqual(faded(root), []);
    await drop([2]);
    assert.deepEqual(titles(root), ['Plan,Write,Draw', 'Test', '']);

    // Put in another column, it is drawn anew and hears no dragend: the first pointer event ends the drag.
    await give(board());
    await drag([0, 0]);
    const elsewhere = board();
    elsewhere[2].cards.push(elsewhere[0].cards.shift() as never);
    await give(elsewhere);
    assert.ok(place(root, [2, 0]).classList.contains('is-dragging'));
    document.body.dispatchEvent(new window.Event('pointermove', { bubbles: true }));
    await settle();
    assert.deepEqual(faded(root), []);

    // A column, among others; then taken away.
    await drag([1, 'head']);
    await give([{ title: 'Before', cards: [] }, ...board()]);
    await drop([0, 'head']);
    assert.deepEqual(heads(root), ['Doing', 'Before', 'To do', 'Done']);
    await drag([0, 'head']);
    await give([{ title: 'Before', cards: [] }]);
    assert.deepEqual(faded(root), []);
    await cleanup();
});

test('titles are written as they are, and initials are whole letters', async () => {
    const root = await draw('kanban: x-model', [{ title: 'A', cards: [{ id: 1, title: 'Cost: $&5 {column}', assignee: '𝒜da 𝒵oe' }] }, { title: '{title} $&', cards: [] }]);
    assert.equal(root.querySelector('.nk-kanban-avatar span')!.textContent, '𝒜𝒵');
    assert.equal(moveButton(root, [0, 0], 'on').getAttribute('aria-label'), 'Move to {title} $&');
    await playKanban(root, [{ move: [0, 0], way: 'on' }], { wait });
    assert.equal(root.querySelector('[role=status]')!.textContent, 'Cost: $&5 {column} moved to {title} $&, 1 of 1');
    await cleanup();
});

test('no error on the page', () => assert.deepEqual(errors, []));
