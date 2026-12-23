import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { React, errors, act, cleanup, h, kit, render, teardown } from './support/dom.mjs';
import { likeABrowser, play, stubMotion } from '../../shared/test/live.mjs';
import fr from '@neura-kit/core/lang/fr';
import { MANAGER_CHECKS } from '../../shared/test/managers-behaviour.mjs';
import { checkManagerState, managerPage, managerStates, pageUnder, playManager } from '../../shared/test/managers.mjs';

/**
 * The modal and sideover managers against the Blade views as Alpine and their scripts run them
 * (tests/fixtures/manager-states.json, from tests/js/parity/manager-states.test.ts): each state
 * played through the hook, then checked (shared/test/managers.mjs).
 */

likeABrowser(window);
const motion = stubMotion(window);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const ManagedModal = ({ title }) =>
    h('div', null, h(kit.ModalHeader, null, title), h(kit.ModalBody, null, h('input', { name: 'note', 'aria-label': 'Note' })), h(kit.ModalFooter, null, h('button', { type: 'button', 'data-next': '' }, 'Next')));
const ManagedSideover = ({ title }) =>
    h('div', null, h(kit.SideoverHeader, null, title), h(kit.SideoverBody, null, h('input', { name: 'note', 'aria-label': 'Note' })), h(kit.SideoverFooter, null, h('button', { type: 'button', 'data-next': '' }, 'Next')));
const KINDS = {
    modal: { Provider: kit.ModalManagerProvider, use: kit.useModalManager, Panel: ManagedModal },
    sideover: { Provider: kit.SideoverManagerProvider, use: kit.useSideoverManager, Panel: ManagedSideover },
};

let main = null;
afterEach(async () => {
    motion.manual(false);
    document.activeElement?.blur?.();
    await cleanup();
    main?.remove();
    document.documentElement.removeAttribute('style');
    document.body.removeAttribute('style');
});
after(teardown);

for (const state of managerStates()) {
    test(state.name, async () => {
        motion.reset();
        const { Provider, use, Panel } = KINDS[state.kind];
        main = managerPage(document);
        let manager = null;
        const Take = () => ((manager = use()), null);
        const { host } = await render(h(Provider, { components: { managed: Panel } }, h(Take)));
        const root = () => host.firstElementChild;
        const step = async (fn) => {
            await act(fn);
            await pause(20);
        };
        root().setAttribute('data-manager', '');
        if (state.manual) motion.manual(true, null, { now: true });
        await playManager(root, state, {
            open: (title, attributes) => step(async () => void manager.open('managed', { title }, attributes)),
            close: (options) => step(async () => manager.close(options)),
            goBack: () => step(async () => manager.goBack()),
            play: (el, one) => play(el, [one], { wrap: (fn) => act(fn), wait: pause }),
        });
        await pause(20);
        root().removeAttribute('data-manager');
        checkManagerState(state, root(), pageUnder(root(), state.kind));
    });
}

/** The hook and its page, for the behaviours (shared/test/managers-behaviour.mjs). */
const drive = {
    async mount(kind, { config, french } = {}) {
        const { Provider, use, Panel } = KINDS[kind];
        let manager = null;
        const Take = () => ((manager = use()), null);
        const { host, root } = await render(h(kit.NeuraKitProvider, { config, ...(french ? { locale: 'fr', messages: fr } : {}) }, h(Provider, { components: { managed: Panel } }, h(Take))));
        const step = async (fn) => {
            let given;
            await act(async () => void (given = fn()));
            await pause(20);
            return given;
        };
        return {
            root: () => host.firstElementChild,
            raw: () => manager,
            open: (...args) => step(() => manager.open(...args)),
            close: (options) => step(() => manager.close(options)),
            goBack: () => step(() => manager.goBack()),
            ids: () => manager.ids,
            active: () => manager.active,
            unmount: () => act(async () => root.unmount()),
        };
    },
    play: (el, steps) => play(el, steps, { wrap: (fn) => act(fn), wait: pause }),
    act: (fn) => act(async () => void fn()),
    wait: pause,
    // What a timer or a frame asks for inside act() is drawn only as it ends: by short ones, it is drawn as it comes.
    pause: async (ms) => {
        for (const end = performance.now() + ms; performance.now() < end; ) await act(() => pause(Math.min(10, Math.max(1, end - performance.now()))));
        await pause(20);
    },
    inline: (kind, title) => () => h(KINDS[kind].Panel, { title }),
    lazy(kind) {
        let load;
        const component = React.lazy(() => new Promise((resolve) => (load = () => resolve({ default: KINDS[kind].Panel }))));
        return { component, load: () => act(async () => load()) };
    },
    async bare(kind) {
        const { use } = KINDS[kind];
        const { renderToString } = await import('react-dom/server');
        renderToString(h(() => (use(), null)));
    },
};
for (const kind of ['modal', 'sideover']) {
    for (const [name, check] of Object.entries(MANAGER_CHECKS)) test(`${kind} manager, ${name}`, () => check(kind)(drive));
}

test('no errors or React warnings', () => assert.deepEqual(errors, []));
