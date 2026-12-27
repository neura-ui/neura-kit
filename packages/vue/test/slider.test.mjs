import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';

import { cleanup, errors, fire, h, key, kit, render, settle, teardown, type, Vue } from './support/dom.mjs';

const { Slider } = kit;
const { reactive, ref } = Vue;

afterEach(cleanup);

const thumbs = (host) => [...host.querySelectorAll('input[type=range]')];
const bubbles = (host) => [...host.querySelectorAll('.nk-slider-bubble')].map((bubble) => bubble.textContent);
const vars = (host) => host.querySelector('.nk-slider-body').getAttribute('style');

/** A slider with these props; `changes` holds what it emits on update:modelValue. */
async function slider(props) {
    const changes = [];
    const changed = [];
    const state = reactive({ ...props });
    const view = await render(() =>
        h(Slider, { ...state, 'onUpdate:modelValue': (value) => changes.push(value), onChange: (value) => changed.push(value) }),
    );
    return {
        host: view.host,
        changes,
        changed,
        set: async (next) => {
            Object.assign(state, next);
            await settle();
        },
    };
}

test('moving a thumb shows the value; it is written on release, once', async () => {
    const { host, changes, changed } = await slider({ defaultValue: 40, label: 'Volume' });
    const [thumb] = thumbs(host);
    await type(thumb, 70, 'input');
    assert.equal(host.querySelector('.nk-slider-output').textContent, '70');
    assert.deepEqual(bubbles(host), ['70']);
    assert.equal(thumb.getAttribute('aria-valuetext'), '70');
    assert.match(vars(host), /--nk-slider-to: ?0\.7/);
    assert.deepEqual(changes, [], 'nothing written while moving');
    await type(thumb, 70, 'change');
    assert.deepEqual(changes, [70]);
    assert.deepEqual(changed, [70], 'change fires with it');
    await type(thumb, 70, 'change');
    assert.deepEqual(changes, [70], 'the same value is not written twice');
});

test('live writes on every move', async () => {
    const { host, changes } = await slider({ defaultValue: 10, live: true });
    await type(thumbs(host)[0], 20, 'input');
    await type(thumbs(host)[0], 30, 'input');
    assert.deepEqual(changes, [20, 30]);
});

test('a range keeps its thumbs apart by minGap and writes a pair', async () => {
    const { host, changes } = await slider({ range: true, defaultValue: [20, 40], minGap: 10, label: 'Age' });
    const [low, high] = thumbs(host);
    assert.equal(low.getAttribute('aria-label'), 'Age – Minimum');
    assert.equal(high.getAttribute('aria-label'), 'Age – Maximum');
    await type(low, 38, 'input', 'change');
    // Held back by the other thumb: the input goes back to where the thumb stopped.
    assert.equal(low.value, '30');
    assert.deepEqual(bubbles(host), ['30', '40']);
    assert.ok(low.hasAttribute('data-top'), 'the thumb last moved is on top');
    assert.deepEqual(changes, [[30, 40]]);
    assert.equal(host.querySelector('.nk-slider-output').textContent, '30 – 40');
});

test('a bound value moves the thumbs without being written back', async () => {
    const { host, changes, set } = await slider({ modelValue: 25 });
    await set({ modelValue: 55 });
    assert.equal(thumbs(host)[0].value, '55');
    assert.deepEqual(bubbles(host), ['55']);
    assert.deepEqual(changes, []);
    await type(thumbs(host)[0], 60, 'input', 'change');
    assert.deepEqual(changes, [60]);
});

test('v-model: the parent value follows a commit, and the slider follows the parent', async () => {
    const value = ref([10, 30]);
    const { host } = await render(() => h(Slider, { range: true, modelValue: value.value, 'onUpdate:modelValue': (next) => (value.value = next) }));
    await type(thumbs(host)[1], 50, 'input', 'change');
    assert.deepEqual(value.value, [10, 50]);
    value.value = [5, 15];
    await settle();
    assert.deepEqual(bubbles(host), ['5', '15']);
});

test('steps: the input holds an index, the value is the listed one', async () => {
    const { host, changes } = await slider({ steps: [0.1, 0.25, 0.5, 1, 2, 5], defaultValue: 1, suffix: ' €' });
    const [thumb] = thumbs(host);
    assert.equal(thumb.min, '0');
    assert.equal(thumb.max, '5');
    assert.equal(thumb.value, '3');
    await type(thumb, 4, 'input', 'change');
    assert.deepEqual(changes, [2]);
    assert.deepEqual(bubbles(host), ['2.00 €']);
});

test('a new scale reads the thumbs again', async () => {
    const { host, set } = await slider({ defaultValue: 80, max: 100 });
    await set({ max: 50 });
    assert.deepEqual(bubbles(host), ['50']);
    assert.equal(thumbs(host)[0].max, '50');
});

test('the number fields take a typed value, and put back what they cannot read', async () => {
    const { host, changes } = await slider({ input: true, range: true, label: 'Budget', defaultValue: [20, 60], name: 'budget' });
    const [low, high] = [...host.querySelectorAll('.nk-slider-number')];
    assert.equal(low.value, '20');
    await type(high, '45,4', 'change');
    assert.deepEqual(changes, [[20, 45]]);
    assert.equal(high.value, '45');
    assert.deepEqual(bubbles(host), ['20', '45']);
    assert.deepEqual([...host.querySelectorAll('input[type=hidden]')].map((input) => [input.name, input.value]), [['budget[0]', '20'], ['budget[1]', '45']]);
    await type(low, 'abc', 'change');
    assert.equal(low.value, '20');
    await type(low, '5', 'keyup');
    await key(low, 'Enter');
    assert.deepEqual(changes.at(-1), [5, 45]);
});

test('a press on the rail moves the nearest thumb there and drags it until release', async () => {
    const { host, changes } = await slider({ range: true, defaultValue: [20, 80] });
    const track = host.querySelector('.nk-slider-track');
    // happy-dom lays nothing out: a 200px track, thumbs of no size.
    track.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 0, right: 200, bottom: 0, x: 0, y: 0 });
    const pointer = (name, x) => new window.PointerEvent(name, { bubbles: true, cancelable: true, clientX: x, button: 0, pointerId: 7 });
    await fire(track, pointer('pointerdown', 120));
    assert.deepEqual(bubbles(host), ['20', '60']);
    assert.equal(host.querySelectorAll('.nk-slider-bubble')[1].hasAttribute('data-active'), true);
    await fire(track, pointer('pointermove', 150));
    assert.deepEqual(bubbles(host), ['20', '75']);
    assert.deepEqual(changes, []);
    await fire(track, pointer('pointerup', 150));
    assert.deepEqual(changes, [[20, 75]]);
});

test('an empty description slot adds no description', async () => {
    const { host } = await render(() => h(Slider, { label: 'L' }, { description: () => [h(Vue.Comment, 'v-if')] }));
    assert.equal(host.querySelector('.nk-slider-description') === null, true);
    assert.equal(thumbs(host)[0].hasAttribute('aria-describedby'), false);
});

test('disabled: no thumb moves, from the rail or the keyboard', async () => {
    const { host, changes } = await slider({ disabled: true, defaultValue: 30 });
    assert.ok(thumbs(host)[0].disabled);
    assert.ok(host.firstElementChild.hasAttribute('data-disabled'));
    const track = host.querySelector('.nk-slider-track');
    track.getBoundingClientRect = () => ({ left: 0, width: 100, top: 0, height: 0, right: 100, bottom: 0, x: 0, y: 0 });
    await fire(track, new window.PointerEvent('pointerdown', { bubbles: true, clientX: 90, button: 0, pointerId: 1 }));
    assert.deepEqual(bubbles(host), ['30']);
    assert.deepEqual(changes, []);
});

test('no errors or Vue warnings', () => {
    assert.deepEqual(errors.map(String), []);
});

after(teardown);
