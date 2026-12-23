import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { useState } from 'react';
import { errors, act, cleanup, h, kit, render, teardown } from './support/dom.mjs';
import { likeABrowser, stubMotion, widePage } from '../../shared/test/live.mjs';
import { byName } from '../../shared/test/markup.mjs';
import { adapt } from '../../shared/test/described.mjs';
import { namedObjects, playFiles, stubObjectUrls, stubUploads } from '../../shared/test/file-gestures.mjs';
import { DROPZONE_EVENTS, checkDropzoneState, dropzoneFocus, dropzoneStates, said } from '../../shared/test/dropzones.mjs';
import * as behaviour from '../../shared/test/dropzone-behaviour.mjs';

/**
 * The dropzone against the Blade view as Alpine runs it (tests/fixtures/dropzone-states.json,
 * from tests/js/parity/dropzone-states.test.ts): each state drawn from its case, played with
 * the same files and the same server's answers, then checked (shared/test/dropzones.mjs). An
 * app holds the value and gives each change back.
 */

const fr = JSON.parse(readFileSync(new URL('../../laravel/resources/lang/fr.json', import.meta.url), 'utf8'));

likeABrowser(window);
const motion = stubMotion(window);
widePage(window);
namedObjects(window);
const revoked = stubObjectUrls(window);
const server = stubUploads(window);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const wait = (ms) => act(() => pause(ms));

/** The events as React names them: onAdded, onRejected... */
const listeners = (heard) => Object.fromEntries(Object.values(DROPZONE_EVENTS).map((name) => [`on${name[0].toUpperCase()}${name.slice(1)}`, (detail) => heard.push([name, said(detail ?? {})])]));

afterEach(async () => {
    server.release();
    document.activeElement?.blur?.();
    await cleanup();
});
after(teardown);

for (const state of dropzoneStates()) {
    test(state.name, async () => {
        motion.reset();
        server.reset();
        server.hold();
        const sets = [];
        const events = [];
        const entry = byName[state.case];
        const { class: className, ...props } = adapt(entry, () => null).props;
        const upload = entry.props.uploadUrl === '' ? undefined : server.send;
        function App() {
            const [value, set] = useState(props.multiple ? [] : null);
            return h(kit.Dropzone, { ...props, className, upload, value, onChange: (next) => (sets.push(said(next)), set(next)), ...listeners(events) });
        }
        const { host } = await render(h(App));
        const root = host.firstElementChild;
        await wait(20);
        revoked.length = 0;
        const drags = await playFiles(root, state.steps, { wrap: (fn) => act(fn), wait });
        checkDropzoneState(state, root, { events, sets, drags, uploads: server.log(), motion: motion.record(), revoked, focus: dropzoneFocus(root) });
    });
}

const drive = {
    async mount(props, { wrapper = (element) => element, strict = true } = {}) {
        let give;
        function App() {
            const [given, set] = useState(props);
            give = set;
            const { class: className, icon, ...rest } = given;
            return wrapper(h(kit.Dropzone, { ...rest, ...(className === undefined ? {} : { className }), ...(icon ? { icon: h(icon.tag, icon.props) } : {}) }));
        }
        const { host, root } = await render(h(App), { strict });
        await wait(20);
        return {
            host,
            current: () => host.querySelector('[data-nk-dropzone]'),
            update: async (next) => {
                await act(async () => give((was) => ({ ...was, ...next })));
                await wait(20);
            },
            unmount: () => act(async () => root.unmount()),
        };
    },
    /** The prop an event reaches the app by. */
    on: (name, fn) => ({ [`on${name[0].toUpperCase()}${name.slice(1)}`]: fn }),
    /** The value, and what hears its changes. */
    model: (value, fn) => ({ ...(value === undefined ? {} : { value }), ...(fn ? { onChange: fn } : {}) }),
    inFrench: (element) => h(kit.NeuraKitProvider, { locale: 'fr', messages: fr }, element),
    withToasts: (element) => h(kit.ToastProvider, null, element),
    play: (root, steps) => playFiles(root, steps, { wrap: (fn) => act(fn), wait }),
    wait,
    server,
    revoked,
    motion,
};
for (const [name, check] of Object.entries(behaviour.CHECKS)) {
    test(`dropzone: ${name}`, async () => {
        motion.reset();
        server.reset();
        revoked.length = 0;
        server.hold();
        await check(drive, window);
    });
}

test('no errors or React warnings', () => assert.deepEqual(errors, []));
