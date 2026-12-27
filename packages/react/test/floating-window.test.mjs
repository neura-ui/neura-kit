import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { React, act, cleanup, errors, h, kit, render, teardown } from './support/dom.mjs';
import { likeABrowser, stubMotion } from '../../shared/test/live.mjs';
import { WINDOW_CHECKS } from '../../shared/test/windows-behaviour.mjs';
import fr from '@neura-kit/core/lang/fr';

/** The floating window and its manager, under <StrictMode> (shared/test/windows-behaviour.mjs). */
likeABrowser(window);
stubMotion(window);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

afterEach(cleanup);
after(teardown);

const run = async (fn) => {
    let given;
    await act(async () => void (given = await fn()));
    // Its motion goes by frames, and React draws once each act() is over.
    for (let i = 0; i < 4; i++) await act(() => pause(20));
    return given;
};
const drive = {
    run,
    Note({ label }) {
        const [count, setCount] = React.useState(0);
        const { close } = kit.useFloatingWindow();
        return h(React.Fragment, null, h(kit.FloatingWindowHeader, null, label), h('b', { className: 'count' }, count), h('button', { className: 'add', onClick: () => setCount(count + 1) }), h('button', { className: 'done', onClick: close }));
    },
    async one(props, onClose) {
        let change = null;
        function App() {
            const [state, set] = React.useState({ props, open: false });
            change = (next) => set((before) => ({ open: before.open, ...next, props: { ...before.props, ...next.props } }));
            return h(kit.FloatingWindow, { ...state.props, open: state.open, onClose: () => (onClose?.(), change({ open: false })) }, 'Lines');
        }
        await render(h(App));
        return { open: (open) => run(() => change({ open })), props: (more) => run(() => change({ props: more })) };
    },
    async manager(components, french = false) {
        let now = null;
        const Take = () => ((now = kit.useFloatingWindowManager()), null);
        await render(h(kit.NeuraKitProvider, french ? { locale: 'fr', messages: fr } : {}, h(kit.FloatingWindowManagerProvider, { components }, h(Take))));
        return () => now;
    },
};

for (const [name, check] of Object.entries(WINDOW_CHECKS)) test(`floating window: ${name}`, () => check(drive));

test('a component that loads on its own is waited for', async () => {
    const windows = await drive.manager({ lazy: React.lazy(async () => (await pause(20), { default: drive.Note })) });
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

test('one open from the start leaves the focus where it is, and is named by its title', async () => {
    for (const strict of [true, false]) {
        const before = document.createElement('button');
        document.body.append(before);
        before.focus();
        let change = null;
        function App() {
            const [state, set] = React.useState({ open: true, title: 'Notes' });
            change = (next) => set((was) => ({ ...was, ...next }));
            return h(kit.FloatingWindow, { ...state, onClose: () => change({ open: false }) }, 'Lines');
        }
        await render(h(App), { strict });
        await run(() => {});
        const el = () => document.querySelector('.nk-window');
        assert.equal(document.activeElement === before, true, `strict: ${strict}`);
        assert.equal(el().getAttribute('aria-label'), 'Notes');
        await run(() => change({ title: 'Renamed' }));
        assert.equal(el().getAttribute('aria-label'), 'Renamed', `strict: ${strict}`);
        await run(() => change({ open: false }));
        await run(() => change({ open: true }));
        assert.equal(document.activeElement === el(), true, 'opened later, it takes it');
        before.remove();
        await cleanup();
    }
});

test('the hooks say what they need', async () => {
    const said = [];
    const Alone = ({ use }) => {
        try {
            use();
        } catch (error) {
            said.push(error.message);
        }
        return null;
    };
    await render(h('div', null, h(Alone, { use: kit.useFloatingWindowManager }), h(Alone, { use: kit.useFloatingWindow })), { strict: false });
    assert.deepEqual(said, ['useFloatingWindowManager() needs a <FloatingWindowManagerProvider> above it.', 'useFloatingWindow() needs a floating window around it.']);
});

test('no errors or React warnings', () => assert.deepEqual(errors, []));
