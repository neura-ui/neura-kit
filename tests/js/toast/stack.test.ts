import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    DEFAULT_DURATION,
    createToastStack,
    dragOffset,
    layout,
    swipeOutcome,
    toastType,
} from '../../../packages/laravel/resources/js/features/system/toast-stack.ts';

function clock(start = 1000) {
    let time = start;
    return { now: () => time, advance: (ms: number) => (time += ms) };
}

test('a toast needs content; an unknown type is info; the duration defaults', () => {
    const stack = createToastStack();

    assert.equal(stack.add({ content: '' }), null);
    const toast = stack.add({ content: 'Saved', type: 'shout' })!;

    assert.deepEqual(toast, { id: 1, type: 'info', content: 'Saved', duration: DEFAULT_DURATION, showProgress: true });
    assert.equal(toastType('warning'), 'warning');
    assert.equal(toastType(undefined), 'info');
});

test('newest first, capped at max, and every change is a new list', () => {
    const stack = createToastStack({ max: 2 });
    const seen: string[][] = [];
    stack.subscribe((toasts) => seen.push(toasts.map((t) => t.content)));

    const before = stack.list();
    for (const content of ['one', 'two', 'three']) stack.add({ content });

    assert.notEqual(stack.list(), before);
    assert.deepEqual(seen, [['one'], ['two', 'one'], ['three', 'two']]);
});

test('closing is once; removing clears it', () => {
    const stack = createToastStack();
    const { id } = stack.add({ content: 'a' })!;

    assert.equal(stack.close(id), true);
    assert.equal(stack.close(id), false);
    assert.equal(stack.closing(id), true);
    stack.remove(id);
    assert.deepEqual(stack.list(), []);
    assert.equal(stack.closing(id), false);
    assert.equal(stack.close(id), false, 'gone');
});

test('the countdown runs on the given clock and reports each expired toast once', () => {
    const time = clock();
    const stack = createToastStack({ now: time.now });
    const brief = stack.add({ content: 'brief', duration: 100 })!;
    stack.add({ content: 'stays', duration: 0 });

    assert.deepEqual(stack.tick(), [], 'the first tick starts the clock');
    time.advance(60);
    assert.deepEqual(stack.tick(), []);
    assert.equal(stack.remaining(brief.id), 0.4);

    time.advance(50);
    assert.deepEqual(stack.tick().map((t) => t.content), ['brief']);
    time.advance(50);
    assert.deepEqual(stack.tick(), [], 'not reported twice');
    assert.equal(stack.remaining(brief.id), 0);
});

test('held time does not count', () => {
    const time = clock();
    const stack = createToastStack({ now: time.now });
    const toast = stack.add({ content: 'a', duration: 100 })!;

    stack.tick();
    time.advance(30);
    stack.tick();
    stack.hold(true);
    time.advance(5000);
    assert.deepEqual(stack.tick(), []);
    stack.hold(false);
    time.advance(10);
    stack.tick();

    assert.equal(stack.remaining(toast.id), 0.6);
});

test('a closing toast stops counting', () => {
    const time = clock();
    const stack = createToastStack({ now: time.now });
    const toast = stack.add({ content: 'a', duration: 100 })!;

    stack.tick();
    stack.close(toast.id);
    time.advance(500);

    assert.deepEqual(stack.tick(), []);
});

test('collapsed, the cards peek and shrink; past three they wait behind', () => {
    const placed = layout([50, 60, 70, 80], { expanded: false, fromBottom: true });

    assert.deepEqual(placed.cards.map((c) => c.y), [0, -14, -28, -28]);
    assert.deepEqual(placed.cards.map((c) => c.scale), [1, 0.95, 0.9, 0.92]);
    assert.deepEqual(placed.cards.map((c) => c.opacity), [1, 1, 1, 0]);
    assert.deepEqual(placed.cards.map((c) => c.zIndex), [3, 2, 1, 0]);
    assert.deepEqual(placed.cards.map((c) => c.interactive), [true, false, false, false]);
    assert.equal(placed.height, 50 + 28, 'the front card and two peeks');
});

test('expanded, the cards form a list with gaps', () => {
    const placed = layout([50, 60, 70], { expanded: true, fromBottom: false });

    assert.deepEqual(placed.cards.map((c) => c.y), [0, 60, 130]);
    assert.deepEqual(placed.cards.map((c) => c.scale), [1, 1, 1]);
    assert.ok(placed.cards.every((c) => c.interactive));
    assert.equal(placed.height, 50 + 60 + 70 + 2 * 10);
});

test('max below three shows fewer cards; an empty stack takes no room', () => {
    assert.deepEqual(layout([50, 50], { expanded: false, fromBottom: true, max: 1 }).cards.map((c) => c.opacity), [1, 0]);
    assert.equal(layout([], { expanded: false, fromBottom: true }).height, 0);
});

test('a swipe dismisses when long or fast; a drag left follows less', () => {
    assert.equal(swipeOutcome(73, 1000), 'dismiss');
    assert.equal(swipeOutcome(72, 1000), 'return');
    assert.equal(swipeOutcome(40, 50), 'dismiss', '0.8 px/ms');
    assert.equal(swipeOutcome(8, 5), 'return', 'a tap: time counts as one frame at least');
    assert.equal(dragOffset(50), 50);
    assert.ok(Math.abs(dragOffset(-100) + 28) < 1e-9);
});

test('a clock that starts at zero still counts', () => {
    let time = 0;
    const stack = createToastStack({ now: () => time });
    stack.add({ content: 'a', duration: 100 });

    stack.tick();
    time = 150;

    assert.equal(stack.tick().length, 1);
});
