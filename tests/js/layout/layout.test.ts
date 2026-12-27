import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GlobalRegistrator } from '@happy-dom/global-registrator';
import {
    LAYOUT_AT_REST,
    LAYOUT_CLASSES,
    LAYOUT_OVERLAY_CLASSES,
    LAYOUT_OVERLAY_FADE,
    LAYOUT_STORAGE_KEY,
    POPOVER_TRIGGERS,
    createLayoutModel,
    layoutAccentStyle,
    layoutClass,
    layoutVariant,
    scrollToActiveLink,
    scrollToActiveWhenMarked,
    sidebarClick,
} from '../../../packages/shared/src/layout.ts';
import { stubMedia } from '../../../packages/shared/test/live.mjs';

/**
 * The shell's state outside any framework (packages/shared/src/layout.ts), against the
 * Blade views as Alpine runs them: each state of tests/fixtures/layout-states.json played on
 * the model, which must hold what Alpine held and leave in storage what Alpine left.
 */

GlobalRegistrator.register({ url: 'http://localhost/' });
const states = JSON.parse(readFileSync(new URL('../../fixtures/layout-states.json', import.meta.url), 'utf8'));
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;
const media = stubMedia(window);

function storage(initial?: string) {
    const items = new Map<string, string>(initial === undefined ? [] : [[LAYOUT_STORAGE_KEY, initial]]);
    return {
        items,
        getItem: (key: string) => items.get(key) ?? null,
        setItem: (key: string, value: string) => void items.set(key, String(value)),
    };
}

for (const state of states) {
    test(`model: ${state.name}`, () => {
        if (!state.held) return;
        media.reset({ width: state.width, coarse: !!state.coarse });
        const store = storage(state.storage);
        // The Blade case on the page, for the clicks the sidebar reads.
        const host = document.createElement('div');
        host.innerHTML = blade(state.case);
        document.body.append(host);
        const folds = host.querySelector('[data-slot=layout]')!.getAttribute('data-collapsable') === 'true';
        const model = createLayoutModel({ folds, storage: store, media: (query) => window.matchMedia(query) });
        const stop = model.start();
        try {
            for (const step of state.steps) {
                if (step.resize) media.resize(step.resize);
                if (!step.click) continue;
                const target = host.querySelector(step.click)!;
                assert.ok(target, `${state.name}: ${step.click}`);
                if (target.matches('[data-slot=sidebar-toggle]')) model.toggle();
                else if (target.matches('.bg-surface-overlay')) model.closeSidebar();
                else sidebarClick(target, model, { collapsable: true, coarse: !!state.coarse });
            }
            assert.deepEqual({ ...model.state }, state.held);
            assert.equal(store.items.get(LAYOUT_STORAGE_KEY) ?? null, state.stored);
        } finally {
            stop();
            host.remove();
        }
    });
}

test('model: the media lists it follows are let go once stopped', () => {
    media.reset({ width: 1280 });
    const model = createLayoutModel({ folds: true, storage: storage(), media: (query) => window.matchMedia(query) });
    const stop = model.start();
    const seen: unknown[] = [];
    model.subscribe((state) => seen.push(state.isMobile));
    media.resize(500);
    assert.deepEqual(seen, [true]);
    stop();
    media.resize(1280);
    assert.deepEqual(seen, [true], 'no change after the stop');
    assert.equal(model.state.isMobile, true);
});

test('model: before start it is the server markup, and it works without storage or media', () => {
    const model = createLayoutModel({ folds: true, storage: null, media: null });
    assert.deepEqual(model.state, LAYOUT_AT_REST);
    model.start();
    assert.deepEqual(model.state, LAYOUT_AT_REST);
    model.toggle();
    assert.equal(model.state.collapsedSidebar, true);
    model.closeSidebar();
    assert.equal(model.state.collapsedSidebar, true, 'closing is for the drawer only');
});

test('model: storage it cannot read or write is no folded sidebar, and no error', () => {
    media.reset({ width: 1280 });
    const broken = { getItem: () => '{oops', setItem: () => { throw new Error('full'); } };
    const model = createLayoutModel({ folds: true, storage: broken, media: (query) => window.matchMedia(query) });
    model.start();
    assert.equal(model.state.collapsedSidebar, false);
    model.toggle();
    assert.equal(model.state.collapsedSidebar, true);
});

test('model: listeners hear each change once, and only changes', () => {
    media.reset({ width: 1280 });
    const model = createLayoutModel({ folds: true, storage: storage(), media: (query) => window.matchMedia(query) });
    model.start();
    let heard = 0;
    const off = model.subscribe(() => heard++);
    model.closeSidebar();
    model.updateBreakpoints();
    assert.equal(heard, 0);
    model.toggle();
    assert.equal(heard, 1);
    off();
    model.toggle();
    assert.equal(heard, 1);
});

test('model: a layout that does not fold remembers nothing, but opens its drawer; one made to fold reads what was left', () => {
    media.reset({ width: 1280 });
    const store = storage();
    const model = createLayoutModel({ storage: store, media: (query) => window.matchMedia(query) });
    model.start();
    model.toggle();
    assert.equal(model.state.collapsedSidebar, false);
    assert.equal(store.items.size, 0);
    media.resize(500);
    model.toggle();
    assert.equal(model.state.sidebarOpen, true);
    media.resize(1280);
    store.items.set(LAYOUT_STORAGE_KEY, 'true');
    model.setFolds(true);
    assert.equal(model.state.collapsedSidebar, true);
    model.setFolds(false);
    assert.equal(model.state.collapsedSidebar, false);
    assert.equal(store.items.get(LAYOUT_STORAGE_KEY), 'true', 'kept');
});

test('variants, accents', () => {
    assert.equal(layoutVariant('full'), 'with-sidebar-header');
    assert.equal(layoutVariant('sidebar'), 'with-sidebar-only');
    assert.equal(layoutVariant('floating'), 'with-sidebar-only');
    assert.equal(layoutVariant(undefined), 'with-sidebar-only');
    assert.equal(layoutVariant('without-sidebar'), 'without-sidebar');
    assert.deepEqual(layoutAccentStyle('pink'), {});
    assert.deepEqual(layoutAccentStyle(''), {});
    assert.deepEqual(layoutAccentStyle('toString'), {});
    assert.equal(layoutClass('without-sidebar', 'toString'), LAYOUT_CLASSES['without-sidebar']);
    assert.equal(layoutClass('without-sidebar', 'muted', 'x'), `${LAYOUT_CLASSES['without-sidebar']} nk-layout--muted x`);
    assert.deepEqual(layoutAccentStyle('teal'), { '--nk-accent-surface': 'oklch(0.97 0.012 175)', '--nk-accent-surface-dark': 'oklch(0.16 0.025 175)', '--nk-accent-separator': 'oklch(0.90 0.02 175)' });
});

test('sidebar clicks: a link in a popover trigger leaves the drawer open, Blade’s or the packages’', () => {
    media.reset({ width: 500 });
    const model = createLayoutModel({ folds: true, storage: storage(), media: (query) => window.matchMedia(query) });
    model.start();
    const host = document.createElement('div');
    host.innerHTML = '<div x-ref="popoverTrigger"><a href="#a">A</a></div><div class="mine"><a href="#b"><span>B</span></a></div><a href="#c">C</a>';
    POPOVER_TRIGGERS.add(host.querySelector('.mine')!);
    const open = () => (model.toggle(), assert.equal(model.state.sidebarOpen, true));
    open();
    sidebarClick(host.querySelector('[href="#a"]'), model, { collapsable: true, coarse: false });
    assert.equal(model.state.sidebarOpen, true);
    sidebarClick(host.querySelector('[href="#b"] span'), model, { collapsable: true, coarse: false });
    assert.equal(model.state.sidebarOpen, true);
    sidebarClick(host.querySelector('[href="#c"]'), model, { collapsable: true, coarse: false });
    assert.equal(model.state.sidebarOpen, false);
    // No layout, or not an element: nothing.
    sidebarClick(host.querySelector('[href="#c"]'), null, { collapsable: true, coarse: true });
    sidebarClick(null, model, { collapsable: true, coarse: true });
});

test('sidebar clicks: a sidebar that cannot fold never folds on a touch screen', () => {
    media.reset({ width: 1280, coarse: true });
    const model = createLayoutModel({ folds: true, storage: storage(), media: (query) => window.matchMedia(query) });
    model.start();
    const host = document.createElement('div');
    host.innerHTML = '<div><p>Menu</p></div>';
    sidebarClick(host.querySelector('p'), model, { collapsable: false, coarse: true });
    assert.equal(model.state.collapsedSidebar, false);
    sidebarClick(host.querySelector('p'), model, { collapsable: true, coarse: true });
    assert.equal(model.state.collapsedSidebar, true);
    sidebarClick(host.querySelector('p'), model, { collapsable: true, coarse: false });
    assert.equal(model.state.collapsedSidebar, true, 'a mouse click does not fold');
});

test('sidebar clicks: on a touch screen the brand and the toggle are not taps that fold (the toggle folds once)', () => {
    media.reset({ width: 1280, coarse: true });
    const model = createLayoutModel({ folds: true, storage: storage(), media: (query) => window.matchMedia(query) });
    model.start();
    const host = document.createElement('div');
    host.innerHTML = '<div data-slot="sidebar-header"><div data-slot="sidebar-brand"><span>Acme</span></div><button data-slot="sidebar-toggle"><svg></svg></button></div><p>Menu</p>';
    sidebarClick(host.querySelector('[data-slot=sidebar-brand] span'), model, { collapsable: true, coarse: true });
    assert.equal(model.state.collapsedSidebar, false, 'the brand');
    sidebarClick(host.querySelector('[data-slot=sidebar-toggle] svg'), model, { collapsable: true, coarse: true });
    assert.equal(model.state.collapsedSidebar, false, 'the toggle (its own click folds it)');
    sidebarClick(host.querySelector('[data-slot=sidebar-header]'), model, { collapsable: true, coarse: true });
    assert.equal(model.state.collapsedSidebar, true, 'the row around them is the sidebar');
    media.reset({ width: 1280 });
});

test('overlay: its fade is the x-transition of Blade’s overlay, in both layouts', () => {
    const attrs = (html: string) => {
        const host = document.createElement('div');
        host.innerHTML = html;
        const overlay = host.querySelector('[x-show="isMobile && sidebarOpen"]')!;
        const at = (name: string) => overlay.getAttribute(`x-transition:${name}`);
        return { cls: overlay.getAttribute('class'), fade: { enter: at('enter'), enterFrom: at('enter-start'), enterTo: at('enter-end'), leave: at('leave'), leaveFrom: at('leave-start'), leaveTo: at('leave-end') } };
    };
    for (const [name, kind] of [['layout: default', 'with-sidebar-only'], ['layout: with a header', 'with-sidebar-header']] as const) {
        const { cls, fade } = attrs(blade(name));
        assert.deepEqual(fade, LAYOUT_OVERLAY_FADE, name);
        assert.equal(cls, LAYOUT_OVERLAY_CLASSES[kind], name);
    }
});

/** A box laid out at `top`, `height` tall, in a scroller of `view` px showing from `scrollTop`. */
function laidOut(sidebar: HTMLElement, { linkTop, view, scrollTop = 0, overflow = 'auto' }: { linkTop: number; view: number; scrollTop?: number; overflow?: string }) {
    const scroller = sidebar.querySelector<HTMLElement>('[data-slot=sidebar-content]')!;
    const link = sidebar.querySelector<HTMLElement>('[data-active-link], [aria-current="page"]');
    scroller.style.overflowY = overflow;
    Object.defineProperties(scroller, { scrollHeight: { value: 2000, configurable: true }, clientHeight: { value: view, configurable: true } });
    scroller.scrollTop = scrollTop;
    scroller.getBoundingClientRect = () => ({ top: 100, bottom: 100 + view, left: 0, right: 0, width: 0, height: view, x: 0, y: 100, toJSON() {} }) as DOMRect;
    if (link) link.getBoundingClientRect = () => ({ top: 100 + linkTop - scroller.scrollTop, bottom: 132 + linkTop - scroller.scrollTop, left: 0, right: 0, width: 0, height: 32, x: 0, y: 0, toJSON() {} }) as DOMRect;

    return scroller;
}

test('scroll to active: brought 20px from the top unless already in view, in the box that scrolls', () => {
    const sidebar = document.createElement('div');
    sidebar.innerHTML = '<div data-slot="sidebar-content"><ul><li><a data-active-link href="#">A</a></li></ul></div>';
    document.body.append(sidebar);
    let scroller = laidOut(sidebar, { linkTop: 900, view: 400 });
    assert.equal(scrollToActiveLink(sidebar), true);
    assert.equal(scroller.scrollTop, 880);

    scroller = laidOut(sidebar, { linkTop: 100, view: 400 });
    scrollToActiveLink(sidebar);
    assert.equal(scroller.scrollTop, 0, 'already in view');

    scroller = laidOut(sidebar, { linkTop: 10, view: 400, scrollTop: 300 });
    scrollToActiveLink(sidebar);
    assert.equal(scroller.scrollTop, 0, 'never above the top');

    scroller = laidOut(sidebar, { linkTop: 900, view: 400, overflow: 'visible' });
    scrollToActiveLink(sidebar);
    assert.equal(scroller.scrollTop, 0, 'a box that does not scroll is left alone');

    // An app's own box, overflow auto but short enough not to scroll: the column around it scrolls.
    const list = sidebar.querySelector<HTMLElement>('ul')!;
    list.style.overflowY = 'auto';
    Object.defineProperties(list, { scrollHeight: { value: 40, configurable: true }, clientHeight: { value: 40, configurable: true } });
    scroller = laidOut(sidebar, { linkTop: 900, view: 400 });
    scrollToActiveLink(sidebar);
    assert.equal(list.scrollTop, 0);
    assert.equal(scroller.scrollTop, 880, 'the column scrolls, past a box that overflows nothing');
    sidebar.remove();
});

test('scroll to active: a link marked after mount is scrolled to once, and the watch stops', async () => {
    const sidebar = document.createElement('div');
    sidebar.innerHTML = '<div data-slot="sidebar-content"><ul><li><a href="#">A</a></li></ul></div>';
    document.body.append(sidebar);
    const stop = scrollToActiveWhenMarked(sidebar);
    const link = sidebar.querySelector('a')!;
    link.setAttribute('data-active-link', '');
    const scroller = laidOut(sidebar, { linkTop: 900, view: 400 });
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(scroller.scrollTop, 880);
    scroller.scrollTop = 0;
    link.removeAttribute('data-active-link');
    link.setAttribute('data-active-link', '');
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(scroller.scrollTop, 0, 'once only');
    stop();
    sidebar.remove();
});

test('scroll to active: a link written in plain HTML says it is the page with aria-current alone', async () => {
    const sidebar = document.createElement('div');
    sidebar.innerHTML = '<div data-slot="sidebar-content"><ul><li><a href="#" aria-current="page">A</a></li></ul></div>';
    document.body.append(sidebar);
    let scroller = laidOut(sidebar, { linkTop: 900, view: 400 });
    assert.equal(scrollToActiveLink(sidebar), true);
    assert.equal(scroller.scrollTop, 880);

    // Marked later, by a script of the page.
    const link = sidebar.querySelector('a')!;
    link.removeAttribute('aria-current');
    const stop = scrollToActiveWhenMarked(sidebar);
    link.setAttribute('aria-current', 'page');
    scroller = laidOut(sidebar, { linkTop: 900, view: 400 });
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(scroller.scrollTop, 880);
    stop();
    sidebar.remove();
});
