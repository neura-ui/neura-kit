import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Vue, errors, cleanup, h, kit, render, settle, teardown } from './support/dom.mjs';
import { make } from './support/slots.mjs';
import { likeABrowser, noTransforms, play, stubMotion, widePage } from '../../shared/test/live.mjs';
import { byName } from '../../shared/test/markup.mjs';
import { adapt, grow } from '../../shared/test/described.mjs';
import { checkSelectState, selectFocus, selectSlotCases, selectStates, selectSynced } from '../../shared/test/selects.mjs';
import * as behaviour from '../../shared/test/select-behaviour.mjs';

/**
 * The select against the Blade view as Alpine runs it (tests/fixtures/select-states.json, from
 * tests/js/parity/select-states.test.ts): each state drawn from its case, played, then checked
 * (shared/test/selects.mjs). An x-model case is an app holding the value with v-model.
 */

likeABrowser(window);
noTransforms(window);
widePage(window);
const motion = stubMotion(window);
window.Element.prototype.scrollIntoView = function () {};
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const wrap = async (fn) => {
    await fn();
    await settle();
};
const icon = () => h('svg', null, [h('path')]);
const slotted = selectSlotCases(kit, make, h, icon);
const COMPONENTS = { 'select.option': kit.SelectOption };

/** A case as Vue takes it, its props over the case's. */
const build = (name, extra = {}) => {
    if (slotted[name]) return slotted[name](extra);
    const entry = byName[name];
    const children = () => grow(entry.slot ?? undefined, (component, given, inner, key) => h(COMPONENTS[component], { ...given, key }, inner == null ? undefined : () => inner), icon);
    return h(kit.Select, { ...adapt(entry, icon).props, ...extra }, entry.slot ? children : undefined);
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
        const held = Vue.shallowRef(state.model);
        const { host } = await render(() => ('model' in state ? build(state.case, { modelValue: held.value, 'onUpdate:modelValue': (next) => (held.value = next) }) : build(state.case)));
        const root = host.firstElementChild;
        await pause(90);
        await play(root, state.steps, { wrap, wait: pause, sync: (next) => (held.value = selectSynced(next)) });
        await pause(30);
        checkSelectState(state, root, { focus: selectFocus(root), motion: motion.record(), value: held.value });
    });
}

/** The behaviour tests' names for props, as Vue takes them: value and onChange are v-model. */
const vue = ({ onChange, onClick, ...props }) => {
    const given = { ...props };
    if ('value' in given) {
        given.modelValue = given.value;
        delete given.value;
    }
    if (onChange) given['onUpdate:modelValue'] = onChange;
    if (onClick) given.onClick = onClick;
    return given;
};
/** What the behaviour tests drive: a select, its options given as [value, label, props]. */
const draw = ({ options = [], ...props }) => h(kit.Select, vue(props), () => options.map(([value, label, more]) => h(kit.SelectOption, { key: String(value), value, label, ...more })));
const drive = {
    icon,
    kit,
    h,
    make: (component, props, slots) => make(component, component === kit.Select ? vue(props) : props, slots),
    async mount(props, { element } = {}) {
        const given = Vue.shallowRef(props);
        const { host, app } = await render(() => (element ? element(given.value) : draw(given.value)));
        await pause(20);
        return {
            host,
            current: () => host.firstElementChild,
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
for (const [name, check] of behaviour.SELECT_CHECKS) if (!only || only.test(name)) test(`select: ${name}`, () => check(drive, window));

test('no errors or Vue warnings', () => assert.deepEqual(errors.map(String), []));
