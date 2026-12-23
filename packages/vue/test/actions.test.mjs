import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Vue, cleanup, errors, h, kit, render, settle, teardown, until, wait } from './support/dom.mjs';
import { holdFrames, likeABrowser, play, stubMedia, stubMotion, stubWire } from '../../shared/test/live.mjs';
import { actionStates, bladeTransitions, checkActionState, documentListeners, stateTimes, transitionAt } from '../../shared/test/actions.mjs';
import { actionCases } from './support/actions.mjs';

/**
 * The action buttons against the Blade views as Alpine runs them (tests/fixtures/action-states.json,
 * from tests/js/parity/action-states.test.ts): each state drawn from its case, its Livewire
 * methods given as callbacks that answer as $wire did (none: a page with no $wire), motion
 * reduced or not, played, then checked (shared/test/actions.mjs).
 */

const media = stubMedia(window);
likeABrowser(window);
const motion = stubMotion(window);
const wire = stubWire(window);
const CASES = actionCases(kit, h);
const states = actionStates(CASES);
const events = [];
document.addEventListener('action-error', (event) => events.push(`action-error: ${JSON.stringify(event.detail)}`));

afterEach(async () => {
    document.activeElement?.blur?.();
    await cleanup();
    media.reset();
});
after(teardown);

for (const state of states) {
    test(`action: ${state.name}`, async () => {
        media.reset({ reduced: !!state.reduced });
        motion.reset();
        wire.reset(state.wire ?? {});
        events.length = 0;
        const on = (name) => (state.wire === undefined ? undefined : () => wire.call(name));
        const { host } = await render(CASES[state.case](on));
        // The page laid out and its boxes measured once, before anyone presses.
        await wait(40);
        const mine = host.firstElementChild;
        await play(mine, state.steps, { wait });
        await wait(10);
        checkActionState(state, states, mine, host, { record: motion.record(), calls: [...wire.calls], events: [...events] });
    });
}

const phases = (host) => [...host.querySelectorAll('.nk-action-phase')].map((el) => el.className.replace('nk-action-phase', '').trim());

test('the icons come and go with the transitions of the view', async () => {
    const [arrow, spinner, check] = bladeTransitions(document, 'action button: default', '.nk-action-phase');
    const frames = holdFrames(window);
    const at = (a, b, c) => [a ? transitionAt(arrow, a) : '', b ? transitionAt(spinner, b) : '', c ? transitionAt(check, c) : ''];
    // A frame played, and what Vue draws of it, before any timer runs.
    const frame = async () => {
        frames.run();
        await settle();
    };
    try {
        let answer;
        const { host } = await render(() => h(kit.ActionButton, { onAction: () => new Promise((resolve, reject) => (answer = { resolve, reject })) }));
        await frame();
        assert.deepEqual(phases(host), at(), 'at rest');
        host.querySelector('button').click();
        await settle();
        assert.deepEqual(phases(host), at('leave-from', 'enter-from'), 'pressed');
        await frame();
        assert.deepEqual(phases(host), at('leave-to', 'enter-to'), 'a frame later');
        await wait(10);
        assert.deepEqual(phases(host), at(), 'over');
        answer.resolve();
        await settle();
        assert.deepEqual(phases(host), at(null, 'leave-from', 'enter-from'), 'done');
        await frame();
        assert.deepEqual(phases(host), at(null, 'leave-to', 'enter-to'), 'done, a frame later');
        await wait(10);
        await cleanup();

        const again = await render(() => h(kit.ActionButton, { onAction: () => new Promise((resolve, reject) => (answer = { resolve, reject })), onActionError: () => {} }));
        await frame();
        again.host.querySelector('button').click();
        await settle();
        await frame();
        await wait(10);
        answer.reject(new Error('Nope'));
        await settle();
        assert.deepEqual(phases(again.host), at('enter-from', 'leave-from'), 'failed');
        await frame();
        assert.deepEqual(phases(again.host), at('enter-to', 'leave-to'), 'failed, a frame later');
    } finally {
        frames.restore();
    }
});

test("the app's own click comes first, and stops the action if it prevents the default", async () => {
    const seen = [];
    const { host } = await render(() => h(kit.ActionButton, { onClick: (event) => { seen.push('click'); event.preventDefault(); }, onAction: () => seen.push('action') }));
    host.querySelector('button').click();
    await wait(10);
    assert.deepEqual(seen, ['click']);
    assert.equal(host.querySelector('button').dataset.state, 'idle');
    await cleanup();
    seen.length = 0;
    const again = await render(() => h(kit.ActionButton, { onClick: [() => seen.push('click'), () => seen.push('click again')], onAction: () => seen.push('action') }));
    again.host.querySelector('button').click();
    await settle();
    assert.deepEqual(seen, ['click', 'click again', 'action']);
});

test('a menu that comes after the split button: anchored, opened from the keyboard, the focus given back', async () => {
    const actions = Vue.ref([]);
    const { host } = await render(() => h(kit.SplitButton, { label: 'Merge', actions: actions.value }));
    assert.equal(host.querySelector('.nk-split-trigger'), null);
    actions.value = ['Squash', 'Rebase'];
    await wait(40);
    const trigger = host.querySelector('.nk-split-trigger');
    const menu = document.body.querySelector(':scope > .nk-split-menu');
    assert.ok(menu.style.left && menu.style.top, 'placed by the anchor');
    trigger.focus();
    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    // The first item takes the focus in the menu's $nextTick, held by its motion until the
    // panel's second classes (two frames): wait for it, not for a fixed time.
    await until(() => document.activeElement?.textContent === 'Squash', 500);
    assert.equal(trigger.getAttribute('aria-expanded'), 'true');
    assert.equal(document.activeElement?.textContent, 'Squash');
    document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await until(() => document.activeElement === trigger, 500);
    assert.equal(trigger.getAttribute('aria-expanded'), 'false');
    assert.equal(document.activeElement, trigger);
});

test('Escape on a shut split button goes on to the page; on an open one, it shuts the menu only', async () => {
    const seen = [];
    const listen = (event) => seen.push(event.key);
    document.addEventListener('keydown', listen);
    try {
        const { host } = await render(() => h(kit.SplitButton, { label: 'Merge', actions: ['Squash'] }));
        const main = host.querySelector('.nk-split-main');
        main.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        assert.deepEqual(seen, ['Escape'], 'shut: the page hears it');
        host.querySelector('.nk-split-trigger').click();
        await settle();
        main.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        await settle();
        assert.deepEqual(seen, ['Escape'], 'open: the split button keeps it');
        assert.equal(host.querySelector('.nk-split-trigger').getAttribute('aria-expanded'), 'false');
    } finally {
        document.removeEventListener('keydown', listen);
    }
});

test("the split button's icons come and go with the transitions of the view", async () => {
    const [main, squash] = bladeTransitions(document, 'split button: actions', '.nk-split-icon-phase');
    const frames = holdFrames(window);
    const icons = (host) => [...host.querySelectorAll('.nk-split-icon-phase')].map((el) => el.className.replace('nk-split-icon-phase', '').trim());
    const frame = async () => {
        frames.run();
        await settle();
    };
    try {
        const { host } = await render(CASES['split button: actions'](() => undefined));
        await frame();
        assert.deepEqual(icons(host), ['', '']);
        host.querySelector('.nk-split-trigger').click();
        await settle();
        await frame();
        await wait(10);
        document.body.querySelector(':scope > .nk-split-menu [role=menuitem]').click();
        await settle();
        assert.deepEqual(icons(host), [transitionAt(main, 'leave-from'), transitionAt(squash, 'enter-from')], 'chosen');
        await frame();
        assert.deepEqual(icons(host), [transitionAt(main, 'leave-to'), transitionAt(squash, 'enter-to')], 'a frame later');
        await wait(10);
        assert.deepEqual(icons(host), ['', '']);
    } finally {
        frames.restore();
    }
});

test("the confirm morph's Escape: the app's own handler first, and one that prevents the default keeps it", async () => {
    motion.reset();
    const seen = [];
    let keep = false;
    const onKeydown = (event) => {
        seen.push(event.key);
        if (keep) event.preventDefault();
    };
    const { host } = await render(() => h(kit.ConfirmMorph, { onKeydown }));
    const root = host.firstElementChild;
    const escape = () => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    root.querySelector('.nk-confirm-trigger').click();
    await wait(40);
    assert.equal(document.activeElement?.textContent, 'Cancel', 'the question has the focus');
    escape();
    await wait(40);
    assert.deepEqual(seen, ['Escape']);
    assert.equal(root.dataset.state, 'idle', 'Escape steps back');
    keep = true;
    root.querySelector('.nk-confirm-trigger').click();
    await wait(40);
    escape();
    await wait(40);
    assert.deepEqual(seen, ['Escape', 'Escape']);
    assert.equal(root.dataset.state, 'confirming', 'the app kept it');
});

test('a confirm morph taken away while it asks, or while its call runs, leaves nothing running', async () => {
    motion.reset();
    const listeners = documentListeners(document, ['pointerdown', 'visibilitychange']);
    try {
        const { host } = await render(() => h(kit.ConfirmMorph));
        host.querySelector('.nk-confirm-trigger').click();
        await wait(40);
        assert.deepEqual(listeners.left(), { pointerdown: 1, visibilitychange: 1 }, 'asking: a press outside and the tab watched');
        await cleanup();
        assert.deepEqual(listeners.left(), { pointerdown: 0, visibilitychange: 0 });
        assert.ok(motion.record().length > 0);
        // The faces' slides end on their own, on what is no longer on the page, as the view's do.
        const kept = motion.record().filter((m) => !m.on.startsWith('div.nk-confirm-face'));
        assert.ok(kept.some((m) => m.on === 'span.nk-confirm-drain-fill'), 'a clock ran');
        assert.deepEqual(kept.filter((m) => m.state === 'running' || m.state === 'paused').map((m) => m.on), [], 'its clock and its width stopped');

        let answer;
        const again = await render(() => h(kit.ConfirmMorph, { onConfirm: () => new Promise((resolve) => (answer = resolve)) }));
        again.host.querySelector('.nk-confirm-trigger').click();
        await wait(40);
        again.host.querySelector('[data-face=confirming] .nk-confirm-primary').click();
        await wait(40);
        assert.equal(again.host.firstElementChild.dataset.state, 'pending');
        const before = motion.record().length;
        await cleanup();
        answer();
        await wait(60);
        assert.equal(motion.record().length, before, 'the answer, once it is gone, moves nothing');
        assert.deepEqual(listeners.left(), { pointerdown: 0, visibilitychange: 0 });
    } finally {
        listeners.restore();
    }
});

test("the confirm morph's icon slot stands in for the prop", async () => {
    const { host } = await render(() => h(kit.ConfirmMorph, { label: 'Archive' }, { icon: () => h('svg', { class: 'mine', viewBox: '0 0 24 24' }) }));
    const icon = host.querySelector('.nk-confirm-icon');
    assert.ok(icon, 'the icon is drawn');
    assert.equal(icon.getAttribute('aria-hidden'), 'true');
    assert.equal(icon.firstElementChild.outerHTML, '<svg class="mine" viewBox="0 0 24 24" data-slot="icon"></svg>');
});

test("the split button's failure reaches onActionError, and a new label is drawn at rest", async () => {
    const seen = [];
    const label = Vue.ref('Merge');
    const { host } = await render(() => h(kit.SplitButton, { label: label.value, delay: 5, actions: ['Squash'], onAction: () => Promise.reject(new Error('nope')), onActionError: (error) => seen.push(error.message) }));
    host.querySelector('.nk-split-main').click();
    await wait(60);
    assert.deepEqual(seen, ['nope']);
    assert.equal(host.firstElementChild.dataset.state, 'idle');
    label.value = 'Ship';
    await wait(40);
    assert.equal(host.querySelector('.nk-action-glyphs').textContent, 'Ship');
    assert.equal(host.querySelector('.nk-split-main > .sr-only').textContent, 'Ship');
});

test('Escape while the confirm morph asks stays with it; at rest it goes on to the page', async () => {
    motion.reset();
    const heard = [];
    const listen = (event) => heard.push(event.key);
    document.addEventListener('keydown', listen);
    try {
        const { host } = await render(() => h(kit.ConfirmMorph));
        const root = host.firstElementChild;
        const escape = () => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        root.querySelector('.nk-confirm-trigger').focus();
        escape();
        assert.deepEqual(heard, ['Escape'], 'at rest: the page hears it');
        root.querySelector('.nk-confirm-trigger').click();
        await wait(40);
        escape();
        await wait(40);
        assert.deepEqual(heard, ['Escape'], 'asking: the confirm morph keeps it');
        assert.equal(root.dataset.state, 'idle');
    } finally {
        document.removeEventListener('keydown', listen);
    }
});

test('a confirm morph whose question runs out leaves the focus where the page put it', async () => {
    motion.reset();
    const { host } = await render(() => h('div', null, [h('input', { id: 'outside' }), h(kit.ConfirmMorph)]));
    const root = host.querySelector('.nk-confirm');
    root.querySelector('.nk-confirm-trigger').click();
    await wait(40);
    assert.equal(document.activeElement.textContent, 'Cancel');
    host.querySelector('#outside').focus();
    motion.finish('clock');
    await wait(40);
    assert.equal(root.dataset.state, 'idle', 'the question ran out');
    assert.equal(document.activeElement.id, 'outside', 'the focus stays outside');
});

test("the action button and the split button with no action: the views' delay, then their success held", async () => {
    for (const [component, props, target] of [[kit.ActionButton, {}, 'button'], [kit.SplitButton, { actions: ['Squash'] }, '.nk-split-main']]) {
        const { host } = await render(() => h(component, props));
        const start = performance.now();
        host.querySelector(target).click();
        // 800 ms, then 2400 ms (a timer is never early; a millisecond for rounding).
        const [success, idle] = await stateTimes(host.firstElementChild, ['success', 'idle'], wait, start);
        assert.ok(success >= 799, `success after ${success} ms`);
        assert.ok(idle >= 3199, `back after ${idle} ms`);
        await cleanup();
    }
});

test('no errors or Vue warnings', () => {
    assert.deepEqual(errors, []);
});
