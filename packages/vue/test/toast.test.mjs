import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';

import { click, cleanup, errors, fire, h, key, kit, pendingFrames, quietly, render, settle, teardown, Vue, wait } from './support/dom.mjs';
import fr from '@neura-kit/core/lang/fr';

const { NeuraKitProvider, ServerToasts, ToastProvider, useServerToasts, useToast } = kit;
const { shallowRef } = Vue;

let api = null;
const Probe = {
    setup() {
        api = useToast();
        return () => null;
    },
};

async function mount(props = {}, provider = { locale: 'fr', messages: fr }) {
    const result = await render(() => h(NeuraKitProvider, provider, () => h(ToastProvider, props, () => h(Probe))));
    await wait(40);
    return result;
}

const cards = () => [...document.querySelectorAll('[data-toast]')];
const region = () => document.querySelector('.nk-toast');
const add = async (fn) => {
    const out = fn();
    await settle();
    return out;
};

afterEach(cleanup);

test('useToast() outside a provider says what is missing', async () => {
    const Lost = { setup: () => (useToast(), () => null) };
    await quietly(() => assert.rejects(render(Lost), /needs a <ToastProvider>/));
    await cleanup();
});

test('a toast shows the card the Blade item renders, in the provider locale', async () => {
    await mount();
    const id = await add(() => api.success('Enregistré', 0));
    await wait(40);

    const [card] = cards();
    assert.equal(typeof id, 'number');
    assert.equal(card.dataset.type, 'success');
    assert.equal(card.dataset.id, String(id));
    assert.equal(card.className, 'nk-toast-card rounded-lg shadow-sm');
    assert.equal(card.querySelector('.sr-only').textContent, 'Succès: ');
    assert.equal(card.querySelector('.nk-toast-copy').textContent, 'Enregistré');
    assert.equal(card.querySelector('.nk-toast-close').getAttribute('aria-label'), 'Fermer la notification succès');
    // A toast that stays has no timer bar.
    assert.equal(card.querySelector('.nk-toast-timer') === null, true);
    // Placed by the view: depth, stacking, interactivity.
    assert.equal(card.dataset.y, '0');
    assert.ok(card.style.zIndex);
    assert.ok(card.style.transform.includes('translate3d'));
    assert.equal(region().dataset.position, 'bottom-right');
    assert.equal(region().dataset.edge, 'bottom');
});

test('the kit config reaches the card corners and shadow', async () => {
    await mount({}, { config: { style: { rounded: 'xl' }, components: { toast: { shadow: 'lg' } } } });
    await add(() => api.info('Hello', 0));
    assert.equal(cards()[0].className, 'nk-toast-card rounded-xl shadow-lg');
});

test('the countdown runs the bar down and closes the toast', async () => {
    await mount();
    await add(() => api.add({ content: 'Short', type: 'warning', duration: 300 }));
    await wait(120);
    const bar = cards()[0].querySelector('.nk-toast-timer span');
    const scale = Number(/scaleX\(([^)]+)\)/.exec(bar.style.transform)?.[1]);
    assert.ok(scale > 0 && scale < 1, `bar at ${bar.style.transform}`);
    await wait(600);
    assert.equal(cards().length, 0);
});

test('showProgress: false hides the bar', async () => {
    await mount();
    await add(() => api.add({ content: 'Quiet', duration: 5000, showProgress: false }));
    assert.equal(cards()[0].querySelector('.nk-toast-timer') === null, true);
});

test('the close button and dismiss() take a toast away after its leave animation', async () => {
    await mount();
    await add(() => {
        api.error('One', 0);
        api.error('Two', 0);
    });
    await wait(40);
    await click(cards()[0].querySelector('.nk-toast-close'));
    await wait(80);
    assert.equal(cards().length, 2, 'still leaving');
    await wait(250);
    assert.deepEqual(cards().map((card) => card.querySelector('.nk-toast-copy').textContent), ['One']);

    api.dismiss(Number(cards()[0].dataset.id));
    await wait(300);
    assert.equal(cards().length, 0);
});

test('maxToasts keeps the newest ones', async () => {
    await mount({ maxToasts: 2 });
    await add(() => ['a', 'b', 'c'].forEach((text) => api.info(text, 0)));
    assert.deepEqual(cards().map((card) => card.querySelector('.nk-toast-copy').textContent), ['c', 'b']);
});

test('hovering the pile holds the countdown, leaving lets it run', async () => {
    await mount({ position: 'top-left' });
    assert.equal(region().dataset.edge, 'top');
    const pile = document.querySelector('.nk-toast-pile');
    await add(() => api.info('Held', 200));
    await fire(pile, new window.MouseEvent('mouseenter'));
    await wait(500);
    assert.equal(cards().length, 1, 'held while hovered');
    assert.ok(region().classList.contains('is-held'));
    await fire(pile, new window.MouseEvent('mouseleave'));
    await wait(600);
    assert.equal(cards().length, 0);
});

test('Escape closes the focused toast; Alt+T focuses the front one', async () => {
    await mount();
    await add(() => {
        api.info('Back', 0);
        api.info('Front', 0);
    });
    await wait(40);
    await key(window, 't', { altKey: true });
    assert.equal(document.activeElement, cards()[0]);
    await key(document.activeElement, 'Escape');
    await wait(300);
    assert.deepEqual(cards().map((card) => card.querySelector('.nk-toast-copy').textContent), ['Back']);
});

test('a swipe past the distance dismisses, a short one springs back', async () => {
    await mount();
    await add(() => api.info('Swipe me', 0));
    await wait(40);
    const pointer = (type, x) => new window.PointerEvent(type, { bubbles: true, clientX: x, button: 0, pointerId: 1 });

    let card = cards()[0];
    await fire(card, pointer('pointerdown', 0));
    await fire(card, pointer('pointermove', 30));
    assert.equal(card.style.getPropertyValue('--tx'), '30px');
    // Slow, so neither the distance nor the speed (core.swipeOutcome) dismisses it.
    await wait(150);
    await fire(card, pointer('pointerup', 30));
    await wait(60);
    assert.equal(cards().length, 1, 'sprang back');
    assert.equal(card.style.getPropertyValue('--tx'), '0px');

    card = cards()[0];
    await fire(card, pointer('pointerdown', 0));
    await fire(card, pointer('pointermove', 120));
    await fire(card, pointer('pointerup', 120));
    await wait(300);
    assert.equal(cards().length, 0);
});

test('a new position starts a fresh stack on the other edge', async () => {
    const { reactive } = await import('vue');
    const props = reactive({ position: 'bottom-right' });
    await render(() => h(ToastProvider, props, () => h(Probe)));
    await add(() => api.info('First', 0));
    assert.equal(cards().length, 1);
    props.position = 'top-right';
    await wait(40);
    assert.equal(region().dataset.edge, 'top');
    assert.equal(cards().length, 0, 'the old stack went with its shape');
    await add(() => api.info('Second', 0));
    await wait(40);
    assert.equal(cards().length, 1);
    assert.ok(cards()[0].style.transform.includes('translate3d'), 'placed by the new view');
});

test('unmounting stops the frame loop and the timers', async () => {
    await mount();
    await add(() => api.info('Bye', 1000));
    await wait(40);
    await cleanup();
    await new Promise((resolve) => setTimeout(resolve, 60));
    assert.equal(pendingFrames(), 0);
});

test('server toasts show once each, even when the page props come back', async () => {
    const toasts = shallowRef([
        { id: 'a1', content: 'Saved', type: 'success', duration: 0 },
        { id: 'a2', content: 'Mail sent', type: 'info', duration: 0 },
    ]);
    await render(() => h(ToastProvider, null, () => h(ServerToasts, { toasts: toasts.value })));
    await wait(40);
    const texts = () => cards().map((card) => card.querySelector('.nk-toast-copy').textContent);
    assert.deepEqual(texts(), ['Mail sent', 'Saved'], 'oldest first, so the newest is in front');

    // The same toasts in a new array, as Inertia hands them back on a history visit.
    toasts.value = toasts.value.map((toast) => ({ ...toast }));
    await wait(40);
    assert.deepEqual(texts(), ['Mail sent', 'Saved']);

    toasts.value = [{ id: 'b1', content: 'Deleted', type: 'error', duration: 0 }, null, { id: 'b2', content: '' }, 'junk'];
    await wait(40);
    assert.deepEqual(texts(), ['Deleted', 'Mail sent', 'Saved'], 'a new id shows; what is not a toast is skipped');

    toasts.value = null;
    await wait(40);
    assert.equal(cards().length, 3);
});

test('a new provider, as a layout mounts on each visit, does not show them again', async () => {
    const page = () => h(ToastProvider, null, () => h(ServerToasts, { toasts: [{ id: 'r1', content: 'Once per page load', type: 'info', duration: 0 }] }));
    await render(page);
    await wait(40);
    assert.equal(cards().length, 1);
    await cleanup();

    // Back: Inertia restores the old props into a freshly mounted layout.
    await render(page);
    await wait(40);
    assert.equal(cards().length, 0);
});

test('useServerToasts() takes a getter, and shares the record with fromServer()', async () => {
    const page = shallowRef({ props: { neuraKit: { toasts: [{ id: 'x', content: 'Once', type: 'info', duration: 0 }] } } });
    const Layout = {
        setup() {
            useServerToasts(() => page.value.props.neuraKit?.toasts);
            api = useToast();
            return () => null;
        },
    };
    await render(() => h(ToastProvider, null, () => h(Layout)));
    await wait(40);
    api.fromServer([{ id: 'x', content: 'Once', type: 'info', duration: 0 }]);
    await wait(40);
    assert.equal(cards().length, 1);
    page.value = { props: { neuraKit: { toasts: [{ id: 'y', content: 'Next page', type: 'info', duration: 0 }] } } };
    await wait(40);
    assert.equal(cards().length, 2);
});

test('no errors or Vue warnings', () => {
    assert.deepEqual(errors.map(String), []);
});

after(teardown);
