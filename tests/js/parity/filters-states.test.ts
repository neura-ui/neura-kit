import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { likeABrowser, play, stubMotion } from '../../../packages/shared/test/live.mjs';
import { ADD, CLEAR, FILTERS, REMOVE, VALUE, caughtFilters, field, listenFilters, option, packStates, valueSearch } from '../../../packages/shared/test/filter-bars.mjs';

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

test("Blade's Escape goes on to the page when it shuts a menu, so a modal around shuts too (the components stop it)", async () => {
    let got = 0;
    const hear = (event: KeyboardEvent) => event.key === 'Escape' && got++;
    document.addEventListener('keydown', hear);
    await played('filters: fields', [{ click: ADD }, { wait: 100 }, { key: 'Escape', on: 'focused' }], (root) => assert.equal(data(root).open, null));
    document.removeEventListener('keydown', hear);
    assert.equal(got, 1);
});

test('Blade takes an Enter that ends a composition for one of its own: half a tag (the components let it be)', () =>
    played('filters: some filters, a name', [{ click: VALUE(5) }, { wait: 100 }, { type: 'ni', on: valueSearch(5, 3) }, { key: 'Enter', on: valueSearch(5, 3), composing: true }], (root) => {
        assert.deepEqual(JSON.parse(JSON.stringify(data(root).filters[4].values)), ['75', '92', '13', 'ni']);
    }));

test("Blade's focus is on nothing shown once a field's options are drawn: every field's search has the same x-ref (the components focus the one shown)", () =>
    played('filters: fields', [{ click: ADD }, { wait: 100 }, { click: field(1) }, { wait: 100 }], (root) => {
        const search = data(root).$refs.menuOptionSearchInput as HTMLElement;
        const options = [...root.querySelectorAll(':scope > div.relative > div > div')];
        assert.equal(options.indexOf(search.parentElement as Element), 2, "the second field's, the last with options");
        assert.equal(data(root).menuField, 'status', 'the first is the one shown');
    }));

test("Blade's menu goes with its button at the last field's first box, and is open when the button is back (the components' stays, then shuts)", () =>
    played('filters: one of its only field', [{ click: ADD }, { wait: 100 }, { click: field(1) }, { click: option(1, 1) }, { wait: 100 }], async (root) => {
        const block = root.querySelector(':scope > div.relative') as HTMLElement;
        assert.equal(block.style.display, 'none', 'after one box of three');
        await play(root, [{ outside: true }, { wait: 100 }, { click: REMOVE(1) }, { wait: 100 }], steps);
        assert.equal(block.style.display, '');
        assert.equal(data(root).open, 'menu');
    }));

test("an app's style comes after the view's own, with the `;` an older Laravel leaves out", async () => {
    const host = document.createElement('div');
    host.innerHTML = blade('filters: its style');
    assert.match((host.firstElementChild as HTMLElement).getAttribute('style') ?? '', /^--nk-filter-round: var\(--radius-lg\); margin-top: 10px;?$/);
});

test("Blade's Add button says it is disabled when it is not, its Clear all that it is not when it is (the components say what they are)", async () => {
    await played('filters: some filters, a name', [], (root) => assert.equal(root.querySelector(ADD)!.getAttribute('aria-disabled'), 'true'));
    await played('filters: disabled', [], (root) => {
        const clear = root.querySelector(CLEAR) as HTMLButtonElement;
        assert.equal(clear.disabled, true);
        assert.equal(clear.getAttribute('aria-disabled'), 'false');
    });
});
