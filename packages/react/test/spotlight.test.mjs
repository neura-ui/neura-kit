import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { errors, act, cleanup, h, kit, render, teardown } from './support/dom.mjs';
import { likeABrowser, play, stubClipboard, stubMotion } from '../../shared/test/live.mjs';
import fr from '@neura-kit/core/lang/fr';
import { SPOTLIGHT_CHECKS } from '../../shared/test/spotlight-behaviour.mjs';
import { checkSpotlightState, pageUnder, playSpotlight, spotlightApp, spotlightPage, spotlightStates, spotlightTranscripts } from '../../shared/test/spotlight.mjs';

/**
 * The spotlight against the Blade view as Alpine and its script run it
 * (tests/fixtures/spotlight-states.json, from tests/js/parity/spotlight-states.test.ts): each
 * state reached through its shortcuts, its field and the hook, then checked (shared/test/spotlight.mjs).
 */

likeABrowser(window);
const motion = stubMotion(window);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const app = spotlightApp(spotlightTranscripts());

let main = null;
afterEach(async () => {
    motion.manual(false);
    document.activeElement?.blur?.();
    await cleanup();
    main?.remove();
    main = null;
    document.documentElement.removeAttribute('style');
    document.documentElement.classList.remove('dark');
});
after(teardown);

/** A provider, its hook, and the page played inside act(). */
async function spotlight(props, { french } = {}) {
    let handle = null;
    const Take = () => ((handle = kit.useSpotlight()), null);
    const { host, root } = await render(h(kit.NeuraKitProvider, french ? { locale: 'fr', messages: fr } : {}, h(kit.SpotlightProvider, props, h(Take))));

    return {
        root: () => host.firstElementChild,
        handle: () => handle,
        play: (step) => play(host.firstElementChild, [step], { wrap: (fn) => act(fn), wait: pause }),
        api: async (method, ...args) => {
            await act(async () => void handle[method](...args));
            await pause(20);
        },
        unmount: () => act(async () => root.unmount()),
    };
}

for (const state of spotlightStates()) {
    test(state.name, async () => {
        motion.reset();
        main = spotlightPage(document);
        const outcome = { actions: [], followed: [], opened: [], copied: stubClipboard(window) };
        window.open = (url) => void outcome.opened.push(url);
        let say = null;
        const thinking = state.steps.some((step) => step.think);
        const ask = async function* () {
            for (;;) yield await new Promise((resolve) => (say = resolve));
        };
        const m = await spotlight({
            ...(state.sequence === 'nothing registered' ? {} : app),
            ...(thinking ? { ask } : {}),
            debounceMs: 0,
            navigate: (url) => outcome.followed.push(url),
            onAction: ({ type, value, params }) => outcome.actions.push({ type, value, params }),
        });
        if (state.manual) motion.manual(true, null, { now: true });
        await playSpotlight(m.root, state, {
            play: (_, step) => m.play(step),
            api: ([method, options]) => m.api(method, options),
            think: () => m.play({ key: 'Enter', on: 'input' }),
            say: (part) => act(async () => say(part)),
        });
        checkSpotlightState(state, m.root(), pageUnder(m.root()), outcome);
    });
}

const drive = {
    mount(props, { ai, ...more } = {}) {
        return spotlight({ ...props, ...(ai ? { renderAi: ({ query, aiResponse, isLoading }) => h('p', { 'data-ai': '' }, `${query}: ${aiResponse} (${isLoading ? 'coming' : 'done'})`) } : {}) }, more);
    },
    act: (fn) => act(async () => void fn()),
    wait: pause,
    // What a timer or a frame asks for inside act() is drawn only as it ends: by short ones, it is drawn as it comes.
    pause: async (ms) => {
        for (const end = performance.now() + ms; performance.now() < end; ) await act(() => pause(Math.min(10, Math.max(1, end - performance.now()))));
        await pause(20);
    },
    cleanup,
    icon: () => h('svg', { 'data-mine': 'yes' }),
    async bare() {
        const { renderToString } = await import('react-dom/server');
        renderToString(h(() => (kit.useSpotlight(), null)));
    },
};
for (const [name, check] of Object.entries(SPOTLIGHT_CHECKS)) test(`spotlight, ${name}`, () => check(drive));

test('no errors or React warnings', () => assert.deepEqual(errors, []));
