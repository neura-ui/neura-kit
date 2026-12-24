import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Vue, errors, cleanup, h, kit, render, settle, teardown } from './support/dom.mjs';
import { likeABrowser, play, stubMotion } from '../../shared/test/live.mjs';
import { checkComposerState, composerStates, listenComposers, stubComposerLayout } from '../../shared/test/composers.mjs';
import { composerNode } from './support/composers.mjs';
import * as behaviour from '../../shared/test/composer-behaviour.mjs';

/**
 * The composer against the Blade view as Alpine runs it (tests/fixtures/composer-states.json,
 * from tests/js/parity/composer-states.test.ts): each state drawn from its case, played, then
 * checked (shared/test/composers.mjs).
 */

likeABrowser(window);
const motion = stubMotion(window);
stubComposerLayout(window);
const heard = listenComposers(window);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

afterEach(async () => {
    document.activeElement?.blur?.();
    await cleanup();
    motion.manual(false);
});
after(teardown);

for (const state of composerStates()) {
    test(state.name, async () => {
        motion.reset();
        if (state.manual) motion.manual(true, null, { now: true });
        heard.length = 0;
        const model = Vue.ref(state.model);
        const { host } = await render(() => composerNode(state.case, state.model !== undefined ? { modelValue: model.value, 'onUpdate:modelValue': (next) => (model.value = next) } : {}));
        const root = host.firstElementChild;
        if (state.manual) await motion.tick(1);
        await pause(20);
        await play(root, state.steps, { wait: pause });
        await pause(state.manual ? 20 : 200);
        checkComposerState(state, root, { heard: [...heard], model: model.value });
    });
}

const drive = {
    async mount(props) {
        // The app holding the props, its text among them (a v-model it keeps up to date).
        const given = Vue.shallowRef(props);
        const draw = () => {
            const { send, fixed, 'onUpdate:modelValue': heard, ...rest } = given.value;
            return h(kit.Composer, {
                ...rest,
                ...(heard ? { 'onUpdate:modelValue': (text) => (heard(text), fixed || (given.value = { ...given.value, modelValue: text })) } : {}),
            }, send ? { submit: () => h('button', { type: 'submit' }, 'Send') } : {});
        };
        const { host, app } = await render(draw);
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
    /** The text as the app gives it (v-model), and what the app hears. */
    model: (value, heard) => ({ modelValue: value, 'onUpdate:modelValue': (text) => heard.push(text) }),
    /** The app's text, kept whatever is typed. */
    fixed: (value) => ({ modelValue: value, 'onUpdate:modelValue': () => {}, fixed: true }),
    /** Each text sent (Enter), as the app hears it. */
    hooks: (sent) => ({ onComposerSubmit: (text) => sent.push(text) }),
};
const behave = (name, check) => test(name, () => check(drive));

behave('composer: the text the app sets', behaviour.checkComposerAppText);
behave('composer: new props', behaviour.checkComposerNewProps);
behave('composer: the focus asked for', behaviour.checkComposerFocus);
behave('composer: taken away', behaviour.checkComposerUnmount);
behave('composer: its default text', behaviour.checkComposerDefaultValue);
behave('composer: a key the app refuses', behaviour.checkComposerRefusedKey);

test('no errors or Vue warnings', () => assert.deepEqual(errors, []));
