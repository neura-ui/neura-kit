import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Vue, cleanup, errors, h, kit, render, settle, teardown } from './support/dom.mjs';
import { likeABrowser, stubMotion } from '../../shared/test/live.mjs';
import { WINDOW_CHECKS } from '../../shared/test/windows-behaviour.mjs';
import fr from '@neura-kit/core/lang/fr';

/** The floating window and its manager (shared/test/windows-behaviour.mjs). */
likeABrowser(window);
stubMotion(window);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

afterEach(cleanup);
after(teardown);

const run = async (fn) => {
    const given = await fn();
    await settle();
    await pause(40);
    return given;
};
const drive = {
    run,
    Note: {
        props: ['label'],
        setup(props) {
            const count = Vue.ref(0);
            const { close } = kit.useFloatingWindow();
            return () => [h(kit.FloatingWindowHeader, null, () => props.label), h('b', { class: 'count' }, count.value), h('button', { class: 'add', onClick: () => count.value++ }), h('button', { class: 'done', onClick: close })];
        },
    },
    async one(props, onClose) {
        const state = Vue.reactive({ props, open: false });
        await render(() => h(kit.FloatingWindow, { ...state.props, open: state.open, 'onUpdate:open': (open) => (state.open = open), onClose: () => onClose?.() }, () => 'Lines'));
        return { open: (open) => run(() => (state.open = open)), props: (more) => run(() => (state.props = { ...state.props, ...more })) };
    },
    async manager(components, french = false) {
        let api = null;
        const Take = { setup: () => ((api = kit.useFloatingWindowManager()), () => null) };
        await render(() => h(kit.NeuraKitProvider, french ? { locale: 'fr', messages: fr } : {}, () => h(kit.FloatingWindowManagerProvider, { components }, () => h(Take))));
        return () => ({ ...api, ids: api.ids.value, active: api.active.value });
    },
};

for (const [name, check] of Object.entries(WINDOW_CHECKS)) test(`floating window: ${name}`, () => check(drive));

test('a component that loads on its own is waited for', async () => {
    const windows = await drive.manager({ lazy: Vue.defineAsyncComponent(async () => (await pause(20), drive.Note)) });
    await run(() => windows().open('lazy', { label: 'Late' }));
    await run(() => pause(40));
    assert.equal(document.querySelector('.nk-window').getAttribute('aria-label'), 'Late');
});

test('one kept while closed, opened again, takes what that opening gives', async (t) => {
    // The page is as wide as its window: happy-dom's own answer for an element is not the screen's.
    Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, get: () => window.innerWidth });
    t.after(() => delete document.documentElement.clientWidth);
    const windows = await drive.manager({ note: drive.Note });
    const told = [];
    const open = (attributes) => run(() => windows().open('note', { label: 'Kept' }, attributes));
    const el = () => document.querySelector('.nk-window');
    await open({ destroyOnClose: false, width: 300, height: 200, placement: 'top-left', onClose: () => told.push('first') });
    await run(() => el().querySelector('.add').click());
    await run(() => windows().close());
    await open({ width: 420, placement: 'bottom-right', onClose: () => told.push('second') });
    assert.deepEqual([el().style.width, el().style.height], ['420px', '200px'], 'what it is not given again stays');
    assert.equal(el().style.left, `${window.innerWidth - 420 - 16}px`);
    assert.equal(el().querySelector('.count').textContent, '1', 'as it was inside');
    await open({ width: 500, onClose: () => told.push('third') });
    assert.equal(el().style.width, '420px', 'still open: it comes to the front as it is');
    await run(() => windows().close());
    assert.deepEqual(told, ['first', 'second']);
    assert.equal(el().style.display, 'none', 'and it goes on being kept');
});

test('its slots: the title, the icon, the buttons, the footer', async () => {
    await render(() => h(kit.FloatingWindow, { open: true }, { title: () => h('i', 'Slot'), icon: () => h('svg'), actions: () => h('button', { class: 'star' }), footer: () => 'Total', default: () => 'Lines' }));
    await run(() => {});
    const el = document.querySelector('.nk-window');
    assert.equal(el.getAttribute('aria-label'), 'Slot');
    assert.ok(el.querySelector('.nk-window-icon svg') && el.querySelector('.nk-window-actions .star') && el.querySelector('.nk-window-divider'));
    assert.equal(el.querySelector('.nk-window-footer').textContent, 'Total');
});

test('the composables say what they need', async () => {
    const said = [];
    const Alone = {
        props: ['use'],
        setup(props) {
            try {
                props.use();
            } catch (error) {
                said.push(error.message);
            }
            return () => null;
        },
    };
    await render(() => h('div', [h(Alone, { use: () => kit.useFloatingWindowManager() }), h(Alone, { use: () => kit.useFloatingWindow() })]));
    assert.deepEqual(said, ['useFloatingWindowManager() needs a <FloatingWindowManagerProvider> above it.', 'useFloatingWindow() needs a floating window around it.']);
});

test('no errors or Vue warnings', () => assert.deepEqual(errors, []));
