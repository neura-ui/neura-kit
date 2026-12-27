import assert from 'node:assert/strict';
import { frontPanel, managerPage, pageUnder } from './managers.mjs';

/**
 * What the managers' states (manager-states.json) cannot show, checked the same way in React and
 * Vue, for modals and for sideovers (`kind`): the stack closed, skipped, kept, opened again and
 * reordered (Blade's: tests/js/parity/manager-states.test.ts), the widths, what the hook says is
 * open, onClose, a component that loads, and what is left once the manager goes. `drive` is each
 * package's: mount(kind, { config, french, components }) → { root(), open, close, goBack, ids(),
 * active(), unmount() }, play(el, steps), pause(ms), lazy(kind) → { component, load() },
 * inline(kind, title) a component of its own, bare(kind) a page with the hook and no provider.
 */

const SETTLED = 420;
const title = (panel) => panel?.querySelector('.flex-1.min-w-0')?.textContent.trim() ?? null;
const front = (m, kind) => title(frontPanel(m.root(), kind));
const panels = (m, kind) => [...m.root().querySelectorAll(`[data-${kind}-id]`)];
const stack = (m, kind) => (kind === 'modal' ? m.root().querySelector('[role="dialog"]') : m.root()).getAttribute('data-stack');
const shut = (m) => m.root().style.display === 'none';
const html = () => document.documentElement;

/** On a page of its own, taken away after. */
async function over(drive, kind, options, check) {
    const main = managerPage(document);
    const m = await drive.mount(kind, options);
    try {
        await check(m, main);
    } finally {
        await m.unmount();
        main.remove();
        html().removeAttribute('style');
        document.body.removeAttribute('style');
    }
}

/** The header's button of one over another closes that one. */
export const checkHeaderInStack = (kind) => (drive) =>
    over(drive, kind, {}, async (m) => {
        await m.open('managed', { title: 'First' });
        await m.open('managed', { title: 'Second' });
        await drive.pause(100);
        await drive.play(frontPanel(m.root(), kind), [{ click: 'button[aria-label="Close"]' }]);
        await drive.pause(SETTLED);
        assert.deepEqual([front(m, kind), panels(m, kind).length, stack(m, kind)], ['First', 1, 'back']);
        await m.open('managed', { title: 'Third' });
        await drive.pause(100);
        await m.close();
        await m.close();
        await drive.pause(SETTLED);
        assert.deepEqual([shut(m), panels(m, kind).length, m.ids()], [true, 0, []]);
    });

/** Those skipped go with it, the one below them slides back in, and nothing is left behind. */
export const checkSkip = (kind) => (drive) =>
    over(drive, kind, {}, async (m) => {
        for (const name of ['First', 'Second', 'Third']) await m.open('managed', { title: name }, { destroyOnClose: false });
        await drive.pause(100);
        await m.close({ skipPrevious: 1 });
        await drive.pause(100);
        assert.deepEqual([front(m, kind), stack(m, kind), panels(m, kind).length], ['First', 'back', 1], 'what is skipped is always destroyed');
        await m.close();
        await drive.pause(SETTLED);
        assert.deepEqual([shut(m), m.ids()], [true, []]);
        await m.open('managed', { title: 'First' });
        await m.open('managed', { title: 'Second' });
        await drive.pause(100);
        await m.close({ skipPrevious: 5 });
        await drive.pause(SETTLED);
        assert.deepEqual([shut(m), panels(m, kind).length], [true, 0], 'more than there are: all of them');
    });

/** One kept holds its state, and goes with the last one closed. */
export const checkKept = (kind) => (drive) =>
    over(drive, kind, {}, async (m) => {
        const note = () => frontPanel(m.root(), kind).querySelector('input[name="note"]');
        await m.open('managed', { title: 'First' });
        await m.open('managed', { title: 'Second' }, { destroyOnClose: false });
        await drive.pause(100);
        note().value = 'kept';
        await m.close();
        await drive.pause(100);
        assert.deepEqual([front(m, kind), panels(m, kind).length, m.ids().length], ['First', 2, 1]);
        await m.open('managed', { title: 'Second' });
        await drive.pause(100);
        assert.equal(note().value, 'kept');
        await m.close({ force: true });
        await drive.pause(100);
        await m.open('managed', { title: 'Second' });
        await drive.pause(100);
        assert.equal(note().value, '', 'destroyed by force: new');
        await m.close();
        await drive.pause(100);
        await m.open('managed', { title: 'Third' }, { destroyOnClose: false });
        await m.close();
        await m.close();
        await drive.pause(SETTLED);
        assert.deepEqual([shut(m), panels(m, kind).length, m.active()], [true, 0, null], 'the last one closed, nothing is kept');
        await m.open('managed', { title: 'Fourth' });
        await drive.pause(100);
        await m.close();
        await drive.pause(SETTLED);
        assert.deepEqual([shut(m), panels(m, kind).length], [true, 0]);
    });

/** Opened again, or another, while the last one leaves. */
export const checkQuickReopen = (kind) => (drive) =>
    over(drive, kind, {}, async (m, main) => {
        main.style.marginRight = '1px';
        await m.open('managed', { title: 'First' });
        await drive.pause(100);
        await m.close();
        await m.open('managed', { title: 'First' });
        await drive.pause(SETTLED);
        assert.deepEqual([shut(m), front(m, kind), panels(m, kind).length], [false, 'First', 1]);
        await m.close();
        await m.open('managed', { title: 'Second' });
        await drive.pause(SETTLED);
        assert.deepEqual([front(m, kind), panels(m, kind).length, stack(m, kind)], ['Second', 1, null]);
        assert.equal(main.style.marginRight, kind === 'sideover' ? '24rem' : '1px');
        await m.close();
        await drive.pause(SETTLED);
        assert.deepEqual([shut(m), main.style.marginRight, html().style.overflow], [true, '1px', ''], 'the page back in its place, its own margin with it');
    });

/** The first asked for again over the second, then both closed: at once. */
export const checkReordered = (kind) => (drive) =>
    over(drive, kind, {}, async (m) => {
        await m.open('managed', { title: 'First' });
        await m.open('managed', { title: 'Second' });
        const again = await m.open('managed', { title: 'First' });
        await drive.pause(100);
        assert.deepEqual([m.active(), m.ids().length, m.ids()[1]], [again, 2, again]);
        await m.close();
        await drive.pause(100);
        assert.equal(front(m, kind), 'Second');
        await m.close();
        assert.equal(m.active(), null);
        await drive.pause(SETTLED);
        assert.equal(shut(m), true);
    });

/** The page's own scroll lock and a page already held are given back as they were. */
export const checkOwnPage = (kind) => (drive) =>
    over(drive, kind, {}, async (m, main) => {
        document.body.style.overflow = 'clip';
        main.setAttribute('inert', '');
        await m.open('managed', { title: 'First' });
        await drive.pause(100);
        await m.close();
        await drive.pause(SETTLED);
        assert.deepEqual([document.body.style.overflow, main.hasAttribute('inert'), html().style.overflow], ['clip', true, '']);
    });

/** Two managers on a page, closed in the order they were opened: the last gives it back, each time. */
export const checkTwoManagers = (kind) => (drive) =>
    over(drive, kind, {}, async (first, main) => {
        main.style.marginRight = '1px';
        const second = await drive.mount(kind, {});
        const held = () => [html().style.overflow, main.style.marginRight, main.hasAttribute('inert')];
        const wanted = (width) => (kind === 'modal' ? ['hidden', '1px', true] : ['hidden', width, false]);
        try {
            for (const [one, other, left] of [[first, second, '30rem'], [second, first, '20rem']]) {
                await first.open('managed', { title: 'First' }, { width: '20rem' });
                await second.open('managed', { title: 'Second' }, { width: '30rem' });
                await drive.pause(100);
                assert.deepEqual(held(), wanted('30rem'));
                await one.close();
                await drive.pause(SETTLED);
                assert.deepEqual(held(), wanted(left), 'the other still holds it');
                await other.close();
                await drive.pause(SETTLED);
                assert.deepEqual([...held(), document.body.style.overflow], ['', '1px', false, '']);
            }
        } finally {
            await second.unmount();
        }
    });

/** A size name or a CSS length alone sets the width, a class of its own wins. */
export const checkWidths = (kind) => (drive) =>
    over(drive, kind, {}, async (m) => {
        const wide = async (attributes) => {
            await m.open('managed', { title: JSON.stringify(attributes) }, attributes);
            await drive.pause(80);
            const el = frontPanel(m.root(), kind);
            return [el.className.split(/\s+/).filter((one) => /^(max-)?w-/.test(one)).join(' '), el.style[kind === 'modal' ? 'maxWidth' : 'width'], el.getAttribute('data-sideover-push-width')];
        };
        if (kind === 'modal') {
            assert.deepEqual(await wide(undefined), ['w-full max-w-xl', '', null]);
            assert.deepEqual(await wide({ maxWidth: 'sm' }), ['w-full max-w-sm', '', null]);
            assert.deepEqual(await wide({ maxWidth: '42rem' }), ['w-full', '42rem', null]);
            assert.deepEqual(await wide({ maxWidth: 'sm', maxWidthClass: 'max-w-[42rem]' }), ['w-full max-w-[42rem]', '', null]);
        } else {
            assert.deepEqual(await wide(undefined), ['w-96 max-w-full', '', '24rem']);
            assert.deepEqual(await wide({ width: '30rem' }), ['max-w-full', '30rem', '30rem']);
            assert.deepEqual(await wide({ widthClass: 'w-[30rem] max-w-full' }), ['w-[30rem] max-w-full', '', '24rem']);
        }
    });

/** What the hook says is open; the same component with the same props is the same entry. */
export const checkIds = (kind) => (drive) =>
    over(drive, kind, {}, async (m) => {
        assert.deepEqual([m.ids(), m.active()], [[], null]);
        const save = () => {};
        const first = await m.open('managed', { title: 'First', about: { a: [1, { b: 2 }] }, save });
        const second = await m.open('managed', { title: 'Second' });
        assert.notEqual(first, second);
        assert.deepEqual([m.ids(), m.active()], [[first, second], second]);
        assert.equal(await m.open('managed', { title: 'First', about: { a: [1, { b: 2 }] }, save }), first, 'the same props');
        assert.deepEqual(m.ids(), [second, first]);
        const other = await m.open('managed', { title: 'First', about: { a: [1, { b: 2 }] }, save: () => {} });
        assert.notEqual(other, first, 'another function');
        const component = drive.inline(kind, 'Its own');
        const own = await m.open(component);
        assert.equal(await m.open(component, {}), own);
        assert.notEqual(await m.open(drive.inline(kind, 'Its own')), own, 'another component');
        assert.equal(front(m, kind), 'Its own');
        await assert.rejects(async () => m.open('nothing'), new RegExp(`No ${kind} is registered as "nothing"`));
        await assert.rejects(async () => m.open('toString'), /is registered as "toString"/);
    });

/** onClose: once an opening, whatever closes it, the one in front first. */
export const checkOnClose = (kind) => (drive) =>
    over(drive, kind, {}, async (m) => {
        const closed = [];
        const open = (name, attributes = {}) => m.open('managed', { title: name }, { ...attributes, onClose: () => closed.push(name) });
        await open('First');
        await open('Second', { destroyOnClose: false });
        await drive.pause(100);
        await drive.play(m.root(), [{ key: 'Escape', on: 'focused' }]);
        assert.deepEqual(closed.splice(0), ['Second']);
        await open('Third');
        await open('Fourth');
        await m.close({ skipPrevious: 1 });
        assert.deepEqual(closed.splice(0), ['Fourth', 'Third']);
        await drive.pause(100);
        await drive.play(frontPanel(m.root(), kind), [{ click: 'button[aria-label="Close"]' }]);
        assert.deepEqual(closed.splice(0), ['First']);
        await m.close();
        await drive.pause(SETTLED);
        assert.deepEqual(closed, [], 'nothing open: nothing closes');
        // Opened again from its own onClose.
        await m.open('managed', { title: 'Fifth' }, { onClose: () => void m.raw().open('managed', { title: 'Sixth' }) });
        await drive.pause(100);
        await m.close();
        await drive.pause(SETTLED);
        assert.deepEqual([front(m, kind), panels(m, kind).length], ['Sixth', 1]);
    });

/** A component that loads: the manager opens at once, the modals' with a spinner after 150 ms, and shows it once there. */
export const checkLoading = (kind) => (drive) =>
    over(drive, kind, {}, async (m) => {
        const spinner = () => (kind === 'modal' ? m.root().querySelector('[data-slot="loading-indicator"]').parentElement.parentElement.style.display !== 'none' : null);
        const slow = drive.lazy(kind);
        const asked = performance.now();
        await m.open(slow.component, { title: 'Slow' });
        await drive.pause(60);
        // By the clock: a busy machine may be past the 150 ms already. Read after the page, never before it.
        const early = spinner();
        const after = performance.now() - asked;
        assert.deepEqual([shut(m), front(m, kind)], [false, null]);
        assert.ok(kind === 'modal' ? !early || after >= 150 : early === null, `a spinner ${Math.round(after)} ms after it was asked for`);
        await drive.pause(200);
        assert.deepEqual([shut(m), front(m, kind), spinner()], [false, null, kind === 'modal' ? true : null], 'a spinner after 150 ms');
        await slow.load();
        await drive.pause(150);
        assert.deepEqual([front(m, kind), spinner(), pageUnder(m.root(), kind).focus], ['Slow', kind === 'modal' ? false : null, 'Slow: Close']);
        // Over it, one that is closed before it has loaded: the first stays.
        const never = drive.lazy(kind);
        await m.open(never.component, { title: 'Never' });
        assert.equal(m.ids().length, 2);
        await m.close();
        assert.equal(m.ids().length, 1);
        await never.load();
        await drive.pause(150);
        assert.deepEqual([front(m, kind), panels(m, kind).length], ['Slow', 1]);
        await m.close();
        await drive.pause(SETTLED);
        // Alone, closed before it has loaded: it never shows.
        const late = drive.lazy(kind);
        await m.open(late.component, { title: 'Late' });
        await drive.pause(60);
        await m.close();
        await late.load();
        await drive.pause(SETTLED);
        assert.deepEqual([shut(m), panels(m, kind).length, pageUnder(m.root(), kind).scroll.page], [true, 0, '']);
    });

/** The page asks: Blade's `modal-close` and `sideover-close` events, and what the config says of Escape and a press outside. */
export const checkPageAndConfig = (kind) => (drive) =>
    over(drive, kind, { config: { components: { [kind]: { 'close-on-escape': false, 'close-on-click-away': false } } } }, async (m) => {
        await m.open('managed', { title: 'First' });
        await m.open('managed', { title: 'Second' });
        await m.open('managed', { title: 'Third' });
        await drive.pause(100);
        const outside = kind === 'modal' ? '.bg-surface-overlay' : ':scope > .absolute';
        await drive.play(m.root(), [{ key: 'Escape', on: 'focused' }]);
        await drive.play(m.root(), [{ click: outside }]);
        assert.equal(m.ids().length, 3, 'the config: neither closes it');
        await drive.play(m.root(), [{ emit: `${kind}-close` }]);
        assert.equal(m.ids().length, 2, 'the page asks for it');
        await m.open('managed', { title: 'Fourth' }, { closeOnEscape: true });
        await drive.pause(100);
        await drive.play(m.root(), [{ key: 'Escape', on: 'focused' }]);
        assert.equal(m.ids().length, 2, "its own attribute over the config's");
    });

/** Taken away while open: the page as it was, nothing listening. */
export const checkUnmount = (kind) => async (drive) => {
    const main = managerPage(document);
    const count = {};
    const { addEventListener: add, removeEventListener: remove } = window;
    window.addEventListener = function (type, ...rest) {
        count[type] = (count[type] ?? 0) + 1;
        return add.call(this, type, ...rest);
    };
    window.removeEventListener = function (type, ...rest) {
        count[type] = (count[type] ?? 0) - 1;
        return remove.call(this, type, ...rest);
    };
    try {
        const m = await drive.mount(kind, {});
        assert.ok(count.keydown > 0 && count[`${kind}-close`] > 0, 'listening');
        await m.open('managed', { title: 'First' });
        await m.open('managed', { title: 'Second' });
        await drive.pause(100);
        assert.equal(html().style.overflow, 'hidden');
        await m.unmount();
        await drive.pause(SETTLED);
        assert.deepEqual([count.keydown, count[`${kind}-close`]], [0, 0]);
        assert.deepEqual([html().style.overflow, document.body.style.overflow, main.hasAttribute('inert'), main.getAttribute('aria-hidden'), main.style.marginRight], ['', '', false, null, '']);
    } finally {
        window.addEventListener = add;
        window.removeEventListener = remove;
        main.remove();
    }
};

/** Opened and closed faster than they move, any number of times: the page is as it was, the focus too. */
export const checkQuick = (kind) => (drive) =>
    over(drive, kind, {}, async (m) => {
        const main = document.querySelector('main');
        const page = () => {
            const { activeElement: at } = document;
            return { scroll: html().style.overflow, hidden: main.getAttribute('aria-hidden'), inert: main.hasAttribute('inert'), focus: at.closest(`[data-${kind}-id]`) ? 'inside' : at.id || at.tagName };
        };
        const atRest = { scroll: '', hidden: null, inert: false, focus: 'opener' };
        for (const gap of [0, 5, 20, 40]) {
            for (const times of [2, 3, 4, 5]) {
                document.querySelector('#opener').focus();
                for (let n = 0; n < times; n++) {
                    await drive.act(() => void (n % 2 ? m.raw().close() : m.raw().open('managed', { title: 'First' })));
                    if (gap) await drive.wait(gap);
                }
                await drive.pause(SETTLED);
                const said = `${times} times, ${gap} ms apart`;
                if (times % 2) {
                    assert.deepEqual([page().scroll, page().focus], ['hidden', 'inside'], said);
                    await m.close();
                    await drive.pause(SETTLED);
                }
                assert.deepEqual([shut(m), page()], [true, atRest], said);
            }
        }
    });

/** The words in French, and the hook's own message without its provider. */
export const checkWords = (kind) => (drive) =>
    over(drive, kind, { french: true }, async (m) => {
        await m.open('managed', { title: 'First' });
        await drive.pause(80);
        assert.ok(frontPanel(m.root(), kind).querySelector('button[aria-label="Fermer"]'), 'Fermer');
        const Kind = kind === 'modal' ? 'Modal' : 'Sideover';
        await assert.rejects(async () => drive.bare(kind), new RegExp(`use${Kind}Manager\\(\\) needs a <${Kind}ManagerProvider> above it\\.`));
    });

export const MANAGER_CHECKS = {
    "the header's button in a stack": checkHeaderInStack,
    'the ones below skipped': checkSkip,
    'one kept': checkKept,
    'opened again at once': checkQuickReopen,
    'the first asked for again': checkReordered,
    "the page's own scroll": checkOwnPage,
    'two of them on the page': checkTwoManagers,
    widths: checkWidths,
    'what is open': checkIds,
    onClose: checkOnClose,
    'a component that loads': checkLoading,
    'the page and the config': checkPageAndConfig,
    'opened and closed at once': checkQuick,
    'taken away while open': checkUnmount,
    words: checkWords,
};
