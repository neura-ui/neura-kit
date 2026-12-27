import { after, afterEach, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Fragment, useState } from 'react';
import { errors, act, cleanup, h, kit, render, teardown } from './support/dom.mjs';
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
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const wait = (ms) => act(() => pause(ms));
const now = Date.now;

/** The events as React names them: onOpen, onNewFolder... */
const prop = (name) => `on${name[0].toUpperCase()}${name.slice(1)}`;
const listeners = (events, told) => Object.fromEntries(Object.values(FILE_MANAGER_EVENTS).map((name) => [prop(name), (detail) => events.push([name, heard(detail, told)])]));

before(() => (Date.now = () => NOW));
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
            const { class: className, ...props } = adapt(byName[state.case], () => null).props;
            const { host } = await render(h(kit.FileManager, { ...props, className, ...listeners(events, names.told), ...(by === 'upload' ? { upload: server.send } : {}) }));
            const root = host.firstElementChild;
            await wait(20);
            const drags = await playManager(root, state.steps, { wrap: (fn) => act(fn), wait, tell: by === 'upload' ? tellServer(server) : tellWindow(window, names.ids) });
            checkManagerState(state, root, { events, drags, focus: managerFocus(root) }, names.told);
        });
    }
}

const drive = {
    async mount(props, { wrapper = (element) => element, strict = true } = {}) {
        let give;
        function App() {
            const [given, set] = useState(props);
            give = set;
            const { class: className, slots = {}, ...rest } = given;
            const nodes = Object.fromEntries(Object.entries(slots).map(([name, { tag, props: own, text }]) => [name, h(tag, own, text)]));
            const shortcuts = rest.shortcuts?.map(({ icon, ...shortcut }) => (icon ? { ...shortcut, icon: h(icon.tag, icon.props) } : shortcut));
            return wrapper(h(kit.FileManager, { ...rest, ...nodes, ...(shortcuts ? { shortcuts } : {}), ...(className === undefined ? {} : { className }) }));
        }
        const { host, root } = await render(h(App), { strict });
        await wait(20);
        return {
            host,
            current: () => host.querySelector('[data-nk-file-manager]'),
            update: async (next) => {
                await act(async () => give((was) => ({ ...was, ...next })));
                await wait(20);
            },
            unmount: () => act(async () => root.unmount()),
        };
    },
    async two(props) {
        const { host } = await render(h(Fragment, null, h(kit.FileManager, props), h(kit.FileManager, props)));
        await wait(20);
        return [...host.children];
    },
    /** The prop an event reaches the app by. */
    on: (name, fn) => ({ [prop(name)]: fn }),
    inFrench: (element) => h(kit.NeuraKitProvider, { locale: 'fr', messages: fr }, element),
    play: (root, steps, more = {}) => playManager(root, steps, { wrap: (fn) => act(fn), wait, ...more }),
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
test('no errors or React warnings', () => assert.deepEqual(errors.filter(ours), []));
