import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';

import { click, cleanup, errors, h, key, kit, quietly, render, settle, teardown, type, until, wait, Vue } from './support/dom.mjs';
import { buttonClasses, buttonDefaults } from '@neura-kit/tokens';
import fr from '@neura-kit/core/lang/fr';
import { stubRoom } from '../../shared/test/live.mjs';

const { Modal, ModalHeader, ModalBody, Dialog, DialogProvider, useDialog, useModal, NeuraKitProvider } = kit;
const { ref } = Vue;

afterEach(async () => {
    await cleanup();
    document.body.style.overflow = '';
});

const modalRoot = () => document.querySelector('[data-slot="modal"]');
const backdrop = (root) => root.querySelector('.bg-surface-overlay');

/** A modal whose `open` the test sets; it records what the modal emits. */
async function modal({ open: initial = true, ...props } = {}) {
    const calls = [];
    const open = ref(initial);
    await render(() =>
        h(Modal, { ...props, open: open.value, 'onUpdate:open': (value) => calls.push(`update:${value}`), onClose: () => calls.push('close') }, () => [
            h(ModalHeader, null, () => 'Title'),
            h(ModalBody, null, () => 'Body'),
        ]),
    );
    return {
        calls,
        set: async (value) => {
            open.value = value;
            await settle();
        },
    };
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

test('inline keeps it in place; a closed modal renders nothing', async () => {
    const { host } = await render(() => h(Modal, { open: true, inline: true }, () => 'In place'));
    assert.ok(modalRoot().parentElement === host, 'in place');
    await cleanup();
    await modal({ open: false });
    assert.ok(!modalRoot());
});

test('Escape, the backdrop and the close button ask to close; the panel does not', async () => {
    const { calls } = await modal();
    await key(window, 'Escape');
    await click(backdrop(modalRoot()));
    await click(modalRoot().querySelector('[role="dialog"]'));
    await click(modalRoot().querySelector('button[aria-label="Close"]'));
    assert.deepEqual(calls, ['update:false', 'close', 'update:false', 'close', 'update:false', 'close']);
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
    const { set } = await modal({ open: false });
    await set(true);
    assert.match(modalRoot().className, /opacity-0 ease-enter duration-standard$/, 'enter, from (Alpine puts the start classes on first)');
    assert.match(modalRoot().querySelector('[role="dialog"]').className, /opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95 ease-enter duration-standard$/);
    assert.ok(await until(() => /opacity-100$/.test(modalRoot().className)), 'enter, to');
    assert.ok(await until(() => modalRoot().className === 'fixed inset-0 overflow-y-auto'), 'shown');

    await set(false);
    assert.match(modalRoot().className, /opacity-100 ease-standard duration-fast$/, 'leave, from');
    assert.ok(await until(() => /ease-standard duration-fast opacity-0$/.test(modalRoot()?.className ?? '')), 'leave, to');
    assert.ok(await until(() => !modalRoot()), 'gone');
});

test('useModal() and v-model:open hold the open state', async () => {
    let state;
    const App = {
        setup() {
            state = useModal();
            return () =>
                h('div', null, [
                    h('button', { id: 'open', onClick: state.show }, 'Open'),
                    // What v-model:open="open" compiles to.
                    h(Modal, { open: state.open.value, 'onUpdate:open': (value) => (state.open.value = value) }, () => h(ModalHeader, null, () => 'Hi')),
                ]);
        },
    };
    await render(App);
    assert.ok(!modalRoot());
    await click(document.getElementById('open'));
    assert.equal(state.open.value, true);
    assert.ok(modalRoot());
    await click(modalRoot().querySelector('button[aria-label="Close"]'));
    assert.equal(state.open.value, false);
    assert.ok(await until(() => !modalRoot()));
    state.toggle();
    await settle();
    assert.ok(modalRoot());
});

test('a dialog shows its title and description, and Escape closes it', async () => {
    const calls = [];
    await render(() => h(Dialog, { open: true, title: 'Delete?', description: 'Sure?', onClose: () => calls.push('close') }));
    const root = document.querySelector('[data-slot="dialog"]');
    assert.equal(root.querySelector('h3').textContent, 'Delete?');
    assert.equal(root.querySelector('p').textContent, 'Sure?');
    await key(window, 'Escape');
    assert.deepEqual(calls, ['close']);
});

test('an empty title or description slot leaves the prop, or nothing', async () => {
    const { Comment } = Vue;
    await render(() => h(Dialog, { open: true, title: 'From the prop' }, { title: () => [h(Comment, 'v-if')], description: () => [h(Comment, 'v-if')] }));
    const root = document.querySelector('[data-slot="dialog"]');
    assert.equal(root.querySelector('h3').textContent, 'From the prop');
    assert.equal(root.querySelector('p') === null, true);
});

// The dialog manager.

let dialogs;
const Probe = {
    setup() {
        dialogs = useDialog();
        return () => null;
    },
};

async function manager() {
    await render(() => h(NeuraKitProvider, { locale: 'fr', messages: fr }, () => h(DialogProvider, null, () => h(Probe))));
}

const shown = () => [...document.querySelectorAll('[data-slot="dialog"]')];
const buttons = (dialog) => [...dialog.querySelectorAll('button')];

/** Opens a dialog; the answer comes wrapped, or awaiting this would wait for it. */
async function open(method, options) {
    const answer = dialogs[method](options);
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

test('a title can be a render function', async () => {
    await manager();
    const { answer } = await open('confirm', { title: () => h('em', null, 'Rich'), confirmText: 'Oui' });
    assert.equal(shown()[0].querySelector('h3 em').textContent, 'Rich');
    assert.equal(buttons(shown()[0])[1].textContent, 'Oui');
    await click(buttons(shown()[0])[1]);
    assert.equal(await answer, true);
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
    finish();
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
    const Lost = { setup: () => (useDialog(), () => null) };
    await quietly(() => assert.rejects(render(Lost), /needs a <DialogProvider>/));
    await cleanup();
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
const hover = (el) => (pointer('pointerover', el, true), pointer('pointerenter', el, false), settle());
const unhover = (el) => (pointer('pointerout', el, true), pointer('pointerleave', el, false), settle());
const labels = (nodes) => [...nodes].filter(visible).map((node) => node.textContent.trim());

test('a tooltip shows at once on a visible focus, and hides on blur', async () => {
    const { host } = await render(() => h(Tooltip, { content: 'Run' }, () => h('button', { type: 'button' }, 'Go')));
    const button = host.querySelector('button');
    button.focus();
    await settle();
    assert.ok(visible(tipOf(host)), 'shown without the delay');
    button.blur();
    await settle();
    assert.ok(await until(() => !visible(tipOf(host))), 'hidden on blur');
});

test('an overflow tooltip shows only once its text is cut', async () => {
    const { host } = await render(() => h(Tooltip, { content: 'A long name', overflow: true, delay: 0 }, () => h('span', { class: 'truncate' }, 'A long name')));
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
    const on = Vue.ref(true);
    const view = await render(() => (on.value ? h(Tooltip, { content: 'Run', delay: 0 }, () => h('button', { type: 'button' }, 'Go')) : h('p', null, 'gone')));
    await hover(view.host.querySelector('[data-slot=tooltip]'));
    assert.ok(await until(() => visible(tipOf(view.host))));
    assert.equal(window.NeuraKitTooltipWarm.warm, true);
    on.value = false;
    await settle();
    await wait(350);
    assert.equal(window.NeuraKitTooltipWarm.count, 0);
    assert.equal(window.NeuraKitTooltipWarm.warm, false, 'the window shut');
});

test('a switch menu focuses its search, filters without case, and Escape gives the focus back', async () => {
    const names = ['Acme', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Theta'];
    const { host } = await render(() => h(Breadcrumbs, { responsive: false }, () => [h(BreadcrumbsItem, { href: '/', options: names, searchable: true }, () => 'Acme'), h(BreadcrumbsItem, null, () => 'Page')]));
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
    const items = () => ['A', 'B', 'C', 'D', 'E', 'F'].map((label, i) => h(BreadcrumbsItem, { key: label, href: `/${i}` }, () => label));
    const { host } = await render(() => h(Breadcrumbs, { maxItems: 3, responsive: false }, items));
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
    const names = Vue.ref(['A', 'B']);
    const trail = () => h(Breadcrumbs, null, () => names.value.map((label, i) => h(BreadcrumbsItem, { key: label, href: `/${i}` }, () => label)));
    window.NEURA_KIT_ROOM = 450;
    try {
        const view = await render(trail);
        const nav = () => view.host.querySelector('nav');
        assert.ok(await until(() => nav().dataset.mode === 'full'));
        names.value = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
        await settle();
        assert.ok(await until(() => nav().dataset.mode === 'folded'), 'folded to fit');
        assert.ok(!nav().querySelector('[data-bc-more]').hidden, 'with its "…"');
    } finally {
        window.NEURA_KIT_ROOM = undefined;
    }
});

test('a tooltip moved to a side with no room says the side it lands on', async () => {
    const position = Vue.ref('top');
    const view = await render(() => h(Tooltip, { content: 'Run', delay: 0, position: position.value }, () => h('button', { type: 'button' }, 'Go')));
    const trigger = view.host.querySelector('[data-slot=tooltip]');
    const tip = tipOf(view.host);
    trigger.getBoundingClientRect = () => ({ top: 100, bottom: 132, left: 0, right: 60, width: 60, height: 32, x: 0, y: 100 });
    tip.getBoundingClientRect = () => ({ top: 64, bottom: 92, left: 0, right: 80, width: 80, height: 28, x: 0, y: 64 });
    await hover(trigger);
    assert.ok(await until(() => visible(tip)));
    position.value = 'bottom';
    await wait(100);
    assert.equal(tip.dataset.side, 'top');
});

test('a tooltip takes its delay from the provider config', async () => {
    const tip = (delay) => () => h(NeuraKitProvider, { config: { components: { tooltip: { delay } } } }, () => h(Tooltip, { content: 'Run' }, () => h('button', { type: 'button' }, 'Go')));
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
const enter = (el) => (mouse('mouseover', el, true), mouse('mouseenter', el, false), settle());
const focus = (el) => (el.focus(), settle());
const card = (props = {}) =>
    h(HoverCard, props, { trigger: () => h('a', { href: '/ada' }, 'Ada'), default: () => [h('button', { type: 'button' }, 'Follow'), h('button', { type: 'button' }, 'Mail')] });

test('a hover card keeps the spaces Blade writes around its trigger, so a sentence reads "Ada ."', async () => {
    const { host } = await render(() => h('p', null, ['Written by ', card(), '.']));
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
        const { host } = await render(() => card({ delay: 50 }));
        await focus(host.querySelector('a'));
        await wait(20);
        assert.ok(!visible(cardOf()), 'waits its delay');
        assert.ok(await until(() => visible(cardOf())), 'then opens');
        await focus(cardOf().querySelector('button'));
        await wait(200);
        assert.ok(settled(cardOf()), 'the focus in the card keeps it open');
        await focus(outside);
        assert.ok(await until(() => !visible(cardOf())), 'the focus gone: closed');
    } finally {
        outside.remove();
    }
});

test('Escape on a hover card closes it and gives the focus back to the trigger link', async () => {
    const { host } = await render(() => card({ delay: 0 }));
    await hover(host.querySelector('[data-slot=hover-card]'));
    assert.ok(await until(() => visible(cardOf())));
    const follow = cardOf().querySelector('button');
    await focus(follow);
    await key(follow, 'Escape');
    assert.ok(await until(() => !visible(cardOf())), 'closed');
    assert.ok(document.activeElement === host.querySelector('a'), 'the focus back on the link');
    await wait(60);
    assert.ok(!visible(cardOf()), 'and that focus does not open it again');
});

test('a hover card left with the focus inside it stays open', async () => {
    const { host } = await render(() => card({ delay: 0, closeDelay: 0 }));
    const trigger = host.querySelector('[data-slot=hover-card]');
    await hover(trigger);
    assert.ok(await until(() => visible(cardOf())));
    await focus(cardOf().querySelector('button'));
    await unhover(trigger);
    await wait(60);
    assert.ok(settled(cardOf()), 'kept open');
});

test('a hover card takes its delay from the provider config, and moves when its position changes', async () => {
    const position = Vue.ref('bottom-start');
    const view = await render(() => h(NeuraKitProvider, { config: { components: { 'hover-card': { delay: 0 } } } }, () => card({ position: position.value })));
    await hover(view.host.querySelector('[data-slot=hover-card]'));
    await wait(40);
    assert.ok(visible(cardOf()), 'no delay: open at once');
    assert.equal(cardOf().dataset.side, 'bottom');
    position.value = 'right-end';
    assert.ok(await until(() => cardOf().dataset.side === 'right' && cardOf().dataset.align === 'end'), 'on its new side');
});

test('a hover card taken off the page leaves nothing in the body and no timer running', async () => {
    const on = Vue.ref(true);
    const view = await render(() => (on.value ? card({ delay: 100 }) : h('p', null, 'gone')));
    await hover(view.host.querySelector('[data-slot=hover-card]'));
    assert.ok(cardOf(), 'the card is in the body');
    on.value = false;
    await settle();
    assert.ok(!cardOf(), 'the card went with it');
    await wait(150);
});

const popover = (props = {}, overlay = {}) =>
    h(Popover, props, () => [h(PopoverTrigger, null, () => h('button', { type: 'button' }, 'Open')), h(PopoverOverlay, overlay, () => h('button', { type: 'button' }, 'Inside'))]);
const panelOf = (host) => host.querySelector('.nk-menu-motion');

test('a tooltip popover opens at once on focus, closes on blur, and opens instantly within the skip window', async () => {
    const { host } = await render(() => h('div', null, [h('span', null, [popover({ variant: 'tooltip' })]), h('span', null, [popover({ variant: 'tooltip', onHover: true })])]));
    const [first, second] = host.querySelectorAll('.cursor-pointer');
    const [one, two] = host.querySelectorAll('.nk-menu-motion');
    await focus(first.querySelector('button'));
    assert.ok(await until(() => visible(one)), 'open on focus');
    assert.equal(first.getAttribute('aria-describedby'), one.id, 'the trigger is described by it');
    assert.equal(one.getAttribute('role'), 'tooltip');
    first.querySelector('button').blur();
    assert.ok(await until(() => !visible(one)), 'closed on blur');
    await enter(second);
    assert.ok(await until(() => visible(two)), 'the next one opens');
    assert.ok(two.hasAttribute('data-instant'), 'at once, within the skip window');
});

test('a tooltip popover taken off the page open lets the skip window shut', async () => {
    const on = Vue.ref(true);
    const view = await render(() => (on.value ? popover({ variant: 'tooltip' }) : h('p', null, 'gone')));
    await focus(view.host.querySelector('.cursor-pointer button'));
    assert.ok(await until(() => visible(panelOf(view.host))));
    assert.equal(window.NeuraKitTooltipWarm.warm, true);
    on.value = false;
    await settle();
    await wait(350);
    assert.equal(window.NeuraKitTooltipWarm.warm, false, 'the window shut');
});

test('an on-hover popover waits 75ms to open and 150ms to close', async () => {
    const { host } = await render(() => popover({ onHover: true }));
    const trigger = host.querySelector('.cursor-pointer');
    await enter(trigger);
    await wait(30);
    assert.ok(!visible(panelOf(host)), 'not yet');
    assert.ok(await until(() => visible(panelOf(host))), 'then open');
    mouse('mouseout', trigger, true);
    mouse('mouseleave', trigger, false);
    await wait(60);
    assert.ok(settled(panelOf(host)), 'still open while the pointer crosses to the panel');
    assert.ok(await until(() => !visible(panelOf(host))), 'then closed');
});

test('an overlay with matchWidth is at least as wide as its trigger', async () => {
    const { host } = await render(() => popover({}, { matchWidth: true }));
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
        const open = Vue.ref(false);
        const view = await render(() => h(Popup, { open: open.value, autofocus: true }, () => [h('button', { type: 'button' }, 'One'), h('button', { type: 'button' }, 'Two')]));
        const [one, two] = view.host.querySelectorAll('button');
        open.value = true;
        assert.ok(await until(() => document.activeElement === one), 'the first button has the focus');
        await key(one, 'Tab', { shiftKey: true });
        assert.ok(document.activeElement === two, 'Shift+Tab goes round to the last');
        await key(two, 'Tab');
        assert.ok(document.activeElement === one, 'Tab goes round to the first');
        open.value = false;
        assert.ok(await until(() => document.activeElement === outside), 'the focus back where it was');
    } finally {
        outside.remove();
    }
});

test('PopoverTrigger outside a Popover says what is missing', async () => {
    await quietly(() => assert.rejects(render(() => h(PopoverTrigger, null, () => 'Open')), /goes inside a <Popover>/));
    await cleanup();
});

test('no errors or Vue warnings', () => {
    assert.deepEqual(errors.map(String), []);
});

after(teardown);
