import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { freeze, likeABrowser, play, stubMotion } from '../../../packages/shared/test/live.mjs';
import { AUTOCOMPLETES, AUTOCOMPLETE_CLEAR, AUTOCOMPLETE_FIELD, autocompleteFocus, autocompleteOption } from '../../../packages/shared/test/autocompletes.mjs';

/**
 * The autocomplete (<neura::autocomplete>, its inline Alpine) as Alpine runs it: each state of
 * AUTOCOMPLETES drawn from its case in tests/fixtures/markup.json, then played (typed, the
 * debounce let run, walked with the arrows, picked with the mouse or Enter, blurred, cleared).
 * x-model states sit in an x-data that holds the app's value; wire:model states on a $wire
 * bound as Livewire binds it (x-model on the element, its get and set on $wire). Recorded with
 * the field as drawn, the focus, the app's value and what $wire was told.
 * Frozen in tests/fixtures/autocomplete-states.json (rewritten with NEURA_KIT_UPDATE_FIXTURES=1);
 * packages/{react,vue}/test/autocomplete.test.mjs replay each state.
 */

const FIXTURE = new URL('../../fixtures/autocomplete-states.json', import.meta.url);
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;
const en = JSON.parse(readFileSync(new URL('../../../packages/laravel/resources/lang/en.json', import.meta.url), 'utf8'));

likeABrowser(window);
stubMotion(window);
// The view brings the highlight into view: happy-dom's attribute selector finds the option's
// <template> first, so where it scrolls is left to the components' checks and the browser.
(window as any).Element.prototype.scrollIntoView = function () {};
// window.t, with the kit's English strings handed over as the plain HTML bundle does.
(window as any).NeuraKitPreloadedTranslations = { messages: en, locale: 'en' };
await import('../../../packages/laravel/resources/js/features/system/translations.ts');
const anchorModule: any = await import('@alpinejs/anchor');
Alpine.plugin(typeof anchorModule.default === 'function' ? anchorModule.default : anchorModule.default.default);

// wire:model as Livewire binds it (its `model` directive): x-model on the element, read from
// and written to $wire, a request sent at each set with .live. The script never calls $wire.
const wire = Alpine.reactive({ city: null as unknown });
const sets: unknown[] = [];
let withWire = false;
Alpine.magic('wire', () => assert.fail('$wire called: x-modelable binds the value'));
(Alpine as any).interceptInit((el: Element) => {
    if (!withWire) return;
    const attribute = Array.from(el.attributes).find((a) => a.name.startsWith('wire:model'));
    if (!attribute) return;
    Alpine.bind(el as HTMLElement, {
        'x-model'() {
            return {
                get: () => (wire as any)[attribute.value],
                set: (value: unknown) => {
                    sets.push(value);
                    (wire as any)[attribute.value] = value;
                },
            };
        },
    } as any);
});
start();
after(teardown);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const steps = {
    wait: async (ms: number) => {
        await wait(ms);
        await settle();
    },
};

/** The case, in an x-data holding the app's value for x-model. */
const page = (state: any) => (state.case.endsWith('x-model') ? `<div x-data='{ city: ${JSON.stringify(state.model ?? null)} }'>${blade(state.case)}</div>` : blade(state.case));

async function autocompleteStates() {
    const states: Array<Record<string, unknown>> = [];
    for (const state of AUTOCOMPLETES as any[]) {
        withWire = state.case.endsWith('wire:model');
        wire.city = state.model ?? null;
        sets.length = 0;
        const host = await mount(page(state));
        const root = state.case.endsWith('x-model') ? (host.firstElementChild as HTMLElement) : host;
        await wait(20);
        await settle();
        await play(root, state.steps, steps).catch((error: Error) => {
            throw new Error(`${state.name}: ${error.message}`);
        });
        await wait(20);
        await settle();
        const value = state.case.endsWith('x-model') ? (Alpine as any).$data(host).city : withWire ? wire.city : undefined;
        states.push({
            ...state,
            html: freeze(root).outerHTML,
            focus: autocompleteFocus(root),
            ...(value === undefined ? {} : { value }),
            ...(withWire ? { sets: [...sets] } : {}),
        });
        (document.activeElement as HTMLElement | null)?.blur?.();
        await cleanup();
        await wait(30);
    }
    return states;
}

test('the Blade autocomplete, as Alpine runs it, is frozen in autocomplete-states.json', async () => {
    const states = await autocompleteStates();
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

// What no state holds: the app's side, the options that change, the timers, what scrolls.

const FIELD = AUTOCOMPLETE_FIELD;
const field = (root: Element) => root.querySelector(FIELD) as HTMLInputElement;
const hidden = (root: Element) => (root.querySelector('input[type=hidden]') as HTMLInputElement).value;
const typeIn = (root: Element, text: string) => {
    const input = field(root);
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
};
const listShown = (root: Element) => (root.querySelector('[data-side]') as HTMLElement).style.display !== 'none';
const listed = (root: Element) => Array.from(root.querySelectorAll<HTMLElement>('[role=listbox] > li')).map((li) => li.dataset.label);
/** The autocomplete in an x-data holding the app's value. */
async function withModel(city: string, extra = '') {
    withWire = false;
    const host = await mount(`<div x-data="{ city: ${city}, typed: null }" ${extra}>${blade('autocomplete: x-model')}</div>`);
    await wait(20);
    await settle();
    return { host, app: (Alpine as any).$data(host) };
}

test('the options are followed as they change, the open list too', async () => {
    withWire = false;
    const root = await mount(blade('autocomplete: default'));
    await wait(20);
    const slot = root.querySelector('[data-slot=option]')!.parentElement!;
    const add = (value: string, label: string) => {
        const li = document.createElement('li');
        Object.assign(li.dataset, { slot: 'option', value, label });
        li.className = 'hidden';
        slot.append(li);
    };
    add('xen', 'Xenia');
    await settle();
    field(root).focus();
    typeIn(root, 'xe');
    await wait(350);
    await settle();
    assert.deepEqual(listed(root), ['Xenia']);
    add('xer', 'Xeraco');
    await wait(20);
    await settle();
    assert.deepEqual(listed(root), ['Xenia', 'Xeraco'], 'the open list');
    slot.querySelector<HTMLElement>('[data-value=xen]')!.dataset.label = 'Xenos';
    await wait(20);
    await settle();
    assert.deepEqual(listed(root), ['Xenos', 'Xeraco'], 'one renamed');
    await cleanup();
});

test("x-model: the app's value is followed as it changes", async () => {
    const { host, app } = await withModel("'par'");
    assert.deepEqual([field(host).value, hidden(host)], ['Paris', 'par']);
    app.city = 'lyo';
    await wait(20);
    await settle();
    assert.deepEqual([field(host).value, hidden(host)], ['Lyon', 'lyo']);
    app.city = null;
    await wait(20);
    await settle();
    assert.deepEqual([field(host).value, hidden(host)], ['', '']);
    await cleanup();
});

test('x-model: a value whose option comes later is drawn once it is there, and kept until then', async () => {
    const { host, app } = await withModel("'nic'");
    assert.deepEqual([field(host).value, app.city], ['', 'nic']);
    const li = document.createElement('li');
    Object.assign(li.dataset, { slot: 'option', value: 'nic', label: 'Nice' });
    host.querySelector('[data-slot=option]')!.parentElement!.append(li);
    await wait(20);
    await settle();
    assert.deepEqual([field(host).value, hidden(host), app.city], ['Nice', 'nic', 'nic']);
    await cleanup();
});

test('x-model: only a pick or a clear reaches the app; what is typed is heard with x-on:input', async () => {
    const { host, app } = await withModel("'lyo'", 'x-on:input="typed = $event.target.value"');
    await play(host, [{ focus: FIELD }, { type: 'pa', on: FIELD }, { wait: 350 }] as any[], steps);
    assert.deepEqual([app.city, app.typed], ['lyo', 'pa'], 'typed');
    await play(host, [{ blur: FIELD }, { wait: 300 }] as any[], steps);
    assert.deepEqual([app.city, field(host).value, hidden(host)], ['lyo', 'Lyon', 'lyo'], 'left: the pick stands, in the app and the field');
    await play(host, [{ focus: FIELD }, { type: 'pa', on: FIELD }, { wait: 350 }, { down: autocompleteOption(1) }, { up: autocompleteOption(1) }, { wait: 50 }] as any[], steps);
    assert.equal(app.city, 'par');
    await play(host, [{ click: AUTOCOMPLETE_CLEAR }, { wait: 20 }] as any[], steps);
    assert.equal(app.city, null);
    await cleanup();
});

test('wire:model: nothing is sent at load nor as it is typed, a pick once', async () => {
    withWire = true;
    wire.city = 'mar';
    sets.length = 0;
    const root = await mount(blade('autocomplete: wire:model'));
    await wait(20);
    await settle();
    assert.equal(field(root).value, 'Marseille');
    await play(root, [{ focus: FIELD }, { type: 'pa', on: FIELD }, { wait: 350 }] as any[], steps);
    assert.deepEqual([sets, wire.city], [[], 'mar']);
    await play(root, [{ down: autocompleteOption(1) }, { up: autocompleteOption(1) }, { wait: 50 }] as any[], steps);
    assert.deepEqual([sets, wire.city], [['par'], 'par']);
    await cleanup();
    withWire = false;
});

test('back in the field within the 250 ms of a blur, the text and the list stay', async () => {
    withWire = false;
    const root = await mount(blade('autocomplete: default'));
    await wait(20);
    await play(root, [{ focus: FIELD }, { type: 'pa', on: FIELD }, { wait: 350 }, { blur: FIELD }, { wait: 50 }, { focus: FIELD }, { wait: 300 }] as any[], steps);
    assert.equal(field(root).value, 'pa');
    assert.ok(listShown(root));
    await cleanup();
});

test('a blur drops the debounce: the list does not open once the field has left', async () => {
    withWire = false;
    const root = await mount(blade('autocomplete: default'));
    await wait(20);
    await play(root, [{ focus: FIELD }, { type: 'pa', on: FIELD }, { wait: 50 }, { blur: FIELD }, { wait: 400 }] as any[], steps);
    assert.ok(!listShown(root));
    assert.equal(field(root).value, '');
    await cleanup();
});

test('Escape shuts the list when it found nothing', async () => {
    withWire = false;
    const root = await mount(blade('autocomplete: default'));
    await wait(20);
    await play(root, [{ focus: FIELD }, { type: 'zz', on: FIELD }, { wait: 350 }] as any[], steps);
    assert.ok(listShown(root));
    await play(root, [{ key: 'Escape', on: FIELD }, { wait: 300 }] as any[], steps);
    assert.ok(!listShown(root));
    await cleanup();
});

test('the highlight is scrolled into view as the arrows walk the list', async () => {
    withWire = false;
    const root = await mount(blade('autocomplete: many options'));
    await wait(20);
    const scrolled: unknown[] = [];
    const proto = (window as any).Element.prototype;
    const was = proto.scrollIntoView;
    proto.scrollIntoView = function (this: HTMLElement, how: ScrollIntoViewOptions) {
        scrolled.push([this.getAttribute('data-option-index'), how?.block]);
    };
    const down = { key: 'ArrowDown', on: FIELD };
    await play(root, [{ focus: FIELD }, { type: 'city', on: FIELD }, { wait: 50 }, down, down, down, { key: 'ArrowUp', on: FIELD }, { wait: 20 }] as any[], steps);
    proto.scrollIntoView = was;
    assert.deepEqual(scrolled, [['0', 'nearest'], ['1', 'nearest'], ['2', 'nearest'], ['1', 'nearest']]);
    await cleanup();
});

test('taken away with its timers running: nothing runs after', async () => {
    withWire = false;
    const root = await mount(blade('autocomplete: default'));
    await wait(20);
    const data = (Alpine as any).$data(root);
    await play(root, [{ focus: FIELD }, { type: 'pa', on: FIELD }, { wait: 20 }] as any[], steps);
    await cleanup();
    await wait(400);
    assert.equal(data.open, false);
    assert.deepEqual(errors, []);
});

test('its own clear button is drawn without `clearable` too', async () => {
    withWire = false;
    const root = await mount(blade('autocomplete: default'));
    await wait(20);
    assert.ok(root.querySelector(AUTOCOMPLETE_CLEAR));
    await cleanup();
});
