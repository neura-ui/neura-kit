import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { errors, cleanup, h, kit, render, settle, teardown, Vue } from './support/dom.mjs';
import { likeABrowser, listenSignatures, play, signatureFilm, signatureFocus, stubMedia, stubMotion, stubSignaturePage } from '../../shared/test/live.mjs';
import { checkSignatureState, signatureCase, signatureStates } from '../../shared/test/signatures.mjs';
import * as behaviour from '../../shared/test/signature-behaviour.mjs';

/**
 * The signature pad against the Blade view as Alpine runs it (tests/fixtures/signature-states.json,
 * from tests/js/parity/signature-states.test.ts): each state drawn from its described case, played,
 * then checked (shared/test/signatures.mjs).
 */

const media = stubMedia(window);
likeABrowser(window);
const motion = stubMotion(window);
const files = stubSignaturePage(window);
const heard = listenSignatures(window);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

afterEach(async () => {
    document.activeElement?.blur?.();
    await cleanup();
    motion.manual(false);
    media.reset();
});
after(teardown);

for (const state of signatureStates()) {
    test(`signature pad: ${state.name}`, async () => {
        media.reset({ reduced: !!state.reduced });
        motion.reset();
        if (state.manual) motion.manual(true, null, { now: true });
        files.reset();
        heard.length = 0;
        const from = motion.calls.length;
        const { props } = signatureCase(state.case);
        let model = state.model;
        const given = Vue.shallowRef(state.model);
        const { host } = await render(() =>
            h(kit.SignaturePad, { ...props, ...(state.model !== undefined ? { modelValue: given.value, 'onUpdate:modelValue': (svg) => (model = svg) } : {}) }),
        );
        const root = host.firstElementChild;
        const live = signatureFilm(root);
        // A frame past the glides' first placing and their observer's first report, as in the recorder.
        await pause(40);
        await play(root, state.steps, {
            wait: pause,
            sync: async (next) => {
                model = next;
                given.value = next;
                await settle();
            },
        });
        await pause(20);
        live.stop();
        const caught = { live: live.film, events: [...heard], motion: motion.record(from), saved: await files.read(), focus: signatureFocus(root), model };
        checkSignatureState(state, root, caught);
    });
}

const drive = {
    async mount(name, props) {
        const given = Vue.shallowRef(props);
        const { host, app } = await render(() => h(kit[name], given.value));
        await pause(20);
        return {
            current: () => host.firstElementChild,
            update: async (next) => {
                given.value = next;
                await settle();
                await pause(10);
            },
            unmount: async () => app.unmount(),
        };
    },
    play: (el, steps) => play(el, steps, { wait: pause }),
    pause,
    /** The SVG as the app gives it (v-model), and what the app hears. */
    model: (value, heard) => ({ modelValue: value, 'onUpdate:modelValue': (svg) => heard.push(svg) }),
    /** Each `signature-change`, as the app hears it. */
    hooks: (changes) => ({ onSignatureChange: (detail) => changes.push(detail) }),
};
const behave = (name, check) => test(name, () => check(drive));

behave('signature pad: new props keep its strokes and its history', behaviour.checkSignatureKeepsStrokes);
behave('signature pad: a new ink or nib is picked, unannounced', behaviour.checkSignatureNewInk);
behave('signature pad: disabled, then not', behaviour.checkSignatureDisabledLater);
behave('signature pad: what the app hears', behaviour.checkSignatureHeard);
behave('signature pad: taken away', behaviour.checkSignatureUnmount);

test('no errors or Vue warnings', () => assert.deepEqual(errors, []));
