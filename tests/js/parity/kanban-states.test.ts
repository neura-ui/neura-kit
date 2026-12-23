import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { likeABrowser } from '../../../packages/shared/test/live.mjs';
import { untilStill } from '../../../packages/shared/test/still.mjs';
import { KANBANS, dragEvent, hearBoard, moveButton, place, playKanban, stubBoard, transfer } from '../../../packages/shared/test/kanban.mjs';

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
const wire: Record<string, unknown> = {};
const sets: unknown[] = [];
const clicks: unknown[] = [];
let withWire = false;
Alpine.magic('wire', () =>
    withWire
        ? {
              get: (name: string) => wire[name],
              set: (name: string, value: unknown) => {
                  sets.push(plain(value));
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
    withWire = kase.endsWith('wire:model');
    if (withWire) wire.board = plain(model);
    const host = await mount(page(kase, model));
    await wait(20);
    for (const list of [sets, clicks, events, slides]) list.length = 0;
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

// What the view does otherwise than the components, each Blade's own fault, pinned here.

const THREE = 'kanban: three columns';
const over = (root: Element) => [...root.querySelectorAll('.nk-kanban-col')].map((el) => el.className.replace(/nk-kanban-col|rounded-\S+/g, '').trim());
const titles = (root: Element) => [...root.querySelectorAll('.nk-kanban-col')].map((el) => [...el.querySelectorAll('.nk-kanban-card-title')].map((p) => p.textContent).join());

test("Blade's card given up (Escape) stays faded, and is the one moved when a column is dragged next", async () => {
    const root = await draw(THREE);
    await playKanban(root, [{ drag: [0, 1], over: [[1]], end: 'cancelled' }], { wait });
    assert.ok(place(root, [0, 1]).classList.contains('is-dragging'));
    await playKanban(root, [{ drag: [0, 'head'], over: [[1, 'head']] }], { wait });
    assert.deepEqual(titles(root), ['Plan,Draw', 'Build,Test,Write', '']);
    await cleanup();
});

test("Blade's column dropped on another's cards stays faded", async () => {
    const root = await draw(THREE);
    await playKanban(root, [{ drag: [0, 'head'], over: [[1]] }], { wait });
    assert.deepEqual(over(root), ['is-dragging', '', '']);
    await cleanup();
});

test("Blade's column stays lit after a file is dropped on it, or another board's card", async () => {
    const root = await draw(THREE);
    const target = place(root, [1]);
    dragEvent(target, 'dragover', transfer());
    dragEvent(target, 'drop', transfer());
    await settle();
    assert.deepEqual(over(root), ['', 'is-over', '']);
    await cleanup();
});

test("Blade's button that moves a card loses the focus, and the cards slide to their places", async () => {
    const root = await draw(THREE);
    const button = moveButton(root, [0, 0], 'on') as HTMLElement;
    button.focus();
    button.click();
    await wait(60);
    assert.ok(!root.contains(document.activeElement) || !(document.activeElement as HTMLElement).isConnected);
    // The button is no longer in the page as the cards slide: the board is found before.
    assert.deepEqual(slides.map(([card]) => card), ['id:2', 'id:3', 'id:1']);
    await cleanup();
});

test("Blade's clicked card is out of the keyboard's reach", async () => {
    const root = await draw('kanban: its cards clicked');
    assert.equal(place(root, [0, 0]).getAttribute('tabindex'), null);
    place(root, [0, 0]).dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    assert.deepEqual(clicks, []);
    await cleanup();
});

test("Blade's action button keeps the attributes of the column that was there when columns are moved", async () => {
    const root = await draw('kanban: everything a card holds');
    await playKanban(root, [{ drag: [1, 'head'], over: [[0, 'head']] }], { wait });
    const buttons = [...root.querySelectorAll('.nk-kanban-add')];
    assert.deepEqual(buttons.map((el) => [el.textContent!.trim(), el.getAttribute('data-column')]), [['New', null], ['Add a card', 'review']]);
    await cleanup();
});

test("Blade's drag carries [object HTMLElement] out of the page", async () => {
    const root = await draw(THREE);
    const data = transfer();
    dragEvent(place(root, [0, 0]), 'dragstart', data);
    assert.equal((data as any).data['text/html'], place(root, [0, 0]), 'the element, which a browser writes "[object HTMLElement]"');
    await cleanup();
});

test("Blade's board does not hear the app change its columns, and one with no `columns` stays empty whatever the app holds", async () => {
    const root = await draw('kanban: x-model', [{ title: 'Now', cards: [{ id: 1, title: 'One' }] }]);
    (Alpine as any).$data(root.parentElement).held = [{ title: 'Other', cards: [] }];
    await wait(20);
    assert.deepEqual([...root.querySelectorAll('.nk-kanban-title')].map((p) => p.textContent), ['Now']);
    await cleanup();
    const empty = await draw('kanban: wire:model, no columns', [{ title: 'Now', cards: [] }]);
    assert.ok(empty.querySelector('.nk-kanban-board-empty'));
    assert.equal(empty.querySelectorAll('.nk-kanban-col').length, 0);
    await cleanup();
});

test("Blade's board sends the app its own value as it starts", async () => {
    withWire = true;
    wire.board = [{ title: 'Now', cards: [] }];
    sets.length = 0;
    await mount(blade('kanban: wire:model'));
    await wait(20);
    assert.deepEqual(sets, [[{ title: 'Now', cards: [] }]]);
    await cleanup();
});

test("Blade's status line reads $& in a title, and its initials cut a letter in half", async () => {
    const root = await draw('kanban: x-model', [{ title: 'A', cards: [{ id: 1, title: 'Cost: $&5', assignee: '𝒜da 𝒵oe' }] }, { title: 'B', cards: [] }]);
    assert.equal(root.querySelector('.nk-kanban-avatar span')!.textContent, '𝒜'.charAt(0) + '𝒵'.charAt(0));
    await playKanban(root, [{ move: [0, 0], way: 'on' }], { wait });
    assert.equal(root.querySelector('[role=status]')!.textContent, 'Cost: {title}5 moved to B');
    await cleanup();
});

test('no error on the page', () => assert.deepEqual(errors, []));
