import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Vue, errors, cleanup, h, kit, render, settle, teardown } from './support/dom.mjs';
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
 * app holds the v-model and gives each change back.
 */

const fr = JSON.parse(readFileSync(new URL('../../laravel/resources/lang/fr.json', import.meta.url), 'utf8'));

likeABrowser(window);
const motion = stubMotion(window);
widePage(window);
namedObjects(window);
const revoked = stubObjectUrls(window);
const server = stubUploads(window);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** The events as Vue names them: onAdded, onRejected... */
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
        const { props } = adapt(entry, () => null);
        const upload = entry.props.uploadUrl === '' ? undefined : server.send;
        const model = Vue.ref(props.multiple ? [] : null);
        const { host } = await render(() => h(kit.Dropzone, { ...props, upload, modelValue: model.value, 'onUpdate:modelValue': (next) => (sets.push(said(next)), (model.value = next)), ...listeners(events) }));
        const root = host.firstElementChild;
        await wait(20);
        revoked.length = 0;
        const drags = await playFiles(root, state.steps, { wait });
        checkDropzoneState(state, root, { events, sets, drags, uploads: server.log(), motion: motion.record(), revoked, focus: dropzoneFocus(root) });
    });
}

const drive = {
    async mount(props, { wrapper = (element) => element } = {}) {
        const given = Vue.shallowRef(props);
        const draw = () => {
            const { icon, ...rest } = given.value;
            return wrapper(h(kit.Dropzone, { ...rest, ...(icon ? { icon: h(icon.tag, icon.props) } : {}) }));
        };
        const { host, app } = await render(draw);
        await wait(20);
        return {
            host,
            current: () => host.querySelector('[data-nk-dropzone]'),
            update: async (next) => {
                given.value = { ...given.value, ...next };
                await settle();
                await wait(20);
            },
            unmount: async () => app.unmount(),
        };
    },
    /** The event's listener, as Vue takes it. */
    on: (name, fn) => ({ [`on${name[0].toUpperCase()}${name.slice(1)}`]: fn }),
    /** The value, and what hears its changes. */
    model: (value, fn) => ({ ...(value === undefined ? {} : { modelValue: value }), ...(fn ? { 'onUpdate:modelValue': fn } : {}) }),
    inFrench: (element) => h(kit.NeuraKitProvider, { locale: 'fr', messages: fr }, () => element),
    withToasts: (element) => h(kit.ToastProvider, null, () => element),
    play: (root, steps) => playFiles(root, steps, { wait }),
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

test('no errors or Vue warnings', () => assert.deepEqual(errors.map(String), []));
