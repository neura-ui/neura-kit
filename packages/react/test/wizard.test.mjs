import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { StrictMode, useState } from 'react';
import { errors, act, cleanup, h, kit, render, teardown } from './support/dom.mjs';
import { likeABrowser } from '../../shared/test/live.mjs';
import { untilStill } from '../../shared/test/still.mjs';
import { byName } from '../../shared/test/markup.mjs';
import { adapt, grow } from '../../shared/test/described.mjs';
import { checkWizardState, focusLikeABrowser, playWizard, wizardButton, wizardPanels, wizardServer, wizardStates } from '../../shared/test/wizard.mjs';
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
/** In parts, so what is set in one (a transition's next stage) is drawn before the next. */
const wait = async (ms) => {
    for (let i = 0; i < 4; i++) await act(() => pause(ms / 4));
};
const icon = () => h('svg', null, h('path'));
const PARTS = { 'wizard.steps': kit.WizardSteps, 'wizard.step': kit.WizardStep, 'wizard.navigation': kit.WizardNavigation };
const react = ({ class: className, ...props }) => (className === undefined ? props : { ...props, className });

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
        const children = grow(entry.slot, (name, given, inner, key) => h(PARTS[name], { ...react(given), ...(name === 'wizard.navigation' ? asked : {}), key }, inner), icon);
        function App() {
            const [value, set] = useState(state.start);
            server.set = set;
            return h(kit.Wizard, { ...react(adapt(entry, icon).props), value, onChange: (step) => (steps.push(step), set(step)) }, children);
        }
        const { host } = await render(h(App));
        await act(() => pause(20));
        await playWizard(host.firstElementChild, state.steps, { wrap: (fn) => act(async () => fn()), wait: (ms) => untilStill(document, wait, ms), server });
        checkWizardState(state, host.firstElementChild, { calls: server.calls, steps });
    });
}

const driver = (wrapped) => ({
    /** `build(part)` makes the page: part(name, props, children), a function child given a panel's scope. */
    async mount(build, provider) {
        let redraw;
        const part = (name, props, children) => h(kit[name] ?? name, react(props ?? {}), children);
        function App() {
            const [n, set] = useState(0);
            redraw = () => set(n + 1);
            const drawn = build(part);
            return provider ? h(kit.NeuraKitProvider, provider, drawn) : drawn;
        }
        const { host, root } = await render(wrapped ? h(StrictMode, null, h(App)) : h(App));
        await act(() => pause(10));
        return { host, redraw: () => act(async () => redraw()), unmount: () => act(async () => root.unmount()) };
    },
    /** A component of the app's that reads useWizard(). */
    reader: (draw) => h(function Reader() {
        const wizard = kit.useWizard();
        return draw(wizard);
    }),
    wrap: (fn) => act(async () => fn()),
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
        return heard.join();
    },
    pause: wait,
});

for (const [name, check] of Object.entries(behaviour.CHECKS)) {
    test(`wizard: ${name}`, () => check(driver(false), window));
    test(`wizard, in StrictMode: ${name}`, () => check(driver(true), window));
}

test('wizard: the focus follows as a page draws it, without act()', async () => {
    const { host } = await render(h(kit.Wizard, { steps: ['A', 'B'] }, h(kit.WizardStep, { step: 1 }, 'One'), h(kit.WizardStep, { step: 2 }, 'Two'), h(kit.WizardNavigation, { onNext: () => pause(10) })));
    globalThis.IS_REACT_ACT_ENVIRONMENT = false;
    const next = wizardButton(host, 'next');
    next.focus();
    next.click();
    await pause(80);
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    assert.equal(document.activeElement?.id, wizardPanels(host)[1].id, 'the panel, which shows after the buttons are drawn');
});

test('no errors or React warnings', () => assert.deepEqual(errors, []));
