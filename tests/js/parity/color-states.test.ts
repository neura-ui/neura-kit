import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { freeze, likeABrowser, play, stubMotion } from '../../../packages/shared/test/live.mjs';
import { COLORS, COLOR_FIELD, COLOR_TOGGLE, colorFocus, listenColors, swatch } from '../../../packages/shared/test/colors.mjs';
import '../../../packages/laravel/resources/js/features/forms/color-picker.ts';

/**
 * The color picker (<neura::color-picker>, its Alpine script packages/laravel/resources/js/features/forms/
 * color-picker.ts) as Alpine runs it: each state of COLORS drawn from its case in
 * tests/fixtures/markup.json, then played (typed, opened, searched, picked, emptied; the
 * app's value changed through $wire). Recorded with the picker as drawn, its hex, the focus,
 * what the page heard and what $wire was told. Frozen in tests/fixtures/color-states.json
 * (rewritten with NEURA_KIT_UPDATE_FIXTURES=1); packages/{react,vue}/test/color-picker.test.mjs
 * replay each state.
 */

const FIXTURE = new URL('../../fixtures/color-states.json', import.meta.url);
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;

likeABrowser(window);
const motion = stubMotion(window);
const heard = listenColors(window);
// $wire as Livewire gives it to the script: get, set, and a value Alpine can watch.
const wire = Alpine.reactive({ tint: null as unknown });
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
        await fn();
    },
    wait: async (ms: number) => {
        await wait(ms);
        await settle();
    },
    sync: async (next: { value: unknown }) => {
        wire.tint = next.value;
        await settle();
    },
};

async function colorStates() {
    const states: Array<Record<string, unknown>> = [];
    for (const state of COLORS as any[]) {
        motion.reset();
        if (state.manual) motion.manual(true, null, { now: true });
        withWire = 'model' in state;
        wire.tint = state.model ?? null;
        heard.length = 0;
        told.length = 0;
        const root = await mount(blade(state.case));
        await wait(20);
        await settle();
        await play(root, state.steps, steps).catch((error) => {
            throw new Error(`${state.name}: ${error.message}`);
        });
        await wait(20);
        await settle();
        states.push({
            ...state,
            html: freeze(root).outerHTML,
            hex: (Alpine as any).$data(root).hex,
            focus: colorFocus(root),
            heard: [...heard],
            ...(withWire ? { changes: [...told] } : {}),
        });
        if (state.manual) motion.manual(false);
        (document.activeElement as HTMLElement | null)?.blur?.();
        await cleanup();
        await wait(10);
    }
    return states;
}

test('the Blade color picker, as Alpine runs it, is frozen in color-states.json', async () => {
    const states = await colorStates();
    assert.deepEqual(errors, []);

    const json = `${JSON.stringify(states, null, 4)}\n`;
    if (process.env.NEURA_KIT_UPDATE_FIXTURES) {
        writeFileSync(FIXTURE, json);
        return;
    }

    const known = JSON.parse(readFileSync(FIXTURE, 'utf8'));
    assert.deepEqual(states.map((s) => s.name), known.map((s: any) => s.name), 'The states changed: rewrite the fixture.');
    states.forEach((state, i) => assert.deepEqual(state, known[i], `${state.name}: the Blade view or its Alpine code changed; rewrite the fixture (NEURA_KIT_UPDATE_FIXTURES=1) and bring React and Vue in line.`));
});

async function played(html: string, gestures: unknown[], model?: unknown) {
    withWire = model !== undefined;
    wire.tint = model ?? null;
    heard.length = 0;
    told.length = 0;
    sent.length = 0;
    const root = await mount(html);
    await wait(20);
    await play(root, gestures as any[], steps);
    return { root, data: (Alpine as any).$data(root), field: root.querySelector(COLOR_FIELD) as HTMLInputElement, hidden: root.querySelector('input[type=hidden]') as HTMLInputElement };
}
/** Typed as a person does: each key after what the field shows. */
async function typed(root: HTMLElement, text: string) {
    const field = root.querySelector(COLOR_FIELD) as HTMLInputElement;
    await play(root, [{ type: '', on: COLOR_FIELD }], steps);
    for (const key of text) await play(root, [{ type: field.value + key, on: COLOR_FIELD }], steps);
}

test('a hex typed key by key over a color the app holds stays as typed', async () => {
    const { root, field } = await played(blade('color picker: wire:model'), [], '#ef4444');
    await typed(root, '#1a2b3c');
    assert.equal(field.value, '#1A2B3C');
    assert.equal(wire.tint, '#1a2b3c');
    await cleanup();
});

test('a plain wire:model waits for the next request, only .live sends at once; nothing is sent at load', async () => {
    const view = blade('color picker: wire:model');
    for (const [html, live] of [[view, false], [view.replace('wire:model="tint"', 'wire:model.live="tint"'), true]] as const) {
        const { root } = await played(html, [], 'red-500');
        assert.deepEqual(told, [], 'the app keeps its own words');
        await play(root, [{ type: 'blue-500', on: COLOR_FIELD }, { click: COLOR_TOGGLE }, { wait: 300 }, { click: swatch('green-500 #22c55e') }], steps);
        assert.deepEqual(told, ['#3b82f6', '#22c55e']);
        assert.deepEqual(sent, [live, live]);
        await cleanup();
    }
});

test('wire:model.blur hears the field left, and a color picked, on its hidden input', async () => {
    const { root, hidden } = await played(blade('color picker: wire:model'), [], '');
    let left = 0;
    hidden.addEventListener('blur', () => left++);
    await play(root, [{ focus: COLOR_FIELD }, { type: 'red-500', on: COLOR_FIELD }], steps);
    assert.equal(left, 0);
    await play(root, [{ blur: COLOR_FIELD }], steps);
    assert.equal(left, 1);
    await play(root, [{ click: swatch('green-500 #22c55e') }], steps);
    assert.equal(left, 2);
    await cleanup();
});

test("x-model gives the picker the app's color, and its changes", async () => {
    const host = await mount(`<div x-data="{ tint: 'red-500' }">${blade('color picker: x-model')}</div>`);
    await wait(20);
    const root = host.querySelector('[data-nk-color-picker]') as HTMLElement;
    const [field, hidden] = [root.querySelector(COLOR_FIELD) as HTMLInputElement, root.querySelector('input[type=hidden]') as HTMLInputElement];
    const app = (Alpine as any).$data(host);
    assert.deepEqual([field.value, hidden.value, app.tint], ['red-500', '#ef4444', 'red-500'], 'read, not written');
    app.tint = 'green-500';
    await settle();
    assert.deepEqual([field.value, hidden.value], ['green-500', '#22c55e']);
    app.tint = null;
    await settle();
    assert.deepEqual([field.value, hidden.value], ['', '']);
    await typed(root, '#1a2b3c');
    assert.deepEqual([field.value, hidden.value, app.tint], ['#1A2B3C', '#1a2b3c', '#1a2b3c']);
    await cleanup();
});

test("x-model with no color yet: the view's value shows, and a form sends it", async () => {
    const host = await mount(`<div x-data="{ tint: '' }">${blade('color picker: x-model')}</div>`);
    await wait(20);
    assert.equal((host.querySelector(COLOR_FIELD) as HTMLInputElement).value, 'blue-500');
    assert.equal((host.querySelector('input[type=hidden]') as HTMLInputElement).value, '#3b82f6');
    await cleanup();
});

test('a disabled picker follows the app', async () => {
    const { root, field } = await played(blade('color picker: wire:model').replace('disabled: false', 'disabled: true'), [], 'red-500');
    assert.equal(field.value, 'red-500');
    await play(root, [{ sync: { value: '#0000ff' } }, { click: COLOR_TOGGLE }], steps);
    assert.equal(field.value, '#0000FF');
    assert.equal((Alpine as any).$data(root).open, false);
    await cleanup();
});

test('its listener on the page goes with it', async () => {
    const added: unknown[] = [];
    const removed: unknown[] = [];
    const add = document.addEventListener;
    const remove = document.removeEventListener;
    document.addEventListener = function (this: Document, type: string, fn: any, options?: any) {
        if (type === 'click') added.push(fn);
        return add.call(this, type, fn, options);
    } as typeof document.addEventListener;
    document.removeEventListener = function (this: Document, type: string, fn: any, options?: any) {
        if (type === 'click') removed.push(fn);
        return remove.call(this, type, fn, options);
    } as typeof document.removeEventListener;
    try {
        await played(blade('color picker: default'), []);
        await cleanup();
    } finally {
        document.addEventListener = add;
        document.removeEventListener = remove;
    }
    assert.equal(added.length, 1);
    assert.deepEqual(removed, added);
    assert.deepEqual(errors, []);
});

test("the components' palette is the view's (its x-data, with no colors given)", async () => {
    const { TAILWIND_COLORS } = await import('../../../packages/shared/src/color-picker.ts');
    const root = await mount(blade('color picker: default'));
    await wait(20);
    assert.deepEqual(JSON.parse(JSON.stringify((Alpine as any).$data(root).palette)), TAILWIND_COLORS);
    await cleanup();
});
