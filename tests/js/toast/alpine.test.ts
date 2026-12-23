import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanup, data, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';

/**
 * The toast stack as the page sees it: a real Alpine runs `neuraToast` on markup that copies
 * the bindings of packages/laravel/resources/views/neura/toast/{index,item}.blade.php. Assertions read the
 * rendered cards and the attributes `place()` writes, not return values.
 *
 * Public contract (views and apps call these): toasts, addToast(), dismiss(), mountCard(),
 * expand(), onFocusOut(), onKey(), down(), movePointer(), up(), labelFor(), the `notify`
 * window event and window.NeuraKitToast.
 *
 * happy-dom draws nothing: cards are given a height, and Web Animations are stubbed (they
 * finish at once) because they only move pixels.
 */

const CARD_HEIGHT = 56;

Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
    configurable: true,
    get(this: HTMLElement) {
        return this.hasAttribute('data-toast') ? CARD_HEIGHT : 0;
    },
});
(Element.prototype as any).animate = function () {
    return { cancel() {}, finished: Promise.resolve() };
};
(Element.prototype as any).getAnimations = () => [];

await import('../../../packages/laravel/resources/js/features/system/toast.ts');
start();

// Each stack runs a frame loop until destroy(): take it off the page after every test.
afterEach(async () => {
    await cleanup();
    errors.length = 0;
});
after(teardown);

function markup(config: Record<string, unknown>): string {
    const json = JSON.stringify(config).replace(/"/g, '&quot;');

    return `
        <div class="nk-toast" x-data="neuraToast(${json})" x-on:notify.window="addToast($event.detail)" x-on:keydown="onKey($event)">
            <div class="nk-toast-pile" x-ref="pile"
                x-on:mouseenter="expand(true)" x-on:mouseleave="expand(false)"
                x-on:focusin="expand(true)" x-on:focusout="onFocusOut($event)">
                <template x-for="toast in toasts" :key="toast.id">
                    <article class="nk-toast-card" data-toast tabindex="-1"
                        x-bind:data-id="toast.id" x-bind:data-type="toast.type"
                        x-init="mountCard($el)"
                        x-on:pointerdown="down($event, toast.id)" x-on:pointermove="movePointer($event)"
                        x-on:pointerup="up($event)" x-on:pointercancel="up($event)">
                        <span class="sr-only" x-text="labelFor(toast.type) + ': '"></span>
                        <p class="nk-toast-copy" x-text="toast.content"></p>
                        <button type="button" class="nk-toast-close" x-on:click.stop="dismiss(toast.id)">x</button>
                        <div class="nk-toast-timer" x-show="toast.showProgress !== false && toast.duration > 0"><span></span></div>
                    </article>
                </template>
            </div>
        </div>`;
}

async function stack(config: Record<string, unknown> = {}) {
    const root = await mount(markup(config));
    const pile = root.querySelector('.nk-toast-pile') as HTMLElement;
    const cards = () => [...root.querySelectorAll<HTMLElement>('[data-toast]')];

    return {
        root,
        pile,
        cards,
        texts: () => cards().map((card) => card.querySelector('.nk-toast-copy')?.textContent),
        card: (text: string) => cards().find((card) => card.querySelector('.nk-toast-copy')?.textContent === text)!,
    };
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function notify(detail: Record<string, unknown>) {
    window.dispatchEvent(new CustomEvent('notify', { detail }));
    await settle();
    // mountCard places the stack on the next frame.
    await wait(40);
}

test('window.NeuraKitToast and the notify event add cards, newest first', async () => {
    const s = await stack();

    window.NeuraKitToast!.success('Saved', 0);
    await settle();
    await notify({ content: 'Second', type: 'error', duration: 0 });

    assert.deepEqual(s.texts(), ['Second', 'Saved']);
    assert.equal(s.cards()[0].dataset.type, 'error');
    assert.equal(s.cards()[1].dataset.type, 'success');
    assert.equal(s.cards()[0].querySelector('.sr-only')?.textContent, 'error: ', 'without translations the type is the label');
});

test('an unknown type is shown as info, and an empty toast is ignored', async () => {
    const s = await stack();

    await notify({ content: 'Odd', type: 'shout', duration: 0 });
    await notify({ content: '', type: 'error' });

    assert.deepEqual(s.texts(), ['Odd']);
    assert.equal(s.cards()[0].dataset.type, 'info');
});

test('the stack keeps the newest maxToasts', async () => {
    const s = await stack({ maxToasts: 2 });

    for (const content of ['one', 'two', 'three']) await notify({ content, duration: 0 });

    assert.deepEqual(s.texts(), ['three', 'two']);
});

test('a session toast is shown on load', async () => {
    const s = await stack({ session: { content: 'Welcome back', type: 'success', duration: 0 } });
    await wait(40);

    assert.deepEqual(s.texts(), ['Welcome back']);
});

test('the toasts the server queued are all shown, in order', async () => {
    const s = await stack({
        session: [
            { id: 'a', content: 'Saved', type: 'success', duration: 0 },
            { id: 'b', content: 'Mail sent', type: 'info', duration: 0 },
        ],
    });
    assert.deepEqual(s.texts(), ['Mail sent', 'Saved'], 'newest first, as when added one by one');
    assert.deepEqual(s.cards().map((card) => card.dataset.type), ['info', 'success']);

    // The server's ids are its own: the stack numbers the cards, and closing one still works.
    (s.card('Saved').querySelector('.nk-toast-close') as HTMLElement).click();
    await wait(400);
    assert.deepEqual(s.texts(), ['Mail sent']);
});

test('collapsed, cards peek behind the front one; only the front one takes the pointer', async () => {
    const s = await stack({ fromBottom: true });

    for (const content of ['a', 'b', 'c', 'd']) await notify({ content, duration: 0 });
    const [front, second, third, fourth] = s.cards();

    assert.deepEqual([front, second, third, fourth].map((c) => c.dataset.y), ['0', '-14', '-28', '-28']);
    assert.deepEqual([front, second, third, fourth].map((c) => c.dataset.scale), ['1', '0.95', '0.9', '0.92']);
    assert.deepEqual([front, second, third, fourth].map((c) => c.style.zIndex), ['3', '2', '1', '0']);
    assert.equal(front.style.pointerEvents, 'auto');
    assert.ok(!front.hasAttribute('inert'));
    assert.ok(second.hasAttribute('inert'));
    assert.equal(s.pile.style.height, `${CARD_HEIGHT + 28}px`);
});

test('from the top, the peek goes down', async () => {
    const s = await stack({ fromBottom: false });

    for (const content of ['a', 'b']) await notify({ content, duration: 0 });

    assert.deepEqual(s.cards().map((c) => c.dataset.y), ['0', '14']);
});

test('hovering expands the stack into a list, leaving collapses it', async () => {
    const s = await stack({ fromBottom: true });

    for (const content of ['a', 'b', 'c']) await notify({ content, duration: 0 });
    s.pile.dispatchEvent(new Event('mouseenter'));
    await settle();

    assert.deepEqual(s.cards().map((c) => c.dataset.y), ['0', `-${CARD_HEIGHT + 10}`, `-${2 * (CARD_HEIGHT + 10)}`]);
    assert.deepEqual(s.cards().map((c) => c.dataset.scale), ['1', '1', '1']);
    assert.ok(s.cards().every((c) => !c.hasAttribute('inert')));
    assert.equal(s.pile.style.height, `${3 * CARD_HEIGHT + 2 * 10}px`);
    assert.ok(s.root.classList.contains('is-held'));

    s.pile.dispatchEvent(new Event('mouseleave'));
    await settle();
    assert.deepEqual(s.cards().map((c) => c.dataset.y), ['0', '-14', '-28']);
    assert.ok(!s.root.classList.contains('is-held'));
});

test('a toast counts down and leaves; hovering holds the countdown', async () => {
    const s = await stack();

    await notify({ content: 'brief', duration: 120 });
    assert.deepEqual(s.texts(), ['brief']);

    s.pile.dispatchEvent(new Event('mouseenter'));
    await settle();
    await wait(300);
    assert.deepEqual(s.texts(), ['brief'], 'held while hovered');

    s.pile.dispatchEvent(new Event('mouseleave'));
    await settle();
    let bar = '';
    const watch = setInterval(() => {
        bar = (s.root.querySelector('.nk-toast-timer span') as HTMLElement | null)?.style.transform || bar;
    }, 1);
    await wait(600);
    clearInterval(watch);
    assert.deepEqual(s.texts(), [], 'gone once the time ran out');
    assert.equal(bar, 'scaleX(0)', 'the bar runs out before the toast leaves');
});

test('a toast without a duration stays, and hides its timer', async () => {
    const s = await stack();

    await notify({ content: 'sticky', duration: 0 });
    await wait(200);

    assert.deepEqual(s.texts(), ['sticky']);
    assert.equal((s.card('sticky').querySelector('.nk-toast-timer') as HTMLElement).style.display, 'none');
});

test('the close button dismisses its own toast', async () => {
    const s = await stack();

    for (const content of ['a', 'b']) await notify({ content, duration: 0 });
    (s.card('a').querySelector('.nk-toast-close') as HTMLElement).click();
    await wait(400);

    assert.deepEqual(s.texts(), ['b']);
});

test('closing the front toast brings the next one forward', async () => {
    const s = await stack({ fromBottom: true });

    for (const content of ['a', 'b']) await notify({ content, duration: 0 });
    assert.deepEqual(s.cards().map((c) => c.dataset.y), ['0', '-14']);

    (s.card('b').querySelector('.nk-toast-close') as HTMLElement).click();
    await wait(400);

    assert.deepEqual(s.texts(), ['a']);
    assert.equal(s.card('a').dataset.y, '0');
    assert.equal(s.card('a').dataset.scale, '1');
    assert.ok(!s.card('a').hasAttribute('inert'), 'the new front toast takes focus and clicks');
    assert.equal(s.pile.style.height, `${CARD_HEIGHT}px`);
    assert.deepEqual(errors, []);
});

test('Escape inside the stack dismisses the focused toast', async () => {
    const s = await stack();

    for (const content of ['a', 'b']) await notify({ content, duration: 0 });
    // Collapsed, only the front card can take focus: the others are inert.
    s.card('b').focus();
    await settle();
    s.card('b').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await wait(400);

    assert.deepEqual(s.texts(), ['a']);
});

test('Alt+T expands the stack and focuses the newest toast', async () => {
    const s = await stack();

    for (const content of ['a', 'b']) await notify({ content, duration: 0 });
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 't', altKey: true, bubbles: true }));
    await settle();

    assert.equal(document.activeElement, s.card('b'));
    assert.ok(data(s.root).expanded);
});

function swipe(card: HTMLElement, dx: number, ms: number) {
    const t = performance.now();
    card.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerId: 1, clientX: 100, timeStamp: t } as any));
    card.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 1, clientX: 100 + dx } as any));
    const up = new PointerEvent('pointerup', { bubbles: true, pointerId: 1, clientX: 100 + dx } as any);
    Object.defineProperty(up, 'timeStamp', { value: t + ms });
    card.dispatchEvent(up);
}

test('a long swipe right dismisses a toast, a short slow one snaps back', async () => {
    const s = await stack();

    await notify({ content: 'stay', duration: 0 });
    swipe(s.card('stay'), 30, 400);
    await wait(400);
    assert.deepEqual(s.texts(), ['stay'], '30px over 400ms is not enough');
    assert.equal(s.card('stay').style.getPropertyValue('--tx'), '0px');

    swipe(s.card('stay'), 90, 400);
    await wait(400);
    assert.deepEqual(s.texts(), [], '90px is past the threshold');
    assert.deepEqual(errors, []);
});

test('a fast flick dismisses even when short', async () => {
    const s = await stack();

    await notify({ content: 'flick', duration: 0 });
    swipe(s.card('flick'), 40, 50);
    await wait(400);

    assert.deepEqual(s.texts(), [], '40px in 50ms is fast enough');
});

test('a drag to the left follows the pointer less', async () => {
    const s = await stack();

    await notify({ content: 'left', duration: 0 });
    const card = s.card('left');
    card.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerId: 1, clientX: 100 } as any));
    card.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 1, clientX: 0 } as any));

    assert.equal(card.style.getPropertyValue('--tx'), `${-100 * 0.28}px`);
});
