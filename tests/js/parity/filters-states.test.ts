import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { likeABrowser, play, stubMotion } from '../../../packages/shared/test/live.mjs';
import { ADD, CLEAR, FIELD, FIELDS_SEARCH, FILTERS, OPERATOR, REMOVE, VALUE, caughtFilters, field, filtersFocus, listenFilters, option, packStates, valueSearch } from '../../../packages/shared/test/filter-bars.mjs';
import { focusLikeABrowser } from '../../../packages/shared/test/wizard.mjs';

/**
 * The filters (<neura::filters>, its inline Alpine component) as Alpine runs them: each state
 * of FILTERS drawn from its case in tests/fixtures/markup.json, then played (fields searched,
 * filters added, changed, removed; the app's value changed through x-model). Recorded with the
 * bar as drawn, the focus, what the page heard and the app's filters; the ids the view makes
 * are random, and named by their order. Frozen in tests/fixtures/filters-states.json (rewritten
 * with NEURA_KIT_UPDATE_FIXTURES=1); packages/{react,vue}/test/filters.test.mjs replay each.
 */

const FIXTURE = new URL('../../fixtures/filters-states.json', import.meta.url);
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;

likeABrowser(window);
focusLikeABrowser(window);
const motion = stubMotion(window);
const heard = listenFilters(window);
start();
after(teardown);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A case on the page; `model`: in an app that holds its filters, x-model on the bar. */
async function draw(name: string, model?: unknown) {
    if (model === undefined) return { root: await mount(blade(name)), app: null };
    const app = await mount(`<div x-data="{ v: [] }">${blade(name).replace('x-effect="syncFromModel()"', 'x-model="v" x-effect="syncFromModel()"')}</div>`);
    (Alpine as any).$data(app).v = JSON.parse(JSON.stringify(model));
    await settle();
    return { root: app.firstElementChild as HTMLElement, app: (Alpine as any).$data(app) };
}

async function filtersStates() {
    const states: Array<Record<string, unknown>> = [];
    for (const state of FILTERS as any[]) {
        motion.reset();
        if (state.manual) motion.manual(true, null, { now: true });
        const { root, app } = await draw(state.case, state.model);
        await wait(20);
        await settle();
        heard.length = 0;
        await play(root, state.steps, {
            wait: async (ms: number) => {
                await wait(ms);
                await settle();
            },
            sync: async (next: unknown) => {
                app.v = next;
                await settle();
            },
        }).catch((error) => {
            throw new Error(`${state.name}: ${error.message}`);
        });
        await wait(20);
        await settle();
        const caught = caughtFilters(root, heard, app && JSON.parse(JSON.stringify(app.v)));
        states.push({ ...state, html: caught.html, heard: caught.heard, focus: caught.focus, ...(app ? { app: caught.model } : {}) });
        if (state.manual) motion.manual(false);
        (document.activeElement as HTMLElement | null)?.blur?.();
        await cleanup();
        await wait(10);
    }
    return packStates(states);
}

test('the Blade filters, as Alpine runs them, are frozen in filters-states.json', async () => {
    const packed = await filtersStates();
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

const steps = {
    wait: async (ms: number) => {
        await wait(ms);
        await settle();
    },
};
/** A case drawn and played, then the page put away. */
async function played(name: string, gestures: unknown[], look: (root: HTMLElement) => void | Promise<void>, model?: unknown) {
    const { root } = await draw(name, model);
    await wait(20);
    heard.length = 0;
    await play(root, gestures as any[], steps);
    await look(root);
    (document.activeElement as HTMLElement | null)?.blur?.();
    await cleanup();
}
const data = (root: HTMLElement) => (Alpine as any).$data(root);

test('Escape shuts what is open and stops there: a modal around the bar stays; with nothing open it goes on', async () => {
    let got = 0;
    const hear = (event: KeyboardEvent) => event.key === 'Escape' && got++;
    document.addEventListener('keydown', hear);
    await played('filters: some filters, a name', [{ click: VALUE(5) }, { wait: 100 }, { focus: valueSearch(5, 3) }, { key: 'Escape', on: 'focused' }, { wait: 100 }], async (root) => {
        assert.deepEqual([data(root).open, got], [null, 0]);
        assert.equal(filtersFocus(root), 'button 3 selected', "back on the value's button");
        await play(root, [{ key: 'Escape', on: 'focused' }], steps);
        assert.equal(got, 1);
        // The focus outside what is open: the menu shuts, the focus stays.
        await play(root, [{ click: OPERATOR(1) }, { wait: 100 }, { focus: REMOVE(1) }, { key: 'Escape', on: 'focused' }, { wait: 100 }], steps);
        assert.deepEqual([data(root).open, got, filtersFocus(root)], [null, 1, 'button Remove the filter Status']);
    });
    document.removeEventListener('keydown', hear);
});

test('an Escape with the open filter gone goes on to the page: its menu went with it', () =>
    played('filters: some filters, a name', [{ click: OPERATOR(2) }, { wait: 100 }, { click: REMOVE(2) }, { wait: 100 }], (root) => assert.equal(data(root).open, null)));

test("a composition's keys (an accent, a syllable) are not answers", () =>
    played('filters: some filters, a name', [{ click: VALUE(5) }, { wait: 100 }, { type: 'ni', on: valueSearch(5, 3) }, { key: 'Enter', on: valueSearch(5, 3), composing: true }], async (root) => {
        assert.deepEqual(JSON.parse(JSON.stringify(data(root).filters[4].values)), ['75', '92', '13']);
        assert.equal((root.querySelector(valueSearch(5, 3)) as HTMLInputElement).value, 'ni', 'still being written');
        await play(root, [{ outside: true }, { wait: 100 }, { focus: FIELD(3) }, { key: 'Enter', on: FIELD(3), composing: true }], steps);
        assert.equal(document.activeElement, root.querySelector(FIELD(3)), 'its field kept');
        await play(root, [{ click: ADD }, { wait: 100 }, { key: 'Enter', on: FIELDS_SEARCH, composing: true }, { wait: 100 }], steps);
        assert.deepEqual([data(root).menuField, data(root).filters.length], [null, 5]);
    }));

test('what is typed in a chip is kept under a model: the page answers between the two listeners of an input event', () =>
    played('filters: some filters, a name', [], async (root) => {
        const app = (Alpine as any).$data(root.parentElement);
        // A browser runs what waits between x-model, which writes the text, and the one that sends it.
        data(root).filters[0].values[0] = 'adam';
        await settle();
        assert.equal(data(root).filters[0].values[0], 'adam', 'not the text the app still has');
        assert.equal(app.v[0].values[0], 'eve');
        data(root).emit();
        await settle();
        assert.equal(app.v[0].values[0], 'adam');
        assert.equal((root.querySelector(FIELD(1)) as HTMLInputElement).value, 'adam');
        data(root).filters[0].values[0] = 'adamo';
        await settle();
        assert.equal(data(root).filters[0].values[0], 'adamo', 'and once it has been sent');
        // The app says otherwise: it is followed.
        app.v = [{ id: 'f9', field: 'full_name', operator: 'is', values: ['eve'] }];
        await settle();
        assert.equal(data(root).filters[0].values[0], 'eve');
    }, [{ id: 'f9', field: 'full_name', operator: 'is', values: ['eve'] }]));

test("wire:model: a change waits for the next request, wire:model.live sends it at once", async () => {
    for (const [attribute, live] of [['wire:model', false], ['wire:model.live', true]] as Array<[string, boolean]>) {
        const set: unknown[] = [];
        Alpine.magic('wire', () => ({ set: (...args: unknown[]) => set.push(args) }));
        const root = await mount(blade('filters: one of each field').replace('x-effect="syncFromModel()"', `${attribute}="filters" x-effect="syncFromModel()"`));
        await play(root, [{ click: REMOVE(1) }], steps);
        assert.deepEqual(JSON.parse(JSON.stringify(set)), [['filters', [], live]]);
        await cleanup();
    }
    Alpine.magic('wire', () => undefined);
});

test("the last field's menu stays while its boxes are ticked, and once shut is shut", () =>
    played('filters: one of its only field', [{ click: ADD }, { wait: 100 }, { click: field(1) }, { click: option(1, 1) }, { wait: 100 }], async (root) => {
        const block = root.querySelector(':scope > div.relative') as HTMLElement;
        assert.equal(block.style.display, '', 'after one box of three');
        await play(root, [{ click: option(1, 2) }, { outside: true }, { wait: 100 }], steps);
        assert.equal(block.style.display, 'none', 'shut: no field left to filter by');
        assert.equal(data(root).filters.length, 1);
        await play(root, [{ click: REMOVE(1) }, { wait: 100 }], steps);
        assert.deepEqual([block.style.display, data(root).open], ['', null]);
    }));

test("an app's style comes after the view's own, with the `;` an older Laravel leaves out", async () => {
    const host = document.createElement('div');
    host.innerHTML = blade('filters: its style');
    assert.match((host.firstElementChild as HTMLElement).getAttribute('style') ?? '', /^--nk-filter-round: var\(--radius-lg\); margin-top: 10px;?$/);
});

test('the Add and the Clear all buttons say they are disabled when they are', async () => {
    const says = (root: HTMLElement) => [ADD, CLEAR].map((button) => root.querySelector(button)!.getAttribute('aria-disabled'));
    await played('filters: some filters, a name', [], (root) => assert.deepEqual(says(root), ['false', 'false']));
    await played('filters: disabled', [], (root) => assert.deepEqual(says(root), ['true', 'true']));
});
