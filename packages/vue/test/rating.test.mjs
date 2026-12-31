import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';

import { Vue, click, cleanup, errors, fire, h, key, kit, render, settle, teardown, type, wait } from './support/dom.mjs';
import { paste, starAt } from '../../shared/test/rating.mjs';

/**
 * The rating's and the one-time code's behaviour that the frozen live states (live.test.mjs)
 * do not show: what v-model gets, a value from outside, the keys a rating leaves alone, the
 * half star in a right-to-left page, where the focus goes in the code, and where they part
 * from the Blade views on purpose.
 */

const { Rating, Otp, OtpInput, OtpSeparator, NeuraKitProvider } = kit;
const { ref } = Vue;
afterEach(cleanup);

// Elements compared by identity: on a failure, assert.equal would print the whole DOM graph (for minutes).
const is = (actual, expected, message) => assert.ok(actual === expected, message);
const slider = (host) => host.querySelector('[role=slider]');
const stars = (host) => [...host.querySelectorAll('.nk-rating-star')];
const fills = (host) => stars(host).map((star) => star.style.getPropertyValue('--nk-rating-fill'));
const boxes = (host) => [...host.querySelectorAll('[data-slot=otp-input]')];
const state = (host) => boxes(host).map((box) => (box.disabled ? `(${box.value || '_'})` : box.value || '_')).join(' ');
const frame = () => wait(40);

test('rating: v-model gets each new note, and change fires; the same note again clears it, unless not clearable', async () => {
    const seen = [];
    const changes = [];
    const { host } = await render(() => h(Rating, { name: 'score', 'onUpdate:modelValue': (v) => seen.push(v), onChange: (v) => changes.push(v) }));
    await click(stars(host)[2]);
    await click(stars(host)[2]);
    assert.deepEqual(seen, [3, 0]);
    assert.deepEqual(changes, [3, 0]);
    assert.equal(host.querySelector('input[type=hidden]').value, '0');
    await cleanup();

    const kept = [];
    const { host: other } = await render(() => h(Rating, { defaultValue: 3, clearable: false, 'onUpdate:modelValue': (v) => kept.push(v) }));
    await click(stars(other)[2]);
    await click(stars(other)[0]);
    assert.deepEqual(kept, [1]);
});

test('rating: with v-model, the note is the parent\'s; a value off the step is kept to it', async () => {
    const asked = [];
    const value = ref(2);
    const { host } = await render(() => h(Rating, { modelValue: value.value, half: true, 'onUpdate:modelValue': (v) => asked.push(v) }));
    await click(stars(host)[3]);
    assert.deepEqual(asked, [4]);
    assert.equal(slider(host).getAttribute('aria-valuenow'), '2', 'the parent did not take it');
    value.value = 2.6;
    await settle();
    assert.equal(slider(host).getAttribute('aria-valuenow'), '2.5');
    assert.deepEqual(fills(host), ['100%', '100%', '50%', '0%', '0%']);
});

test('rating: the keys it takes are prevented, the others pass; a key that changes nothing says nothing', async () => {
    const seen = [];
    const { host } = await render(() => h(Rating, { defaultValue: 5, 'onUpdate:modelValue': (v) => seen.push(v) }));
    const sent = async (name) => {
        const event = new window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
        await fire(slider(host), event);
        return event.defaultPrevented;
    };
    assert.equal(await sent('End'), true);
    assert.equal(await sent('a'), false);
    assert.equal(await sent('7'), false, 'over the max');
    assert.equal(await sent('Tab'), false);
    assert.deepEqual(seen, [], 'End at the max');
    assert.equal(await sent('0'), true);
    assert.equal(await sent('ArrowLeft'), true);
    assert.deepEqual(seen, [0], '0 clears it, ArrowLeft below 0 changes nothing');
});

test('rating: disabled, nothing moves it and it is out of the tab order', async () => {
    const seen = [];
    const { host } = await render(() => h(Rating, { defaultValue: 2, disabled: true, 'onUpdate:modelValue': (v) => seen.push(v) }));
    await click(stars(host)[4]);
    await key(slider(host), 'End');
    await fire(stars(host)[4], new window.PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse' }));
    assert.deepEqual(seen, []);
    assert.deepEqual(fills(host), ['100%', '100%', '0%', '0%', '0%']);
    assert.equal(slider(host).getAttribute('tabindex'), '-1');
    assert.equal(slider(host).getAttribute('aria-disabled'), 'true');
    assert.equal(host.firstElementChild.getAttribute('data-disabled'), '');
});

test('rating: a half star in a right-to-left page is its right half', async () => {
    const seen = [];
    const { host } = await render(() => h('div', { dir: 'rtl', style: { direction: 'rtl' } }, [h(Rating, { half: true, 'onUpdate:modelValue': (v) => seen.push(v) })]));
    const star = stars(host)[2];
    starAt(star, 24);
    await fire(star, new window.MouseEvent('click', { bubbles: true, clientX: 20 }));
    await fire(star, new window.MouseEvent('click', { bubbles: true, clientX: 5 }));
    assert.deepEqual(seen, [2.5, 3]);
});

test('rating: readonly draws any note, with nothing to press', async () => {
    const { host } = await render(() => h(Rating, { readonly: true, modelValue: 4.3, showValue: true, count: 1234 }));
    assert.equal(slider(host), null);
    assert.equal(host.querySelector('[role=img]').getAttribute('aria-label'), '4.3 out of 5');
    assert.deepEqual(fills(host), ['100%', '100%', '100%', '100%', '30%']);
    assert.equal(host.querySelector('.nk-rating-value').textContent, '4.3');
    assert.equal(host.querySelector('.nk-rating-caption').textContent, '1,234 reviews');
    assert.equal(host.firstElementChild.hasAttribute('data-readonly'), true);
});

test('rating: in French, the numbers and the built-in words', async () => {
    const fr = (await import('@neura-kit/core/lang/fr')).default;
    const { host } = await render(() => h(NeuraKitProvider, { locale: 'fr', messages: fr }, () => h(Rating, { defaultValue: 2.5, half: true, labels: true })));
    assert.equal(slider(host).getAttribute('aria-valuetext'), '2,5 sur 5, Correct');
    assert.equal(slider(host).getAttribute('aria-label'), 'Note');
    assert.equal(host.querySelector('.nk-rating-caption').textContent, 'Correct');
});

test('rating: invalid, as a validation error shows it', async () => {
    const { host } = await render(() => h(Rating, { invalid: true }));
    assert.equal(host.firstElementChild.getAttribute('data-invalid'), '');
});

test('otp: each character typed goes on to the next box, focused and selected', async () => {
    const seen = [];
    const { host } = await render(() => h(Otp, { 'onUpdate:modelValue': (code) => seen.push(code) }));
    const [a, b] = boxes(host);
    a.focus();
    await type(a, '4');
    await frame();
    is(document.activeElement, b, 'the next box');
    assert.equal(b.selectionStart === 0 && b.selectionEnd === b.value.length, true);
    await type(b, '2');
    await frame();
    assert.deepEqual(seen, ['4', '42']);
    assert.equal(state(host), '4 2 _ (_)');
    assert.equal(boxes(host)[3].getAttribute('aria-label'), 'Digit 4 of 4');
});

test('otp: a character the pattern refuses empties its box and says nothing', async () => {
    const seen = [];
    const { host } = await render(() => h(Otp, { defaultValue: '1', 'onUpdate:modelValue': (code) => seen.push(code) }));
    const [, b] = boxes(host);
    await type(b, 'x');
    assert.equal(b.value, '');
    assert.deepEqual(seen, []);
    assert.equal(state(host), '1 _ (_) (_)');
});

test('otp: a character refused over a digit empties the box, and the code loses the digit', async () => {
    const seen = [];
    const { host } = await render(() => h(Otp, { defaultValue: '12', 'onUpdate:modelValue': (code) => seen.push(code) }));
    const [a] = boxes(host);
    await type(a, 'x');
    assert.equal(a.value, '');
    assert.deepEqual(seen, ['2'], 'the code without its first digit');
    assert.equal(state(host), '_ 2 _ (_)');
});

test('otp: a box taking the focus selects its character a frame later, so the next one typed replaces it', async () => {
    const seen = [];
    const { host } = await render(() => h(Otp, { defaultValue: '12', 'onUpdate:modelValue': (code) => seen.push(code) }));
    const [, b] = boxes(host);
    b.focus();
    await frame();
    assert.deepEqual([b.selectionStart, b.selectionEnd], [0, 1]);
});

test('otp: Backspace empties its box, shuts it (not the first) and goes back', async () => {
    const seen = [];
    const { host } = await render(() => h(Otp, { defaultValue: '12', 'onUpdate:modelValue': (code) => seen.push(code) }));
    const [a, b, c] = boxes(host);
    c.focus();
    const event = new window.KeyboardEvent('keydown', { key: 'Backspace', bubbles: true, cancelable: true });
    await fire(c, event);
    assert.equal(event.defaultPrevented, true);
    await frame();
    is(document.activeElement, b);
    await key(b, 'Backspace');
    await frame();
    is(document.activeElement, a);
    await key(a, 'Backspace');
    assert.deepEqual(seen, ['1', '']);
    assert.equal(state(host), '_ (_) (_) (_)');
});

test('otp: a paste fills the boxes from the one pasted in, its other characters left out', async () => {
    const seen = [];
    const { host } = await render(() => h(Otp, { length: 6, 'onUpdate:modelValue': (code) => seen.push(code) }));
    const [a] = boxes(host);
    const event = paste(a, ' 12-3a4');
    await fire(a, event);
    assert.equal(event.defaultPrevented, true, 'the browser does not paste too');
    await frame();
    assert.deepEqual(seen, ['1234']);
    assert.equal(state(host), '1 2 3 4 _ (_)');
    is(document.activeElement, boxes(host)[4], 'the box after the paste');
    await fire(boxes(host)[3], paste(boxes(host)[3], '98765'));
    assert.equal(state(host), '1 2 3 9 8 7', 'as far as the row goes');
    assert.deepEqual(seen, ['1234', '123987'], 'the code too');
});

/** The page draws no frame while `run` lasts: what waits for one never comes. */
async function withoutFrames(run) {
    const own = globalThis.requestAnimationFrame;
    globalThis.requestAnimationFrame = () => 0;
    try {
        await run();
    } finally {
        globalThis.requestAnimationFrame = own;
    }
}

test('otp: the focus moves before the next frame, so a key that comes sooner is not lost', () =>
    withoutFrames(async () => {
        const seen = [];
        const { host } = await render(() => h(Otp, { length: 6, 'onUpdate:modelValue': (code) => seen.push(code) }));
        const [a, b, c, d] = boxes(host);
        a.focus();
        await type(a, '1');
        is(document.activeElement, b, 'the next box, typed');
        await key(b, 'Backspace');
        is(document.activeElement, a, 'the one before, erased');
        await fire(a, paste(a, '123'));
        is(document.activeElement, d, 'the box after the paste');
        await key(d, 'Backspace');
        is(document.activeElement, c);
        assert.deepEqual([c.selectionStart, c.selectionEnd], [0, 1], 'its digit selected, for the next one to replace it');
        assert.deepEqual(seen, ['1', '123']);
        assert.equal(state(host), '1 2 3 (_) (_) (_)');
    }));

test('otp: a digit typed over itself goes on to the next box', async () => {
    const { host } = await render(() => h(Otp, { defaultValue: '12' }));
    const [a, b] = boxes(host);
    a.focus();
    await type(a, '1');
    is(document.activeElement, b);
});

test('otp: the whole code a script sets in one box fills the boxes', async () => {
    const seen = [];
    const { host } = await render(() => h(Otp, { 'onUpdate:modelValue': (code) => seen.push(code) }));
    await type(boxes(host)[0], '12-34');
    assert.equal(state(host), '1 2 3 4');
    assert.deepEqual(seen, ['1234'], 'told once');
    await type(boxes(host)[0], '98');
    assert.equal(state(host), '9 8 3 4');
    is(document.activeElement, boxes(host)[2], 'the box after');
    await type(boxes(host)[0], 'ab');
    assert.equal(state(host), '_ 8 3 4', 'no digit in it: the box is empty');
});

test('otp: a click on the box that has the focus already selects its digit', async () => {
    const { host } = await render(() => h(Otp, { defaultValue: '1234' }));
    const last = boxes(host)[3];
    last.focus();
    await frame();
    last.setSelectionRange(1, 1);
    await click(last);
    await frame();
    assert.deepEqual([last.selectionStart, last.selectionEnd], [0, 1], 'the next digit replaces it');
    await cleanup();

    const clicks = [];
    const { host: own } = await render(() => h(Otp, null, () => [h(OtpInput, { onClick: () => clicks.push(1) }), h(OtpInput)]));
    await click(boxes(own)[0]);
    assert.deepEqual(clicks, [1], "a box's own onClick is called too");
});

test('otp: Backspace opens the box before when it was erased first, and the focus goes to it', async () => {
    const seen = [];
    const { host } = await render(() => h(Otp, { defaultValue: '1234', 'onUpdate:modelValue': (code) => seen.push(code) }));
    const [a, b, c] = boxes(host);
    b.focus();
    await key(b, 'Backspace');
    is(document.activeElement, a);
    c.focus();
    await key(c, 'Backspace');
    is(document.activeElement, b, 'not lost');
    assert.equal(state(host), '1 _ (_) 4');
    await type(b, '7');
    is(document.activeElement, c);
    assert.equal(state(host), '1 7 _ 4');
    assert.deepEqual(seen, ['134', '14', '174']);
});

test('otp: the arrows go to the next or the previous open box, never past the ends', async () => {
    const { host } = await render(() => h(Otp, { defaultValue: '1' }));
    const [a, b] = boxes(host);
    a.focus();
    await key(a, 'ArrowRight');
    await frame();
    is(document.activeElement, b);
    await key(b, 'ArrowUp');
    await frame();
    is(document.activeElement, b, 'the boxes after are shut');
    await key(b, 'ArrowDown');
    await frame();
    is(document.activeElement, a);
    await key(a, 'ArrowLeft');
    await frame();
    is(document.activeElement, a);
});

test('otp: Enter on a filled box goes on, as a character typed does', async () => {
    const { host } = await render(() => h(Otp, { defaultValue: '5' }));
    const [a, b] = boxes(host);
    a.focus();
    await key(a, 'Enter');
    await frame();
    is(document.activeElement, b);
});

test('otp: a name holds the whole code in one hidden input; the boxes carry none', async () => {
    const { host } = await render(() => h(Otp, { name: 'code', defaultValue: '12' }));
    const hidden = host.querySelectorAll('input[type=hidden]');
    assert.equal(hidden.length, 1);
    assert.equal(hidden[0].name, 'code');
    assert.equal(hidden[0].value, '12');
    assert.deepEqual(boxes(host).map((box) => box.getAttribute('name')), [null, null, null, null]);
    await type(boxes(host)[2], '3');
    assert.equal(hidden[0].value, '123');
});

test('otp: a length of 0 draws no box', async () => {
    const { host } = await render(() => h(Otp, { name: 'code', length: 0 }));
    assert.equal(boxes(host).length, 0);
    assert.equal(host.querySelector('input[type=hidden]').value, '');
});

test('otp: a code longer than the row is cut to it, in the boxes and the hidden input', async () => {
    const { host } = await render(() => h(Otp, { name: 'code', defaultValue: '123456' }));
    assert.equal(state(host), '1 2 3 4');
    assert.equal(host.querySelector('input[type=hidden]').value, '1234');
});

test('otp: with v-model, a code from the parent fills the boxes as when first drawn', async () => {
    const seen = [];
    const code = ref('12');
    const { host } = await render(() => h(Otp, { modelValue: code.value, 'onUpdate:modelValue': (next) => { seen.push(next); code.value = next; } }));
    assert.equal(state(host), '1 2 _ (_)');
    await type(boxes(host)[2], '3');
    assert.equal(code.value, '123');
    code.value = '';
    await settle();
    assert.equal(state(host), '_ (_) (_) (_)');
    code.value = '9876';
    await settle();
    assert.equal(state(host), '9 8 7 6');
    assert.deepEqual(seen, ['123'], 'a code from the parent is not sent back');
});

test('otp: autofocus focuses the box after the code', async () => {
    const { host } = await render(() => h(Otp, { autofocus: true, defaultValue: '7' }));
    await frame();
    is(document.activeElement, boxes(host)[1]);
});

test('otp: boxes of your own, a separator between: each counted and numbered among the boxes', async () => {
    const seen = [];
    const { host } = await render(() => h(Otp, { 'onUpdate:modelValue': (code) => seen.push(code) }, () => [h(OtpInput), h(OtpInput), h(OtpSeparator), [h(OtpInput), h(OtpInput, { class: 'font-mono' })]]));
    assert.deepEqual(boxes(host).map((box) => box.getAttribute('aria-label')), ['Digit 1 of 4', 'Digit 2 of 4', 'Digit 3 of 4', 'Digit 4 of 4']);
    assert.deepEqual(boxes(host).map((box) => box.dataset.order), ['0', '1', '2', '3']);
    assert.equal(host.querySelector('[data-slot=separator]').className.includes('w-4'), true);
    await fire(boxes(host)[0], paste(boxes(host)[0], '1234'));
    assert.deepEqual(seen, ['1234']);
    assert.equal(boxes(host)[3].className.includes('font-mono'), true);
});

test('otp: invalid boxes are red, and the message shows', async () => {
    const { host } = await render(() => h(Otp, { invalid: true, error: 'Wrong code' }));
    assert.equal(boxes(host)[0].className.includes('border-danger-500'), true);
    assert.equal(host.querySelector('p').textContent, 'Wrong code');
});

test('otp: a box on its own takes characters without a row around it', async () => {
    const { host } = await render(() => h(OtpInput, { class: 'font-mono' }));
    const box = host.querySelector('input');
    await type(box, '5');
    assert.equal(box.value, '5');
    assert.equal(box.disabled, false);
});

test('otp: unmounted while the focus waits for a frame, nothing breaks', async () => {
    const { host, app } = await render(() => h(Otp));
    await type(boxes(host)[0], '1');
    app.unmount();
    await frame();
});

test('no errors or Vue warnings', () => {
    assert.deepEqual(errors, []);
});

after(teardown);
