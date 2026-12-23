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
 * the field as drawn, the focus, the app's value and what the script sent with $wire.set.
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

// wire:model as Livewire 3 binds it (its `model` directive): x-model on the element, read
// from and written to $wire; and $wire itself, whose set() the script also calls.
const wire = Alpine.reactive({ city: null as unknown });
const sets: unknown[] = [];
let withWire = false;
const $wire = {
    get: (name: string) => (wire as any)[name],
    set: (name: string, value: unknown) => {
        sets.push(value);
        (wire as any)[name] = value;
    },
};
Alpine.magic('wire', () => (withWire ? $wire : undefined));
(Alpine as any).interceptInit((el: Element) => {
    if (!withWire) return;
    const attribute = Array.from(el.attributes).find((a) => a.name.startsWith('wire:model'));
    if (!attribute) return;
    Alpine.bind(el as HTMLElement, {
        'x-model'() {
            return { get: () => (wire as any)[attribute.value], set: (value: unknown) => ((wire as any)[attribute.value] = value) };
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

// What the components do otherwise, each Blade's own, pinned here.

const FIELD = AUTOCOMPLETE_FIELD;
const field = (root: Element) => root.querySelector(FIELD) as HTMLInputElement;
const typeIn = (root: Element, text: string) => {
    const input = field(root);
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
};
const listShown = (root: Element) => (root.querySelector('[data-side]') as HTMLElement).style.display !== 'none';

test("Blade reads its options once: one added later is never offered (the components follow theirs)", async () => {
    withWire = false;
    const root = await mount(blade('autocomplete: default'));
    await wait(20);
    const li = document.createElement('li');
    Object.assign(li.dataset, { slot: 'option', value: 'xen', label: 'Xenia' });
    li.className = 'hidden';
    root.querySelector('[data-slot=option]')!.parentElement!.append(li);
    field(root).focus();
    typeIn(root, 'xe');
    await wait(350);
    await settle();
    assert.equal(root.querySelectorAll('[role=listbox] > li').length, 0, 'not offered');
    assert.match(root.querySelector('[data-side]')!.textContent!, /no results found/);
    await cleanup();
});

test("Blade reads the app's x-model once: a value set later never reaches the field (the components follow it)", async () => {
    withWire = false;
    const host = await mount(`<div x-data="{ city: 'par' }">${blade('autocomplete: x-model')}</div>`);
    await wait(20);
    await settle();
    assert.equal(field(host).value, 'Paris');
    (Alpine as any).$data(host).city = 'lyo';
    await wait(20);
    await settle();
    assert.equal(field(host).value, 'Paris', 'the field keeps the old label');
    assert.equal((host.querySelector('input[type=hidden]') as HTMLInputElement).value, 'par', 'and the hidden input the old value');
    await cleanup();
});

test("Blade's typing reaches the app's value (x-model hears the field's input events; the components send a pick or a clear only)", async () => {
    withWire = false;
    const host = await mount(`<div x-data="{ city: 'lyo' }">${blade('autocomplete: x-model')}</div>`);
    await wait(20);
    field(host).focus();
    typeIn(host, 'pa');
    await settle();
    assert.equal((Alpine as any).$data(host).city, 'pa', 'what was typed, not a value it offers');
    await cleanup();

    withWire = true;
    wire.city = 'mar';
    const root = await mount(blade('autocomplete: wire:model'));
    await wait(20);
    field(root).focus();
    typeIn(root, 'pa');
    await settle();
    assert.equal(wire.city, 'pa', 'with wire:model too');
    await cleanup();
    withWire = false;
});

test("Blade sends the value it read back to $wire as it loads (the components send nothing until a change)", async () => {
    withWire = true;
    wire.city = 'mar';
    sets.length = 0;
    const root = await mount(blade('autocomplete: wire:model'));
    await wait(20);
    await settle();
    assert.deepEqual(sets, ['mar']);
    assert.equal(field(root).value, 'Marseille');
    await cleanup();
    withWire = false;
});

test("Blade's blur timer is not stopped by the focus: back in the field within 250 ms, the text goes and the list shuts (the components keep both)", async () => {
    withWire = false;
    const root = await mount(blade('autocomplete: default'));
    await wait(20);
    field(root).focus();
    typeIn(root, 'pa');
    await wait(350);
    await settle();
    field(root).blur();
    await wait(50);
    field(root).focus();
    await settle();
    assert.ok(listShown(root), 'shown again on the focus');
    await wait(300);
    await settle();
    assert.equal(document.activeElement, field(root), 'the field has the focus');
    assert.equal(field(root).value, '', 'its text gone');
    assert.ok(!listShown(root), 'the list shut');
    await cleanup();
});

test("Blade's debounce outlives the blur: the list opens after the field lost the focus (the components drop it)", async () => {
    withWire = false;
    const root = await mount(blade('autocomplete: default'));
    await wait(20);
    field(root).focus();
    typeIn(root, 'pa');
    await wait(350);
    await play(root, [{ down: autocompleteOption(1) }, { up: autocompleteOption(1) }] as any[], steps);
    await wait(300);
    await settle();
    field(root).focus();
    typeIn(root, 'Par');
    field(root).blur();
    await wait(400);
    await settle();
    assert.notEqual(document.activeElement, field(root));
    assert.equal(field(root).value, 'Paris', 'the label back');
    assert.ok(listShown(root), 'and the list open, the field blurred');
    await cleanup();
});

test("Blade's Escape cannot shut the list when it found nothing (the components shut it)", async () => {
    withWire = false;
    const root = await mount(blade('autocomplete: default'));
    await wait(20);
    field(root).focus();
    typeIn(root, 'zz');
    await wait(350);
    await settle();
    assert.ok(listShown(root));
    field(root).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await wait(50);
    await settle();
    assert.ok(listShown(root), 'still shown');
    await cleanup();
});

test("Blade never scrolls the highlight into view: its search starts from the field (`this.$el` there), which holds no option (the components scroll it)", async () => {
    withWire = false;
    const root = await mount(blade('autocomplete: many options'));
    await wait(20);
    const scrolled: string[] = [];
    const proto = (window as any).Element.prototype;
    const was = proto.scrollIntoView;
    proto.scrollIntoView = function () {
        scrolled.push((this as Element).outerHTML.slice(0, 40));
    };
    // The spy hears a call: what the script would make, had it found the option.
    root.querySelector('[role=listbox] > li')!.scrollIntoView();
    assert.equal(scrolled.length, 1, 'the spy hears');
    scrolled.length = 0;
    field(root).focus();
    typeIn(root, 'city');
    await wait(50);
    await settle();
    for (let i = 0; i < 9; i++) field(root).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    await wait(50);
    await settle();
    proto.scrollIntoView = was;
    assert.ok(root.querySelector('[role=listbox] > li[aria-selected=true]'), 'an option highlighted');
    assert.deepEqual(scrolled, [], 'nothing scrolled');
    await cleanup();
});

test("Blade draws its own clear button without `clearable` (kept: the view's markup)", async () => {
    withWire = false;
    const root = await mount(blade('autocomplete: default'));
    await wait(20);
    assert.ok(root.querySelector(AUTOCOMPLETE_CLEAR), 'drawn');
    await cleanup();
});
