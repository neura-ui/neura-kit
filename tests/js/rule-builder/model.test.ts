import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanup, data, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { likeABrowser } from '../../../packages/shared/test/live.mjs';

/**
 * The rule builder (<neura::rule-builder>) with the app's value, as x-model binds it: what the
 * states of tests/js/parity/rule-states.test.ts cannot show, since they never change the value
 * from outside. The value the app gives is drawn, each time and down to a group's rows, and
 * the app does not hear it back; a change the user makes is heard once.
 */

const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const BUILDER = markup.find((entry: any) => entry.name === 'rule builder: no then').html as string;

likeABrowser(window);
await import('../../../packages/laravel/resources/js/features/data/rule-builder.ts');
start();
afterEach(cleanup);
after(teardown);

const rule = (id: string, field: string, operator: string, values: unknown[]) => ({ id, kind: 'rule', field, operator, values, locked: false });
const group = (id: string, combinator: string, children: unknown[]) => ({ id, kind: 'group', combinator, children, locked: false });
const value = (children: unknown[]) => ({ when: group('when-a', 'and', children), then: { ifTrue: [], ifFalse: [] } });

const heard: unknown[] = [];
document.addEventListener('rule-builder-changed', (event) => heard.push((event as CustomEvent).detail.value));

/** The builder bound to `rules` in an app's x-data, as `<x-neura::rule-builder x-model="rules">` binds it. */
async function bound(rules: unknown) {
    heard.length = 0;
    const app = await mount(`<div x-data='${JSON.stringify({ rules }).replace(/'/g, '&#39;')}'>${BUILDER.trim().replace(/^<div\s/, '<div x-model="rules" ')}</div>`);
    await settle();
    return { app, builder: app.firstElementChild as HTMLElement };
}

const rows = (builder: HTMLElement) => [...builder.querySelectorAll<HTMLElement>('.nk-rule-builder-when > .flex-col > div.relative')];
const groupRows = (row: HTMLElement) => [...row.querySelectorAll<HTMLElement>(':scope > .flex-1 > .rounded-2xl > .flex-col > div.relative')];
const texts = (row: HTMLElement) => row.querySelector<HTMLInputElement>(':scope > .flex-1 input[type=text]')?.value;
const addRule = (builder: HTMLElement) => builder.querySelector<HTMLButtonElement>('.nk-rule-builder-when > .flex-col > .flex-wrap > button')!;

test('the value the app gives at mount is drawn, and not sent back', async () => {
    const bare = { when: { combinator: 'or', children: [{ field: 'title', operator: 'contains', values: ['a'] }, { field: 'title', operator: 'contains', values: ['b'] }, { field: 'status', operator: 'is', values: ['open'] }] } };
    const { app, builder } = await bound(bare);
    assert.equal(rows(builder).length, 3);
    assert.equal(texts(rows(builder)[1]), 'b');
    assert.deepEqual(heard, [], 'no event');
    assert.deepEqual(JSON.parse(JSON.stringify(data(app).rules)), bare, 'the app keeps its value: no ids nor `locked` written back');
    assert.deepEqual(errors, []);
});

test('each new value from the app is drawn, and not sent back', async () => {
    const { app, builder } = await bound(value([rule('rule-1', 'title', 'contains', ['a'])]));
    assert.equal(rows(builder).length, 1);
    const next = value([rule('rule-1', 'title', 'contains', ['z']), rule('rule-2', 'status', 'is', ['closed'])]);
    data(app).rules = next;
    await settle();
    assert.equal(rows(builder).length, 2, 'the new rows drawn');
    assert.equal(texts(rows(builder)[0]), 'z', 'a row kept by its id shows its new value');
    assert.deepEqual(heard, [], 'not heard back');
    assert.deepEqual(JSON.parse(JSON.stringify(data(app).rules)), next);
    data(app).rules = value([rule('rule-3', 'title', 'contains', ['q'])]);
    await settle();
    assert.equal(rows(builder).length, 1, 'and the next');
    assert.deepEqual(heard, []);
    data(app).rules = null;
    await settle();
    assert.equal(rows(builder).length, 1, 'null leaves the builder as it is');
    assert.deepEqual(heard, []);
});

test("a group's rows follow the app's value", async () => {
    const { app, builder } = await bound(value([rule('rule-1', 'title', 'contains', ['a']), group('group-1', 'or', [rule('rule-2', 'title', 'contains', ['b'])])]));
    assert.equal(groupRows(rows(builder)[1]).length, 1);
    data(app).rules = value([rule('rule-1', 'title', 'contains', ['a']), group('group-1', 'or', [rule('rule-2', 'title', 'contains', ['c']), rule('rule-3', 'title', 'contains', ['d'])])]);
    await settle();
    const inner = groupRows(rows(builder)[1]);
    assert.equal(inner.length, 2, 'the same group, new rows');
    assert.deepEqual(inner.map(texts), ['c', 'd']);
    assert.deepEqual(heard, []);
});

test('a change the user makes after a new value is heard once, on that value; handed back, not heard again', async () => {
    const { app, builder } = await bound(value([rule('rule-1', 'title', 'contains', ['a'])]));
    data(app).rules = value([rule('rule-1', 'title', 'contains', ['a']), rule('rule-2', 'title', 'contains', ['b'])]);
    await settle();
    addRule(builder).click();
    await settle();
    assert.equal(heard.length, 1);
    const sent = heard[0] as any;
    assert.equal(sent.when.id, 'when-a');
    assert.equal(sent.when.children.length, 3, 'added to the new value');
    assert.deepEqual(JSON.parse(JSON.stringify(data(app).rules)), sent, 'the model holds it');
    assert.equal(rows(builder).length, 3);
    data(app).rules = JSON.parse(JSON.stringify(sent));
    await settle();
    assert.equal(heard.length, 1, 'its own change handed back is not heard again');
    addRule(builder).click();
    await settle();
    assert.equal(heard.length, 2, 'and the next change is');
});

test('values alike the app gives (1 and "1") each have their chip, drawn again and again', async () => {
    const chips = (row: HTMLElement) => [...row.querySelectorAll(':scope > .flex-1 div.flex-wrap > span > span')].map((chip) => chip.textContent);
    const { app, builder } = await bound(value([rule('rule-1', 'tags', 'is_any_of', ['bug'])]));
    assert.deepEqual(chips(rows(builder)[0]), ['Bug']);
    for (const values of [[1, '1', 2], [1, '1'], ['1', 1, 1], [2]]) {
        data(app).rules = value([rule('rule-1', 'tags', 'is_any_of', values)]);
        await settle();
        assert.deepEqual(chips(rows(builder)[0]), values.map(String), JSON.stringify(values));
    }
    assert.deepEqual(heard, []);
});

test('an empty builder takes a rule, and the group it adds takes conditions, switches and goes', async () => {
    const empty = markup.find((entry: any) => entry.name === 'rule builder: default').html as string;
    heard.length = 0;
    const builder = await mount(empty);
    const [add, addGroup] = [...builder.querySelectorAll<HTMLButtonElement>('.nk-rule-builder-when > .flex-col > .flex-wrap > button')];
    assert.equal(add.disabled, false);
    add.click();
    await settle();
    assert.equal(rows(builder).length, 1);
    addGroup.click();
    await settle();
    const made = rows(builder)[1].querySelector<HTMLElement>(':scope > .flex-1 > .rounded-2xl')!;
    const buttons = [made.querySelector<HTMLButtonElement>(':scope > .mb-3 > button:first-child')!, made.querySelector<HTMLButtonElement>(':scope > .mb-3 > button.ms-auto')!, made.querySelector<HTMLButtonElement>(':scope > .flex-col > .ps-7 > button')!];
    assert.deepEqual(buttons.map((button) => button.disabled), [false, false, false]);
    buttons[2].click();
    await settle();
    assert.equal(groupRows(rows(builder)[1]).length, 2, 'a condition added');
    buttons[1].click();
    await settle();
    assert.equal(rows(builder).length, 1, 'the group gone');
    assert.equal(heard.length, 4);
});
