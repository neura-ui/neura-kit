import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Vue, errors, cleanup, h, kit, render, settle, teardown } from './support/dom.mjs';
import { likeABrowser } from '../../shared/test/live.mjs';
import { untilStill } from '../../shared/test/still.mjs';
import { byName } from '../../shared/test/markup.mjs';
import { adapt, grow } from '../../shared/test/described.mjs';
import { checkWizardState, focusLikeABrowser, playWizard, wizardServer, wizardStates } from '../../shared/test/wizard.mjs';
import * as behaviour from '../../shared/test/wizard-behaviour.mjs';

/**
 * The wizard against the Blade views as Alpine runs them (tests/fixtures/wizard-states.json,
 * from tests/js/parity/wizard-states.test.ts): each state drawn from its case, its buttons
 * asking a server that answers as Blade's did, played, then checked (shared/test/wizard.mjs).
 * Then what a state can't hold (shared/test/wizard-behaviour.mjs).
 */

likeABrowser(window);
focusLikeABrowser(window);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const icon = () => h('svg', null, [h('path')]);
const PARTS = { 'wizard.steps': kit.WizardSteps, 'wizard.step': kit.WizardStep, 'wizard.navigation': kit.WizardNavigation };
const wrap = async (fn) => {
    const answer = fn();
    await settle();
    return answer;
};

afterEach(async () => {
    document.activeElement?.blur?.();
    await cleanup();
});
after(teardown);

for (const state of wizardStates()) {
    test(state.name, async () => {
        const entry = byName[state.case];
        const server = wizardServer();
        const steps = [];
        const ask = (move) => (step) => server.ask(move, step);
        const asked = { onNext: ask('next'), onPrevious: ask('previous'), onComplete: ask('complete'), onRestart: ask('restart') };
        const value = Vue.ref(state.start);
        server.set = (step) => (value.value = step);
        const { host } = await render(() =>
            h(kit.Wizard, { ...adapt(entry, icon).props, modelValue: value.value, 'onUpdate:modelValue': (step) => (steps.push(step), (value.value = step)) }, () =>
                grow(entry.slot, (name, given, inner, key) => h(PARTS[name], { ...given, ...(name === 'wizard.navigation' ? asked : {}), key }, () => inner), icon),
            ),
        );
        await pause(20);
        await playWizard(host.firstElementChild, state.steps, { wrap, wait: (ms) => untilStill(document, pause, ms), server });
        checkWizardState(state, host.firstElementChild, { calls: server.calls, steps });
    });
}

/** The behaviour checks' props, as Vue takes them: the value as v-model. */
const vue = ({ value, onChange, ...rest }) => ({ ...rest, ...(value === undefined ? {} : { modelValue: value }), ...(onChange ? { 'onUpdate:modelValue': onChange } : {}) });
const drive = {
    /** `build(part)` makes the page: part(name, props, children), a function child given a panel's scope. */
    async mount(build, provider) {
        const drawn = Vue.ref(0);
        const part = (name, props, children) => (kit[name] ? h(kit[name], vue(props ?? {}), { default: typeof children === 'function' ? children : () => children }) : h(name, props, children));
        const draw = () => (drawn.value, build(part));
        const { host, app } = await render(() => (provider ? h(kit.NeuraKitProvider, provider, draw) : draw()));
        await pause(10);
        return { host, redraw: () => wrap(() => void drawn.value++), unmount: async () => app.unmount() };
    },
    /** A component of the app's that reads useWizard(). */
    reader: (draw) =>
        h({
            setup() {
                const wizard = kit.useWizard();
                return () => draw(wizard && wizard.value);
            },
        }),
    /** What is thrown to the page while `fn` runs, as text. */
    async thrown(fn) {
        const heard = [];
        const listeners = process.listeners('unhandledRejection');
        process.removeAllListeners('unhandledRejection');
        process.on('unhandledRejection', (error) => heard.push(String(error)));
        await fn();
        await pause(20);
        process.removeAllListeners('unhandledRejection');
        listeners.forEach((listener) => process.on('unhandledRejection', listener));
        return [...heard, ...errors.splice(0)].join();
    },
    wrap,
    pause,
};

for (const [name, check] of Object.entries(behaviour.CHECKS)) test(`wizard: ${name}`, () => check(drive, window));

test('no errors or Vue warnings', () => assert.deepEqual(errors, []));
