import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { freeze, likeABrowser, play, stubMotion } from '../../../packages/shared/test/live.mjs';
import { TAGS, TAGS_FIELD, tagsFocus, tagsSuggestion, tagsTag, widePage } from '../../../packages/shared/test/tags.mjs';

/**
 * The tags input (<neura::tags-input>, its inline Alpine) as Alpine runs it: each state of TAGS
 * drawn from its case in tests/fixtures/markup.json, then played (typed, sent with Enter or a
 * split key, blurred, pasted, its suggestions walked and taken, its tags removed, cleared and
 * dragged; the app's tags changed through $wire). wire:model states on a $wire as Livewire
 * gives it (get, set, $watch, $commit; x-model bound where the attribute lands). Recorded with
 * the field as drawn, the focus and what $wire was told. Frozen in tests/fixtures/tags-states.json
 * (rewritten with NEURA_KIT_UPDATE_FIXTURES=1); packages/{react,vue}/test/tags-input.test.mjs
 * replay each state.
 */

const FIXTURE = new URL('../../fixtures/tags-states.json', import.meta.url);
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;
const en = JSON.parse(readFileSync(new URL('../../../packages/laravel/resources/lang/en.json', import.meta.url), 'utf8'));

likeABrowser(window);
const motion = stubMotion(window);
widePage(window);
// The tag's drop handler names `event`, the browser's window.event (happy-dom has none).
(globalThis as any).event = undefined;
// The counter's x-text writes a number: a browser draws 0 as "0", happy-dom's textContent
// draws nothing for any falsy value.
const textContent = Object.getOwnPropertyDescriptor(window.Element.prototype, 'textContent')!;
Object.defineProperty(window.Element.prototype, 'textContent', {
    configurable: true,
    get: textContent.get,
    set(value: unknown) {
        textContent.set!.call(this, value === null || value === undefined ? '' : String(value));
    },
});
// window.t, with the kit's English strings handed over as the plain HTML bundle does.
(window as any).NeuraKitPreloadedTranslations = { messages: en, locale: 'en' };
await import('../../../packages/laravel/resources/js/features/system/translations.ts');
const anchorModule: any = await import('@alpinejs/anchor');
Alpine.plugin(typeof anchorModule.default === 'function' ? anchorModule.default : anchorModule.default.default);

// $wire as Livewire 3 gives it to the script, and wire:model bound as Livewire binds it (its
// `model` directive: x-model on the element that has the attribute, read from and written to $wire).
const wire = Alpine.reactive({ tags: null as unknown });
const sets: unknown[] = [];
let withWire = false;
const $wire = {
    get: (name: string) => (wire as any)[name],
    set: (name: string, value: unknown) => {
        sets.push(JSON.parse(JSON.stringify(value)));
        (wire as any)[name] = value;
    },
    $commit: () => sets.push('commit'),
    $watch: (name: string, callback: (value: unknown) => void) => {
        let first = true;
        Alpine.effect(() => {
            const value = JSON.parse(JSON.stringify((wire as any)[name] ?? null));
            if (first) {
                first = false;
                return;
            }
            queueMicrotask(() => callback((wire as any)[name]));
            return value;
        });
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
    sync: async (next: { value: unknown }) => {
        wire.tags = next.value;
        await settle();
    },
};

async function tagsStates() {
    const states: Array<Record<string, unknown>> = [];
    for (const state of TAGS as any[]) {
        motion.reset();
        if (state.manual) motion.manual(true, null, { now: true });
        withWire = 'model' in state;
        wire.tags = state.model ?? null;
        sets.length = 0;
        const root = await mount(blade(state.case));
        await wait(20);
        await settle();
        await play(root, state.steps, steps).catch((error: Error) => {
            throw new Error(`${state.name}: ${error.message}`);
        });
        // The suggestions' and the message's transitions (Alpine's x-transition) at an end,
        // unless the frames are counted by hand.
        await wait(state.manual ? 20 : 250);
        await settle();
        states.push({ ...state, html: freeze(root).outerHTML, focus: tagsFocus(root), ...(withWire ? { sets: [...sets], value: JSON.parse(JSON.stringify(wire.tags)) } : {}) });
        if (state.manual) motion.manual(false);
        (document.activeElement as HTMLElement | null)?.blur?.();
        await cleanup();
        await wait(20);
    }
    return states;
}

test('the Blade tags input, as Alpine runs it, is frozen in tags-states.json', async () => {
    const states = await tagsStates();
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

const field = (root: Element) => root.querySelector(TAGS_FIELD) as HTMLInputElement;
const typeIn = (root: Element, text: string) => {
    const input = field(root);
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
};
const enter = (root: Element) => field(root).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
const tags = (root: Element) => Array.from(root.querySelectorAll('.flex-wrap > div')).map((tag) => tag.querySelector('span')!.textContent);

async function blade1(name: string, gestures: unknown[] = [], model?: unknown) {
    withWire = model !== undefined;
    wire.tags = model ?? null;
    sets.length = 0;
    const root = await mount(blade(name));
    await wait(20);
    await play(root, gestures as any[], steps);
    return root;
}

test("x-model: the app's tags are drawn, each change sent, its own changes followed", async () => {
    withWire = false;
    const host = await mount(`<div x-data="{ tags: ['vue', 'react'] }">${blade('tags input: x-model')}</div>`);
    await wait(20);
    await settle();
    assert.deepEqual(tags(host), ['vue', 'react']);
    field(host).focus();
    typeIn(host, 'svelte');
    enter(host);
    await wait(20);
    await settle();
    assert.deepEqual(tags(host), ['vue', 'react', 'svelte']);
    assert.deepEqual((Alpine as any).$data(host).tags, ['vue', 'react', 'svelte']);

    (Alpine as any).$data(host).tags = ['blade'];
    await settle();
    assert.deepEqual(tags(host), ['blade']);
    assert.deepEqual(errors, []);
    await cleanup();
});

test('x-model: an app that holds nothing, or one tag, gives a list', async () => {
    withWire = false;
    for (const [held, drawn] of [['null', []], ["''", []], ["'vue'", ['vue']]] as Array<[string, string[]]>) {
        const host = await mount(`<div x-data="{ tags: ${held} }">${blade('tags input: x-model')}</div>`);
        await wait(20);
        await settle();
        assert.deepEqual(tags(host), drawn, held);
        field(host).focus();
        typeIn(host, 'react');
        enter(host);
        await wait(20);
        await settle();
        assert.deepEqual((Alpine as any).$data(host).tags, [...drawn, 'react'], held);
        await cleanup();
    }
    assert.deepEqual(errors, []);
});

test('two on a page: each field names its own message', async () => {
    const root = await mount(`<div>${blade('tags input: one starting tag')}${blade('tags input: one starting tag')}</div>`);
    await wait(20);
    await settle();
    const [first, second] = Array.from(root.children) as HTMLElement[];
    const message = (input: Element) => input.querySelector('.text-red-600') as HTMLElement;
    assert.notEqual(message(first).id, message(second).id);
    typeIn(second, 'vue');
    enter(second);
    await settle();
    assert.equal(field(second).getAttribute('aria-describedby'), message(second).id);
    assert.equal(field(first).getAttribute('aria-describedby'), '');
    await cleanup();
});

test("Blade's wire:model.live never commits: the attribute is on the inner box, not the root its script reads (kept: $wire.set sends anyway)", async () => {
    const root = await blade1('tags input: wire:model.live, suggestions', [{ focus: TAGS_FIELD }, { type: 'svelte', on: TAGS_FIELD }, { key: 'Enter', on: TAGS_FIELD }], []);
    await settle();
    // The tags read as it loads are sent back first (its watch sees them come in).
    assert.deepEqual(sets, [[], ['svelte']], 'set, no $commit');
    await cleanup();
    withWire = false;
});

test("Blade's sorted tags never reach the app: the sort's own change is skipped as a sync (the components send them)", async () => {
    withWire = true;
    wire.tags = [];
    sets.length = 0;
    const root = await mount(blade('tags input: wire:model, sorted'));
    await wait(20);
    await play(root, [{ focus: TAGS_FIELD }, { type: 'b', on: TAGS_FIELD }, { key: 'Enter', on: TAGS_FIELD }, { type: 'a', on: TAGS_FIELD }, { key: 'Enter', on: TAGS_FIELD }] as any[], steps);
    await wait(50);
    await settle();
    assert.deepEqual(tags(root), ['a', 'b'], 'drawn sorted');
    assert.deepEqual(sets, [[], ['b']], 'a never sent');
    assert.deepEqual(wire.tags, ['b']);
    await cleanup();
    withWire = false;
});

test("Blade's suggestion taken with the mouse also adds what was typed (the blur first); held a little, only that (the components add the suggestion alone)", async () => {
    let root = await blade1('tags input: a name, suggestions, three at most', [{ focus: TAGS_FIELD }, { type: 're', on: TAGS_FIELD }, { wait: 250 }, { down: tagsSuggestion(1) }, { up: tagsSuggestion(1) }]);
    await wait(200);
    await settle();
    assert.deepEqual(tags(root), ['re', 'react'], 'a quick click: both');
    await cleanup();

    root = await blade1('tags input: a name, suggestions, three at most', [{ focus: TAGS_FIELD }, { type: 're', on: TAGS_FIELD }, { wait: 250 }, { down: tagsSuggestion(1) }, { wait: 200 }, { up: tagsSuggestion(1) }]);
    await wait(200);
    await settle();
    assert.deepEqual(tags(root), ['re'], 'held: only what was typed');
    await cleanup();
});

test("Blade's paste ending in a split key makes one tag of it all (the components split it)", async () => {
    const root = await blade1('tags input: default', [{ focus: TAGS_FIELD }, { together: [{ paste: 'vue,react,', on: TAGS_FIELD }, { type: 'vue,react,', on: TAGS_FIELD }] }, { wait: 50 }]);
    await settle();
    assert.deepEqual(tags(root), ['vue,react']);
    await cleanup();
});

test("Blade's paste loses the parts it refuses: the field is emptied first (the components keep them in the field)", async () => {
    const root = await blade1('tags input: rules', [{ focus: TAGS_FIELD }, { together: [{ paste: 'ok,a,abcdef', on: TAGS_FIELD }, { type: 'ok,a,abcdef', on: TAGS_FIELD }] }, { wait: 50 }]);
    await settle();
    assert.deepEqual(tags(root), ['ok']);
    assert.equal(field(root).value, '', 'nothing left to fix');
    await cleanup();
});

test("Blade's tag dropped on itself, or outside, stays faded (the components let it go)", async () => {
    const root = await blade1('tags input: default', [
        { focus: TAGS_FIELD },
        ...['a', 'b'].flatMap((tag) => [{ type: tag, on: TAGS_FIELD }, { key: 'Enter', on: TAGS_FIELD }]),
        { drag: 'dragstart', on: tagsTag(1) },
        { drag: 'drop', on: tagsTag(1) },
    ]);
    await settle();
    assert.ok(root.querySelector(tagsTag(1))!.classList.contains('opacity-50'), 'dropped on itself');
    await cleanup();

    const other = await blade1('tags input: default', [
        { focus: TAGS_FIELD },
        ...['a', 'b'].flatMap((tag) => [{ type: tag, on: TAGS_FIELD }, { key: 'Enter', on: TAGS_FIELD }]),
        { drag: 'dragstart', on: tagsTag(2) },
        { drag: 'dragend', on: tagsTag(2) },
    ]);
    await settle();
    assert.ok(other.querySelector(tagsTag(2))!.classList.contains('opacity-50'), 'dropped outside');
    await cleanup();
});

test("Blade's message is cleared by the first one's timer: a second shown 2 s later lasts 1 s (the components give each its 3 s)", async () => {
    const root = await blade1('tags input: default', [{ focus: TAGS_FIELD }, { type: 'vue', on: TAGS_FIELD }, { key: 'Enter', on: TAGS_FIELD }, { type: 'vue', on: TAGS_FIELD }, { key: 'Enter', on: TAGS_FIELD }]);
    await wait(2000);
    typeIn(root, 'vue');
    enter(root);
    await wait(1200);
    await settle();
    assert.equal((Alpine as any).$data(root).error, '', 'gone after 1.2 s');
    await cleanup();
});

test("Blade's suggestions stay open for the old text once a tag is sent with Enter or a split key (the components look them up again)", async () => {
    let root = await blade1('tags input: a name, suggestions, three at most', [{ focus: TAGS_FIELD }, { type: 'r', on: TAGS_FIELD }, { key: 'Enter', on: TAGS_FIELD }, { wait: 250 }]);
    await settle();
    assert.deepEqual(tags(root), ['r']);
    assert.equal(field(root).value, '');
    assert.notEqual((root.querySelector('.max-w-40') as HTMLElement).style.display, 'none', 'still shown');
    assert.deepEqual((Alpine as any).$data(root).filteredSuggestions, ['react', 'angular', 'astro']);
    await cleanup();

    root = await blade1('tags input: a name, suggestions, three at most', [{ focus: TAGS_FIELD }, { type: 'so', on: TAGS_FIELD }, { type: 'so,', on: TAGS_FIELD }, { wait: 250 }]);
    await settle();
    assert.deepEqual(tags(root), ['so']);
    assert.deepEqual((Alpine as any).$data(root).filteredSuggestions, ['solid'], 'shown for "so"');
    assert.ok((Alpine as any).$data(root).showSuggestions);
    await cleanup();
});

test("Blade's suggestions with only predefined tags are case-sensitive, its twins are not (kept)", async () => {
    const root = await blade1('tags input: only suggestions, sorted', [{ focus: TAGS_FIELD }, { type: 'Alpha', on: TAGS_FIELD }, { key: 'Enter', on: TAGS_FIELD }]);
    await settle();
    assert.deepEqual(tags(root), []);
    assert.equal((Alpine as any).$data(root).error, 'Only predefined tags are allowed');
    await cleanup();
});
