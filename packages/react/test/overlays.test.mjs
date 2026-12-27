import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';

import { act, click, cleanup, errors, h, key, kit, render, teardown, type, until, wait } from './support/dom.mjs';
import { buttonClasses, buttonDefaults } from '@neura-kit/tokens';
import fr from '@neura-kit/core/lang/fr';
import { stubRoom } from '../../shared/test/live.mjs';

const { Modal, ModalHeader, ModalBody, Dialog, DialogProvider, useDialog, useModal, NeuraKitProvider } = kit;

afterEach(async () => {
    await cleanup();
    document.body.style.overflow = '';
});

const modalRoot = () => document.querySelector('[data-slot="modal"]');
const backdrop = (root) => root.querySelector('.bg-surface-overlay');

async function modal({ open: initial = true, ...props } = {}, children = [h(ModalHeader, { key: 'h' }, 'Title'), h(ModalBody, { key: 'b' }, 'Body')]) {
    const calls = [];
    const element = (open) => h(Modal, { ...props, open, onClose: () => calls.push('close') }, ...children);
    const view = await render(element(initial));
    return { calls, rerender: (open) => view.rerender(element(open)) };
}

test('a modal renders into the body, with its panel as a dialog', async () => {
    await modal();
    const root = modalRoot();
    assert.ok(root.parentElement === document.body, 'in the body');
    assert.equal(root.style.zIndex, '100');
    const panel = root.querySelector('[role="dialog"]');
    assert.equal(panel.getAttribute('aria-modal'), 'true');
    assert.match(panel.className, /max-w-md/);
});

test('a closed modal renders nothing', async () => {
    await modal({ open: false });
    assert.ok(!modalRoot());
});

test('Escape, the backdrop and the close button ask to close; the panel does not', async () => {
    const { calls } = await modal();
    await key(window, 'Escape');
    await click(backdrop(modalRoot()));
    await click(modalRoot().querySelector('[role="dialog"]'));
    await click(modalRoot().querySelector('button[aria-label="Close"]'));
    assert.deepEqual(calls, ['close', 'close', 'close']);
});

test('persistent ignores every request; the switches turn one off each', async () => {
    let { calls } = await modal({ persistent: true });
    await key(window, 'Escape');
    await click(backdrop(modalRoot()));
    await click(modalRoot().querySelector('button[aria-label="Close"]'));
    assert.deepEqual(calls, []);
    await cleanup();

    ({ calls } = await modal({ closeOnEscape: false, closeOnBackdrop: false }));
    await key(window, 'Escape');
    await click(backdrop(modalRoot()));
    assert.deepEqual(calls, []);
});

test('opening and closing run the x-transition classes, then the modal leaves', async () => {
    const { rerender } = await modal({ open: false });
    // Nothing lasts on this page, and the focus that goes in may draw two steps at once: each class is written down.
    const seen = [];
    const watch = new window.MutationObserver((records) => {
        for (const { target } of records) if (target === modalRoot()) seen.push(target.className);
    });
    watch.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });
    const had = (pattern) => until(() => seen.some((classes) => pattern.test(classes)));
    await rerender(true);
    assert.match(modalRoot().className, /opacity-0 ease-enter duration-standard$/, 'enter, from (Alpine puts the start classes on first)');
    assert.match(modalRoot().querySelector('[role="dialog"]').className, /opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95 ease-enter duration-standard$/);
    assert.ok(await had(/ease-enter duration-standard opacity-100$/), 'enter, to');
    assert.ok(await until(() => modalRoot().className === 'fixed inset-0 overflow-y-auto'), 'shown');

    await rerender(false);
    assert.match(modalRoot().className, /opacity-100 ease-standard duration-fast$/, 'leave, from');
    assert.ok(await had(/ease-standard duration-fast opacity-0$/), 'leave, to');
    assert.ok(await until(() => !modalRoot()), 'gone');
    watch.disconnect();
});

test('useModal() holds the open state', async () => {
    let state;
    function App() {
        state = useModal();
        return h('div', null,
            h('button', { id: 'open', onClick: state.show }, 'Open'),
            h(Modal, state.props, h(ModalHeader, null, 'Hi')));
    }
    await render(h(App));
    assert.ok(!modalRoot());
    await click(document.getElementById('open'));
    assert.equal(state.open, true);
    assert.ok(modalRoot());
    await click(modalRoot().querySelector('button[aria-label="Close"]'));
    assert.equal(state.open, false);
    assert.ok(await until(() => !modalRoot()));
});

test('a dialog shows its title and description, and Escape closes it', async () => {
    const calls = [];
    await render(h(Dialog, { open: true, title: 'Delete?', description: 'Sure?', onClose: () => calls.push('close') }));
    const root = document.querySelector('[data-slot="dialog"]');
    assert.equal(root.querySelector('h3').textContent, 'Delete?');
    assert.equal(root.querySelector('p').textContent, 'Sure?');
    await key(window, 'Escape');
    assert.deepEqual(calls, ['close']);
});

// The dialog manager.

let dialogs;
function Probe() {
    dialogs = useDialog();
    return null;
}

async function manager() {
    await render(h(NeuraKitProvider, { locale: 'fr', messages: fr }, h(DialogProvider, null, h(Probe))));
}

const shown = () => [...document.querySelectorAll('[data-slot="dialog"]')];
const buttons = (dialog) => [...dialog.querySelectorAll('button')];

/** Opens a dialog; the answer comes wrapped, or awaiting this would wait for it. */
async function open(method, options) {
    let answer;
    await act(async () => {
        answer = dialogs[method](options);
    });
    await wait(40);
    return { answer };
}

test('confirm() resolves true on confirm and false on cancel, in the provider locale', async () => {
    await manager();
    let { answer } = await open('confirm', { title: 'Delete?', message: 'Gone for good.', type: 'danger' });
    let [dialog] = shown();
    assert.equal(dialog.querySelector('h3').textContent, 'Delete?');
    assert.equal(dialog.querySelector('p').textContent, 'Gone for good.');
    assert.match(dialog.querySelector('.size-10').className, /bg-red-100/);
    const [cancel, confirm] = buttons(dialog);
    assert.equal(cancel.textContent, 'Annuler');
    assert.equal(confirm.textContent, 'Confirmer');
    // A danger dialog confirms with the danger button, as the Blade manager does.
    assert.equal(confirm.className, buttonClasses({ variant: 'danger', size: 'sm' }, buttonDefaults()).class);
    assert.equal(cancel.className, buttonClasses({ variant: 'soft', size: 'sm' }, buttonDefaults()).class);
    assert.equal(document.body.style.overflow, 'hidden');
    await click(confirm);
    assert.equal(await answer, true);
    assert.ok(await until(() => shown().length === 0));
    assert.equal(document.body.style.overflow, '');

    ({ answer } = await open('confirm', { title: 'Again?' }));
    [dialog] = shown();
    await click(buttons(dialog)[0]);
    assert.equal(await answer, false);
});

test('Escape and the backdrop cancel; Escape takes only the dialog in front', async () => {
    await manager();
    const { answer: first } = await open('confirm', { title: 'First' });
    const { answer: second } = await open('confirm', { title: 'Second' });
    assert.equal(shown().length, 2);
    await key(window, 'Escape');
    assert.equal(await second, false);
    assert.ok(await until(() => shown().length === 1));
    assert.deepEqual(shown().map((dialog) => dialog.querySelector('h3').textContent), ['First']);
    await click(shown()[0].querySelector('.bg-surface-overlay'));
    assert.equal(await first, false);
});

test('alert() has one button; prompt() gives the typed text or null', async () => {
    await manager();
    const { answer: alerted } = await open('alert', { title: 'Saved', type: 'success' });
    assert.equal(buttons(shown()[0]).length, 1);
    await click(buttons(shown()[0])[0]);
    assert.equal(await alerted, undefined);
    assert.ok(await until(() => shown().length === 0));

    let { answer: asked } = await open('prompt', { title: 'Name?', inputPlaceholder: 'Your name', inputValue: 'A' });
    let field = shown()[0].querySelector('input');
    assert.equal(field.value, 'A');
    assert.equal(field.placeholder, 'Your name');
    await type(field, 'Ada');
    await key(field, 'Enter');
    assert.equal(await asked, 'Ada');
    assert.ok(await until(() => shown().length === 0));

    ({ answer: asked } = await open('prompt', { title: 'Name?' }));
    await click(buttons(shown()[0])[0]);
    assert.equal(await asked, null);
});

test('an async onConfirm keeps the dialog busy until it settles', async () => {
    await manager();
    let finish;
    const seen = [];
    const { answer } = await open('confirm', {
        title: 'Save?',
        onConfirm: (value) => {
            seen.push(value);
            return new Promise((resolve) => {
                finish = resolve;
            });
        },
    });
    const [cancel, confirm] = buttons(shown()[0]);
    await click(confirm);
    assert.deepEqual(seen, [true]);
    assert.equal(confirm.disabled, true);
    assert.equal(cancel.disabled, true);
    assert.ok(confirm.querySelector('.absolute.inset-0.flex .animate-spin'), 'spinner');
    assert.match(confirm.querySelector('span.opacity-0').textContent, /Confirmer/);
    await key(window, 'Escape');
    assert.equal(shown().length, 1, 'Escape waits too');
    await act(async () => finish());
    assert.equal(await answer, true);
});

test('a failing onConfirm is logged and the dialog closes unconfirmed', async () => {
    await manager();
    const { answer } = await open('confirm', { title: 'Boom', onConfirm: () => Promise.reject(new Error('nope')) });
    await click(buttons(shown()[0])[1]);
    assert.equal(await answer, false);
    const logged = errors.splice(0).join('\n');
    assert.match(logged, /Error executing dialog onConfirm callback/);
});

test('useDialog() outside a provider says what is missing', async () => {
    function Lost() {
        useDialog();
        return null;
    }
    const original = console.error;
    console.error = () => {};
    await assert.rejects(render(h(Lost), { strict: false }), /needs a <DialogProvider>/);
    console.error = original;
    await cleanup();
    // React 18 also reports the render error as a window error event: expected here.
    const unexpected = errors.splice(0).filter((error) => !/needs a <DialogProvider>/.test(String(error?.message ?? error)));
    assert.deepEqual(unexpected.map(String), []);
});

/* Tooltips and trails: what the frozen live states (live.test.mjs) do not go through. */
const { Tooltip, Breadcrumbs, BreadcrumbsItem } = kit;
stubRoom(window);
const tipOf = (host) => host.querySelector('[role=tooltip]');
const visible = (el) => !!el && el.style.display !== 'none';
const pointer = (type, el, bubbles) => {
    const event = new window.PointerEvent(type, { bubbles, cancelable: true, pointerType: 'mouse' });
    if (event.pointerType !== 'mouse') Object.defineProperty(event, 'pointerType', { value: 'mouse' });
    el.dispatchEvent(event);
};
const hover = (el) => act(async () => (pointer('pointerover', el, true), pointer('pointerenter', el, false)));
const unhover = (el) => act(async () => (pointer('pointerout', el, true), pointer('pointerleave', el, false)));
const labels = (nodes) => [...nodes].filter(visible).map((node) => node.textContent.trim());

test('a tooltip shows at once on a visible focus, and hides on blur', async () => {
    const { host } = await render(h(Tooltip, { content: 'Run' }, h('button', { type: 'button' }, 'Go')));
    const button = host.querySelector('button');
    await act(async () => button.focus());
    assert.ok(visible(tipOf(host)), 'shown without the delay');
    await act(async () => button.blur());
    assert.ok(await until(() => !visible(tipOf(host))), 'hidden on blur');
});

test('an overflow tooltip shows only once its text is cut', async () => {
    const { host } = await render(h(Tooltip, { content: 'A long name', overflow: true, delay: 0 }, h('span', { className: 'truncate' }, 'A long name')));
    const trigger = host.querySelector('[data-slot=tooltip]');
    await hover(trigger);
    await wait(50);
    assert.ok(!visible(tipOf(host)), 'the text fits: no tooltip');
    await unhover(trigger);
    const text = trigger.querySelector('.truncate');
    Object.defineProperty(text, 'clientWidth', { configurable: true, value: 50 });
    Object.defineProperty(text, 'scrollWidth', { configurable: true, value: 120 });
    await hover(trigger);
    assert.ok(await until(() => visible(tipOf(host))), 'cut: the tooltip shows');
});

test('a tooltip taken off the page open lets the skip window shut', async () => {
    const view = await render(h(Tooltip, { content: 'Run', delay: 0 }, h('button', { type: 'button' }, 'Go')));
    await hover(view.host.querySelector('[data-slot=tooltip]'));
    assert.ok(await until(() => visible(tipOf(view.host))));
    assert.equal(window.NeuraKitTooltipWarm.warm, true);
    await view.rerender(h('p', null, 'gone'));
    await wait(350);
    assert.equal(window.NeuraKitTooltipWarm.count, 0);
    assert.equal(window.NeuraKitTooltipWarm.warm, false, 'the window shut');
});

test('a switch menu focuses its search, filters without case, and Escape gives the focus back', async () => {
    const names = ['Acme', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Theta'];
    const { host } = await render(h(Breadcrumbs, { responsive: false }, h(BreadcrumbsItem, { href: '/', options: names, searchable: true }, 'Acme'), h(BreadcrumbsItem, null, 'Page')));
    const toggle = host.querySelector('.nk-bc-switch');
    await click(toggle);
    const input = host.querySelector('.nk-bc-search input');
    assert.ok(await until(() => document.activeElement === input), 'the search has the focus');
    await type(input, 'TA');
    assert.deepEqual(labels(host.querySelectorAll('.nk-bc-item:not(.nk-bc-more) .nk-bc-option')), ['Beta', 'Delta', 'Zeta', 'Theta']);
    await key(input, 'Escape');
    assert.equal(toggle.getAttribute('aria-expanded'), 'false');
    assert.ok(document.activeElement === toggle, 'the focus back on the switch');
});

test('the "…" menu lists the folded levels; Escape closes it and gives the focus back', async () => {
    const items = ['A', 'B', 'C', 'D', 'E', 'F'].map((label, i) => h(BreadcrumbsItem, { key: label, href: `/${i}` }, label));
    const { host } = await render(h(Breadcrumbs, { maxItems: 3, responsive: false }, ...items));
    const folded = [...host.querySelectorAll('li[data-bc-item]')].filter((li) => li.hidden).map((li) => li.dataset.bcLabel);
    assert.ok(folded.length > 1, 'some levels folded');
    const dots = host.querySelector('.nk-bc-ellipsis');
    await click(dots);
    const menu = host.querySelector('.nk-bc-more .nk-bc-menu');
    assert.ok(await until(() => visible(menu)));
    assert.deepEqual(labels(menu.querySelectorAll('.nk-bc-option')), folded);
    await key(menu, 'Escape');
    assert.equal(dots.getAttribute('aria-expanded'), 'false');
    assert.ok(document.activeElement === dots, 'the focus back on "…"');
});

test('a responsive trail lays itself out again when its items change', async () => {
    const trail = (names) => h(Breadcrumbs, null, ...names.map((label, i) => h(BreadcrumbsItem, { key: label, href: `/${i}` }, label)));
    window.NEURA_KIT_ROOM = 450;
    try {
        const view = await render(trail(['A', 'B']));
        const nav = () => view.host.querySelector('nav');
        assert.ok(await until(() => nav().dataset.mode === 'full'));
        await view.rerender(trail(['A', 'B', 'C', 'D', 'E', 'F', 'G']));
        assert.ok(await until(() => nav().dataset.mode === 'folded'), 'folded to fit');
        assert.ok(!nav().querySelector('[data-bc-more]').hidden, 'with its "…"');
    } finally {
        window.NEURA_KIT_ROOM = undefined;
    }
});

test('a tooltip moved to a side with no room says the side it lands on', async () => {
    const element = (position) => h(Tooltip, { content: 'Run', delay: 0, position }, h('button', { type: 'button' }, 'Go'));
    const view = await render(element('top'));
    const trigger = view.host.querySelector('[data-slot=tooltip]');
    const tip = tipOf(view.host);
    // Whatever it is asked, the anchor finds room only above.
    trigger.getBoundingClientRect = () => ({ top: 100, bottom: 132, left: 0, right: 60, width: 60, height: 32, x: 0, y: 100 });
    tip.getBoundingClientRect = () => ({ top: 64, bottom: 92, left: 0, right: 80, width: 80, height: 28, x: 0, y: 64 });
    await hover(trigger);
    assert.ok(await until(() => visible(tip)));
    await view.rerender(element('bottom'));
    await wait(100);
    assert.equal(tip.dataset.side, 'top');
});

test('a tooltip takes its delay from the provider config', async () => {
    const tip = (delay) => h(NeuraKitProvider, { config: { components: { tooltip: { delay } } } }, h(Tooltip, { content: 'Run' }, h('button', { type: 'button' }, 'Go')));
    const quick = await render(tip(0));
    await hover(quick.host.querySelector('[data-slot=tooltip]'));
    await wait(40);
    assert.ok(visible(tipOf(quick.host)), 'no delay: shown at once');
    await cleanup();
    await wait(350);
    const slow = await render(tip(1500));
    await hover(slow.host.querySelector('[data-slot=tooltip]'));
    await wait(400);
    assert.ok(!visible(tipOf(slow.host)), 'a long delay: still waiting');
});

/* Hover cards, popovers and popups: what the frozen live states do not go through. */
const { HoverCard, Popover, PopoverTrigger, PopoverOverlay, Popup } = kit;
const cardOf = () => document.querySelector('[data-slot=hover-card-content]');
// Open: drawn and not leaving (a panel that started to close is still drawn for its transition).
const settled = (el) => visible(el) && !el.classList.contains('nk-menu-leaving');
const mouse = (type, el, bubbles) => el.dispatchEvent(new window.MouseEvent(type, { bubbles, cancelable: true, relatedTarget: null }));
const enter = (el) => act(async () => (mouse('mouseover', el, true), mouse('mouseenter', el, false)));
const card = (props = {}) =>
    h(HoverCard, { trigger: h('a', { href: '/ada' }, 'Ada'), ...props }, h('button', { type: 'button', key: 'a' }, 'Follow'), h('button', { type: 'button', key: 'b' }, 'Mail'));

test('a hover card keeps the spaces Blade writes around its trigger, so a sentence reads "Ada ."', async () => {
    const { host } = await render(h('p', null, 'Written by ', card(), '.'));
    const root = host.querySelector('[data-slot=hover-card]');
    // Comments aside: Vue's teleport leaves its anchors there.
    const nodes = [...root.childNodes].filter((node) => node.nodeType !== 8);
    const ends = [nodes[0], nodes.at(-1)].map((node) => [node.nodeType, node.textContent]);
    assert.deepEqual(ends, [[3, ' '], [3, ' ']]);
    assert.equal(host.querySelector('p').textContent, 'Written by  Ada .');
});

test('a hover card opens on a visible focus after its delay, stays open while the focus is inside, and closes when it leaves', async () => {
    const outside = Object.assign(document.createElement('button'), { textContent: 'Elsewhere' });
    document.body.append(outside);
    try {
        const { host } = await render(card({ delay: 50 }));
        const link = host.querySelector('a');
        await act(async () => link.focus());
        await wait(20);
        assert.ok(!visible(cardOf()), 'waits its delay');
        assert.ok(await until(() => visible(cardOf())), 'then opens');
        const follow = cardOf().querySelector('button');
        await act(async () => follow.focus());
        await wait(200);
        assert.ok(settled(cardOf()), 'the focus in the card keeps it open');
        await act(async () => outside.focus());
        assert.ok(await until(() => !visible(cardOf())), 'the focus gone: closed');
    } finally {
        outside.remove();
    }
});

test('Escape on a hover card closes it and gives the focus back to the trigger link', async () => {
    const { host } = await render(card({ delay: 0 }));
    await hover(host.querySelector('[data-slot=hover-card]'));
    assert.ok(await until(() => visible(cardOf())));
    const follow = cardOf().querySelector('button');
    await act(async () => follow.focus());
    await key(follow, 'Escape');
    assert.ok(await until(() => !visible(cardOf())), 'closed');
    assert.ok(document.activeElement === host.querySelector('a'), 'the focus back on the link');
    await wait(60);
    assert.ok(!visible(cardOf()), 'and that focus does not open it again');
});

test('a hover card left with the focus inside it stays open', async () => {
    const { host } = await render(card({ delay: 0, closeDelay: 0 }));
    const trigger = host.querySelector('[data-slot=hover-card]');
    await hover(trigger);
    assert.ok(await until(() => visible(cardOf())));
    await act(async () => cardOf().querySelector('button').focus());
    await unhover(trigger);
    await wait(60);
    assert.ok(settled(cardOf()), 'kept open');
});

test('a hover card takes its delay from the provider config, and moves when its position changes', async () => {
    const element = (position) => h(NeuraKitProvider, { config: { components: { 'hover-card': { delay: 0 } } } }, card({ position }));
    const view = await render(element('bottom-start'));
    await hover(view.host.querySelector('[data-slot=hover-card]'));
    // Shown the frame after it opens, as x-show draws a menu: well before the 300ms it waits by default.
    assert.ok(await until(() => visible(cardOf()), 100), 'no delay: open at once');
    assert.equal(cardOf().dataset.side, 'bottom');
    await view.rerender(element('right-end'));
    assert.ok(await until(() => cardOf().dataset.side === 'right' && cardOf().dataset.align === 'end'), 'on its new side');
});

test('a hover card taken off the page leaves nothing in the body and no timer running', async () => {
    const view = await render(card({ delay: 100 }));
    await hover(view.host.querySelector('[data-slot=hover-card]'));
    assert.ok(cardOf(), 'the card is in the body');
    await view.rerender(h('p', null, 'gone'));
    assert.ok(!cardOf(), 'the card went with it');
    await wait(150);
});

const popover = (props = {}, overlay = {}, body = h('button', { type: 'button' }, 'Inside')) =>
    h(Popover, props, h(PopoverTrigger, { key: 't' }, h('button', { type: 'button' }, 'Open')), h(PopoverOverlay, { key: 'o', ...overlay }, body));
const panelOf = (host) => host.querySelector('.nk-menu-motion');

test('a tooltip popover opens at once on focus, closes on blur, and opens instantly within the skip window', async () => {
    const { host } = await render(h('div', null, h('span', { key: 'a' }, popover({ variant: 'tooltip' })), h('span', { key: 'b' }, popover({ variant: 'tooltip', onHover: true }))));
    const [first, second] = host.querySelectorAll('.cursor-pointer');
    const [one, two] = host.querySelectorAll('.nk-menu-motion');
    await act(async () => first.querySelector('button').focus());
    assert.ok(await until(() => visible(one)), 'open on focus');
    assert.equal(first.getAttribute('aria-describedby'), one.id, 'the trigger is described by it');
    assert.equal(one.getAttribute('role'), 'tooltip');
    await act(async () => first.querySelector('button').blur());
    assert.ok(await until(() => !visible(one)), 'closed on blur');
    await enter(second);
    assert.ok(await until(() => visible(two)), 'the next one opens');
    assert.ok(two.hasAttribute('data-instant'), 'at once, within the skip window');
});

test('a tooltip popover taken off the page open lets the skip window shut', async () => {
    const view = await render(popover({ variant: 'tooltip' }));
    await act(async () => view.host.querySelector('.cursor-pointer button').focus());
    assert.ok(await until(() => visible(panelOf(view.host))));
    assert.equal(window.NeuraKitTooltipWarm.warm, true);
    await view.rerender(h('p', null, 'gone'));
    await wait(350);
    assert.equal(window.NeuraKitTooltipWarm.warm, false, 'the window shut');
});

test('an on-hover popover waits 75ms to open and 150ms to close', async () => {
    const { host } = await render(popover({ onHover: true }));
    const trigger = host.querySelector('.cursor-pointer');
    await enter(trigger);
    await wait(30);
    assert.ok(!visible(panelOf(host)), 'not yet');
    assert.ok(await until(() => visible(panelOf(host))), 'then open');
    await act(async () => (mouse('mouseout', trigger, true), mouse('mouseleave', trigger, false)));
    await wait(60);
    assert.ok(settled(panelOf(host)), 'still open while the pointer crosses to the panel');
    assert.ok(await until(() => !visible(panelOf(host))), 'then closed');
});

test('an overlay with matchWidth is at least as wide as its trigger', async () => {
    const { host } = await render(popover({}, { matchWidth: true }));
    const trigger = host.querySelector('.cursor-pointer');
    Object.defineProperty(trigger, 'offsetWidth', { configurable: true, value: 240 });
    await click(trigger);
    assert.ok(await until(() => panelOf(host).style.minWidth === '240px'));
});

test('an autofocus popup takes the focus while shown, keeps Tab inside, and gives it back', async () => {
    const outside = Object.assign(document.createElement('button'), { textContent: 'Before' });
    document.body.append(outside);
    try {
        outside.focus();
        const element = (open) => h(Popup, { open, autofocus: true }, h('button', { type: 'button', key: 'a' }, 'One'), h('button', { type: 'button', key: 'b' }, 'Two'));
        const view = await render(element(false));
        const [one, two] = view.host.querySelectorAll('button');
        await view.rerender(element(true));
        assert.ok(await until(() => document.activeElement === one), 'the first button has the focus');
        await key(one, 'Tab', { shiftKey: true });
        assert.ok(document.activeElement === two, 'Shift+Tab goes round to the last');
        await key(two, 'Tab');
        assert.ok(document.activeElement === one, 'Tab goes round to the first');
        await view.rerender(element(false));
        assert.ok(await until(() => document.activeElement === outside), 'the focus back where it was');
    } finally {
        outside.remove();
    }
});

test('PopoverTrigger outside a Popover says what is missing', async () => {
    const quiet = console.error;
    console.error = () => {};
    try {
        await assert.rejects(() => render(h(PopoverTrigger, null, 'Open')), /goes inside a <Popover>/);
    } finally {
        console.error = quiet;
    }
    await cleanup();
    // React 18 also reports the render error as a window error event: expected here.
    const unexpected = errors.splice(0).filter((error) => !/goes inside a <Popover>/.test(String(error?.message ?? error)));
    assert.deepEqual(unexpected.map(String), []);
});

test('no errors or React warnings', () => {
    assert.deepEqual(errors, []);
});

after(teardown);
