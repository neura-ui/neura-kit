import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanup, errors, h, kit, render, settle, teardown, Vue, wait } from './support/dom.mjs';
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

afterEach(async () => {
    document.activeElement?.blur?.();
    await cleanup();
});
after(teardown);

for (const state of ruleStates()) {
    test(`rule builder: ${state.name}`, async () => {
        heard.length = 0;
        const { props } = ruleCase(state.case);
        const { host } = await render(() => h(kit.RuleBuilder, props));
        await wait(20);
        await play(host.firstElementChild, state.steps, { wait });
        await wait(10);
        checkRuleState(state, host.firstElementChild, [...heard]);
    });
}

const drive = {
    async mount(name, props) {
        const given = Vue.shallowRef(props);
        const { host, app } = await render(() => h(kit[name], given.value));
        await wait(20);
        return {
            current: () => host.firstElementChild,
            update: async (next) => {
                given.value = next;
                await settle();
                await wait(10);
            },
            unmount: () => app.unmount(),
        };
    },
    type: async (el, text) => {
        Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(el, text);
        el.dispatchEvent(new window.Event('input', { bubbles: true }));
        await settle();
    },
    click: async (el) => {
        el.click();
        await settle();
    },
    /** The value as the app gives it (v-model). */
    model: (value, heard) => ({ modelValue: value, 'onUpdate:modelValue': heard }),
};
const behave = (name, check) => test(name, () => check(drive));

behave("rule builder: the app's value reaches it, never heard back", behaviour.checkRuleFromApp);
behave('rule builder: a change heard once, a copy', behaviour.checkRuleOnChange);
behave('rule builder: one menu, then another', behaviour.checkRuleMenus);
behave('rule builder: values alike each drawn', behaviour.checkRuleLikeValues);
behave('rule builder: new fields and settings reach it', behaviour.checkRuleNewProps);

test('rule builder: a value the app changes in place reaches it, never heard back', async () => {
    const fields = [{ key: 'title', label: 'Title', type: 'text' }];
    const model = Vue.reactive({ when: { id: 'when', kind: 'group', combinator: 'and', children: [{ id: 'rule-1', kind: 'rule', field: 'title', operator: 'contains', values: ['a'], locked: false }], locked: false }, then: { ifTrue: [], ifFalse: [] } });
    const heard = [];
    const { host } = await render(() => h(kit.RuleBuilder, { fields, modelValue: model, 'onUpdate:modelValue': (value) => heard.push(value) }));
    await wait(20);
    const rows = () => host.querySelectorAll('.nk-rule-builder-when > .flex-col > div.relative').length;
    assert.equal(rows(), 1);
    model.when.children.push({ id: 'rule-2', kind: 'rule', field: 'title', operator: 'contains', values: ['b'], locked: false });
    await settle();
    await wait(10);
    assert.equal(rows(), 2, 'drawn: the builder takes it, as x-model gives it');
    assert.deepEqual(heard, [], 'not heard back');
});

test('no errors or Vue warnings', () => {
    assert.deepEqual(errors, []);
});
