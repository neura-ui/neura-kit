import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { errors, act, cleanup, h, kit, render, teardown } from './support/dom.mjs';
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
const react = ({ class: className, style, ...props }) => ({
    ...props,
    ...(className === undefined ? {} : { className }),
    ...(typeof style === 'string' ? { style: Object.fromEntries(style.split(';').filter((part) => part.includes(':')).map((part) => part.split(':').map((side) => side.trim())).map(([name, given]) => [name.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase()), given])) } : {}),
});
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
        const draw = (value) => h(kit.SignaturePad, { ...react(props), ...(state.model !== undefined ? { value, onChange: (svg) => (model = svg) } : {}) });
        const { host, rerender } = await render(draw(state.model));
        const root = host.firstElementChild;
        const live = signatureFilm(root);
        // A frame past the glides' first placing and their observer's first report, as in the recorder.
        await pause(40);
        await play(root, state.steps, {
            wrap: (fn) => act(fn),
            wait: pause,
            sync: async (next) => {
                model = next;
                await rerender(draw(next));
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
        const { host, root, rerender } = await render(h(kit[name], props));
        await pause(20);
        return {
            current: () => host.firstElementChild,
            update: async (next) => {
                await rerender(h(kit[name], next));
                await pause(10);
            },
            unmount: () => act(async () => root.unmount()),
        };
    },
    play: (el, steps) => play(el, steps, { wrap: (fn) => act(fn), wait: pause }),
    pause,
    /** The SVG as the app gives it, and what the app hears. */
    model: (value, heard) => ({ value, onChange: (svg) => heard.push(svg) }),
    /** Each `signature-change`, as the app hears it. */
    hooks: (changes) => ({ onSignatureChange: (detail) => changes.push(detail) }),
};
const behave = (name, check) => test(name, () => check(drive));

behave('signature pad: new props keep its strokes and its history', behaviour.checkSignatureKeepsStrokes);
behave('signature pad: a new ink or nib is picked, unannounced', behaviour.checkSignatureNewInk);
behave('signature pad: disabled, then not', behaviour.checkSignatureDisabledLater);
behave('signature pad: what the app hears', behaviour.checkSignatureHeard);
behave('signature pad: taken away', behaviour.checkSignatureUnmount);

test('no errors or React warnings', () => assert.deepEqual(errors, []));
