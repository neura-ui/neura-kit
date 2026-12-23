import assert from 'node:assert/strict';

/**
 * The rule builder's behaviour that the Blade states cannot show (a value from the app, new
 * props) or show only in part, for React and Vue alike: `drive` mounts a component and
 * presses, types and updates it. tests/js/rule-builder/model.test.ts holds the view to the same.
 */

const FIELDS = [
    { key: 'status', label: 'Status', type: 'select', options: [{ value: 'open', label: 'Open' }, { value: 'closed', label: 'Closed' }] },
    { key: 'title', label: 'Title', type: 'text' },
    { key: 'tags', label: 'Tags', type: 'multiselect', options: [{ value: 1, label: 'One' }, { value: '1', label: 'One text' }, { value: 2, label: 'Two' }] },
    { key: 'name', label: 'Name', type: 'text', operators: ['is_any_of', 'is'] },
];
const rule = (id, field, operator, values) => ({ id, kind: 'rule', field, operator, values, locked: false });
const value = (id, children, ifTrue = []) => ({ when: { id, kind: 'group', combinator: 'and', children, locked: false }, then: { ifTrue, ifFalse: [] } });
const A = value('when-a', [rule('rule-1', 'status', 'is', ['open'])]);
const B = value('when-b', [rule('rule-1', 'status', 'is', ['closed']), rule('rule-2', 'title', 'contains', ['x'])]);

const rows = (root) => [...root.querySelectorAll('.nk-rule-builder-when > .flex-col > div.relative')];
const edit = (row) => row.querySelector(':scope > .flex-1 > div > div:nth-of-type(2)');
const menus = (row) => [...edit(row).querySelectorAll(':scope > div.relative')];
const shown = (el) => el.style.display !== 'none';
const hidden = (root) => JSON.parse(root.querySelector('input[type=hidden]').value);
const adds = (root) => [...root.querySelectorAll('.nk-rule-builder-when > .flex-col > .flex-wrap > button')];
const chips = (row) => [...edit(row).querySelectorAll(':scope > div.flex-wrap > span')].map((chip) => chip.firstElementChild.textContent);
/** Laid out, as a browser lays it out: x-on:click.outside skips what has no size. */
const laidOut = (el) => Object.defineProperties(el, { offsetWidth: { value: 176, configurable: true }, offsetHeight: { value: 120, configurable: true } });

/** The app's value reaches the builder, each time; the app does not hear its own value back. */
export async function checkRuleFromApp(drive) {
    const heard = [];
    const hear = (next) => heard.push(next);
    const builder = await drive.mount('RuleBuilder', { fields: FIELDS, name: 'rules', ...drive.model(A, hear) });
    assert.equal(rows(builder.current()).length, 1);
    assert.deepEqual(heard, [], 'nothing heard at mount');
    await builder.update({ fields: FIELDS, name: 'rules', ...drive.model(B, hear) });
    assert.equal(rows(builder.current()).length, 2, 'the new value drawn');
    assert.equal(menus(rows(builder.current())[0])[2].querySelector('button > span').textContent, 'Closed');
    assert.deepEqual(hidden(builder.current()), B, 'and in the hidden input');
    assert.deepEqual(heard, [], 'not heard back');
    await drive.click(adds(builder.current())[0]);
    assert.equal(heard.length, 1);
    assert.equal(heard[0].when.id, 'when-b', 'added to the new value');
    assert.equal(heard[0].when.children.length, 3);
    await builder.update({ fields: FIELDS, name: 'rules', ...drive.model(heard[0], hear) });
    assert.equal(heard.length, 1, 'its own change handed back is not heard again');
    assert.equal(rows(builder.current()).length, 3);
    await builder.update({ fields: FIELDS, name: 'rules', ...drive.model(null, hear) });
    assert.equal(rows(builder.current()).length, 3, 'null leaves the builder as it is, as the view does');
    const bare = { when: { combinator: 'or', children: [{ field: 'title', operator: 'contains', values: ['y'] }] } };
    await builder.update({ fields: FIELDS, name: 'rules', ...drive.model(bare, hear) });
    const given = hidden(builder.current());
    assert.match(given.when.id, /^g[0-9a-z]{8}$/, 'ids made for a value without them');
    assert.match(given.when.children[0].id, /^r[0-9a-z]{8}$/);
    assert.equal(given.when.combinator, 'or');
    assert.equal(heard.length, 1, 'and not heard back either');
    await builder.update({ fields: FIELDS, name: 'rules', ...drive.model(JSON.parse(JSON.stringify(bare)), hear) });
    assert.deepEqual(hidden(builder.current()), given, 'the same value again, a new object: no news, its ids kept');
}

/** A change the user makes is heard once, however much it changes; the event goes out with it, a copy each time. */
export async function checkRuleOnChange(drive) {
    const heard = [];
    const events = [];
    const builder = await drive.mount('RuleBuilder', { fields: FIELDS, defaultValue: A, onChange: (next) => heard.push(next) });
    const root = builder.current();
    root.addEventListener('rule-builder-changed', (event) => events.push(event.detail.value));
    const [field] = menus(rows(root)[0]);
    await drive.click(field.querySelector(':scope > button'));
    assert.deepEqual(heard, [], 'a menu opened changes nothing');
    await drive.click(field.querySelectorAll(':scope > div > button')[1]);
    assert.equal(heard.length, 1, 'a field, its operator and its values: one change');
    assert.deepEqual(heard[0].when.children[0], rule('rule-1', 'title', 'contains', []));
    assert.deepEqual(events, heard);
    assert.notEqual(events[0], heard[0], 'each a copy');
    heard[0].when.children.length = 0;
    await drive.type(edit(rows(root)[0]).querySelector('input'), 'abc');
    assert.equal(heard.length, 2);
    assert.deepEqual(heard[1].when.children[0].values, ['abc'], 'a copy changed by the app changes nothing');
    assert.equal(events.length, 2);
}

/** A press on a second menu's button opens it; outside shuts it, inside does not. */
export async function checkRuleMenus(drive) {
    const builder = await drive.mount('RuleBuilder', { fields: FIELDS, defaultValue: A });
    const root = builder.current();
    const [field, operator] = menus(rows(root)[0]);
    for (const menu of menus(rows(root)[0])) laidOut(menu.querySelector(':scope > div'));
    await drive.click(field.querySelector(':scope > button'));
    assert.ok(shown(field.querySelector(':scope > div')));
    await drive.click(operator.querySelector(':scope > button'));
    assert.ok(!shown(field.querySelector(':scope > div')), 'the first shut');
    assert.ok(shown(operator.querySelector(':scope > div')), 'the second open');
    await drive.click(operator.querySelector(':scope > div'));
    assert.ok(shown(operator.querySelector(':scope > div')), 'a press inside keeps it');
    await drive.click(root.ownerDocument.body);
    assert.ok(!shown(operator.querySelector(':scope > div')), 'a press outside shuts it');
    await drive.click(field.querySelector(':scope > button'));
    await drive.click(field.querySelector(':scope > button'));
    assert.ok(!shown(field.querySelector(':scope > div')), 'its own button twice');
}

/** Values alike (1 and '1') each get a chip; taking one takes that one. */
export async function checkRuleLikeValues(drive) {
    const heard = [];
    const start = value('when', [rule('rule-1', 'tags', 'is_any_of', [1, '1', 2]), rule('rule-2', 'name', 'is_any_of', ['ann', 'ann'])]);
    const builder = await drive.mount('RuleBuilder', { fields: FIELDS, defaultValue: start, onChange: (next) => heard.push(next) });
    const root = builder.current();
    assert.deepEqual(chips(rows(root)[0]), ['One', 'One text', 'Two']);
    assert.deepEqual(chips(rows(root)[1]), ['ann', 'ann'], 'a value twice, twice');
    await drive.click(edit(rows(root)[0]).querySelectorAll(':scope > div.flex-wrap > span')[1].querySelector('button'));
    assert.deepEqual(chips(rows(root)[0]), ['One', 'Two']);
    assert.deepEqual(heard.at(-1).when.children[0].values, [1, 2]);
}

/** New fields, actions and settings reach the builder (the view reads them once); its value stays. */
export async function checkRuleNewProps(drive) {
    const heard = [];
    const props = { fields: FIELDS.slice(0, 1), actions: [{ key: 'notify', label: 'Notify' }], defaultValue: value('when', [rule('rule-1', 'status', 'is', ['open']), { id: 'group-1', kind: 'group', combinator: 'or', children: [rule('rule-2', 'status', 'is', ['open'])] }]), onChange: (next) => heard.push(next) };
    const builder = await drive.mount('RuleBuilder', props);
    const root = () => builder.current();
    const options = () => menus(rows(root())[0])[0].querySelectorAll(':scope > div > button').length;
    assert.equal(options(), 1);
    await builder.update({ ...props, fields: FIELDS });
    assert.equal(options(), 4, 'the new fields listed');
    assert.equal(adds(root()).length, 2);
    await builder.update({ ...props, fields: FIELDS, maxDepth: 1 });
    assert.equal(adds(root()).length, 1, 'no Add group at one level');
    await builder.update({ ...props, fields: FIELDS, combinators: ['or'] });
    assert.ok(root().querySelector('.rounded-2xl > .mb-3 > button').classList.contains('pointer-events-none'), 'and, or: fixed');
    await builder.update({ ...props, fields: FIELDS, then: false });
    assert.equal(root().querySelector('.nk-rule-builder-then'), null, 'THEN gone');
    await builder.update({ ...props, fields: FIELDS, disabled: true });
    assert.ok(adds(root()).every((button) => button.disabled), 'disabled');
    await drive.click(adds(root())[0]);
    assert.deepEqual(heard, [], 'nothing changed while disabled');
    await builder.update({ ...props, fields: FIELDS, size: 'lg' });
    assert.notEqual(edit(rows(root())[0]).className, '', 'drawn');
    assert.equal(rows(root()).length, 2, 'its value kept through it all');
    await drive.click(adds(root())[0]);
    assert.equal(heard.length, 1);
    assert.equal(heard[0].when.children.length, 3);
}
