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
let withWire = false;
Alpine.magic('wire', () =>
    withWire
        ? {
              get: (name: string) => (wire as any)[name],
              set: (name: string, value: unknown) => {
                  told.push(value);
                  heard.push(`$wire.set`);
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
            heard: heard.filter((item) => item !== '$wire.set'),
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

async function blade1(name: string, gestures: unknown[], model?: unknown) {
    withWire = model !== undefined;
    wire.tint = model ?? null;
    heard.length = 0;
    told.length = 0;
    const root = await mount(blade(name));
    await wait(20);
    await play(root, gestures as any[], steps);
    return { root, data: (Alpine as any).$data(root), field: root.querySelector(COLOR_FIELD) as HTMLInputElement, hidden: root.querySelector('input[type=hidden]') as HTMLInputElement | null };
}

test("Blade's field writes a short hex out as it is typed, so a long one cannot be typed (the components keep it short)", async () => {
    const { field, data } = await blade1('color picker: default', [
        { type: '#e', on: COLOR_FIELD },
        { type: '#ef', on: COLOR_FIELD },
        { type: '#ef4', on: COLOR_FIELD },
    ]);
    assert.equal(field.value, '#EEFF44', 'written out');
    await play(field.closest('[data-nk-color-picker]') as HTMLElement, [{ type: `${field.value}4`, on: COLOR_FIELD }], steps);
    assert.equal(field.value, '#EEFF444', 'the next digit makes it unreadable');
    assert.equal(data.hex, null);
    await cleanup();
});

test("Blade's disabled picker shows nothing of its value (the components show it)", async () => {
    const { field, data } = await blade1('color picker: disabled with a value', []);
    assert.equal(field.value, '');
    assert.equal(data.hex, null);
    await cleanup();
});

test("Blade's hidden input is empty until a change (the components' holds the value from the start)", async () => {
    const { hidden, data } = await blade1('color picker: a token, a name', []);
    assert.equal(data.hex, '#ef4444');
    assert.equal(hidden!.value, '');
    await cleanup();
});

test("Blade's palette colors with no token cannot be picked (the components pick their hex)", async () => {
    const { field, data, root } = await blade1('color picker: own colors', [{ click: COLOR_TOGGLE }, { wait: 300 }, { click: swatch('undefined #00ff88') }, { wait: 300 }]);
    assert.equal(field.value, 'brand-500', 'still the color it had');
    assert.equal(data.hex, '#ff6600');
    assert.equal(data.open, false, 'yet the palette shuts');
    void root;
    await cleanup();
});

test("Blade's x-model is never read: the hidden input holds the app's color, the field the view's (the components read the app's)", async () => {
    const host = await mount(`<div x-data="{ tint: 'red-500' }">${blade('color picker: x-model')}</div>`);
    await wait(20);
    const root = host.querySelector('[data-nk-color-picker]') as HTMLElement;
    assert.equal((root.querySelector(COLOR_FIELD) as HTMLInputElement).value, 'blue-500');
    assert.equal((root.querySelector('input[type=hidden]') as HTMLInputElement).value, 'red-500');
    (Alpine as any).$data(host).tint = 'green-500';
    await settle();
    assert.equal((root.querySelector(COLOR_FIELD) as HTMLInputElement).value, 'blue-500', 'nor its changes');
    await cleanup();
});

test("Blade sends a change twice: its hidden input's input and change, and $wire.set (the components once)", async () => {
    const { hidden } = await blade1('color picker: wire:model', [{ type: 'red-500', on: COLOR_FIELD }], '');
    assert.ok(hidden);
    assert.deepEqual(told, ['#ef4444', '#ef4444']);
    assert.deepEqual(
        heard.filter((item) => item !== '$wire.set'),
        ['|', 'input@hidden', 'change@hidden', 'input@hidden', 'change@hidden', 'input@field'],
    );
    await cleanup();
});

test("Blade's listener on the page stays once the picker is gone (the components' goes)", async () => {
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
        await blade1('color picker: default', []);
        await cleanup();
    } finally {
        document.addEventListener = add;
        document.removeEventListener = remove;
    }
    assert.equal(added.length, 1);
    assert.equal(removed.length, 0);
    assert.deepEqual(errors, []);
});

test("the components' palette is the view's (its x-data, with no colors given)", async () => {
    const { TAILWIND_COLORS } = await import('../../../packages/shared/src/color-picker.ts');
    const root = await mount(blade('color picker: default'));
    await wait(20);
    assert.deepEqual(JSON.parse(JSON.stringify((Alpine as any).$data(root).palette)), TAILWIND_COLORS);
    await cleanup();
});
