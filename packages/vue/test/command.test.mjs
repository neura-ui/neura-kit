import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Vue, errors, cleanup, h, kit, render, settle, teardown } from './support/dom.mjs';
import { make } from './support/slots.mjs';
import { likeABrowser, play } from '../../shared/test/live.mjs';
import { checkCommandState, commandCase, commandEntry, commandFocus, commandOver, commandStates } from '../../shared/test/commands.mjs';
import { COMMAND_CHECKS } from '../../shared/test/command-behaviour.mjs';

/**
 * The command palette against the Blade view as Alpine runs it (tests/fixtures/
 * command-states.json, from tests/js/parity/command-states.test.ts): each state drawn from its
 * case, played, then checked (shared/test/commands.mjs).
 */

likeABrowser(window);
window.Element.prototype.scrollIntoView = function () {};
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const wrap = async (fn) => {
    await fn();
    await settle();
};
const icon = () => h('svg', null, [h('path')]);

afterEach(async () => {
    document.activeElement?.blur?.();
    await cleanup();
    await pause(60);
});
after(teardown);

const only = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
for (const state of commandStates()) {
    if (only && !only.test(state.name)) continue;
    test(state.name, async () => {
        const { host } = await render(() => h(kit.Command, commandCase(commandEntry(state.case), icon).props));
        const root = host.firstElementChild;
        await pause(30);
        await play(root, state.steps, { wrap, wait: pause, sync: (next) => commandOver(root, next) });
        await pause(30);
        checkCommandState(state, root, { focus: commandFocus(root) });
    });
}

const drive = {
    icon,
    kit,
    h: (tag, props, ...children) => h(tag, props, children),
    make,
    // `open` and onOpenChange are v-model:open.
    command: ({ onOpenChange, ...props }, slots) => make(kit.Command, { ...props, ...(onOpenChange ? { 'onUpdate:open': onOpenChange } : {}) }, slots),
    async mount(element, first) {
        const given = Vue.shallowRef(first);
        const { host, app } = await render(() => element(given.value));
        await pause(20);
        return {
            root: () => host.firstElementChild,
            set: (next) => (given.value = next),
            update: async (next) => {
                given.value = next;
                await settle();
                await pause(20);
            },
            unmount: async () => {
                app.unmount();
                await settle();
            },
        };
    },
    provide: (config, element) => h(kit.NeuraKitProvider, config, () => element),
    play: (el, steps) => play(el, steps, { wrap, wait: pause }),
    pause,
};
for (const [name, check] of COMMAND_CHECKS) if (!only || only.test(name)) test(`command: ${name}`, () => check(drive, window));

test('no errors or Vue warnings', () => assert.deepEqual(errors.map(String), []));
