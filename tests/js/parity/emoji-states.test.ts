import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { likeABrowser, play, stubMotion } from '../../../packages/shared/test/live.mjs';
import { packStates } from '../../../packages/shared/test/filter-bars.mjs';
import { EMOJIS, EMOJI_FIELD, EMOJI_PANEL, EMOJI_SEARCH, EMOJI_TOGGLE, RECENT_KEY, addNote, caughtEmojis, emoji, emojiFocus, listenEmojis, placeCaret } from '../../../packages/shared/test/emojis.mjs';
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
let withWire = false;
Alpine.magic('wire', () =>
    withWire
        ? {
              get: (name: string) => (wire as any)[name],
              set: (name: string, value: unknown) => {
                  told.push(value);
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
async function draw(state: any) {
    localStorage.clear();
    if (state.recent !== undefined) localStorage.setItem(RECENT_KEY, state.recent);
    withWire = 'model' in state;
    wire.message = state.model ?? null;
    const note = addNote(document, state.note);
    const root = await mount(blade(state.case));
    await wait(20);
    await settle();
    placeCaret(state, root, note);
    heard.length = 0;
    told.length = 0;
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
async function played(state: Record<string, unknown>, look: (page: { root: HTMLElement; note: any; data: any }) => void | Promise<void>) {
    const page = await draw(state);
    await play(page.root, (state.steps ?? []) as any[], steps);
    await look(page as any);
    await undraw(page.note);
}
const OPEN = { click: EMOJI_TOGGLE };

test("Blade's x-model is never read: the hidden input holds the app's text, the field the view's (the components follow the app's)", async () => {
    const host = await mount(`<div x-data="{ message: 'Hi' }">${blade('emoji picker: x-model')}</div>`);
    await wait(20);
    const root = host.querySelector('[data-nk-emoji-picker]') as HTMLElement;
    const field = root.querySelector(EMOJI_FIELD) as HTMLInputElement;
    assert.equal(field.value, 'Hello');
    assert.equal((root.querySelector('input[type=hidden]') as HTMLInputElement).value, 'Hi');
    (Alpine as any).$data(host).message = 'Bye';
    await settle();
    assert.equal(field.value, 'Hello', 'nor its changes');
    await cleanup();
});

test("Blade's hidden input is empty until a change (the components' holds the value from the start)", () =>
    played({ case: 'emoji picker: a value, a name' }, ({ root, data }) => {
        assert.equal(data.value, 'Hello');
        assert.equal((root.querySelector('input[type=hidden]') as HTMLInputElement).value, '');
    }));

test('Blade sends a pick twice: emoji-select, its hidden input, $wire.set (the components once)', () =>
    played({ case: 'emoji picker: wire:model', model: '', steps: [OPEN, { wait: 100 }, { click: emoji(1) }] }, () => {
        assert.deepEqual(told, ['|', '|', '😀', '😀']);
        assert.deepEqual(heard, ['|', '|', 'input@hidden', 'input@field', 'input@hidden', 'select 😀', 'select 😀']);
    }));

test("Blade's app cannot empty the field with null (the components empty it)", () =>
    played({ case: 'emoji picker: wire:model', model: 'Hello', steps: [{ sync: { value: null } }] }, ({ root }) => {
        assert.equal((wire as any).message, null, 'the app has none');
        assert.equal((root.querySelector(EMOJI_FIELD) as HTMLInputElement).value, 'Hello');
    }));

test("Blade's Escape does nothing on an emoji or a category, and goes on to the page (the components shut the panel)", async () => {
    let got = 0;
    const hear = (event: KeyboardEvent) => event.key === 'Escape' && got++;
    document.addEventListener('keydown', hear);
    await played({ case: 'emoji picker: default', steps: [OPEN, { wait: 100 }, { focus: emoji(1) }, { key: 'Escape', on: 'focused' }, { wait: 100 }] }, ({ root }) => {
        assert.equal((root.querySelector(EMOJI_PANEL) as HTMLElement).style.display, '');
        assert.equal(emojiFocus(root), 'button 😀');
    });
    document.removeEventListener('keydown', hear);
    assert.equal(got, 1);
});

test('Blade stops half-way on a field with no caret (an email): the emoji is put in it, and nothing hears of it (the components go on)', async () => {
    const proto = window.HTMLInputElement.prototype;
    const real = proto.setSelectionRange;
    // As a browser: an email's selection is null, and setting it throws.
    proto.setSelectionRange = function (this: HTMLInputElement, ...args: any[]) {
        if (this.type === 'email') throw new Error('InvalidStateError');
        return (real as any).apply(this, args);
    } as typeof real;
    // Alpine warns, with the whole element: kept out of the report.
    const { warn, error } = console;
    console.warn = console.error = () => {};
    try {
        await played({ case: 'emoji picker: button for another field', note: 'email', steps: [OPEN, { wait: 100 }, { click: emoji(1) }, { wait: 100 }] }, ({ note, data }) => {
            assert.match(note.value, /😀/);
            assert.deepEqual(heard.filter((item) => item !== '|'), [], 'no input, no emoji-select');
            assert.equal(data.open, true, 'and the panel stays open');
        });
    } finally {
        proto.setSelectionRange = real;
        Object.assign(console, { warn, error });
    }
    assert.ok(errors.length > 0, 'its script threw');
    errors.length = 0;
});

test("Blade's focus is on nothing shown after Escape in the search, or a pick with no field to go to (the components' is back on the button)", async () => {
    await played({ case: 'emoji picker: default', steps: [OPEN, { wait: 100 }, { key: 'Escape', on: EMOJI_SEARCH }, { wait: 100 }] }, ({ root }) => assert.equal(emojiFocus(root), 'the search, hidden'));
    await played({ case: 'emoji picker: button', steps: [OPEN, { wait: 100 }, { focus: emoji(1) }, { click: emoji(1) }, { wait: 100 }] }, ({ root }) => assert.equal(emojiFocus(root), 'button 😀, hidden'));
});
