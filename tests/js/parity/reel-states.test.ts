import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { REELS, freeze, likeABrowser, play, stubIntersection, stubMedia, stubMotion } from '../../../packages/shared/test/live.mjs';
import { focusName, quietReels } from '../../../packages/shared/test/reels.mjs';

/**
 * The date reel (<neura::date-reel>) as Alpine runs it, as form-states.test.ts does the form
 * widgets: each state of REELS drawn from its Blade case in tests/fixtures/markup.json, then
 * played, with frames, a view and a tab that answer (stubMotion, stubIntersection). Frozen in
 * tests/fixtures/reel-states.json (rewritten with NEURA_KIT_UPDATE_FIXTURES=1);
 * packages/{react,vue}/test/date-reel.test.mjs replay each state and compare.
 */

const FIXTURE = new URL('../../fixtures/reel-states.json', import.meta.url);
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;

const media = stubMedia(window);
const motion = stubMotion(window);
const view = stubIntersection(window);
likeABrowser(window);
await import('../../../packages/laravel/resources/js/features/forms/date-reel.ts');
start();
after(teardown);

// What the page heard: the reel's events.
const events: string[] = [];
for (const name of ['date-reel-change', 'date-reel-confirm']) document.addEventListener(name, (event) => events.push(`${name}: ${JSON.stringify((event as CustomEvent).detail)}`));

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
async function reelStates() {
    const states: Array<Record<string, unknown>> = [];
    for (const state of REELS) {
        media.reset({ reduced: !!state.reduced });
        motion.reset();
        view.reset();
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
        states.push({ ...state, html: quietReels(freeze(root)).outerHTML, events: [...events], focused: focusName(document) });
        (document.activeElement as HTMLElement | null)?.blur?.();
        await cleanup();
        await wait(10);
    }

    return states;
}

test('the Blade date reel, as Alpine runs it, is frozen in reel-states.json', async () => {
    const states = await reelStates();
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
