import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { freeze, likeABrowser, play, stubMotion } from '../../../packages/shared/test/live.mjs';
import { PHONES, PHONE_FIELD, PHONE_TRIGGER, phoneFocus, preferredCountry } from '../../../packages/shared/test/phones.mjs';
import { checkTyped, PASTED, SAVED } from '../../../packages/shared/test/phone-behaviour.mjs';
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

async function played(html: string, gestures: unknown[], model?: unknown) {
    withWire = model !== undefined;
    wire.phone = model ?? null;
    told.length = 0;
    sent.length = 0;
    const root = await mount(html);
    await wait(20);
    await play(root, gestures as any[], steps);
    return { root, data: (Alpine as any).$data(root), field: root.querySelector(PHONE_FIELD) as HTMLInputElement };
}
const country = (root: HTMLElement) => root.querySelector(`${PHONE_TRIGGER} span`)!.textContent;

test('each key is formatted as it comes: no frame shows it unformatted', async () => {
    const { field } = await played(blade('phone input: a name, France'), [{ type: '6 12', on: PHONE_FIELD }]);
    field.value = '6 123';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    // Alpine's effects done (microtasks), no timer yet: what the next frame shows.
    for (let i = 0; i < 10; i++) await Promise.resolve();
    assert.equal(field.value, '6 12 3');
    await cleanup();
});

test('a plain wire:model waits for the next request, only .live sends at once; nothing is sent at load', async () => {
    const plain = blade('phone input: wire:model');
    const live = plain.replace('wireModelLive: false', 'wireModelLive: true');
    assert.notEqual(live, plain);
    for (const [html, expected] of [[plain, false], [live, true]] as const) {
        const { root } = await played(html, [], '+33 6 12 34 56 78');
        assert.deepEqual(told, [], 'the app keeps its own words');
        await play(root, [{ focus: PHONE_FIELD }, { type: '61', on: PHONE_FIELD }, { type: '612', on: PHONE_FIELD }, { blur: PHONE_FIELD }], steps);
        assert.deepEqual(told, ['+3361', '+33612']);
        assert.deepEqual(sent, [expected, expected]);
        await cleanup();
    }
});

test('wire:model.blur sends once the field is left, or a country picked; not twice', async () => {
    const html = blade('phone input: wire:model').replace('wireModelLazy: false', 'wireModelLazy: true');
    const { root } = await played(html, [{ focus: PHONE_FIELD }, { type: '2', on: PHONE_FIELD }, { type: '20', on: PHONE_FIELD }], '');
    assert.deepEqual([told, sent], [['+12', '+120'], [false, false]]);
    await play(root, [{ blur: PHONE_FIELD }, { focus: PHONE_FIELD }, { blur: PHONE_FIELD }], steps);
    assert.deepEqual([told, sent], [['+12', '+120', '+120'], [false, false, true]]);
    await play(root, [{ click: PHONE_TRIGGER }, { wait: 300 }, { click: preferredCountry(3) }, { wait: 300 }], steps);
    assert.deepEqual([told.at(-1), sent.at(-1), told.length], ['+3320', true, 4]);
    await cleanup();
});

test("x-model gives the field the app's number, and its changes; what is typed goes back to it", async () => {
    const host = await mount(`<div x-data="{ phone: '+447911123456' }">${blade('phone input: x-model')}</div>`);
    await wait(20);
    const root = host.querySelector('[data-nk-phone-input]') as HTMLElement;
    const field = root.querySelector(PHONE_FIELD) as HTMLInputElement;
    const hidden = root.querySelector('input[type=hidden]') as HTMLInputElement;
    const app = (Alpine as any).$data(host);
    assert.deepEqual([field.value, hidden.value, country(root)], ['7911 123456', '+447911123456', '🇬🇧']);
    app.phone = '+33612345678';
    await settle();
    assert.deepEqual([field.value, hidden.value, country(root)], ['6 12 34 56 78', '+33612345678', '🇫🇷']);
    app.phone = null;
    await settle();
    assert.deepEqual([field.value, hidden.value, country(root)], ['', '', '🇫🇷']);
    await play(root, [{ type: '0612345678', on: PHONE_FIELD }], steps);
    assert.deepEqual([field.value, hidden.value, app.phone], ['6 12 34 56 78', '+33612345678', '+33612345678']);
    await cleanup();
    assert.deepEqual(errors, []);
});

test('what is typed goes where the caret is, and + or 00 names a country', async () => {
    const html = (code: string) => blade('phone input: wire:model').replace(/defaultCountry: '\w+'/, `defaultCountry: '${code}'`);
    let root: HTMLElement;
    const sent = () => (root.querySelector('input[type=hidden]') as HTMLInputElement).value;
    await checkTyped({
        async open(code: string, value: string) {
            const shown = await played(html(code), value ? [{ type: value, on: PHONE_FIELD }] : [], '');
            root = shown.root;
            return shown.field;
        },
        does: async (fn: () => void) => {
            fn();
            await settle();
        },
        sent,
        close: cleanup,
    });
    for (const [code, text, number, flag] of PASTED as string[][]) {
        ({ root } = await played(html(code), [{ type: text, on: PHONE_FIELD }], ''));
        assert.deepEqual([sent(), country(root)], [number, flag], `${code} ${text}`);
        await cleanup();
    }
    assert.deepEqual(errors, []);
});

test("the app's number is not changed by being shown; one as dialled inside its country is sent as from abroad", async () => {
    for (const [code, value, full, shown] of SAVED as string[][]) {
        const html = blade('phone input: wire:model').replace(/defaultCountry: '\w+'/, `defaultCountry: '${code}'`);
        const { root } = await played(html, [{ focus: PHONE_FIELD }, { blur: PHONE_FIELD }], value);
        const hidden = root.querySelector('input[type=hidden]') as HTMLInputElement;
        assert.deepEqual([hidden.value, country(root), told], [full, shown, []], `${value}, ${code}`);
        await cleanup();
    }
    assert.deepEqual(errors, []);
});

test("the components' countries are the script's", async () => {
    const { PHONE_COUNTRIES } = await import('../../../packages/shared/src/phone-input.ts');
    const { COUNTRIES } = await import('../../../packages/laravel/resources/js/features/forms/phone-input.ts');
    const plain = (list: any[]) => list.map((country) => ({ ...country, pattern: country.pattern?.source, areas: country.areas?.source }));
    assert.equal(PHONE_COUNTRIES.length, COUNTRIES.length);
    assert.deepEqual(plain(PHONE_COUNTRIES), plain(COUNTRIES));
});
