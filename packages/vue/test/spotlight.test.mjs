import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Vue, errors, cleanup, h, kit, render, settle, teardown } from './support/dom.mjs';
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

/** A provider, its hook and the page. */
async function spotlight(props, { french, slots = {} } = {}) {
    let handle = null;
    const Take = { setup: () => ((handle = kit.useSpotlight()), () => null) };
    const { host, app: vue } = await render(() => h(kit.NeuraKitProvider, french ? { locale: 'fr', messages: fr } : {}, () => h(kit.SpotlightProvider, props, { default: () => h(Take), ...slots })));

    return {
        root: () => host.firstElementChild,
        handle: () => ({ ...handle, isOpen: handle.isOpen.value, mode: handle.mode.value }),
        play: (step) => play(host.firstElementChild, [step], { wait: pause }),
        api: async (method, ...args) => {
            handle[method](...args);
            await settle();
            await pause(20);
        },
        unmount: async () => vue.unmount(),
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
            say: async (part) => {
                say(part);
                await settle();
            },
        });
        checkSpotlightState(state, m.root(), pageUnder(m.root()), outcome);
    });
}

const drive = {
    mount(props, { ai, ...more } = {}) {
        return spotlight(props, { ...more, slots: ai ? { ai: ({ query, aiResponse, isLoading }) => h('p', { 'data-ai': '' }, `${query}: ${aiResponse} (${isLoading ? 'coming' : 'done'})`) } : {} });
    },
    act: async (fn) => {
        fn();
        await settle();
    },
    wait: pause,
    pause,
    cleanup,
    icon: () => ({ render: () => h('svg', { 'data-mine': 'yes' }) }),
    async bare() {
        const vue = Vue.createApp({ setup: () => (kit.useSpotlight(), () => null) });
        let error = null;
        vue.config.errorHandler = (thrown) => (error = thrown);
        vue.config.warnHandler = () => {};
        vue.mount(document.createElement('div'));
        vue.unmount();
        if (error) throw error;
    },
};
for (const [name, check] of Object.entries(SPOTLIGHT_CHECKS)) test(`spotlight, ${name}`, () => check(drive));

test('no errors or Vue warnings', () => assert.deepEqual(errors, []));
