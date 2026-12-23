import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { freeze, likeABrowser, play, stubMotion } from '../../../packages/shared/test/live.mjs';
import { PHONES, PHONE_FIELD, PHONE_SEARCH, PHONE_TRIGGER, phoneFocus } from '../../../packages/shared/test/phones.mjs';
import '../../../packages/laravel/resources/js/features/forms/phone-input.ts';

/**
 * The phone input (<neura::phone-input>, its Alpine script packages/laravel/resources/js/features/forms/
 * phone-input.ts) as Alpine runs it: each state of PHONES drawn from its case in
 * tests/fixtures/markup.json, then played (typed, blurred, the countries opened, searched,
 * walked with the arrows, picked; the app's number changed through $wire). Recorded with the
 * field as drawn, the focus and what $wire was told. Frozen in tests/fixtures/phone-states.json
 * (rewritten with NEURA_KIT_UPDATE_FIXTURES=1); packages/{react,vue}/test/phone-input.test.mjs
 * replay each state.
 */

const FIXTURE = new URL('../../fixtures/phone-states.json', import.meta.url);
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;

likeABrowser(window);
const motion = stubMotion(window);
// $wire as Livewire gives it to the script: get, set, and a value Alpine can watch.
const wire = Alpine.reactive({ phone: null as unknown });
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
    wait: async (ms: number) => {
        await wait(ms);
        await settle();
    },
    sync: async (next: { value: unknown }) => {
        wire.phone = next.value;
        await settle();
    },
};

async function phoneStates() {
    const states: Array<Record<string, unknown>> = [];
    for (const state of PHONES as any[]) {
        motion.reset();
        if (state.manual) motion.manual(true, null, { now: true });
        withWire = 'model' in state;
        wire.phone = state.model ?? null;
        told.length = 0;
        const root = await mount(blade(state.case));
        await wait(20);
        await settle();
        await play(root, state.steps, steps).catch((error) => {
            throw new Error(`${state.name}: ${error.message}`);
        });
        await wait(20);
        await settle();
        states.push({ ...state, html: freeze(root).outerHTML, focus: phoneFocus(root), ...(withWire ? { changes: [...told] } : {}) });
        if (state.manual) motion.manual(false);
        (document.activeElement as HTMLElement | null)?.blur?.();
        await cleanup();
        await wait(10);
    }
    return states;
}

test('the Blade phone input, as Alpine runs it, is frozen in phone-states.json', async () => {
    const states = await phoneStates();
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
    wire.phone = model ?? null;
    told.length = 0;
    const root = await mount(blade(name));
    await wait(20);
    await play(root, gestures as any[], steps);
    return { root, data: (Alpine as any).$data(root), field: root.querySelector(PHONE_FIELD) as HTMLInputElement };
}

test("Blade's field shows each key unformatted until a task later (the components format it at once)", async () => {
    const { field } = await blade1('phone input: a name, France', [{ type: '6 12', on: PHONE_FIELD }, { wait: 20 }]);
    assert.equal(field.value, '6 12');
    field.value = '6 123';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    // Alpine's effects done (microtasks), its $nextTick not yet (a timer): what the next frame shows.
    for (let i = 0; i < 10; i++) await Promise.resolve();
    assert.equal(field.value, '6 123', 'as typed, for a frame');
    await wait(10);
    assert.equal(field.value, '6 12 3', 'formatted by its $nextTick');
    await cleanup();
});

test("Blade's placeholder is always replaced by the country's example (the components show it)", async () => {
    const { field } = await blade1('phone input: placeholders, its attributes', []);
    assert.equal(field.getAttribute('placeholder'), '(201) 555-0123');
    await cleanup();
});

test("Blade's field keeps its number when the app empties it (the components' empties)", async () => {
    const { field, data } = await blade1('phone input: wire:model', [{ sync: { value: '' } }, { wait: 50 }], '+33612345678');
    assert.equal(field.value, '6 12 34 56 78');
    assert.equal(data.fullNumber, '+33612345678');
    await cleanup();
});

test("Blade reads +1 as Canada, whatever the country picked (the components keep the one picked)", async () => {
    const { root } = await blade1('phone input: wire:model', [{ sync: { value: '+12015550123' } }, { wait: 50 }], '');
    assert.equal((root.querySelector(PHONE_TRIGGER) as HTMLElement).textContent!.replace(/\s+/g, ' ').trim(), '🇨🇦 +1');
    await cleanup();
});

test("Blade's search of spaces hides the preferred countries (the components show them all)", async () => {
    const { root } = await blade1('phone input: default', [{ click: PHONE_TRIGGER }, { wait: 300 }, { type: ' ', on: PHONE_SEARCH }]);
    const names = [...root.querySelectorAll('.overflow-y-auto button')].map((button) => button.children[1].textContent);
    assert.equal(names.includes('France'), false, 'no France');
    assert.equal(names.includes('Algeria'), true);
    await cleanup();
});

test("Blade's highlight stays past a shorter list, and the arrows make it NaN over no country (the components start it at the top)", async () => {
    const { data } = await blade1('phone input: default', [
        { click: PHONE_TRIGGER },
        { wait: 300 },
        ...Array.from({ length: 7 }, () => ({ key: 'ArrowDown', on: PHONE_SEARCH })),
        { type: 'germ', on: PHONE_SEARCH },
        { key: 'Enter', on: PHONE_SEARCH },
    ]);
    assert.equal(data.focusedIndex, 7);
    assert.equal(data.selectedCountry.code, 'US', 'Enter picks nothing');
    assert.equal(data.open, true);
    await play(data.$el, [{ type: 'zzz', on: PHONE_SEARCH }, { key: 'ArrowDown', on: PHONE_SEARCH }, { type: '', on: PHONE_SEARCH }, { key: 'ArrowDown', on: PHONE_SEARCH }], steps);
    assert.ok(Number.isNaN(data.focusedIndex), 'NaN, and the arrows no longer move it');
    await cleanup();
    assert.deepEqual(errors, []);
});

test("the components' countries are the script's", async () => {
    const { PHONE_COUNTRIES } = await import('../../../packages/shared/src/phone-input.ts');
    const { COUNTRIES } = await import('../../../packages/laravel/resources/js/features/forms/phone-input.ts');
    const plain = (list: any[]) => list.map((country) => ({ ...country, pattern: country.pattern?.source }));
    assert.equal(PHONE_COUNTRIES.length, COUNTRIES.length);
    assert.deepEqual(plain(PHONE_COUNTRIES), plain(COUNTRIES));
});
