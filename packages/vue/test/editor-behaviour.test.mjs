import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Vue, errors, cleanup, h, kit, render, settle, teardown } from './support/dom.mjs';
import { likeABrowser, noTransforms, stubMotion, widePage } from '../../shared/test/live.mjs';
import { editorPage, playEditor } from '../../shared/test/editors.mjs';
import { CHECKS } from '../../shared/test/editor-behaviour.mjs';

/** The editor as an app uses it: shared/test/editor-behaviour.mjs, the same checks as React's. */

likeABrowser(window);
const motion = stubMotion(window);
widePage(window);
noTransforms(window);
editorPage(window);
const pause = async (ms) => {
    await new Promise((resolve) => setTimeout(resolve, ms));
    await settle();
};

afterEach(async () => {
    document.activeElement?.blur?.();
    await cleanup();
});
after(teardown);

/** The behaviour checks' props, as Vue takes them: the value as v-model, className as class. */
const vue = ({ value, onChange, className, ...rest }) => ({
    ...rest,
    ...(value === undefined ? {} : { modelValue: value }),
    ...(onChange ? { 'onUpdate:modelValue': onChange } : {}),
    ...(className ? { class: className } : {}),
});
const drive = {
    async mount(props, provider) {
        const given = Vue.shallowRef(props);
        const editor = Vue.ref(null);
        const draw = () => h(kit.Editor, { ...vue(given.value), ref: editor });
        const { host, app } = await render(() => (provider ? h(kit.NeuraKitProvider, provider, { default: draw }) : draw()));
        await pause(60);
        return {
            current: () => host.firstElementChild,
            handle: () => editor.value,
            update: async (next) => {
                given.value = next;
                await pause(30);
            },
            unmount: async () => app.unmount(),
        };
    },
    async mountTwo(...both) {
        const { host, app } = await render(() => h('main', both.map((props) => h(kit.Editor, vue(props)))));
        await pause(60);
        return { roots: () => [...host.firstElementChild.children], unmount: async () => app.unmount() };
    },
    act: async (fn) => {
        const made = await fn();
        await settle();
        return made;
    },
    play: (root, steps) => playEditor(root, steps, { wrap: async (fn) => (await fn(), await settle()), wait: pause }),
    pause,
};
for (const [name, check] of Object.entries(CHECKS)) {
    test(`editor: ${name}`, async () => {
        motion.reset();
        window.localStorage.clear();
        await check(drive, window);
    });
}

test('no errors or Vue warnings', () => assert.deepEqual(errors, []));
