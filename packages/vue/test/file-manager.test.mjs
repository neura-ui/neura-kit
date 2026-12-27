import { after, afterEach, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Vue, errors, cleanup, h, kit, render, settle, teardown } from './support/dom.mjs';
import { likeABrowser, stubMotion, widePage } from '../../shared/test/live.mjs';
import { byName } from '../../shared/test/markup.mjs';
import { adapt } from '../../shared/test/described.mjs';
import { namedObjects, stubUploads } from '../../shared/test/file-gestures.mjs';
import { FILE_MANAGER_EVENTS, NOW, TEXTS, checkManagerState, fileManagerStates, heard, idNames, managerFocus, playManager, tellServer, tellWindow } from '../../shared/test/file-managers.mjs';
import * as behaviour from '../../shared/test/file-manager-behaviour.mjs';

/**
 * The file manager against the Blade views as Alpine runs them
 * (tests/fixtures/file-manager-states.json, from tests/js/parity/file-manager-states.test.ts):
 * each state drawn from its case, played with the same gestures, then checked
 * (shared/test/file-managers.mjs). Those with uploads are played twice: told by the window's
 * events, as a Blade page is, and by the `upload` prop.
 */

const fr = JSON.parse(readFileSync(new URL('../../laravel/resources/lang/fr.json', import.meta.url), 'utf8'));

likeABrowser(window);
stubMotion(window);
widePage(window);
namedObjects(window);
const server = stubUploads(window);
globalThis.fetch = window.fetch = async (url) => (url in TEXTS ? new Response(TEXTS[url]) : new Response('', { status: 404 }));
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const now = Date.now;

/** The events' listeners, as Vue takes them: onOpen, onNewFolder... */
const prop = (name) => `on${name[0].toUpperCase()}${name.slice(1)}`;
const listeners = (events, told) => Object.fromEntries(Object.values(FILE_MANAGER_EVENTS).map((name) => [prop(name), (detail) => events.push([name, heard(detail, told)])]));

// Held, but never twice the same: Vue lets an event by only where it was listened to before.
let calls = 0;
before(() => (Date.now = () => NOW + (calls += 0.001)));
afterEach(async () => {
    document.activeElement?.blur?.();
    await cleanup();
});
after(() => {
    Date.now = now;
    return teardown();
});

for (const state of fileManagerStates()) {
    for (const by of state.uploads ? ['window', 'upload'] : ['window']) {
        test(by === 'window' ? state.name : `${state.name} (upload)`, async () => {
            server.reset();
            const names = idNames();
            const events = [];
            const { props } = adapt(byName[state.case], () => null);
            const { host } = await render(() => h(kit.FileManager, { ...props, ...listeners(events, names.told), ...(by === 'upload' ? { upload: server.send } : {}) }));
            const root = host.firstElementChild;
            await wait(20);
            const drags = await playManager(root, state.steps, { wait, tell: by === 'upload' ? tellServer(server) : tellWindow(window, names.ids) });
            checkManagerState(state, root, { events, drags, focus: managerFocus(root) }, names.told);
        });
    }
}

const drive = {
    async mount(props, { wrapper = (element) => element } = {}) {
        const given = Vue.shallowRef(props);
        const draw = () => {
            const { slots = {}, ...rest } = given.value;
            const nodes = Object.fromEntries(Object.entries(slots).map(([name, { tag, props: own, text }]) => [name, () => h(tag, own, text)]));
            const shortcuts = rest.shortcuts?.map(({ icon, ...shortcut }) => (icon ? { ...shortcut, icon: h(icon.tag, icon.props) } : shortcut));
            return wrapper(h(kit.FileManager, { ...rest, ...(shortcuts ? { shortcuts } : {}) }, nodes));
        };
        const { host, app } = await render(draw);
        await wait(20);
        return {
            host,
            current: () => host.querySelector('[data-nk-file-manager]'),
            update: async (next) => {
                given.value = { ...given.value, ...next };
                await settle();
                await wait(20);
            },
            unmount: async () => app.unmount(),
        };
    },
    async two(props) {
        const { host } = await render(() => [h(kit.FileManager, props), h(kit.FileManager, props)]);
        await wait(20);
        return [...host.children];
    },
    /** The event's listener, as Vue takes it. */
    on: (name, fn) => ({ [prop(name)]: fn }),
    inFrench: (element) => h(kit.NeuraKitProvider, { locale: 'fr', messages: fr }, () => element),
    play: (root, steps, more = {}) => playManager(root, steps, { wait, ...more }),
    wait,
    server,
};
for (const [name, check] of Object.entries(behaviour.CHECKS)) {
    test(`file manager: ${name}`, async () => {
        server.reset();
        await check(drive, window);
    });
}

// happy-dom opens no page in a frame (the viewer's PDF), and says so.
const ours = (error) => !/Iframe page loading is disabled/.test(error);
test('no errors or Vue warnings', () => assert.deepEqual(errors.map(String).filter(ours), []));
