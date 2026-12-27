import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { registerHooks, stripTypeScriptTypes } from 'node:module';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { freeze, likeABrowser, play, stubMotion } from '../../../packages/shared/test/live.mjs';
import { SPOTLIGHTS, drawnOnly, outcomeOf, pageUnder, playSpotlight, serveSpotlight, spotlightPage, spotlightTranscripts } from '../../../packages/shared/test/spotlight.mjs';

/**
 * The spotlight (<neura::spotlight-manager>) as Alpine and its script run it, with x-trap from
 * @alpinejs/focus: each state of SPOTLIGHTS reached through its shortcuts, its field and
 * window.NeuraKitSpotlight, answered with what the Livewire component answered in PHP
 * (tests/fixtures/spotlight-transcripts.json, from tests/Feature/SpotlightTranscriptTest.php).
 * Recorded with the spotlight as drawn, the page under it and what it asked of the app. Frozen in
 * tests/fixtures/spotlight-states.json (rewritten with NEURA_KIT_UPDATE_FIXTURES=1);
 * packages/{react,vue}/test/spotlight.test.mjs replay each state.
 */

const FIXTURE = new URL('../../fixtures/spotlight-states.json', import.meta.url);
const transcripts = spotlightTranscripts();
const page = window as any;

likeABrowser(window);
const motion = stubMotion(window);
page.Livewire = { find: () => page.NEURA_KIT_SPOTLIGHT.wire, on: (name: string, callback: (detail: unknown) => void) => page.NEURA_KIT_SPOTLIGHT.on(name, callback) };
// The script has enums, which Node does not strip: written out as JavaScript here.
registerHooks({
    load: (url, context, nextLoad) =>
        url.endsWith('/overlays/spotlight.ts') ? { format: 'module', shortCircuit: true, source: stripTypeScriptTypes(readFileSync(new URL(url), 'utf8'), { mode: 'transform' }) } : nextLoad(url, context),
});
await import('../../../packages/laravel/resources/js/features/overlays/hold-page.ts');
await import('../../../packages/laravel/resources/js/features/overlays/spotlight.ts');
Alpine.magic('wire', () => page.NEURA_KIT_SPOTLIGHT.wire);
const focusModule: any = await import('@alpinejs/focus');
Alpine.plugin(typeof focusModule.default === 'function' ? focusModule.default : focusModule.default.default);
start();
after(teardown);

const wait = async (ms: number) => {
    await new Promise((resolve) => setTimeout(resolve, ms));
    await settle();
};

/** A spotlight on a page, answered with a transcript. */
async function spotlight(sequence: string, options = {}) {
    const main = spotlightPage(document);
    const server = serveSpotlight(window, transcripts, sequence, options);
    const root = await mount(server.html);
    const data = (Alpine as any).$data(root);
    server.share(data, (Alpine as any).watch);

    return {
        root,
        data,
        server,
        play: (el: HTMLElement, step: object) => play(el, [step], { wait }),
        /** What the page draws while an answer comes: Blade's never gets there (pinned below), so set as the server would. */
        think: async () => {
            data.isLoading = true;
            await settle();
        },
        say: async (part: string) => {
            data.aiResponse += part;
            // wire:stream, had it escaped what it writes (pinned below).
            root.querySelector('[wire\\:stream]')!.textContent += part;
            await settle();
        },
        api: async ([method, options]: [string, object]) => {
            page.NeuraKitSpotlight[method](options);
            await wait(20);
        },
        async end() {
            motion.manual(false);
            // Shut first: x-trap's scroll lock and inert page do not outlive the state.
            data.isOpen = false;
            await wait(60);
            await cleanup();
            main.remove();
            document.documentElement.removeAttribute('style');
        },
    };
}

test('the spotlight states are frozen', { timeout: 240_000 }, async () => {
    const states: any[] = [];
    for (const state of SPOTLIGHTS as any[]) {
        motion.reset();
        const run = await spotlight(state.sequence);
        if (state.manual) motion.manual(true, null, { now: true });
        await playSpotlight(() => run.root, state, run);
        const { name, sequence, steps, manual } = state;
        states.push({ name, sequence, steps, ...(manual ? { manual } : {}), page: pageUnder(run.root), outcome: outcomeOf(run.server.answered()), html: drawnOnly(freeze(run.root)).outerHTML });
        await run.end();
        assert.deepEqual(errors.splice(0), [], name);
    }

    const json = `${JSON.stringify(states, null, 4)}\n`;
    if (process.env.NEURA_KIT_UPDATE_FIXTURES) {
        writeFileSync(FIXTURE, json);
        return;
    }

    const known = JSON.parse(readFileSync(FIXTURE, 'utf8'));
    assert.deepEqual(states.map((s) => s.name), known.map((s: any) => s.name), 'The states changed: rewrite the fixture.');
    states.forEach((state, i) => assert.deepEqual(JSON.parse(JSON.stringify(state)), known[i], `${state.name}: the Blade view or its script changed; rewrite the fixture (NEURA_KIT_UPDATE_FIXTURES=1) and bring React and Vue in line.`));
});

/** A fault of the Blade spotlight, which packages/shared/test/spotlight-behaviour.mjs checks the components do not have. */
const fault = (name: string, sequence: string, check: (run: Awaited<ReturnType<typeof spotlight>>) => Promise<void>, options = {}) =>
    test(`Blade's spotlight: ${name}`, async () => {
        motion.reset();
        const run = await spotlight(sequence, options);
        await check(run).finally(() => run.end());
        assert.deepEqual(errors.splice(0), []);
    });
const visible = (el: any): boolean => !el || (el.style?.display !== 'none' && visible(el.parentElement));
const shortcut = (run: any, key: string) => run.play(run.root, { key, ctrl: true, on: 'focused' });
const field = (run: any, text: string) => run.play(run.root, { type: text, on: 'input' });

fault('a disabled result runs when it is pressed', 'a disabled one', async (run) => {
    await shortcut(run, 'k');
    await field(run, 'archive');
    assert.equal(run.data.results[0].disabled, true);
    await run.play(run.root, { click: '[role="option"]' });
    await wait(60);
    assert.deepEqual([run.data.isOpen, outcomeOf(run.server.answered()).followed], [false, ['/archive']]);
});

fault("open()'s placeholder is never shown", 'opened with options', async (run) => {
    await run.api(['open', { mode: 'search', query: 'arch', placeholder: 'Find it' }]);
    assert.deepEqual([run.root.querySelector('input')!.placeholder, run.data.placeholder], ['Search anything...', null]);
});

fault('the placeholders are English in every language: the view is not given the modes\' own', 'opened', async (run) => {
    assert.deepEqual(run.data.config.modes.map((mode: object) => 'placeholder' in mode), [false, false, false]);
    assert.equal(run.root.querySelector('input')!.placeholder, 'Search anything...');
});

fault('nothing found, it says, while the search runs: that it runs never reaches the page', 'found', async (run) => {
    for (const answers of Object.values(transcripts) as any[]) if (Array.isArray(answers)) for (const { state } of answers) assert.equal(state.isLoading, false);
    await shortcut(run, 'k');
    await wait(200);
    await field(run, 're');
    const none = run.root.querySelector('.py-12');
    assert.deepEqual([visible(none), run.root.querySelectorAll('[role="option"]').length], [true, 0]);
    await wait(200);
    assert.deepEqual([visible(none), run.root.querySelectorAll('[role="option"]').length], [false, 2]);
}, { latency: 150 });

fault('the answer that streams is put where nothing shows it, and no word that it comes', 'asked', async (run) => {
    await shortcut(run, 'i');
    await wait(300);
    await field(run, 'hello');
    await wait(300);
    await run.play(run.root, { key: 'Enter', on: 'input' });
    // What Livewire does with a part of the answer, before the answer itself.
    const stream = run.root.querySelector('[wire\\:stream]')!;
    stream.innerHTML += 'You asked <b>hello</b>';
    assert.deepEqual([visible(stream), run.data.isLoading, [...run.root.querySelectorAll('.p-6')].filter(visible).length], [false, false, 0]);
    assert.equal(stream.querySelectorAll('b').length, 1, 'and as HTML, not escaped');
    await wait(300);
}, { latency: 250 });

fault('its options say otherwise, Escape and a press outside close it, the tabs show', 'closed', async (run) => {
    Object.assign(run.data.config, { closeOnEscape: false, closeOnClickOutside: false, showModes: false, showFooter: false });
    await shortcut(run, 'k');
    await wait(100);
    assert.deepEqual([visible(run.root.querySelector('[role="tablist"]')), run.root.textContent!.includes('NeuraKit Spotlight')], [true, true]);
    await run.play(run.root, { key: 'Escape', on: 'focused' });
    await wait(60);
    assert.equal(run.data.isOpen, false);
});

fault("the modes' buttons on a phone have no name, and their icons no width", 'opened', async (run) => {
    const buttons = [...run.root.querySelectorAll('button.p-2')];
    // An inline span takes no size, and the svg in it has none of its own: 0×0 in Chromium.
    for (const button of buttons) assert.deepEqual([button.className.match(/\b(flex|grid)\b/), button.firstElementChild!.tagName, button.firstElementChild!.className], [null, 'SPAN', 'size-4 text-fg-muted']);
    assert.deepEqual(buttons.map((button) => [button.textContent!.trim(), button.getAttribute('aria-label')]), Array(3).fill(['', null]));
});
