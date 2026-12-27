import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import '../support/transform-ts.mjs';
import { cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';

/**
 * The page held still while something is open over it (shared/page-hold, `x-hold-page`): two at
 * once, closed in the order they were opened, used to leave it still for good.
 */
await import('../../../packages/laravel/resources/js/features/overlays/hold-page.ts');
const { holdInert, holdScroll, holdStyle } = await import('../../../packages/laravel/resources/js/shared/page-hold.ts');
start();
after(teardown);

const page = document.documentElement;
afterEach(() => {
    cleanup();
    page.removeAttribute('style');
    document.body.removeAttribute('style');
    assert.deepEqual(errors.splice(0), []);
});

test('whatever the order they close in, the last gives the page back as it was', () => {
    for (const order of [[0, 1, 2], [2, 1, 0], [1, 0, 2], [1, 2, 0]]) {
        page.style.overflow = 'clip';
        page.style.paddingRight = '3px';
        const held = [holdScroll(), holdScroll(), holdScroll()];
        order.forEach((which, at) => {
            assert.equal(page.style.overflow, 'hidden');
            held[which]();
            held[which]();
            assert.equal(page.style.overflow, at < 2 ? 'hidden' : 'clip', order.join());
        });
        assert.equal(page.style.paddingRight, '3px', order.join());
    }
});

test('the last to ask for a margin has it, the one before it once that leaves', () => {
    const main = document.createElement('main');
    main.style.marginRight = '1px';
    const first = holdStyle(main, 'marginRight', '20rem');
    const second = holdStyle(main, 'marginRight', '30rem');
    assert.deepEqual([main.style.marginRight, first.others(), second.others()], ['30rem', true, true]);
    first.set('10rem');
    assert.equal(main.style.marginRight, '30rem');
    second.release();
    assert.deepEqual([main.style.marginRight, first.others()], ['10rem', false]);
    first.release();
    first.set('40rem');
    assert.equal(main.style.marginRight, '1px');
});

test('a part already out of reach stays so', () => {
    const main = document.createElement('main');
    main.setAttribute('inert', '');
    const [first, second] = [holdInert(main), holdInert(main)];
    first.release();
    second.release();
    assert.equal(main.hasAttribute('inert'), true);
    main.removeAttribute('inert');
    holdInert(main).release();
    assert.equal(main.hasAttribute('inert'), false);
});

test('one swapped off the page without closing holds nothing once another closes', () => {
    const gone = document.body.appendChild(document.createElement('div'));
    holdScroll(gone);
    gone.remove();
    const next = holdScroll(document.body);
    next();
    assert.equal(page.style.overflow, '');
});

test('x-hold-page follows its expression, and lets go as its part leaves the page', async () => {
    const root = await mount('<div x-data="{ a: false, b: false, there: true, asked: false }"><p x-hold-page="a"></p><p x-hold-page="b"></p><template x-if="there"><i x-hold-page.body="asked"></i></template></div>');
    const data = (window as any).Alpine.$data(root);
    const at = async (change: object) => {
        Object.assign(data, change);
        await settle();
        return [page.style.overflow, document.body.style.overflow];
    };
    assert.deepEqual(await at({}), ['', '']);
    assert.deepEqual(await at({ a: true }), ['hidden', '']);
    assert.deepEqual(await at({ b: true }), ['hidden', '']);
    assert.deepEqual(await at({ a: false }), ['hidden', '']);
    assert.deepEqual(await at({ b: false }), ['', '']);
    assert.deepEqual(await at({ asked: true }), ['', 'hidden']);
    assert.deepEqual(await at({ there: false }), ['', '']);
});
