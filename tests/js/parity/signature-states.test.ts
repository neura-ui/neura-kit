import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { SIGNATURES, freeze, likeABrowser, listenSignatures, play, signatureFilm, signatureFocus, stubMedia, stubMotion, stubSignaturePage } from '../../../packages/shared/test/live.mjs';
import { signatureWrap } from '../../../packages/shared/test/signatures.mjs';

/**
 * The signature pad (<neura::signature-pad>, its script packages/laravel/resources/js/features/forms/signature-pad.ts)
 * as Alpine runs it: each state of SIGNATURES drawn from its Blade case in tests/fixtures/markup.json,
 * then played (strokes by the pointer on a pad 600 by 260, its tools, its keys). Recorded with the
 * pad as drawn, what its live region said, the events it sent, what it animated, the files it saved,
 * where the focus is, and the app's model. Frozen in tests/fixtures/signature-states.json (rewritten
 * with NEURA_KIT_UPDATE_FIXTURES=1); packages/{react,vue}/test/signature-pad.test.mjs replay each state.
 */

const FIXTURE = new URL('../../fixtures/signature-states.json', import.meta.url);
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;

const media = stubMedia(window);
likeABrowser(window);
const motion = stubMotion(window);
const files = stubSignaturePage(window);
const heard = listenSignatures(window);
await import('../../../packages/laravel/resources/js/features/forms/signature-pad.ts');
start();
after(teardown);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const Alpine = () => (window as any).Alpine;

async function signatureStates() {
    const states: Array<Record<string, unknown>> = [];
    for (const state of SIGNATURES as any[]) {
        media.reset({ reduced: !!state.reduced });
        motion.reset();
        if (state.manual) motion.manual(true, null, { now: true });
        files.reset();
        heard.length = 0;
        const from = motion.calls.length;
        const host = await mount(state.model !== undefined ? signatureWrap(blade(state.case), state.model) : blade(state.case));
        const root = (state.model !== undefined ? host.firstElementChild : host) as HTMLElement;
        const live = signatureFilm(root);
        await wait(20);
        await settle();
        await play(root, state.steps, {
            wait: async (ms: number) => {
                await wait(ms);
                await settle();
            },
            sync: async (next: string) => {
                Alpine().$data(host).sig = next;
            },
        }).catch((error) => {
            throw new Error(`${state.name}: ${error.message}`);
        });
        await wait(20);
        await settle();
        live.stop();
        states.push({
            ...state,
            html: freeze(root).outerHTML,
            live: live.film,
            events: [...heard],
            motion: motion.record(from),
            saved: await files.read(),
            focus: signatureFocus(root),
            // What the app holds at the end (its x-model).
            ...(state.model !== undefined ? { app: Alpine().$data(host).sig } : {}),
        });
        if (state.manual) motion.manual(false);
        (document.activeElement as HTMLElement | null)?.blur?.();
        await cleanup();
        await wait(10);
    }
    return states;
}

test('the Blade signature pad, as Alpine runs it, is frozen in signature-states.json', async () => {
    const states = await signatureStates();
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

test("Blade's pad taken away mid-wipe still clears and sends its event (the components let it go)", async () => {
    media.reset();
    motion.reset();
    heard.length = 0;
    const root = await mount(blade('signature pad: default'));
    await wait(20);
    await play(root, [{ rect: '.nk-sign-pad', width: 600, height: 260 }, { press: '.nk-sign-pad', x: 100, y: 100, t: 100 }, { pointerup: '.nk-sign-pad', x: 100, y: 100, t: 120 }, { click: '.nk-sign-tool[aria-label="Clear"]' }], {
        wait: async (ms: number) => {
            await wait(ms);
            await settle();
        },
    });
    assert.equal(heard.length, 1);
    let late = 0;
    root.addEventListener('signature-change', () => late++);
    await cleanup();
    motion.finish('motion');
    await wait(20);
    await settle();
    assert.equal(late, 1, 'the wipe ends on a pad no longer on the page, and clears it');
    assert.deepEqual(errors, []);
});
