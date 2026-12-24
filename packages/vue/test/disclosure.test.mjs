import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';

import { Vue, click, cleanup, errors, h, kit, pendingFrames, render, settle, teardown, wait } from './support/dom.mjs';
import { withTabLayout } from '../../shared/test/disclosure.mjs';

/**
 * The accordion's and the tabs' behaviour that the frozen live states (live.test.mjs) do not
 * show: the collapse's moves, which item starts open, v-model, the indicator and the panel's
 * side (with a layout stubbed, which happy-dom does not do), and where they part from the
 * Blade views on purpose.
 */

const { Accordion, AccordionItem, AccordionTrigger, AccordionContent, Tabs, TabsList, TabsTrigger, TabsContent, Timeline, TimelineItem, NeuraKitProvider } = kit;
const { ref } = Vue;
afterEach(cleanup);

// Elements compared by identity: on a failure, assert.equal would print the whole DOM graph (for minutes).
const is = (actual, expected, message) => assert.ok(actual === expected, message);
const items = (host) => [...host.querySelectorAll('[role=region]')];
const open = (item) => item.querySelector('button').getAttribute('aria-expanded') === 'true';
const panel = (item) => item.querySelector(':scope > div');
const chevrons = (item) => [...item.querySelectorAll('button > span')].slice(1).map((span) => span.style.display || 'shown');
const pause = () => wait(350);

const accordion = (props = {}, a = {}, b = {}) => () => h(Accordion, props, () => [h(AccordionItem, { trigger: 'A', ...a }, () => 'One'), h(AccordionItem, { trigger: 'B', ...b }, () => 'Two')]);

test('an accordion opens one item at a time: opening one shuts the one that was open', async () => {
    const { host } = await render(accordion());
    const [a, b] = items(host);
    assert.deepEqual([open(a), open(b)], [false, false]);
    await click(a.querySelector('button'));
    await pause();
    assert.deepEqual([open(a), open(b)], [true, false]);
    assert.equal(panel(a).hidden, false);
    assert.equal(panel(a).getAttribute('style'), 'height: auto;');
    assert.deepEqual(chevrons(a), ['shown', 'none']);
    await click(b.querySelector('button'));
    await pause();
    assert.deepEqual([open(a), open(b)], [false, true]);
    assert.equal(panel(a).hidden, true);
    assert.equal(panel(a).style.display, 'none');
    assert.deepEqual(chevrons(a), ['none', 'shown']);
    await click(b.querySelector('button'));
    await pause();
    assert.deepEqual([open(a), open(b)], [false, false]);
});

test('a panel slides open as x-collapse moves it; clicks in the middle of a slide end shut, at rest', async () => {
    const { host } = await render(accordion());
    const [a] = items(host);
    await click(a.querySelector('button'));
    assert.equal(panel(a).style.transitionProperty, 'height', 'moving');
    await pause();
    assert.equal(panel(a).style.transitionProperty, '', 'at rest');
    await click(a.querySelector('button'));
    await click(a.querySelector('button'));
    await click(a.querySelector('button'));
    await pause();
    assert.equal(open(a), false);
    assert.equal(panel(a).hidden, true);
    assert.deepEqual([panel(a).style.height, panel(a).style.overflow, panel(a).style.display, panel(a).style.transitionProperty], ['0px', 'hidden', 'none', '']);
});

test('a disabled item neither opens nor shuts the open one (Blade\'s shuts it)', async () => {
    const { host } = await render(accordion({}, { expanded: true }, { disabled: true }));
    const [a, b] = items(host);
    assert.deepEqual([open(a), open(b)], [true, false]);
    await click(b.querySelector('button'));
    await pause();
    assert.deepEqual([open(a), open(b)], [true, false]);
    assert.equal(panel(b).hidden, true);
    assert.ok(!b.querySelector('button').className.includes('cursor-pointer'));
});

test('of two expanded items, the last starts open and the first shuts at once, with no slide', async () => {
    const { host } = await render(accordion({}, { expanded: true }, { expanded: true }));
    const [a, b] = items(host);
    assert.deepEqual([open(a), open(b)], [false, true]);
    assert.equal(panel(a).hidden, true);
    assert.equal(panel(a).style.transitionProperty, '');
    assert.equal(panel(b).getAttribute('style'), null);
});

test('items alone keep their own state: two of them open together', async () => {
    const { host } = await render(() => h('div', null, [h(AccordionItem, { trigger: 'A' }, () => 'One'), h(AccordionItem, { trigger: 'B', expanded: true }, () => 'Two')]));
    const [a, b] = items(host);
    assert.deepEqual([open(a), open(b)], [false, true]);
    await click(a.querySelector('button'));
    await pause();
    assert.deepEqual([open(a), open(b)], [true, true]);
});

test('the trigger is type="button": in a form, it opens its item and sends nothing (Blade\'s submits the form)', async () => {
    let sent = 0;
    const { host } = await render(() => h('form', { onSubmit: (event) => (event.preventDefault(), sent++) }, [accordion()()]));
    const [a] = items(host);
    assert.equal(a.querySelector('button').type, 'button');
    await click(a.querySelector('button'));
    await pause();
    assert.equal(open(a), true);
    assert.equal(sent, 0);
});

test('a trigger slot, and a listener of the trigger\'s own, which runs too', async () => {
    const heard = [];
    const { host } = await render(() =>
        h(Accordion, null, () => [
            h(AccordionItem, null, { trigger: () => h('b', null, 'Slot'), default: () => 'Body' }),
            h(AccordionItem, null, () => [h(AccordionTrigger, { onClick: () => heard.push('own') }, () => 'Q'), h(AccordionContent, null, () => 'A')]),
        ]),
    );
    const [first, second] = items(host);
    assert.equal(first.querySelector('button b').textContent, 'Slot');
    await click(second.querySelector('button'));
    await pause();
    assert.deepEqual(heard, ['own']);
    assert.equal(open(second), true);
});

test('reverse puts the chevron first; the attributes go where the views put them', async () => {
    const { host } = await render(() =>
        h(Accordion, { reverse: true, id: 'faq', class: 'gap-2' }, () => [
            h(AccordionItem, { class: 'mt-1', 'data-test': 'item' }, () => [h(AccordionTrigger, { id: 'q' }, () => 'Q'), h(AccordionContent, { id: 'a', class: 'text-sm' }, () => 'A')]),
        ]),
    );
    const root = host.firstElementChild;
    assert.equal(root.id, 'faq');
    assert.ok(root.className.endsWith('gap-2'));
    const item = items(host)[0];
    assert.equal(item.dataset.test, 'item');
    assert.ok(item.className.endsWith('mt-1'));
    assert.ok(host.querySelector('#q').className.includes('flex-row-reverse'));
    const content = host.querySelector('#a');
    is(content.parentElement, panel(item), 'the padded box is inside the part that slides');
    assert.ok(content.className.endsWith('px-6 pb-4 pt-2 text-sm'));
});

test('unmounted in the middle of a slide, the panel stops: no frame is left behind', async () => {
    const { host } = await render(accordion());
    await click(items(host)[0].querySelector('button'));
    assert.ok(pendingFrames() > 0, 'sliding');
    await cleanup();
    assert.equal(pendingFrames(), 0);
});

// ---- Tabs -------------------------------------------------------------------------------

const triggers = (host) => [...host.querySelectorAll('[role=tab]')];
const panels = (host) => [...host.querySelectorAll('[role=tabpanel]')];
const shown = (host) => panels(host).map((el) => (el.style.display === 'none' ? '-' : el.textContent));
const states = (host) => triggers(host).map((el) => `${el.getAttribute('data-state')}/${el.getAttribute('aria-selected')}`);
const tabs = (props = {}, list = {}) =>
    h(Tabs, props, () => [
        h(TabsList, list, () => [h(TabsTrigger, { value: 'a' }, () => 'A'), h(TabsTrigger, { value: 'b' }, () => 'B'), h(TabsTrigger, { value: 'c' }, () => 'C')]),
        h(TabsContent, { value: 'a' }, () => 'First'),
        h(TabsContent, { value: 'b' }, () => 'Second'),
        h(TabsContent, { value: 'c' }, () => 'Third'),
    ]);

test('a trigger shows its panel and hides the others at once; the panel comes in', async () => {
    const heard = [];
    const { host } = await render(() => tabs({ defaultTab: 'a', 'onUpdate:modelValue': (value) => heard.push(value) }));
    assert.deepEqual(shown(host), ['First', '-', '-']);
    assert.deepEqual(states(host), ['active/true', 'inactive/false', 'inactive/false']);
    await click(triggers(host)[1]);
    // The panel that leaves is gone in the same render; the next one starts its enter.
    assert.deepEqual(shown(host), ['-', 'Second', '-']);
    assert.match(panels(host)[1].className, /^mt-6 (opacity-0 translate-x-\[calc\(var\(--nk-tab-dir,1\)\*0\.5rem\)\] transition-\[opacity,translate\] duration-standard ease-enter motion-reduce:transition-none|transition-\[opacity,translate\] duration-standard ease-enter motion-reduce:transition-none opacity-100 translate-x-0)$/);
    assert.equal(panels(host)[0].getAttribute('aria-hidden'), 'true');
    assert.equal(panels(host)[1].hasAttribute('aria-hidden'), false);
    await wait(80);
    await wait(80);
    assert.equal(panels(host)[1].className, 'mt-6');
    assert.deepEqual(states(host), ['inactive/false', 'active/true', 'inactive/false']);
    assert.deepEqual(heard, ['b']);
});

test('without a default tab, the first trigger is chosen once mounted, and v-model hears it once', async () => {
    const heard = [];
    const { host } = await render(() => tabs({ 'onUpdate:modelValue': (value) => heard.push(value) }));
    assert.deepEqual(shown(host), ['First', '-', '-']);
    assert.deepEqual(heard, ['a']);
});

test('v-model picks the tab, follows a click, and a parent that keeps its value keeps the tab', async () => {
    const tab = ref('b');
    const { host } = await render(() => tabs({ modelValue: tab.value, 'onUpdate:modelValue': (value) => (tab.value = value) }));
    assert.deepEqual(shown(host), ['-', 'Second', '-']);
    await click(triggers(host)[2]);
    assert.equal(tab.value, 'c');
    assert.deepEqual(shown(host), ['-', '-', 'Third']);
    tab.value = 'a';
    await settle();
    assert.deepEqual(shown(host), ['First', '-', '-']);
    await cleanup();
    const kept = [];
    const fixed = await render(() => tabs({ modelValue: 'b', 'onUpdate:modelValue': (value) => kept.push(value) }));
    await click(triggers(fixed.host)[0]);
    assert.deepEqual(kept, ['a']);
    assert.deepEqual(shown(fixed.host), ['-', 'Second', '-']);
});

test('1 and "1" are one tab (Blade picks no tab for numbers without a default)', async () => {
    const { host } = await render(() =>
        h(Tabs, null, () => [
            h(TabsList, null, () => [h(TabsTrigger, { value: 1 }, () => 'One'), h(TabsTrigger, { value: 2 }, () => 'Two')]),
            h(TabsContent, { value: '1' }, () => 'First'),
            h(TabsContent, { value: 2 }, () => 'Second'),
        ]),
    );
    assert.deepEqual(shown(host), ['First', '-']);
    assert.deepEqual(states(host), ['active/true', 'inactive/false']);
    assert.equal(triggers(host)[0].dataset.tabTrigger, '1');
    await click(triggers(host)[1]);
    assert.deepEqual(shown(host), ['-', 'Second']);
    assert.deepEqual(states(host), ['inactive/false', 'active/true']);
});

test('the next panel comes in from the side its trigger is on (--nk-tab-dir)', async () => {
    await withTabLayout(async () => {
        const { host } = await render(() => tabs({ defaultTab: 'b' }));
        const dir = () => host.firstElementChild.style.getPropertyValue('--nk-tab-dir');
        assert.equal(dir(), '1');
        await click(triggers(host)[0]);
        assert.equal(dir(), '-1');
        await click(triggers(host)[2]);
        assert.equal(dir(), '1');
    });
});

test('the indicator sits on the active trigger, glides to the next one, and keeps still under reduced motion', async () => {
    await withTabLayout(async (layout) => {
        const { host } = await render(() => tabs({ defaultTab: 'a' }));
        const indicator = host.querySelector('[data-slot=tab-indicator]');
        assert.equal(indicator.style.display, '');
        assert.equal(indicator.style.getPropertyValue('--nk-tab-x'), '10px');
        assert.equal(indicator.style.getPropertyValue('--nk-tab-w'), '60px');
        assert.equal(layout.glides.length, 0, 'no glide to the first tab');
        await click(triggers(host)[2]);
        assert.equal(indicator.style.getPropertyValue('--nk-tab-x'), '130px');
        assert.equal(layout.glides.length, 1);
        assert.deepEqual(layout.glides[0].options, { duration: 260, easing: 'linear(0, 0.18 12%, 0.42 24%, 0.64 38%, 0.82 52%, 0.94 66%, 1.02 78%, 1.035 88%, 1.01 94%, 1)' });
        assert.equal(layout.glides[0].keyframes[1]['--nk-tab-x'], '130px');
        layout.reduce = true;
        await click(triggers(host)[1]);
        assert.equal(indicator.style.getPropertyValue('--nk-tab-x'), '70px');
        assert.equal(layout.glides.length, 1);
    });
});

test('the indicator keeps up when the list resizes, without a glide', async () => {
    await withTabLayout(async (layout) => {
        const { host } = await render(() => tabs({ defaultTab: 'b' }));
        const indicator = host.querySelector('[data-slot=tab-indicator]');
        assert.equal(indicator.style.getPropertyValue('--nk-tab-w'), '60px');
        layout.width = 80;
        layout.resize();
        await settle();
        assert.equal(indicator.style.getPropertyValue('--nk-tab-x'), '90px');
        assert.equal(indicator.style.getPropertyValue('--nk-tab-w'), '80px');
        assert.equal(layout.glides.length, 0);
    });
});

test('the indicator stops watching sizes once its list is gone', async () => {
    await withTabLayout(async (layout) => {
        await render(() => tabs({ defaultTab: 'a' }));
        assert.ok(layout.observers.length > 0);
        await cleanup();
        assert.equal(layout.observers.length, 0);
    });
});

test('the tabs hand their variant to the list and the triggers; the list\'s and a trigger\'s own win; else the config\'s', async () => {
    const list = (host) => host.querySelector('[role=tablist]').className;
    let { host } = await render(() => tabs({ variant: 'pills', defaultTab: 'a' }));
    assert.match(list(host), /bg-surface-inset/);
    assert.match(triggers(host)[0].className, /data-\[state=active\]:text-neutral-950/);
    await cleanup();
    ({ host } = await render(() => tabs({ variant: 'pills', defaultTab: 'a' }, { variant: 'line' })));
    assert.match(list(host), /border-b/);
    assert.match(triggers(host)[0].className, /text-neutral-600/);
    await cleanup();
    ({ host } = await render(() => h(NeuraKitProvider, { config: { components: { tabs: { variant: 'pills', rounded: 'xl' } } } }, () => tabs({ defaultTab: 'a' }))));
    assert.match(list(host), /rounded-xl bg-surface-inset/);
    assert.match(host.querySelector('[data-slot=tab-indicator]').className, /rounded-xl/);
    await cleanup();
    ({ host } = await render(() =>
        h(Tabs, { defaultTab: 'a' }, () => [
            h(TabsList, null, () => [h(TabsTrigger, { value: 'a', variant: 'pills' }, () => 'A'), h(TabsTrigger, { value: 'b' }, () => 'B')]),
            h(TabsContent, { value: 'a' }, () => 'First'),
        ]),
    ));
    assert.match(triggers(host)[0].className, /rounded-lg/);
    assert.doesNotMatch(triggers(host)[1].className, /rounded/);
    await cleanup();
    ({ host } = await render(() => tabs({ variant: 'odd', defaultTab: 'a' })));
    assert.equal(host.querySelector('[data-slot=tab-indicator]') === null, true, 'no indicator for a variant without one');
});

test('a trigger\'s own listener runs too; a disabled trigger is disabled', async () => {
    const heard = [];
    const { host } = await render(() =>
        h(Tabs, { defaultTab: 'a' }, () => [
            h(TabsList, null, () => [h(TabsTrigger, { value: 'a' }, () => 'A'), h(TabsTrigger, { value: 'b', onClick: () => heard.push('own') }, () => 'B'), h(TabsTrigger, { value: 'c', disabled: true }, () => 'C')]),
            h(TabsContent, { value: 'a' }, () => 'First'),
            h(TabsContent, { value: 'b' }, () => 'Second'),
            h(TabsContent, { value: 'c' }, () => 'Third'),
        ]),
    );
    await click(triggers(host)[1]);
    assert.deepEqual(heard, ['own']);
    assert.deepEqual(shown(host), ['-', 'Second', '-']);
    assert.equal(triggers(host)[2].disabled, true);
});

// ---- Timeline ---------------------------------------------------------------------------

test('a timeline item draws an icon from any set in its disc, and only the parts it is given', async () => {
    const { host } = await render(() =>
        h(Timeline, { variant: 'horizontal', id: 'steps' }, () => [h(TimelineItem, { title: 'Shipped', icon: h('svg', { class: 'mine' }, [h('path')]), active: true }), h(TimelineItem)]),
    );
    assert.equal(host.firstElementChild.id, 'steps');
    const [shipped, bare] = host.querySelectorAll('.relative.pl-14');
    const icon = shipped.querySelector('svg');
    // Vue puts the icon's own class first, as for every icon the package draws.
    assert.deepEqual(icon.getAttribute('class').split(' ').sort(), ['mine', 'size-5']);
    assert.equal(icon.dataset.slot, 'icon');
    assert.match(icon.parentElement.className, /bg-fg border-fg text-surface size-10$/);
    assert.equal(shipped.querySelector('[data-slot=heading]').tagName, 'H4');
    assert.equal(bare.children.length, 1, 'no body without a title, a description, a date or children');
});

test('no errors or Vue warnings', () => {
    assert.deepEqual(errors, []);
});

after(teardown);
