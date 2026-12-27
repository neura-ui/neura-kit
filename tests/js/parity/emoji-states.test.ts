import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { likeABrowser, play, stubMotion } from '../../../packages/shared/test/live.mjs';
import { packStates } from '../../../packages/shared/test/filter-bars.mjs';
import { EMOJIS, EMOJI_FIELD, EMOJI_PANEL, EMOJI_SEARCH, EMOJI_TOGGLE, RECENT_KEY, addNote, category, caughtEmojis, emoji, emojiFocus, listenEmojis, placeCaret } from '../../../packages/shared/test/emojis.mjs';
import '../../../packages/laravel/resources/js/features/forms/emoji-picker.ts';

/**
 * The emoji picker (<neura::emoji-picker>, its Alpine script packages/laravel/resources/js/features/forms/
 * emoji-picker.ts) as Alpine runs it: each state of EMOJIS drawn from its case in
 * tests/fixtures/markup.json, then played (opened, searched, picked, typed, cleared; the
 * app's value changed through $wire). Recorded with the picker as drawn, the focus, what its
 * fields hold, what the page heard, what $wire was told and what the browser kept. Frozen in
 * tests/fixtures/emoji-states.json (rewritten with NEURA_KIT_UPDATE_FIXTURES=1);
 * packages/{react,vue}/test/emoji-picker.test.mjs replay each state.
 */

const FIXTURE = new URL('../../fixtures/emoji-states.json', import.meta.url);
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;

likeABrowser(window);
const motion = stubMotion(window);
const heard = listenEmojis(window);
// $wire as Livewire gives it to the script: get, set, and a value Alpine can watch.
const wire = Alpine.reactive({ message: null as unknown });
const told: unknown[] = [];
// Whether each $wire.set asked for a request at once.
const sent: unknown[] = [];
let withWire = false;
Alpine.magic('wire', () =>
    withWire
        ? {
              get: (name: string) => (wire as any)[name],
              set: (name: string, value: unknown, live: unknown = true) => {
                  told.push(value);
                  sent.push(live);
                  (wire as any)[name] = value;
              },
          }
        : undefined,
);
start();
after(teardown);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const steps = {
    wrap: async (fn: () => unknown) => {
        heard.push('|');
        told.push('|');
        await fn();
    },
    wait: async (ms: number) => {
        await wait(ms);
        await settle();
    },
    sync: async (next: { value: unknown }) => {
        wire.message = next.value;
        await settle();
    },
};

/** A state's page, ready to be played: what the browser kept, the other field, the caret. */
async function draw(state: any, html = blade(state.case)) {
    localStorage.clear();
    if (state.recent !== undefined) localStorage.setItem(RECENT_KEY, state.recent);
    withWire = 'model' in state;
    wire.message = state.model ?? null;
    const note = addNote(document, state.note);
    const root = await mount(html);
    await wait(20);
    await settle();
    placeCaret(state, root, note);
    heard.length = 0;
    told.length = 0;
    sent.length = 0;
    return { root, note, data: (Alpine as any).$data(root) };
}
async function undraw(note: Element | null) {
    (document.activeElement as HTMLElement | null)?.blur?.();
    await cleanup();
    note?.remove();
    localStorage.clear();
}

async function emojiStates() {
    const states: Array<Record<string, unknown>> = [];
    for (const state of EMOJIS as any[]) {
        motion.reset();
        if (state.manual) motion.manual(true, null, { now: true });
        const { root, note, data } = await draw(state);
        await play(root, state.steps, steps).catch((error) => {
            throw new Error(`${state.name}: ${error.message}`);
        });
        await wait(20);
        await settle();
        const { note: held, ...caught } = caughtEmojis(root, note, heard);
        states.push({ ...state, ...caught, value: data.value, note_: held, ...(withWire ? { changes: [...told] } : {}) });
        if (state.manual) motion.manual(false);
        await undraw(note);
    }
    return packStates(states);
}

test('the Blade emoji picker, as Alpine runs it, is frozen in emoji-states.json', async () => {
    const packed = await emojiStates();
    assert.deepEqual(errors, []);

    const json = `${JSON.stringify(packed, null, 1)}\n`;
    if (process.env.NEURA_KIT_UPDATE_FIXTURES) {
        writeFileSync(FIXTURE, json);
        return;
    }

    const known = JSON.parse(readFileSync(FIXTURE, 'utf8'));
    const states = JSON.parse(JSON.stringify(packed.states));
    assert.deepEqual(states.map((s: any) => s.name), known.states.map((s: any) => s.name), 'The states changed: rewrite the fixture.');
    assert.deepEqual(packed.classes, known.classes, 'The classes changed: rewrite the fixture.');
    states.forEach((state: any, i: number) => assert.deepEqual(state, known.states[i], `${state.name}: the Blade view or its Alpine code changed; rewrite the fixture (NEURA_KIT_UPDATE_FIXTURES=1) and bring React and Vue in line.`));
});

/** A case played, then looked at. */
async function played(state: Record<string, unknown>, look: (page: { root: HTMLElement; note: any; data: any }) => void | Promise<void>, html?: string) {
    const page = await draw(state, html);
    await play(page.root, (state.steps ?? []) as any[], steps);
    await look(page as any);
    await undraw(page.note);
}
const OPEN = { click: EMOJI_TOGGLE };
const hiddenOf = (root: HTMLElement) => root.querySelector('input[type=hidden]') as HTMLInputElement;
const fieldOf = (root: HTMLElement) => root.querySelector(EMOJI_FIELD) as HTMLInputElement;

test("x-model gives the picker the app's text, and its changes; a pick goes back to it", async () => {
    const host = await mount(`<div x-data="{ message: 'Hi' }">${blade('emoji picker: x-model')}</div>`);
    await wait(20);
    const root = host.querySelector('[data-nk-emoji-picker]') as HTMLElement;
    const app = (Alpine as any).$data(host);
    assert.deepEqual([fieldOf(root).value, hiddenOf(root).value, app.message], ['Hi', 'Hi', 'Hi']);
    app.message = 'Bye';
    await settle();
    assert.deepEqual([fieldOf(root).value, hiddenOf(root).value], ['Bye', 'Bye']);
    fieldOf(root).setSelectionRange(3, 3);
    await play(root, [OPEN, { wait: 100 }, { click: emoji(1) }, { wait: 100 }], steps);
    assert.deepEqual([fieldOf(root).value, app.message], ['Bye😀', 'Bye😀']);
    app.message = null;
    await settle();
    assert.deepEqual([fieldOf(root).value, hiddenOf(root).value], ['', '']);
    await cleanup();
});

test("x-model with no text yet: the view's value shows, and a form sends it", async () => {
    const host = await mount(`<div x-data="{ message: '' }">${blade('emoji picker: x-model')}</div>`);
    await wait(20);
    const root = host.querySelector('[data-nk-emoji-picker]') as HTMLElement;
    assert.deepEqual([fieldOf(root).value, hiddenOf(root).value], ['Hello', 'Hello']);
    await cleanup();
});

test('a plain wire:model waits for the next request, only .live sends at once; nothing is sent at load', async () => {
    const view = blade('emoji picker: wire:model');
    const gestures = [{ type: 'Hey', on: EMOJI_FIELD }, OPEN, { wait: 100 }, { click: emoji(1) }];
    for (const [html, live] of [[view, false], [view.replace('wire:model="message"', 'wire:model.live="message"'), true]] as const) {
        await played({ case: 'emoji picker: wire:model', model: 'Hello' }, () => assert.deepEqual(told, []), html);
        await played({ case: 'emoji picker: wire:model', model: '', steps: gestures }, () => {
            assert.equal(told.filter((item) => item !== '|').length, 2);
            assert.deepEqual(sent, [live, live]);
        }, html);
    }
});

test('wire:model.change and .blur hear the field left, and an emoji picked, on its hidden input', () =>
    played({ case: 'emoji picker: wire:model', model: '' }, async ({ root }) => {
        const left: string[] = [];
        for (const name of ['change', 'blur']) hiddenOf(root).addEventListener(name, () => left.push(name));
        await play(root, [{ focus: EMOJI_FIELD }, { type: 'Hey', on: EMOJI_FIELD }], steps);
        assert.deepEqual(left, []);
        await play(root, [{ blur: EMOJI_FIELD }], steps);
        assert.deepEqual(left, ['blur']);
        await play(root, [OPEN, { wait: 100 }, { click: emoji(1) }], steps);
        assert.deepEqual(left, ['blur', 'change', 'blur']);
    }));

test('Escape on an emoji or a category shuts the panel and stops there, once; with nothing open it goes on', async () => {
    const page: string[] = [];
    const hear = (event: KeyboardEvent) => page.push(event.key);
    document.addEventListener('keydown', hear);
    await played({ case: 'emoji picker: default' }, async ({ root }) => {
        for (const from of [emoji(4), category('Food'), EMOJI_SEARCH]) {
            await play(root, [OPEN, { wait: 100 }, { focus: from }, { key: 'Escape', on: 'focused' }, { wait: 100 }], steps);
            assert.equal((root.querySelector(EMOJI_PANEL) as HTMLElement).style.display, 'none', from);
            assert.equal(emojiFocus(root), 'the button', from);
        }
        assert.deepEqual(page, [], 'a modal around stays');
        await play(root, [{ key: 'Escape', on: 'focused' }], steps);
        assert.deepEqual(page, ['Escape']);
        await play(root, [OPEN, { wait: 100 }, { key: 'Escape', on: EMOJI_SEARCH, composing: true }, { wait: 100 }], steps);
        assert.equal((root.querySelector(EMOJI_PANEL) as HTMLElement).style.display, '', "a composition's Escape is its own");
    });
    document.removeEventListener('keydown', hear);
});

test('a field with no caret (an email) hears of its emoji, and the panel shuts', async () => {
    const proto = window.HTMLInputElement.prototype;
    const real = proto.setSelectionRange;
    // As a browser: an email's selection is null, and setting it throws.
    proto.setSelectionRange = function (this: HTMLInputElement, ...args: any[]) {
        if (this.type === 'email') throw new Error('InvalidStateError');
        return (real as any).apply(this, args);
    } as typeof real;
    try {
        await played({ case: 'emoji picker: button for another field', note: 'email', steps: [OPEN, { wait: 100 }, { click: emoji(1) }, { wait: 100 }] }, ({ root, note, data }) => {
            assert.match(note.value, /😀/);
            assert.deepEqual(heard.filter((item) => item !== '|'), ['input@note', 'select 😀']);
            assert.equal(data.open, false);
            assert.equal(emojiFocus(root), 'the note');
        });
    } finally {
        proto.setSelectionRange = real;
    }
    assert.deepEqual(errors, []);
});

test('the recent ones, one picked there with the panel left open: the focus stays in it', () =>
    played({ case: 'emoji picker: button, stays open', recent: JSON.stringify(['🐶', '😀', '❤️']), steps: [OPEN, { wait: 100 }, { click: category('Recent') }, { focus: emoji(3) }, { click: emoji(3) }, { wait: 100 }] }, ({ root }) => {
        assert.ok(root.querySelector(EMOJI_PANEL)!.contains(document.activeElement));
    }));
