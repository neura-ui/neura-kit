import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Vue, errors, cleanup, h, kit, render, settle, teardown } from './support/dom.mjs';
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

const panel = (Header, Body, Footer) => ({
    props: ['title'],
    setup: (props) => () =>
        h('div', null, [
            h(Header, null, () => props.title),
            h(Body, null, () => h('input', { name: 'note', 'aria-label': 'Note' })),
            h(Footer, null, () => h('button', { type: 'button', 'data-next': '' }, 'Next')),
        ]),
});
const KINDS = {
    modal: { Provider: kit.ModalManagerProvider, use: kit.useModalManager, Panel: panel(kit.ModalHeader, kit.ModalBody, kit.ModalFooter) },
    sideover: { Provider: kit.SideoverManagerProvider, use: kit.useSideoverManager, Panel: panel(kit.SideoverHeader, kit.SideoverBody, kit.SideoverFooter) },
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
        const Take = { setup: () => ((manager = use()), () => null) };
        const { host } = await render(() => h(Provider, { components: { managed: Panel } }, () => h(Take)));
        const root = () => host.firstElementChild;
        const step = async (fn) => {
            fn();
            await settle();
            await pause(20);
        };
        root().setAttribute('data-manager', '');
        if (state.manual) motion.manual(true, null, { now: true });
        await playManager(root, state, {
            open: (title, attributes) => step(() => manager.open('managed', { title }, attributes)),
            close: (options) => step(() => manager.close(options)),
            goBack: () => step(() => manager.goBack()),
            play: (el, one) => play(el, [one], { wait: pause }),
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
        const Take = { setup: () => ((manager = use()), () => null) };
        const { host, app } = await render(() => h(kit.NeuraKitProvider, { config, ...(french ? { locale: 'fr', messages: fr } : {}) }, () => h(Provider, { components: { managed: Panel } }, () => h(Take))));
        const step = async (fn) => {
            const given = fn();
            await settle();
            await pause(20);
            return given;
        };
        return {
            root: () => host.firstElementChild,
            raw: () => manager,
            open: (...args) => step(() => manager.open(...args)),
            close: (options) => step(() => manager.close(options)),
            goBack: () => step(() => manager.goBack()),
            ids: () => manager.ids.value,
            active: () => manager.active.value,
            unmount: async () => app.unmount(),
        };
    },
    play: (el, steps) => play(el, steps, { wait: pause }),
    act: async (fn) => {
        fn();
        await settle();
    },
    wait: pause,
    pause,
    inline: (kind, title) => ({ render: () => h(KINDS[kind].Panel, { title }) }),
    lazy(kind) {
        let load;
        const component = Vue.defineAsyncComponent(() => new Promise((resolve) => (load = () => resolve(KINDS[kind].Panel))));
        return {
            component,
            load: async () => {
                load();
                await settle();
            },
        };
    },
    async bare(kind) {
        const app = Vue.createApp({ setup: () => (KINDS[kind].use(), () => null) });
        let error = null;
        app.config.errorHandler = (thrown) => (error = thrown);
        app.config.warnHandler = () => {};
        app.mount(document.createElement('div'));
        app.unmount();
        if (error) throw error;
    },
};
for (const kind of ['modal', 'sideover']) {
    for (const [name, check] of Object.entries(MANAGER_CHECKS)) test(`${kind} manager, ${name}`, () => check(kind)(drive));
}

test('no errors or Vue warnings', () => assert.deepEqual(errors, []));
