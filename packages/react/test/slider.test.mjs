import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';

import { act, cleanup, errors, fire, h, key, kit, render, teardown, type } from './support/dom.mjs';

const { Slider } = kit;

afterEach(cleanup);

const thumbs = (host) => [...host.querySelectorAll('input[type=range]')];
const bubbles = (host) => [...host.querySelectorAll('.nk-slider-bubble')].map((bubble) => bubble.textContent);
const vars = (host) => host.querySelector('.nk-slider-body').getAttribute('style');

async function slider(props) {
    const changes = [];
    const view = await render(h(Slider, { onChange: (value) => changes.push(value), ...props }));
    return { host: view.host, changes, rerender: (next) => view.rerender(h(Slider, { onChange: (value) => changes.push(value), ...props, ...next })) };
}

test('moving a thumb shows the value; it is written on release, once', async () => {
    const { host, changes } = await slider({ defaultValue: 40, label: 'Volume' });
    const [thumb] = thumbs(host);
    await type(thumb, 70, 'input');
    assert.equal(host.querySelector('.nk-slider-output').textContent, '70');
    assert.deepEqual(bubbles(host), ['70']);
    assert.equal(thumb.getAttribute('aria-valuetext'), '70');
    assert.match(vars(host), /--nk-slider-to: ?0\.7/);
    assert.deepEqual(changes, [], 'nothing written while moving');
    await type(thumb, 70, 'change');
    assert.deepEqual(changes, [70]);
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

test('a controlled value moves the thumbs without being written back', async () => {
    const { host, changes, rerender } = await slider({ value: 25 });
    await rerender({ value: 55 });
    assert.equal(thumbs(host)[0].value, '55');
    assert.deepEqual(bubbles(host), ['55']);
    assert.deepEqual(changes, []);
    // A controlled slider shows what it is given: the app answers onChange with a new value.
    await type(thumbs(host)[0], 60, 'input', 'change');
    assert.deepEqual(changes, [60]);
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
    await act(async () => {
        Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(low, '5');
    });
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

test('disabled: no thumb moves, from the rail or the keyboard', async () => {
    const { host, changes } = await slider({ disabled: true, defaultValue: 30 });
    assert.ok(thumbs(host)[0].disabled);
    assert.ok(host.querySelector('.nk-slider').hasAttribute('data-disabled') || host.firstElementChild.hasAttribute('data-disabled'));
    const track = host.querySelector('.nk-slider-track');
    track.getBoundingClientRect = () => ({ left: 0, width: 100, top: 0, height: 0, right: 100, bottom: 0, x: 0, y: 0 });
    await fire(track, new window.PointerEvent('pointerdown', { bubbles: true, clientX: 90, button: 0, pointerId: 1 }));
    assert.deepEqual(bubbles(host), ['30']);
    assert.deepEqual(changes, []);
});

test('no errors or React warnings', () => {
    assert.deepEqual(errors, []);
});

after(teardown);
