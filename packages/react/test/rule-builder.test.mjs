import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { act, cleanup, errors, h, kit, render, teardown } from './support/dom.mjs';
import { likeABrowser, play } from '../../shared/test/live.mjs';
import { checkRuleState, listenRules, ruleCase, ruleStates } from '../../shared/test/rules.mjs';
import * as behaviour from '../../shared/test/rule-behaviour.mjs';

/**
 * The rule builder against the Blade views as Alpine runs them (tests/fixtures/rule-states.json.gz,
 * from tests/js/parity/rule-states.test.ts): each state drawn from its described case, played,
 * then checked (shared/test/rules.mjs).
 */

likeABrowser(window);
const heard = listenRules(window);
const react = ({ class: className, ...props }) => (className === undefined ? props : { ...props, className });
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

afterEach(async () => {
    document.activeElement?.blur?.();
    await cleanup();
});
after(teardown);

for (const state of ruleStates()) {
    test(`rule builder: ${state.name}`, async () => {
        heard.length = 0;
        const { props } = ruleCase(state.case);
        const { host } = await render(h(kit.RuleBuilder, react(props)));
        await pause(20);
        await play(host.firstElementChild, state.steps, { wrap: (fn) => act(fn), wait: (ms) => act(() => pause(ms)) });
        await act(() => pause(10));
        checkRuleState(state, host.firstElementChild, [...heard]);
    });
}

const drive = {
    async mount(name, props) {
        const draw = (given) => h(kit[name], given);
        const { host, root, rerender } = await render(draw(props));
        await pause(20);
        return {
            current: () => host.firstElementChild,
            update: async (next) => {
                await rerender(draw(next));
                await act(() => pause(10));
            },
            unmount: () => act(async () => root.unmount()),
        };
    },
    type: (el, text) =>
        act(async () => {
            Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(el, text);
            el.dispatchEvent(new window.Event('input', { bubbles: true }));
        }),
    click: (el) => act(async () => el.click()),
    /** The value as the app gives it. */
    model: (value, heard) => ({ value, onChange: heard }),
};
const behave = (name, check) => test(name, () => check(drive));

behave("rule builder: the app's value reaches it, never heard back", behaviour.checkRuleFromApp);
behave('rule builder: a change heard once, a copy', behaviour.checkRuleOnChange);
behave('rule builder: one menu, then another', behaviour.checkRuleMenus);
behave('rule builder: values alike each drawn', behaviour.checkRuleLikeValues);
behave('rule builder: new fields and settings reach it', behaviour.checkRuleNewProps);

test('no errors or React warnings', () => {
    assert.deepEqual(errors, []);
});
