import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { AI, freeze, likeABrowser, play, stubLines, stubMedia } from '../../../packages/shared/test/live.mjs';

/**
 * The AI widgets (<neura::thinking-state>, <neura::web-search>, <neura::todo-list>) as Alpine
 * runs them, as group-states.test.ts does the button groups: each state of AI drawn from its
 * Blade case in tests/fixtures/markup.json, motion reduced or not, then played; new data comes
 * as a new render does, the root's data-live rewritten (Livewire's way), which the script hands
 * its own sync(). Frozen in tests/fixtures/ai-states.json (rewritten with
 * NEURA_KIT_UPDATE_FIXTURES=1); packages/{react,vue}/test/ai.test.mjs replay each state and
 * compare.
 */

const FIXTURE = new URL('../../fixtures/ai-states.json', import.meta.url);
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;

const media = stubMedia(window);
likeABrowser(window);
stubLines(window);
await import('../../../packages/laravel/resources/js/features/ai/thinking-state.ts');
await import('../../../packages/laravel/resources/js/features/ai/web-search.ts');
await import('../../../packages/laravel/resources/js/features/ai/todo-list.ts');
start();
after(teardown);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
// What the page heard: the widgets' events, and the sources opened in a new tab.
const events: string[] = [];
for (const name of ['web-search-done', 'todo-list-done']) document.addEventListener(name, (event) => events.push(`${name}: ${JSON.stringify((event as CustomEvent).detail)}`));
(window as any).open = (...args: unknown[]) => {
    events.push(`open: ${args.join(' | ')}`);
    return null;
};

async function aiStates() {
    const states: Array<Record<string, unknown>> = [];
    for (const state of AI) {
        media.reset({ reduced: !!state.reduced });
        events.length = 0;
        const root = await mount(blade(state.case));
        // The page laid out once, before anyone presses.
        await wait(40);
        await settle();
        await play(root, state.steps, {
            wait: async (ms: number) => {
                await wait(ms);
                await settle();
            },
            sync: async (next: Record<string, unknown>) => {
                root.setAttribute('data-live', JSON.stringify({ ...JSON.parse(root.getAttribute('data-live') ?? '{}'), ...next }));
                await settle();
            },
        });
        await settle();
        const focused = document.activeElement && document.activeElement !== document.body ? (document.activeElement as HTMLElement).className : null;
        states.push({ ...state, html: freeze(root).outerHTML, events: [...events], focused });
        (document.activeElement as HTMLElement | null)?.blur?.();
        await cleanup();
        await wait(20);
    }

    return states;
}

test('the Blade AI widgets, as Alpine runs them, are frozen in ai-states.json', async () => {
    const states = await aiStates();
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
