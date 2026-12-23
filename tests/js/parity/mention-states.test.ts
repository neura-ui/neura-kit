import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { MENTIONS, freeze, likeABrowser, play, stubEditing, stubMedia, stubMentionLayout, stubMotion } from '../../../packages/shared/test/live.mjs';
import { mentionCaret } from '../../../packages/shared/test/mentions.mjs';

/**
 * The mention input (<neura::mention-input>) as Alpine runs it, as reel-states.test.ts does the
 * date reel: each state of MENTIONS drawn from its Blade case in tests/fixtures/markup.json, then
 * played on a page laid out by stubMentionLayout(), with the browser's editing commands
 * (stubEditing). Frozen in tests/fixtures/mention-states.json (rewritten with
 * NEURA_KIT_UPDATE_FIXTURES=1); packages/{react,vue}/test/mention-input.test.mjs replay each
 * state and compare.
 */

const FIXTURE = new URL('../../fixtures/mention-states.json', import.meta.url);
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;

const media = stubMedia(window);
stubMotion(window);
const editing = stubEditing(window);
stubMentionLayout(window);
likeABrowser(window);
await import('../../../packages/laravel/resources/js/features/forms/mention-input.ts');
start();
after(teardown);

// What the page heard: the mention input's events.
const events: string[] = [];
for (const name of ['mention-add', 'mention-submit']) document.addEventListener(name, (event) => events.push(`${name}: ${JSON.stringify((event as CustomEvent).detail)}`));

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
async function mentionStates() {
    const states: Array<Record<string, unknown>> = [];
    for (const state of MENTIONS) {
        media.reset({ reduced: !!state.reduced });
        editing.handled = !state.refused;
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
        states.push({ ...state, html: freeze(root).outerHTML, events: [...events], caret: mentionCaret(root) });
        (document.activeElement as HTMLElement | null)?.blur?.();
        await cleanup();
        await wait(10);
    }
    editing.handled = true;

    return states;
}

test('the Blade mention input, as Alpine runs it, is frozen in mention-states.json', async () => {
    const states = await mentionStates();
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
