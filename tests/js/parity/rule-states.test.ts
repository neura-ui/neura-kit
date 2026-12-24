import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { RULES, freeze, likeABrowser, play } from '../../../packages/shared/test/live.mjs';
import { canonicalIds } from '../../../packages/shared/test/rules.mjs';

/**
 * The rule builder (<neura::rule-builder>) as Alpine runs it, as ai-states.test.ts does the AI
 * widgets: each state of RULES drawn from its Blade case in tests/fixtures/markup.json, then
 * played. The ids it makes are named by the order they are met in (canonicalIds). Frozen in
 * tests/fixtures/rule-states.json.gz, 72 MB unzipped (rewritten with NEURA_KIT_UPDATE_FIXTURES=1);
 * packages/{react,vue}/test/rule-builder.test.mjs replay each state and compare.
 */

const FIXTURE = new URL('../../fixtures/rule-states.json.gz', import.meta.url);
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;

likeABrowser(window);
await import('../../../packages/laravel/resources/js/features/data/rule-builder.ts');
start();
after(teardown);

// What the page heard: the builder's event.
const events: string[] = [];
document.addEventListener('rule-builder-changed', (event) => events.push(`rule-builder-changed: ${JSON.stringify((event as CustomEvent).detail)}`));

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
async function ruleStates() {
    const states: Array<Record<string, unknown>> = [];
    for (const state of RULES) {
        events.length = 0;
        const root = await mount(blade(state.case));
        await wait(20);
        await settle();
        await play(root, state.steps, {
            wait: async (ms: number) => {
                await wait(ms);
                await settle();
            },
        }).catch((error) => {
            throw new Error(`${state.name}: ${error.message}`);
        });
        await settle();
        await wait(10);
        const focused = document.activeElement && document.activeElement !== document.body ? (document.activeElement as HTMLElement).className : null;
        const frozen = freeze(root);
        const heard = canonicalIds(frozen, events);
        states.push({ ...state, html: frozen.outerHTML, events: heard, focused });
        (document.activeElement as HTMLElement | null)?.blur?.();
        await cleanup();
        await wait(10);
    }

    return states;
}

test('the Blade rule builder, as Alpine runs it, is frozen in rule-states.json.gz', async () => {
    const states = await ruleStates();
    assert.deepEqual(errors, []);

    const json = `${JSON.stringify(states, null, 4)}\n`;
    if (process.env.NEURA_KIT_UPDATE_FIXTURES) {
        writeFileSync(FIXTURE, gzipSync(json, { level: 9 }));
        return;
    }

    const known = JSON.parse(gunzipSync(readFileSync(FIXTURE)).toString());
    assert.deepEqual(states.map((s) => s.name), known.map((s: any) => s.name), 'The states changed: rewrite the fixture.');
    states.forEach((state, i) => assert.deepEqual(state, known[i], `${state.name}: the Blade views or their Alpine code changed; rewrite the fixture (NEURA_KIT_UPDATE_FIXTURES=1) and bring React and Vue in line.`));
});
