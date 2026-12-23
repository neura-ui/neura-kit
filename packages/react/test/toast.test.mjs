import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';

import { act, click, cleanup, errors, fire, h, key, kit, pendingFrames, render, teardown, wait } from './support/dom.mjs';
import fr from '@neura-kit/core/lang/fr';

const { NeuraKitProvider, ServerToasts, ToastProvider, useServerToasts, useToast } = kit;

let api = null;
function Probe() {
    api = useToast();
    return null;
}

async function mount(props = {}, provider = { locale: 'fr', messages: fr }) {
    const result = await render(h(NeuraKitProvider, provider, h(ToastProvider, props, h(Probe))));
    await wait(40);
    return result;
}

const cards = () => [...document.querySelectorAll('[data-toast]')];
const region = () => document.querySelector('.nk-toast');

afterEach(cleanup);

test('useToast() outside a provider says what is missing', async () => {
    function Lost() {
        useToast();
        return null;
    }
    const original = console.error;
    console.error = () => {};
    await assert.rejects(render(h(Lost), { strict: false }), /needs a <ToastProvider>/);
    console.error = original;
    await cleanup();
    // React 18 also reports the render error as a window error event: expected here.
    const unexpected = errors.splice(0).filter((error) => !/needs a <ToastProvider>/.test(String(error?.message ?? error)));
    assert.deepEqual(unexpected.map(String), []);
});

test('a toast shows the card the Blade item renders, in the provider locale', async () => {
    await mount();
    let id;
    await act(async () => {
        id = api.success('Enregistré', 0);
    });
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
    await act(async () => {
        api.info('Hello', 0);
    });
    assert.equal(cards()[0].className, 'nk-toast-card rounded-xl shadow-lg');
});

test('the countdown runs the bar down and closes the toast', async () => {
    await mount();
    await act(async () => {
        api.add({ content: 'Short', type: 'warning', duration: 300 });
    });
    await wait(120);
    const bar = cards()[0].querySelector('.nk-toast-timer span');
    const scale = Number(/scaleX\(([^)]+)\)/.exec(bar.style.transform)?.[1]);
    assert.ok(scale > 0 && scale < 1, `bar at ${bar.style.transform}`);
    await wait(600);
    assert.equal(cards().length, 0);
});

test('showProgress: false hides the bar', async () => {
    await mount();
    await act(async () => {
        api.add({ content: 'Quiet', duration: 5000, showProgress: false });
    });
    assert.equal(cards()[0].querySelector('.nk-toast-timer') === null, true);
});

test('the close button and dismiss() take a toast away after its leave animation', async () => {
    await mount();
    let id;
    await act(async () => {
        api.error('One', 0);
        id = api.error('Two', 0);
    });
    await wait(40);
    await click(cards()[0].querySelector('.nk-toast-close'));
    await wait(80);
    assert.equal(cards().length, 2, 'still leaving');
    await wait(250);
    assert.deepEqual(cards().map((card) => card.querySelector('.nk-toast-copy').textContent), ['One']);

    await act(async () => api.dismiss(Number(cards()[0].dataset.id)));
    await wait(300);
    assert.equal(cards().length, 0);
    assert.equal(typeof id, 'number');
});

test('maxToasts keeps the newest ones', async () => {
    await mount({ maxToasts: 2 });
    await act(async () => {
        api.info('a', 0);
        api.info('b', 0);
        api.info('c', 0);
    });
    assert.deepEqual(cards().map((card) => card.querySelector('.nk-toast-copy').textContent), ['c', 'b']);
});

test('server toasts show once each, even when the page props come back', async () => {
    const page = (toasts) => h(NeuraKitProvider, null, h(ToastProvider, null, h(ServerToasts, { toasts })));
    const texts = () => cards().map((card) => card.querySelector('.nk-toast-copy').textContent);
    const saved = { id: 'a1', content: 'Saved', type: 'success', duration: 0 };
    const { rerender } = await render(page([saved, { id: 'a2', content: 'Mail sent', type: 'info', duration: 0 }]));
    await wait(40);
    assert.deepEqual(texts(), ['Mail sent', 'Saved'], 'oldest first, so the newest is in front (StrictMode runs the effect twice)');
    assert.equal(cards()[1].dataset.type, 'success');

    // The same toasts in a new array, as Inertia hands them back on a history visit.
    await rerender(page([{ ...saved }, { id: 'a2', content: 'Mail sent', type: 'info', duration: 0 }]));
    await wait(40);
    assert.deepEqual(texts(), ['Mail sent', 'Saved']);

    await rerender(page([{ id: 'b1', content: 'Deleted', type: 'error', duration: 0 }, null, { id: 'b2', content: '' }, 'junk']));
    await wait(40);
    assert.deepEqual(texts(), ['Deleted', 'Mail sent', 'Saved'], 'a new id shows; what is not a toast is skipped');

    await rerender(page(undefined));
    await wait(40);
    assert.equal(cards().length, 3);
});

test('a new provider, as a layout mounts on each visit, does not show them again', async () => {
    const list = () => [{ id: 'r1', content: 'Once per page load', type: 'info', duration: 0 }];
    const page = () => h(ToastProvider, null, h(ServerToasts, { toasts: list() }));
    await render(page());
    await wait(40);
    assert.equal(cards().length, 1);
    await cleanup();

    // Back: Inertia restores the old props into a freshly mounted layout.
    await render(page());
    await wait(40);
    assert.equal(cards().length, 0);
});

test('useServerToasts() and fromServer() share the record of what was shown', async () => {
    const list = [{ id: 'x', content: 'Once', type: 'info', duration: 0 }];
    function Layout() {
        useServerToasts(list);
        return h(Probe);
    }
    await render(h(ToastProvider, null, h(Layout)));
    await wait(40);
    await act(async () => api.fromServer([{ id: 'x', content: 'Once', type: 'info', duration: 0 }]));
    assert.equal(cards().length, 1);
});

test('hovering the pile holds the countdown, leaving lets it run', async () => {
    await mount({ position: 'top-left' });
    assert.equal(region().dataset.edge, 'top');
    const pile = document.querySelector('.nk-toast-pile');
    await act(async () => {
        api.info('Held', 200);
    });
    await fire(pile, new window.MouseEvent('mouseover', { bubbles: true, relatedTarget: document.body }));
    await wait(500);
    assert.equal(cards().length, 1, 'held while hovered');
    assert.ok(region().classList.contains('is-held'));
    await fire(pile, new window.MouseEvent('mouseout', { bubbles: true, relatedTarget: document.body }));
    await wait(600);
    assert.equal(cards().length, 0);
});

test('Escape closes the focused toast; Alt+T focuses the front one', async () => {
    await mount();
    await act(async () => {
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
    await act(async () => {
        api.info('Swipe me', 0);
    });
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

test('unmounting stops the frame loop and the timers', async () => {
    await mount();
    await act(async () => {
        api.info('Bye', 1000);
    });
    await wait(40);
    await cleanup();
    await new Promise((resolve) => setTimeout(resolve, 60));
    assert.equal(pendingFrames(), 0);
});

test('no errors or React warnings', () => {
    assert.deepEqual(errors, []);
});

after(teardown);
