import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { StrictMode, useState } from 'react';
import { errors, act, cleanup, h, kit, render, teardown } from './support/dom.mjs';
import { make } from './support/slots.mjs';
import { likeABrowser, noTransforms, play, stubMotion, widePage } from '../../shared/test/live.mjs';
import { byName } from '../../shared/test/markup.mjs';
import { adapt, grow } from '../../shared/test/described.mjs';
import { checkSelectState, selectFocus, selectSlotCases, selectStates, selectSynced } from '../../shared/test/selects.mjs';
import * as behaviour from '../../shared/test/select-behaviour.mjs';

/**
 * The select against the Blade view as Alpine runs it (tests/fixtures/select-states.json, from
 * tests/js/parity/select-states.test.ts): each state drawn from its case, played, then checked
 * (shared/test/selects.mjs). An x-model case is an app holding the value, which takes each
 * change back.
 */

likeABrowser(window);
noTransforms(window);
widePage(window);
const motion = stubMotion(window);
window.Element.prototype.scrollIntoView = function () {};
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const icon = () => h('svg', null, h('path'));
const slotted = selectSlotCases(kit, make, h, icon);
const COMPONENTS = { 'select.option': kit.SelectOption };
const react = ({ class: className, ...props }) => (className === undefined ? props : { ...props, className });

/** A case as React takes it, its props over the case's. */
const build = (name, extra = {}) => {
    if (slotted[name]) return slotted[name](extra);
    const entry = byName[name];
    const children = grow(entry.slot ?? undefined, (component, given, inner, key) => h(COMPONENTS[component], { ...react(given), key }, inner), icon);
    return h(kit.Select, { ...react(adapt(entry, icon).props), ...extra }, children);
};

afterEach(async () => {
    document.activeElement?.blur?.();
    await cleanup();
});
after(teardown);

const only = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
for (const state of selectStates()) {
    if (only && !only.test(state.name)) continue;
    test(state.name, async () => {
        motion.reset();
        let held = state.model;
        let set;
        // The app holding the value, as x-model does: each change taken back.
        function App() {
            const [value, setValue] = useState(state.model);
            [held, set] = [value, setValue];
            return build(state.case, { value, onChange: setValue });
        }
        const { host } = await render('model' in state ? h(App) : build(state.case));
        const root = host.firstElementChild;
        await pause(90);
        await play(root, state.steps, { wrap: (fn) => act(fn), wait: pause, sync: (next) => set(selectSynced(next)) });
        await pause(30);
        checkSelectState(state, root, { focus: selectFocus(root), motion: motion.record(), value: held });
    });
}

/** What the behaviour tests drive: a select, its options given as [value, label, props]. */
const draw = ({ options = [], ...props }) =>
    h(kit.Select, react(props), options.map(([value, label, more]) => h(kit.SelectOption, { key: String(value), value, label, ...react(more ?? {}) })));
const drive = {
    icon,
    kit,
    h,
    make,
    async mount(props, { strict = false, element } = {}) {
        let give;
        function App() {
            const [given, set] = useState(props);
            give = set;
            return element ? element(given) : draw(given);
        }
        const { host, root } = await render(strict ? h(StrictMode, null, h(App)) : h(App));
        await pause(20);
        return {
            host,
            current: () => host.firstElementChild,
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
};
for (const [name, check] of behaviour.SELECT_CHECKS) if (!only || only.test(name)) test(`select: ${name}`, () => check(drive, window));

test('no errors or React warnings', () => assert.deepEqual(errors, []));
