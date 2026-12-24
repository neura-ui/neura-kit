import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { StrictMode, useState } from 'react';
import { errors, act, cleanup, h, kit, render, teardown } from './support/dom.mjs';
import { make } from './support/slots.mjs';
import { likeABrowser, play } from '../../shared/test/live.mjs';
import { COMMAND_ROOT, checkCommandState, commandCase, commandEntry, commandFocus, commandOver, commandStates } from '../../shared/test/commands.mjs';
import { COMMAND_CHECKS } from '../../shared/test/command-behaviour.mjs';

/**
 * The command palette against the Blade view as Alpine runs it (tests/fixtures/
 * command-states.json, from tests/js/parity/command-states.test.ts): each state drawn from its
 * case, played, then checked (shared/test/commands.mjs).
 */

likeABrowser(window);
window.Element.prototype.scrollIntoView = function () {};
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const icon = () => h('svg', null, h('path'));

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
        const { host } = await render(h(kit.Command, commandCase(commandEntry(state.case), icon).props));
        const root = host.firstElementChild;
        await pause(30);
        await play(root, state.steps, { wrap: (fn) => act(fn), wait: pause, sync: (next) => commandOver(root, next) });
        await pause(30);
        checkCommandState(state, root, { focus: commandFocus(root) });
    });
}

const drive = (strict) => ({
    icon,
    kit,
    h,
    make,
    command: (props, slots) => make(kit.Command, props, slots),
    async mount(element, first) {
        let give;
        function App() {
            const [given, set] = useState(first);
            give = set;
            return element(given);
        }
        const { host, root } = await render(strict ? h(StrictMode, null, h(App)) : h(App));
        await pause(20);
        return {
            root: () => host.firstElementChild,
            set: (next) => give(next),
            update: async (next) => {
                await act(async () => give(next));
                await pause(20);
            },
            unmount: () => act(async () => root.unmount()),
        };
    },
    provide: (config, element) => h(kit.NeuraKitProvider, config, element),
    play: (el, steps) => play(el, steps, { wrap: (fn) => act(fn), wait: pause }),
    pause,
});
for (const strict of [false, true]) {
    for (const [name, check] of COMMAND_CHECKS) {
        const title = `command: ${name}${strict ? ' (StrictMode)' : ''}`;
        // StrictMode takes the listeners off and puts them back: the counts are the same.
        if (!only || only.test(title)) test(title, () => check(drive(strict), window));
    }
}

test('command: a part outside a palette says so', async () => {
    const quiet = console.error;
    console.error = () => {};
    const before = errors.length;
    await assert.rejects(async () => render(h(kit.CommandItem, { name: 'A' })), /<CommandItem> belongs in a <Command>/);
    console.error = quiet;
    // React 18 gives the page the error it throws, too: this one alone is expected.
    assert.ok(errors.splice(before).every((error) => /belongs in a <Command>/.test(String(error))));
});

test('no errors or React warnings', () => assert.deepEqual(errors, []));
