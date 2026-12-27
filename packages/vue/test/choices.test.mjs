import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';

import { Vue, click, cleanup, errors, fire, h, key, kit, render, settle, teardown, wait } from './support/dom.mjs';

/**
 * The checkbox's, the radio group's and the switch's behaviour that the frozen live states
 * (live.test.mjs) do not show: v-model, what a form sends, the group's order, where the
 * attributes go, and where they part from the Blade views on purpose.
 */

const { Checkbox, CheckboxGroup, RadioGroup, RadioItem, Switch } = kit;
const { ref } = Vue;
afterEach(cleanup);

// Elements compared by identity: on a failure, assert.equal would print the whole DOM graph (for minutes).
const is = (actual, expected, message) => assert.ok(actual === expected, message);
const box = (host) => host.querySelector('[data-slot=checkbox-indicator]');
const state = (el) => el.getAttribute('aria-checked');
const sent = (form) => [...new window.FormData(form).entries()];

test('a checkbox toggles once per click, wherever it is clicked: its box, its label, its description, its padding', async () => {
    const heard = [];
    const { host } = await render(() => h(Checkbox, { label: 'Email', description: 'Get the news', 'onUpdate:modelValue': (checked) => heard.push(checked) }));
    await click(box(host));
    await click(host.querySelector('[data-slot=checkbox-label]'));
    await click(host.querySelector('[data-slot=checkbox-description]'));
    await click(host.firstElementChild);
    assert.deepEqual(heard, [true, false, true, false]);
    assert.equal(state(box(host)), 'false');
});

test('a pill and a card toggle once per click too, the card also from its own box', async () => {
    const heard = [];
    const { host } = await render(() =>
        h('div', null, [
            h(Checkbox, { variant: 'pills', label: 'Tag', 'onUpdate:modelValue': (checked) => heard.push(['pill', checked]) }),
            h(Checkbox, { variant: 'cards', label: 'Pro', 'onUpdate:modelValue': (checked) => heard.push(['card', checked]) }),
        ]),
    );
    const [pill, card] = host.querySelectorAll('[data-slot=checkbox-wrapper] > [role=checkbox]');
    await click(pill);
    await click(card);
    await click(card.querySelector('[data-slot=checkbox-indicator]'));
    assert.deepEqual(heard, [['pill', true], ['card', true], ['card', false]]);
});

test('Space and Enter toggle the focused box; on a card\'s own box a key toggles once', async () => {
    const heard = [];
    const { host } = await render(() =>
        h('div', null, [
            h(Checkbox, { label: 'A', 'onUpdate:modelValue': (checked) => heard.push(['a', checked]) }),
            h(Checkbox, { variant: 'cards', label: 'Card', 'onUpdate:modelValue': (checked) => heard.push(['card', checked]) }),
        ]),
    );
    const [plain, inner] = host.querySelectorAll('[data-slot=checkbox-indicator]');
    await key(plain, ' ');
    await key(plain, 'Enter');
    await key(plain, 'a');
    await key(inner, ' ');
    assert.deepEqual(heard, [['a', true], ['a', false], ['card', true]]);
    // The key is taken: Space would scroll the page.
    const space = new window.KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
    await fire(plain, space);
    assert.equal(space.defaultPrevented, true);
});

test('a disabled checkbox does not toggle, by a click anywhere or a key', async () => {
    const heard = [];
    const { host } = await render(() =>
        h('div', null, ['default', 'pills', 'cards'].map((variant) => h(Checkbox, { key: variant, variant, label: variant, description: 'Text', disabled: true, 'onUpdate:modelValue': () => heard.push(variant) }))),
    );
    for (const wrapper of host.querySelectorAll('[data-slot=checkbox-wrapper]')) {
        await click(wrapper);
        for (const el of wrapper.querySelectorAll('[role=checkbox], label, span')) await click(el);
        for (const el of wrapper.querySelectorAll('[role=checkbox]')) await key(el, ' ');
    }
    assert.deepEqual(heard, []);
    for (const el of host.querySelectorAll('[role=checkbox]')) assert.equal(state(el), 'false');
});

test('v-model ticks it both ways; a parent that keeps it unticked keeps it so', async () => {
    const model = ref(true);
    const { host } = await render(() => h(Checkbox, { label: 'A', modelValue: model.value, 'onUpdate:modelValue': (value) => (model.value = value) }));
    assert.equal(state(box(host)), 'true');
    await click(box(host));
    assert.equal(model.value, false);
    assert.equal(state(box(host)), 'false');
    model.value = true;
    await settle();
    assert.equal(state(box(host)), 'true');
    assert.equal(host.querySelector('input').checked, true);

    await cleanup();
    const heard = [];
    const fixed = await render(() => h(Checkbox, { label: 'B', modelValue: false, 'onUpdate:modelValue': (value) => heard.push(value) }));
    await click(box(fixed.host));
    assert.deepEqual(heard, [true]);
    assert.equal(state(box(fixed.host)), 'false');
    assert.equal(fixed.host.querySelector('input').checked, false);
});

test('indeterminate shows a dash until a toggle, and again each time it changes (a select-all)', async () => {
    const mixed = ref(true);
    const { host } = await render(() => h(Checkbox, { label: 'All', indeterminate: mixed.value }));
    assert.equal(state(box(host)), 'mixed');
    assert.ok(box(host).hasAttribute('data-indeterminate') && !box(host).hasAttribute('data-checked'));
    await click(box(host));
    assert.equal(state(box(host)), 'true');
    mixed.value = false;
    await settle();
    assert.equal(state(box(host)), 'true');
    mixed.value = true;
    await settle();
    assert.equal(state(box(host)), 'mixed');
    assert.ok(!box(host).hasAttribute('data-checked'), 'ticked under the dash: only data-indeterminate');
    await wait(80);
    await wait(80);
    assert.equal(box(host).querySelectorAll('svg')[0].style.display, 'none', 'the check hidden under the dash, once it has left');
});

test('a form sends a ticked, enabled checkbox: its value, or "on"', async () => {
    const { host } = await render(() =>
        h('form', null, [
            h(Checkbox, { name: 'terms', value: 'yes', defaultChecked: true }),
            h(Checkbox, { name: 'news' }),
            h(Checkbox, { name: 'off', defaultChecked: true, disabled: true }),
            h(Checkbox, { name: 'plain', defaultChecked: true }),
        ]),
    );
    const form = host.querySelector('form');
    assert.deepEqual(sent(form), [['terms', 'yes'], ['plain', 'on']]);
    await click(form.querySelectorAll('[data-slot=checkbox-indicator]')[1]);
    assert.deepEqual(sent(form), [['terms', 'yes'], ['news', 'on'], ['plain', 'on']]);
});

test('the label names the box; the default slot stands for the label in every variant', async () => {
    const { host } = await render(() =>
        h('div', null, [
            h(Checkbox, { label: 'Named' }),
            h(Checkbox, null, () => 'From the slot'),
            h(Checkbox, { variant: 'cards' }, () => 'Card slot'),
            h(Checkbox, { variant: 'pills' }, () => 'Pill slot'),
            h(Checkbox, { label: 'Label' }, () => 'not drawn'),
        ]),
    );
    const [first, second] = host.querySelectorAll('[data-slot=checkbox-indicator]');
    const label = host.querySelector('[data-slot=checkbox-label]');
    assert.ok(label.id);
    assert.equal(first.getAttribute('aria-labelledby'), label.id);
    assert.equal(host.ownerDocument.getElementById(second.getAttribute('aria-labelledby')).textContent, 'From the slot');
    assert.match(host.textContent, /Card slot/);
    assert.match(host.textContent, /Pill slot/);
    assert.doesNotMatch(host.textContent, /not drawn/);
});

test('a group keeps the ticked values in the order they were ticked; with v-model it shows the model', async () => {
    const seen = [];
    const items = () => ['a', 'b', 'c'].map((value) => h(Checkbox, { key: value, value, label: value.toUpperCase() }));
    const { host } = await render(() => h(CheckboxGroup, { 'onUpdate:modelValue': (values) => seen.push(values) }, items));
    const boxes = () => [...host.querySelectorAll('[data-slot=checkbox-indicator]')];
    await click(boxes()[2]);
    await click(boxes()[0]);
    await click(boxes()[2]);
    assert.deepEqual(seen, [['c'], ['c', 'a'], ['a']]);
    assert.deepEqual(boxes().map(state), ['true', 'false', 'false']);

    await cleanup();
    const model = ref(['b']);
    const held = await render(() => h(CheckboxGroup, { modelValue: model.value, 'onUpdate:modelValue': (values) => (model.value = values) }, items));
    const heldBoxes = () => [...held.host.querySelectorAll('[data-slot=checkbox-indicator]')];
    assert.deepEqual(heldBoxes().map(state), ['false', 'true', 'false']);
    await click(heldBoxes()[0]);
    assert.deepEqual(model.value, ['b', 'a']);
    model.value = [];
    await settle();
    assert.deepEqual(heldBoxes().map(state), ['false', 'false', 'false']);

    await cleanup();
    const fixed = await render(() => h(CheckboxGroup, { modelValue: ['b'], 'onUpdate:modelValue': () => {} }, items));
    const fixedBoxes = [...fixed.host.querySelectorAll('[data-slot=checkbox-indicator]')];
    await click(fixedBoxes[0]);
    assert.deepEqual(fixedBoxes.map(state), ['false', 'true', 'false'], 'a parent that keeps its value keeps the boxes');
});

test('a group hands its variant, size, disabled and invalid down; a box\'s own wins', async () => {
    const { host } = await render(() =>
        h(CheckboxGroup, { variant: 'pills', size: 'lg', disabled: true, invalid: true, defaultValue: ['b'] }, () => [
            h(Checkbox, { value: 'a', label: 'A' }),
            h(Checkbox, { value: 'b', label: 'B', disabled: false, invalid: false, size: 'xs' }),
        ]),
    );
    const [a, b] = host.querySelectorAll('[data-slot=checkbox-wrapper] > [role=checkbox]');
    assert.equal(a.tagName, 'SPAN', 'a pill');
    assert.ok(a.className.includes('px-4 py-2') && a.className.includes('pointer-events-none') && a.getAttribute('aria-invalid') === 'true');
    assert.ok(b.className.includes('px-2 py-0.5') && !b.className.includes('pointer-events-none') && !b.hasAttribute('aria-invalid'));
    assert.equal(state(b), 'true', 'from defaultValue');
    await click(a);
    await click(b);
    assert.deepEqual([state(a), state(b)], ['false', 'false']);
});

test('the check fades in as Alpine\'s x-transition:enter draws it, and stays in the page hidden when off', async () => {
    const { host } = await render(() => h(Checkbox, { label: 'A' }));
    const [check, dash] = box(host).querySelectorAll('svg');
    assert.equal(check.style.display, 'none');
    await click(box(host));
    const staged = check.getAttribute('class').split(' ');
    assert.match(staged.join(' '), /transition-all duration-fast ease-standard opacity-(0 scale-50|100 scale-100)/);
    assert.equal(new Set(staged).size, staged.length, 'Alpine adds only the classes it lacks');
    await wait(80);
    await wait(80);
    assert.doesNotMatch(check.getAttribute('class'), /opacity|scale/);
    assert.equal(check.style.display, '');
    assert.equal(dash.style.display, 'none');
});

test('a radio is chosen from its label; v-model follows; a parent that keeps its value puts the radios back', async () => {
    const heard = [];
    const { host } = await render(() => h(RadioGroup, { name: 'plan', modelValue: 'free', 'onUpdate:modelValue': (value) => heard.push(value) }, () => [h(RadioItem, { value: 'free', label: 'Free' }), h(RadioItem, { value: 'pro', label: 'Pro' })]));
    await click(host.querySelector('label[for="pro-plan"]'));
    await wait(5);
    assert.deepEqual(heard, ['pro']);
    const [free, pro] = host.querySelectorAll('input[type=radio]');
    assert.deepEqual([free.checked, pro.checked], [true, false]);

    await cleanup();
    const model = ref('free');
    const again = await render(() => h(RadioGroup, { name: 'plan', modelValue: model.value, 'onUpdate:modelValue': (value) => (model.value = value) }, () => [h(RadioItem, { value: 'free', label: 'Free' }), h(RadioItem, { value: 'pro', label: 'Pro' })]));
    await click(again.host.querySelector('label[for="pro-plan"]'));
    assert.equal(model.value, 'pro');
    assert.deepEqual([...again.host.querySelectorAll('input[type=radio]')].map((input) => input.checked), [false, true]);
    model.value = 'free';
    await settle();
    assert.deepEqual([...again.host.querySelectorAll('input[type=radio]')].map((input) => input.checked), [true, false]);
});

test('two groups with no name and the same values: each label chooses its own group\'s radio', async () => {
    const heard = [];
    const group = (name) => h(RadioGroup, { key: name, 'onUpdate:modelValue': (value) => heard.push([name, value]) }, () => [h(RadioItem, { value: 'a', label: 'A' }), h(RadioItem, { value: 'b', label: 'B' })]);
    const { host } = await render(() => h('div', null, [group('first'), group('second')]));
    const second = host.querySelectorAll('[data-slot=group-controller]')[1];
    const ids = [...host.querySelectorAll('input')].map(({ id }) => id);
    assert.deepEqual([new Set(ids).size, ids.every((id) => host.querySelector(`label[for="${id}"]`))], [4, true], `ids: ${ids}`);
    await click(second.querySelectorAll('label')[1]);
    assert.deepEqual(heard, [['second', 'b']]);
    assert.equal(second.querySelectorAll('input')[1].checked, true);
    assert.equal(host.querySelectorAll('[data-slot=group-controller]')[0].querySelectorAll('input')[1].checked, false);
});

test('the arrow keys choose within the group: past a disabled item, around its ends, and not in another group of the same name', async () => {
    const heard = [];
    const group = (name) => h(RadioGroup, { key: name, name: 'same', 'onUpdate:modelValue': (value) => heard.push([name, value]) }, () => [h(RadioItem, { value: 'a', label: 'A' }), h(RadioItem, { value: 'b', label: 'B', disabled: true }), h(RadioItem, { value: 'c', label: 'C' })]);
    const { host } = await render(() => h('div', null, [group('first'), group('second')]));
    const [first, second] = host.querySelectorAll('[role=radiogroup]');
    const radios = (group) => [...group.querySelectorAll('input')];
    const [a, off, c] = radios(first);
    assert.ok(radios(first).every((radio) => !radio.hidden));

    a.focus();
    await key(a, 'ArrowDown');
    assert.deepEqual(heard, [['first', 'c']]);
    is(document.activeElement, c);
    await key(c, 'ArrowRight');
    is(document.activeElement, a, 'the last goes on to the first');
    await key(a, 'ArrowUp');
    is(document.activeElement, c, 'and the first back to the last');
    await key(c, 'ArrowLeft', { ctrlKey: true });
    is(document.activeElement, c, "a shortcut is not the group's");
    first.style.direction = 'rtl';
    await key(c, 'ArrowRight');
    is(document.activeElement, a);

    assert.deepEqual(heard.map(([, value]) => value), ['c', 'a', 'c', 'a']);
    assert.deepEqual([radios(first).map((radio) => radio.checked), off.disabled], [[true, false, false], true]);
    assert.deepEqual(radios(second).map((radio) => radio.checked), [false, false, false], 'the other group of the same name stays');
});

test('the first item marked `checked` stands for the value; defaultValue wins over it', async () => {
    const { host } = await render(() =>
        h('div', null, [
            h(RadioGroup, { name: 'one' }, () => [h(RadioItem, { value: 'a', label: 'A', checked: true }), h(RadioItem, { value: 'b', label: 'B', checked: true })]),
            h(RadioGroup, { name: 'two', defaultValue: 'b' }, () => [h(RadioItem, { value: 'a', label: 'A', checked: true }), h(RadioItem, { value: 'b', label: 'B' })]),
        ]),
    );
    const checked = (name) => [...host.querySelectorAll(`input[name=${name}]`)].map((input) => input.checked);
    assert.deepEqual(checked('one'), [true, false]);
    assert.deepEqual(checked('two'), [false, true]);
    await click(host.querySelector('label[for="b-one"]'));
    assert.deepEqual(checked('one'), [false, true]);
});

test('a form sends the chosen radio under the group\'s name, and a switch "1" or "0"', async () => {
    const { host } = await render(() =>
        h('form', null, [
            h(RadioGroup, { name: 'plan', defaultValue: 'pro' }, () => [h(RadioItem, { value: 'free', label: 'Free' }), h(RadioItem, { value: 'pro', label: 'Pro' })]),
            h(RadioGroup, { name: 'off', disabled: true, defaultValue: 'a' }, () => [h(RadioItem, { value: 'a', label: 'A' })]),
            h(Switch, { name: 'notify', label: 'Notify' }),
        ]),
    );
    const form = host.querySelector('form');
    assert.deepEqual(sent(form), [['plan', 'pro'], ['notify', '0']]);
    await click(host.querySelector('button[role=switch]'));
    assert.deepEqual(sent(form), [['plan', 'pro'], ['notify', '1']]);
});

test('a radio item puts its class and attributes on its root; a card item shows its default slot', async () => {
    const { host } = await render(() => h(RadioGroup, { name: 'g', variant: 'cards' }, () => [h(RadioItem, { value: 'a', label: 'A', class: 'extra', 'data-test': 'item' }, () => 'More')]));
    const item = host.querySelector('[role=radiogroup] > div');
    assert.ok(item.classList.contains('extra'));
    assert.equal(item.getAttribute('data-test'), 'item');
    assert.equal(item.lastElementChild.textContent, 'More');
});

test('a switch toggles once per click: its button, its label, its description; a disabled one does not', async () => {
    const heard = [];
    const { host } = await render(() =>
        h('div', null, [
            h(Switch, { label: 'On', description: 'Text', 'onUpdate:modelValue': (on) => heard.push(on) }),
            h(Switch, { label: 'Off', disabled: true, 'onUpdate:modelValue': () => heard.push('disabled') }),
        ]),
    );
    const [on, off] = host.querySelectorAll('div.w-fit');
    await click(on.querySelector('button'));
    await click(on.querySelector('label'));
    await click(on.querySelector('p'));
    assert.deepEqual(heard, [true, false, true]);
    assert.equal(on.querySelector('button').getAttribute('aria-checked'), 'true');
    for (const el of [off, off.querySelector('label'), off.querySelector('button')]) await click(el);
    assert.deepEqual(heard, [true, false, true]);
});

test('a switch names itself after its label; with v-model, a refused change keeps it as it was', async () => {
    const { host } = await render(() => h(Switch, { label: 'Wifi', modelValue: true, 'onUpdate:modelValue': () => {} }));
    const button = host.querySelector('button');
    is(host.ownerDocument.getElementById(button.getAttribute('aria-labelledby')), host.querySelector('label'), 'aria-labelledby is the label');
    await click(button);
    assert.equal(button.getAttribute('aria-checked'), 'true');
    assert.ok(button.className.includes('bg-primary-500'));
});

test('a click listener on a checkbox or a switch still runs, and they still toggle', async () => {
    const heard = [];
    const { host } = await render(() =>
        h('div', null, [
            h(Checkbox, { label: 'A', onClick: () => heard.push('box'), 'onUpdate:modelValue': (on) => heard.push(['box', on]) }),
            h(Switch, { label: 'S', onClick: () => heard.push('switch'), 'onUpdate:modelValue': (on) => heard.push(['switch', on]) }),
        ]),
    );
    await click(box(host));
    await click(host.querySelector('button[role=switch]'));
    assert.deepEqual(heard.sort(), [['box', true], ['switch', true], 'box', 'switch'].sort());
    assert.equal(heard.length, 4);
});

test('the check and the dash are micro icons (16) up to md, mini ones (20) from lg, as <neura::icon> draws them', async () => {
    const { host } = await render(() => h('div', null, ['md', 'lg', 'xl'].map((size) => h(Checkbox, { key: size, size, label: size }))));
    const boxes = [...host.querySelectorAll('[data-slot=checkbox-indicator]')];
    assert.deepEqual(boxes.map((el) => [...el.querySelectorAll('svg')].map((svg) => svg.getAttribute('viewBox')).join()), ['0 0 16 16,0 0 16 16', '0 0 20 20,0 0 20 20', '0 0 20 20,0 0 20 20']);
    assert.ok(boxes[1].querySelector('path').getAttribute('d').startsWith('M16.7045'), 'the mini check');
});

test('a switch shows its on icon while on and its off icon while off, the other kept hidden as x-show keeps it', async () => {
    const mark = (name) => () => h('svg', { 'data-test': name }, [h('path')]);
    const { host } = await render(() => h(Switch, { label: 'Icons' }, { iconOn: mark('on'), iconOff: mark('off') }));
    const shown = () => ['on', 'off'].map((name) => host.querySelector(`[data-test=${name}]`).style.display);
    assert.deepEqual(shown(), ['none', '']);
    await click(host.querySelector('button'));
    assert.deepEqual(shown(), ['', 'none']);
});

test('no errors or Vue warnings', () => {
    assert.deepEqual(errors, []);
});

after(teardown);
