import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { teardown } from '../support/alpine-dom.ts';
import { likeABrowser } from '../../../packages/shared/test/live.mjs';
import {
    TAB_GLIDE,
    createCollapse,
    createTabIndicator,
    measureTab,
    sameTabBox,
    tabDirection,
    tabKey,
    tabsIndicatorClass,
    tabsListClass,
    tabsTriggerClass,
    tabsVariantName,
} from '../../../packages/shared/src/disclosure.ts';

after(teardown);
// `style.display = null` drops the value, as in a browser (x-collapse writes it so).
likeABrowser(window);

/**
 * The parts of the accordion and the tabs that the parity fixtures cannot show, because
 * happy-dom lays nothing out: where the tab indicator goes and when it glides, the side a
 * panel comes in from, and x-collapse's moves step by step.
 */

const rect = (left: number, top: number, width: number, height: number) => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON() {} }) as DOMRect;
const list = (offsetWidth: number, offsetHeight: number, more: Partial<Record<'clientLeft' | 'clientTop' | 'scrollLeft' | 'scrollTop', number>> = {}) => ({ offsetWidth, offsetHeight, clientLeft: 0, clientTop: 0, scrollLeft: 0, scrollTop: 0, ...more });
const frame = () => new Promise((resolve) => setTimeout(resolve, 20));

test('measureTab: where a trigger sits in its list, in layout pixels', () => {
    assert.deepEqual(measureTab(rect(100, 50, 300, 40), list(300, 40), rect(180, 54, 60, 32)), { x: 80, y: 4, w: 60, h: 32 });
    // Its border and its scroll count, as the list draws the indicator inside them.
    assert.deepEqual(measureTab(rect(100, 50, 300, 40), list(300, 40, { clientLeft: 1, clientTop: 1, scrollLeft: 30 }), rect(180, 54, 60, 32)), { x: 109, y: 3, w: 60, h: 32 });
    // A list scaled to half its size (a popup opening): the box is what it is unscaled.
    assert.deepEqual(measureTab(rect(100, 50, 150, 20), list(300, 40), rect(140, 52, 30, 16)), { x: 80, y: 4, w: 60, h: 32 });
    // Within a pixel, offsetWidth's rounding: no scale.
    assert.deepEqual(measureTab(rect(0, 0, 300.6, 40), list(300, 40), rect(10, 0, 50, 40)), { x: 10, y: 0, w: 50, h: 40 });
    // Not laid out yet: no box.
    assert.equal(measureTab(rect(0, 0, 0, 0), list(0, 0), rect(0, 0, 50, 40)), null);
    assert.equal(measureTab(rect(0, 0, 300, 40), list(300, 40), rect(0, 0, 0, 0)), null);
});

test('sameTabBox: within half a pixel on every side', () => {
    assert.equal(sameTabBox({ x: 1, y: 2, w: 3, h: 4 }, { x: 1.4, y: 2.4, w: 3.4, h: 3.6 }), true);
    assert.equal(sameTabBox({ x: 1, y: 2, w: 3, h: 4 }, { x: 1.5, y: 2, w: 3, h: 4 }), false);
    assert.equal(sameTabBox({ x: 1, y: 2, w: 3, h: 4 }, { x: 1, y: 2, w: 3, h: 4.6 }), false);
});

test('tabDirection: from the right or below, 1; from the left or above, -1; the same place, 1', () => {
    assert.equal(tabDirection({ left: 0, top: 0 }, { left: 80, top: 0 }), 1);
    assert.equal(tabDirection({ left: 80, top: 0 }, { left: 0, top: 0 }), -1);
    assert.equal(tabDirection({ left: 0, top: 40 }, { left: 0, top: 0 }), -1);
    assert.equal(tabDirection({ left: 0, top: 0 }, { left: 0, top: 40 }), 1);
    assert.equal(tabDirection({ left: 5, top: 5 }, { left: 5, top: 5 }), 1);
    assert.equal(tabDirection(undefined, { left: 0, top: 0 }), null);
});

test('tabKey: a value as its trigger writes it', () => {
    assert.equal(tabKey(1), '1');
    assert.equal(tabKey('1'), '1');
    assert.equal(tabKey(0), '0');
    assert.equal(tabKey(null), null);
    assert.equal(tabKey(undefined), null);
});

test('the tab classes follow the variant, else the config, as tabs/list and tabs/trigger read it', () => {
    assert.equal(tabsVariantName(undefined, {}), 'line');
    assert.equal(tabsVariantName(undefined, { components: { tabs: { variant: 'pills' } } }), 'pills');
    assert.equal(tabsVariantName('line', { components: { tabs: { variant: 'pills' } } }), 'line');
    assert.match(tabsListClass('pills', { components: { tabs: { rounded: 'xl' } } }), /^relative inline-flex h-10 items-center justify-center rounded-xl bg-surface-inset/);
    assert.equal(tabsListClass('odd', {}), 'relative inline-flex h-10 items-center justify-start border-b border-edge w-full');
    assert.equal(tabsIndicatorClass('odd', {}), null);
    assert.match(tabsIndicatorClass('pills', { style: { rounded: 'none' } }) ?? '', /^pointer-events-none absolute rounded-none left-0 top-0 h-\(--nk-tab-h\)/);
    assert.match(tabsIndicatorClass('line', {}) ?? '', /^pointer-events-none absolute left-0 -bottom-px/);
    // An empty variant: the list's default classes, the configured indicator and trigger.
    assert.equal(tabsIndicatorClass('', { components: { tabs: { variant: 'pills' } } }), tabsIndicatorClass('pills', {})?.replace(' rounded-lg', ''));
    assert.match(tabsTriggerClass('pills', {}), / rounded-lg px-3 py-1\.5 data-\[state=active\]:text-neutral-950/);
    assert.doesNotMatch(tabsTriggerClass('line', {}), /rounded/);
});

/** A tab list laid out: three triggers 60px wide, from x = 10, in a list at x = 100. */
function laidOut(nested = false) {
    document.body.innerHTML = `<div data-slot="tab-list"><span></span>${nested ? '<div data-slot="tab-list"><button data-tab-trigger="n"></button></div>' : ''}<button data-tab-trigger="a"></button><button data-tab-trigger="b"></button><button data-tab-trigger="c"></button></div>`;
    const el = document.querySelector('[data-slot=tab-list]') as HTMLElement;
    const indicator = el.querySelector('span') as HTMLElement;
    el.getBoundingClientRect = () => rect(100, 0, 300, 40);
    Object.defineProperties(el, { offsetWidth: { value: 300 }, offsetHeight: { value: 40 } });
    el.querySelectorAll<HTMLElement>(':scope > [data-tab-trigger]').forEach((trigger, index) => {
        trigger.getBoundingClientRect = () => rect(110 + index * 60, 4, 60, 32);
    });
    const inner = el.querySelector<HTMLElement>('[data-slot=tab-list] [data-slot=tab-list] [data-tab-trigger]');
    if (inner) inner.getBoundingClientRect = () => rect(300, 4, 20, 32);
    const glides: Array<{ keyframes: Keyframe[]; options: KeyframeAnimationOptions }> = [];
    // The last glide runs until `play.state` says it has finished.
    const play = { state: 'running' as AnimationPlayState };
    indicator.animate = ((keyframes: Keyframe[], options: KeyframeAnimationOptions) => {
        glides.push({ keyframes, options });
        play.state = 'running';
        return {
            get playState() {
                return play.state;
            },
            cancel() {},
        } as unknown as Animation;
    }) as typeof indicator.animate;
    const shown: Array<unknown> = [];

    return { el, indicator, glides, shown, play, follow: createTabIndicator(el, () => indicator, (box) => shown.push(box)) };
}

test('the tab indicator goes to the active trigger, glides when the tab changes, and keeps still otherwise', () => {
    const { indicator, glides, shown, play, follow } = laidOut();
    follow.sync('a', true);
    // The first box: placed, no glide.
    assert.deepEqual(shown, [{ x: 10, y: 4, w: 60, h: 32 }]);
    assert.equal(glides.length, 0);
    indicator.style.setProperty('--nk-tab-x', '10px');
    follow.sync('c', true);
    assert.deepEqual(shown.at(-1), { x: 130, y: 4, w: 60, h: 32 });
    assert.equal(glides.length, 1);
    assert.deepEqual(glides[0].options, TAB_GLIDE);
    assert.equal(glides[0].keyframes[0]['--nk-tab-x' as never], '10px');
    assert.equal(glides[0].keyframes[1]['--nk-tab-x' as never], '130px');
    // The same box again: nothing.
    follow.sync('c', true);
    assert.equal(shown.length, 2);
    // A resize in the middle of a glide (the box moves, the tab does not change): it retargets the glide.
    follow.sync('b', false);
    assert.equal(glides.length, 2, 'a resize in the middle of a glide retargets it');
    assert.deepEqual(shown.at(-1), { x: 70, y: 4, w: 60, h: 32 });
    // The same once the glide has ended: placed, no glide.
    play.state = 'finished';
    follow.sync('a', false);
    assert.equal(glides.length, 2, 'a resize at rest does not glide');
    assert.deepEqual(shown.at(-1), { x: 10, y: 4, w: 60, h: 32 });
    // A tab with no trigger here: the indicator hides.
    follow.sync('zzz', true);
    assert.equal(shown.at(-1), null);
    follow.destroy();
});

test('the tab indicator: no glide under reduced motion, and a nested list\'s triggers are not its own', () => {
    const media = window.matchMedia;
    window.matchMedia = ((query: string) => ({ matches: query.includes('reduce'), media: query, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
    try {
        const { glides, shown, follow } = laidOut(true);
        follow.sync('a', true);
        follow.sync('b', true);
        assert.equal(glides.length, 0);
        assert.deepEqual(shown.at(-1), { x: 70, y: 4, w: 60, h: 32 });
        // A tab only the nested list has: the outer indicator hides, it does not go there.
        follow.sync('n', true);
        assert.equal(shown.at(-1), null);
        follow.destroy();
    } finally {
        window.matchMedia = media;
    }
});

/**
 * A panel 120px tall once open (height auto, which no transition eases); 0 while its height is
 * 0px or it is not shown; `at.mid` while a move runs, as a browser reports a height on its way.
 */
function panel(open: boolean, at: { mid: number | null } = { mid: null }) {
    document.body.innerHTML = `<div${open ? '' : ' style="display: none"'}><div>Body</div></div>`;
    const el = document.body.firstElementChild as HTMLElement;
    el.getBoundingClientRect = () =>
        rect(0, 0, 300, el.style.display === 'none' || el.hidden ? 0 : el.style.height === 'auto' ? 120 : at.mid !== null && el.style.transitionProperty ? at.mid : el.style.height === '0px' ? 0 : 120);

    return el;
}
const styles = (el: HTMLElement) => Object.fromEntries(Array.from({ length: el.style.length }, (_, i) => el.style.item(i)).map((name) => [name, el.style.getPropertyValue(name)]));

test('createCollapse: shut, the panel is hidden at height 0; it opens over its move, then rests at height auto', async () => {
    const el = panel(false);
    const collapse = createCollapse(el, false);
    assert.deepEqual(styles(el), { display: 'none', height: '0px', overflow: 'hidden' });
    assert.equal(el.hidden, true);

    collapse.set(true);
    assert.equal(el.hidden, false);
    assert.deepEqual(styles(el), { height: '0px', overflow: 'hidden', 'transition-property': 'height', 'transition-duration': '0.25s', 'transition-timing-function': 'cubic-bezier(0.4, 0.0, 0.2, 1)' });
    await frame();
    await frame();
    // Two frames in: on its way to its full height.
    assert.equal(el.style.height, '120px');
    await new Promise((resolve) => setTimeout(resolve, 300));
    assert.deepEqual(styles(el), { height: 'auto' });

    collapse.set(false);
    assert.equal(el.style.height, '120px');
    await new Promise((resolve) => setTimeout(resolve, 340));
    assert.deepEqual(styles(el), { height: '0px', overflow: 'hidden', display: 'none' });
    assert.equal(el.hidden, true);
    collapse.destroy();
});

test('createCollapse: a change in the middle of a move goes on from where the panel is; `instant` jumps to the end', async () => {
    const at = { mid: null as number | null };
    const el = panel(false, at);
    const collapse = createCollapse(el, false);
    collapse.set(true);
    await frame();
    await frame();
    // 40px on its way: it shuts from there, not from its full height (x-collapse measures, then cancels).
    at.mid = 40;
    collapse.set(false);
    assert.equal(el.style.height, '40px');
    assert.equal(el.style.transitionProperty, 'height');
    at.mid = null;
    await new Promise((resolve) => setTimeout(resolve, 340));
    assert.equal(el.hidden, true);
    assert.equal(el.style.height, '0px');
    // On its way shut, it opens from where it is too.
    collapse.set(true);
    await frame();
    await frame();
    at.mid = 70;
    collapse.set(false);
    await frame();
    await frame();
    at.mid = 30;
    collapse.set(true);
    assert.equal(el.hidden, false);
    assert.equal(el.style.height, '30px');
    at.mid = null;
    await new Promise((resolve) => setTimeout(resolve, 340));
    assert.equal(el.style.height, 'auto');
    collapse.set(false, true);
    collapse.set(true, true);
    assert.deepEqual(styles(el), { height: 'auto' });
    assert.equal(el.hidden, false);
    collapse.set(false, true);
    assert.deepEqual(styles(el), { height: '0px', overflow: 'hidden', display: 'none' });
    // Asked for what it already is: nothing.
    collapse.set(false);
    assert.deepEqual(styles(el), { height: '0px', overflow: 'hidden', display: 'none' });
    collapse.destroy();
});

test('createCollapse: opened again in the first frames of a shut, it shows (Alpine\'s stays hidden)', async () => {
    const el = panel(true);
    const collapse = createCollapse(el, true);
    collapse.set(false);
    collapse.set(true);
    assert.equal(el.hidden, false);
    assert.equal(el.style.display, '');
    await new Promise((resolve) => setTimeout(resolve, 340));
    assert.equal(el.hidden, false);
    assert.equal(el.style.display, '');
    assert.equal(el.style.height, 'auto');
    collapse.destroy();
});

test('createCollapse: open from the start, it is left as it is; destroyed in a move, it stops there', async () => {
    const el = panel(true);
    const collapse = createCollapse(el, true);
    assert.equal(el.getAttribute('style'), null);
    collapse.set(false);
    collapse.destroy();
    const height = el.style.height;
    await new Promise((resolve) => setTimeout(resolve, 340));
    assert.equal(el.style.height, height);
    assert.equal(el.hidden, false);
});
