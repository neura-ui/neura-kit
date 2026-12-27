import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { freeze, likeABrowser, play, stubMotion } from '../../../packages/shared/test/live.mjs';
import { COMPOSERS, composerWrap, listenComposers, stubComposerLayout } from '../../../packages/shared/test/composers.mjs';

/**
 * The composer (<neura::composer>, its inline Alpine) as Alpine runs it: each state of COMPOSERS
 * drawn from its Blade case in tests/fixtures/markup.json, then played (text typed, Enter). Recorded
 * with the composer as drawn, its text, what the page heard (composer-submit, each Enter and
 * whether it was stopped) and the app's model. Frozen in tests/fixtures/composer-states.json
 * (rewritten with NEURA_KIT_UPDATE_FIXTURES=1); packages/{react,vue}/test/composer.test.mjs
 * replay each state.
 */

const FIXTURE = new URL('../../fixtures/composer-states.json', import.meta.url);
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;

likeABrowser(window);
const motion = stubMotion(window);
stubComposerLayout(window);
const heard = listenComposers(window);
start();
after(teardown);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const Alpine = () => (window as any).Alpine;

async function composerStates() {
    const states: Array<Record<string, unknown>> = [];
    for (const state of COMPOSERS as any[]) {
        motion.reset();
        if (state.manual) motion.manual(true, null, { now: true });
        heard.length = 0;
        const host = await mount(state.model !== undefined ? composerWrap(blade(state.case), state.model) : blade(state.case));
        const root = (state.model !== undefined ? host.firstElementChild : host) as HTMLElement;
        if (state.manual) await motion.tick(1);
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
        // Past the hint's 150ms, unless the frames are held.
        await wait(state.manual ? 20 : 200);
        await settle();
        states.push({
            ...state,
            html: freeze(root).outerHTML,
            value: root.querySelector('textarea')!.value,
            heard: [...heard],
            ...(state.model !== undefined ? { app: Alpine().$data(host).text } : {}),
        });
        if (state.manual) motion.manual(false);
        (document.activeElement as HTMLElement | null)?.blur?.();
        await cleanup();
        await wait(10);
    }
    return states;
}

test('the Blade composer, as Alpine runs it, is frozen in composer-states.json', async () => {
    const states = await composerStates();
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

test('text set by the app fits the textarea and its hint, and Enter sends what it holds', async () => {
    const host = await mount(composerWrap(blade('composer: x-model, its attributes'), ''));
    const root = host.firstElementChild as HTMLElement;
    await wait(20);
    await play(root, [{ type: 'a\nb\nc', on: 'textarea' }], {
        wait: async (ms: number) => {
            await wait(ms);
            await settle();
        },
    });
    const field = root.querySelector('textarea')!;
    const hint = root.querySelector('p')!;
    assert.equal(field.style.height, '88px');
    assert.notEqual(hint.style.display, 'none');
    Alpine().$data(host).text = '';
    // Enter at once, before the hint has faded.
    await settle();
    heard.length = 0;
    const enter = () => field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    enter();
    assert.equal(heard.filter((event: any) => event.submit).length, 0, 'emptied: nothing to send');
    await wait(250);
    assert.equal(field.value, '');
    assert.equal(field.style.height, '44px', 'one line again');
    assert.equal(hint.style.display, 'none', 'no hint');
    Alpine().$data(host).text = 'a\nb';
    await wait(250);
    assert.equal(field.style.height, '66px');
    assert.notEqual(hint.style.display, 'none');
    heard.length = 0;
    enter();
    assert.deepEqual(heard[0], { submit: 'textarea[data-slot=composer-input]', detail: {} });
    await cleanup();
    assert.deepEqual(errors, []);
});
