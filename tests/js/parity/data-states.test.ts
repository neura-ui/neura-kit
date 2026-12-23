import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { DATA, freeze, likeABrowser, play, stubMedia, stubRows } from '../../../packages/shared/test/live.mjs';

/**
 * The data widgets (<neura::json-viewer>, <neura::activity-rings>, <neura::tree>) as Alpine runs them, as ai-states.test.ts does the
 * AI widgets: each state of DATA drawn from its Blade case in tests/fixtures/markup.json, then
 * played. Rows are laid out by stubRows(). Frozen in tests/fixtures/data-states.json
 * (rewritten with NEURA_KIT_UPDATE_FIXTURES=1); packages/{react,vue}/test/data.test.mjs replay
 * each state and compare.
 */

const FIXTURE = new URL('../../fixtures/data-states.json', import.meta.url);
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;

const media = stubMedia(window);
likeABrowser(window);
stubRows(window);
await import('../../../packages/laravel/resources/js/features/data/json-viewer.ts');
await import('../../../packages/laravel/resources/js/features/data/activity-rings.ts');
await import('../../../packages/laravel/resources/js/features/data/tree.ts');
start();
after(teardown);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
// What the page heard: what went to the clipboard, the rings' and the tree's events.
const events: string[] = [];
for (const name of ['activity-rings-day', 'activity-rings-focus', 'tree:select', 'tree:move']) document.addEventListener(name, (event) => events.push(`${name}: ${JSON.stringify((event as CustomEvent).detail)}`));
let failing = false;
Object.defineProperty(window.navigator, 'clipboard', {
    configurable: true,
    value: {
        writeText: async (text: string) => {
            events.push(`copy: ${text}`);
            if (failing) throw new Error('denied');
        },
    },
});

async function dataStates() {
    const states: Array<Record<string, unknown>> = [];
    for (const state of DATA) {
        media.reset({ reduced: !!state.reduced });
        events.length = 0;
        failing = state.clipboard === 'fail';
        const root = await mount(blade(state.case));
        await wait(20);
        await settle();
        await play(root, state.steps, {
            wait: async (ms: number) => {
                await wait(ms);
                await settle();
            },
        });
        await settle();
        const focused = document.activeElement && document.activeElement !== document.body ? (document.activeElement as HTMLElement).className : null;
        const scrolled = (root.querySelector('.nk-json-tree') as HTMLElement | null)?.scrollTop ?? null;
        states.push({ ...state, html: freeze(root).outerHTML, events: [...events], focused, scrolled });
        (document.activeElement as HTMLElement | null)?.blur?.();
        await cleanup();
        await wait(10);
    }

    return states;
}

test('the Blade data widgets, as Alpine runs them, are frozen in data-states.json', async () => {
    const states = await dataStates();
    assert.deepEqual(errors, []);

    const json = `${JSON.stringify(states, null, 4)}\n`;
    if (process.env.NEURA_KIT_UPDATE_FIXTURES) {
        writeFileSync(FIXTURE, json);
        return;
    }

    const known = JSON.parse(readFileSync(FIXTURE, 'utf8'));
    assert.deepEqual(states.map((s) => s.name), known.map((s: any) => s.name), 'The states changed: rewrite the fixture.');
    states.forEach((state, i) => assert.deepEqual(state, known[i], `${state.name}: the Blade views or their Alpine code changed; rewrite the fixture (NEURA_KIT_UPDATE_FIXTURES=1) and bring React and Vue in line.`));
});
