import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanup, errors, h, kit, render, settle, teardown, until, Vue } from './support/dom.mjs';
import { checkServerComposer, checkHydratedComposer, checkServerGallery, checkHydratedGallery, checkServerColorPicker, checkHydratedColorPicker, checkServerPhoneInput, checkHydratedPhoneInput, checkServerAutocomplete, checkHydratedAutocomplete, checkServerCalendar, checkServerFlow, checkHydratedFlow, checkHydratedCalendar, checkServerTimePicker, checkHydratedTimePicker, checkServerFilters, checkHydratedFilters, checkServerEmojis, caretAsServed, checkHydratedEmojis, checkHydratedActions, checkHydratedAi, checkHydratedData, checkHydratedRings, checkHydratedTree, checkHydratedNumberField, checkHydratedTimeDial, checkHydratedDateReel, checkHydratedMentionInput, checkHydratedThemeSwitchers, checkServerThemeSwitchers, checkHydratedOrbs, checkServerOrbs, checkHydratedSignature, checkServerSignature, checkHydratedRuleBuilder, checkHydratedRuleIdsAgain, checkServerNumberFields, checkHydratedDisclosure, checkHydratedGroups, checkHydratedNavlist, checkHydratedRating, checkServerDatePicker, checkHydratedDatePicker, checkServerRecurrence, checkHydratedRecurrence, checkServerSelect, checkHydratedSelect, checkServerCommand, checkHydratedCommand, checkServerManagers, checkHydratedManagers, checkServerSpotlight, checkHydratedSpotlight, checkServerEditor, checkHydratedEditor, checkServerChart, checkHydratedChart, checkServerMap, checkHydratedMap, checkServerNetwork, checkHydratedNetwork, checkServerTable, checkHydratedTable, loadedTable, checkServerEventCalendar, checkHydratedEventCalendar, checkServerTimeGrid, checkHydratedTimeGrid } from '../../shared/test/ssr.mjs';
import { play, stubEditing, stubLines } from '../../shared/test/live.mjs';
import { actionsPage } from './support/actions.mjs';
import { groupsPage } from './support/groups.mjs';
import { stubContext2d, stubGeo } from '../../shared/test/graph-page.mjs';
import { composerPage, composerDefaultPage, galleryPage, colorPage, phonePage, autocompletePage, calendarPage, flowPage, timePage, filtersPage, emojiPage, aiPage, dataPage, dialPage, mentionPage, orbPage, signaturePage, themePage, reelPage, rulesPage, numberPage, ringsPage, treePage, datePage, recurrencePage, selectPage, commandPage, managersPage, spotlightPage, editorPage, chartPage, mapPage, tablePage, eventCalendarPage, timeGridPage } from './support/ai.mjs';
import { paste as pasteEvent } from '../../shared/test/rating.mjs';
import { fixture } from '../../shared/test/markup.mjs';
import { SERVED_NETWORK } from '../../shared/test/networks.mjs';

/** What the static components do past their markup: the avatar's image, the navbar's current page, the graph's day. */

const { Avatar, ContributionGraph, NavbarItem } = kit;
const { renderToString } = await import('vue/server-renderer');
const SSR = (vnode) => renderToString(Vue.createSSRApp({ render: () => vnode }));

/** Makes every <img> look as a browser shows an image that failed before the page's script ran. */
function brokenImages(decodes = false) {
    const proto = window.HTMLImageElement.prototype;
    const saved = ['complete', 'naturalWidth', 'decode'].map((name) => [name, Object.getOwnPropertyDescriptor(proto, name)]);
    Object.defineProperty(proto, 'complete', { configurable: true, get: () => true });
    Object.defineProperty(proto, 'naturalWidth', { configurable: true, get: () => 0 });
    Object.defineProperty(proto, 'decode', { configurable: true, value: () => (decodes ? Promise.resolve() : Promise.reject(new Error('broken'))) });

    return () => {
        for (const [name, descriptor] of saved) {
            if (descriptor) Object.defineProperty(proto, name, descriptor);
            else delete proto[name];
        }
    };
}

const tick = async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await settle();
};

test('an avatar image that fails goes, the initials stay, and a new address brings it back', async () => {
    const src = Vue.ref('/ada.png');
    const { host } = await render(() => h(Avatar, { name: 'Ada Lovelace', src: src.value }));
    const img = host.querySelector('img');
    assert.ok(img, 'the image is drawn');
    assert.equal(host.querySelector('span').getAttribute('aria-hidden'), 'true', 'the initials are behind it');

    img.dispatchEvent(new window.Event('error'));
    await settle();
    assert.equal(host.querySelector('img') === null, true, 'a broken image is removed');
    assert.equal(host.querySelector('span').textContent, 'AL', 'the initials show');

    src.value = '/ada-2.png';
    await settle();
    assert.equal(host.querySelector('img')?.getAttribute('src'), '/ada-2.png');
    await cleanup();
});

test('an avatar image that failed before the page ran is removed once mounted', async () => {
    const restore = brokenImages();
    try {
        const { host } = await render(() => h(Avatar, { name: 'Ada Lovelace', src: '/ada.png' }));
        await tick();
        assert.equal(host.querySelector('img') === null, true);
        assert.equal(host.querySelector('span').textContent, 'AL');
    } finally {
        restore();
        await cleanup();
    }
});

test('an image with no size of its own that decodes (an SVG) stays', async () => {
    const restore = brokenImages(true);
    try {
        const { host } = await render(() => h(Avatar, { name: 'Ada Lovelace', src: '/ada.svg' }));
        await tick();
        assert.ok(host.querySelector('img'));
    } finally {
        restore();
        await cleanup();
    }
});

test("an avatar's own icon is hidden from screen readers behind an image only", async () => {
    const star = () => h('svg', null, [h('path')]);
    const { host } = await render(() => h('div', null, [h(Avatar, { icon: star(), src: '/ada.png' }), h(Avatar, { icon: star() })]));
    const [behind, alone] = host.querySelectorAll('svg');
    assert.equal(behind.getAttribute('aria-hidden'), 'true');
    assert.equal(behind.getAttribute('data-slot'), 'icon');
    assert.equal(alone.hasAttribute('aria-hidden'), false);
    await cleanup();
});

test('a navbar item with no `active` follows the page address once mounted', async () => {
    window.history.replaceState(null, '', '/docs/');
    try {
        const { host } = await render(() =>
            h('nav', null, [h(NavbarItem, { href: '/docs', label: 'Docs' }), h(NavbarItem, { href: '/docs?tab=1', label: 'Query' }), h(NavbarItem, { href: '/blog', label: 'Blog' }), h(NavbarItem, { label: 'Menu' })]),
        );
        const marks = [...host.querySelectorAll('[data-slot=navlist-item]')].map((item) => item.getAttribute('data-active-link'));
        assert.deepEqual(marks, ['true', null, null, null]);
    } finally {
        window.history.replaceState(null, '', '/');
        await cleanup();
    }
});

test('a navbar item hydrates without a mismatch, then marks the current page', async () => {
    const app = () => Vue.createSSRApp({ render: () => h(NavbarItem, { href: '/', label: 'Home' }) });
    const html = await renderToString(app());
    assert.doesNotMatch(html, /\sdata-active-link=/, 'the server knows no address');

    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.equal(host.firstElementChild.getAttribute('data-active-link'), 'true');
    client.unmount();
    host.remove();
});

/** The page's day, as the graph reads a Date: its local year, month and day. */
const localDay = (at = new Date()) => `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`;
const year = { '2024-01-05': 3, '2024-02-01': 12, '2024-02-29': 1, '2024-03-10': 6, '2023-12-31': 9, '2023-11-30': 2, '2024-03-16': 50 };

test('a contribution graph ends on `today` when it has no `to`, and on the page\'s day without either', async () => {
    const graph = async (props) => SSR(h(ContributionGraph, { data: year, ...props }));
    const to = await graph({ to: '2024-03-15' });
    assert.match(to, /contributions in the last year/);
    assert.equal(await graph({ today: '2024-03-15' }), to, 'a day as text');
    assert.equal(await graph({ today: new Date(2024, 2, 15, 23, 30) }), to, 'a Date, read on its own day');
    assert.equal(await graph({ today: '2024-03-01', to: '2024-03-15' }), to, '`to` wins');
    assert.notEqual(await graph({ today: '2024-03-16' }), to);

    // Without either, the page's day; read twice, in case the day turned while rendering.
    for (let attempt = 0; attempt < 2; attempt++) {
        const before = localDay();
        const [plain, dated] = [await graph({}), await graph({ to: before })];
        if (localDay() !== before) continue;
        assert.equal(plain, dated);
        return;
    }
    assert.fail('the day kept turning');
});

test('a tooltip, a trail, a hover card and a popover hydrate without a mismatch, then run', async () => {
    const { Tooltip, Breadcrumbs, BreadcrumbsItem, HoverCard, HoverCardHeader, Popover, PopoverTrigger, PopoverOverlay } = kit;
    const problems = [];
    // What a template compiles to: kebab-case props, `current` written bare (''), slot text.
    const app = () => {
        const made = Vue.createSSRApp({
            render: () =>
                h('div', null, [
                    h(Tooltip, { content: 'Run', delay: 0 }, () => h('button', { type: 'button' }, 'Go')),
                    h(Breadcrumbs, { 'max-items': 3 }, () => ['A', 'B', 'C', 'D', 'E'].map((label, i) => h(BreadcrumbsItem, { key: label, href: `/${i}`, ...(label === 'B' ? { current: '' } : {}) }, () => label))),
                    h(Breadcrumbs, { responsive: false, truncate: true }, () => [h(BreadcrumbsItem, { href: '/', options: ['Acme', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Eta'] }, () => 'Acme'), h(BreadcrumbsItem, null, () => 'Page')]),
                    h(HoverCard, { delay: 0, 'close-delay': 0 }, { trigger: () => h('a', { href: '/ada' }, 'Ada'), default: () => h(HoverCardHeader, { title: 'Ada Lovelace' }) }),
                    h(Popover, { 'on-hover': false }, () => [h(PopoverTrigger, null, () => 'Open'), h(PopoverOverlay, null, () => 'Hello')]),
                ]),
        });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    assert.match(html, /data-bc-current/, 'the bare `current` counts');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    assert.equal(host.querySelector('[aria-current=page]')?.textContent.trim(), 'B', 'the item marked current is the page');
    const trigger = host.querySelector('[data-slot=tooltip] button');
    assert.ok(/nk-tooltip-/.test(trigger.getAttribute('aria-describedby') ?? ''), 'described by its tip');
    const toggle = host.querySelector('.nk-bc-switch');
    toggle.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    await settle();
    assert.equal(toggle.getAttribute('aria-expanded'), 'true');
    // The hover card's card goes to the body once on the page; the popover opens on a click.
    assert.match(document.querySelector('[data-slot=hover-card-content]')?.textContent ?? '', /Ada Lovelace/, 'the card in the body');
    const opener = host.querySelector('.cursor-pointer');
    opener.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 50));
    await settle();
    assert.notEqual(opener.nextElementSibling.style.display, 'none', 'the popover open');
    client.unmount();
    host.remove();
    assert.ok(!document.querySelector('[data-slot=hover-card-content]'), 'the card went with it');
});

test('a dropdown, a portaled dropdown and a context menu hydrate without a mismatch, then open', async () => {
    const { Dropdown, DropdownItem, DropdownSubmenu, ContextMenu, ContextMenuItem } = kit;
    const problems = [];
    const app = () => {
        const made = Vue.createSSRApp({
            render: () =>
                h('div', null, [
                    h(Dropdown, { button: 'Go' }, () => [h(DropdownItem, null, () => 'Rename'), h(DropdownSubmenu, { label: 'Move' }, () => h(DropdownItem, null, () => 'Inbox'))]),
                    h(Dropdown, { button: 'Far', portal: true }, () => h(DropdownItem, null, () => 'Away')),
                    h(ContextMenu, null, { default: () => h('div', null, 'Area'), content: () => h(ContextMenuItem, { label: 'Copy' }) }),
                ]),
        });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    assert.match(html, /role="menu"/, 'the server drew the page');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    const [near, far] = host.querySelectorAll('.rounded-field');
    near.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
    await settle();
    assert.ok(await until(() => near.nextElementSibling?.style.display !== 'none'), 'the dropdown opens');
    const away = [...document.body.children].find((el) => el.getAttribute('role') === 'menu');
    assert.match(away?.textContent ?? '', /Away/, 'the portaled panel in the body');
    far.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
    await settle();
    assert.ok(await until(() => away.style.display !== 'none'), 'and it opens');
    const area = host.querySelector('.inline-block');
    area.firstElementChild.dispatchEvent(new window.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 12, clientY: 8 }));
    await settle();
    const menu = [...document.body.children].find((el) => /Copy/.test(el.textContent) && el.classList.contains('fixed'));
    assert.ok(menu && (await until(() => menu.style.display !== 'none')), 'the context menu opens in the body');
    assert.deepEqual([menu.style.left, menu.style.top], ['12px', '8px']);
    client.unmount();
    host.remove();
    assert.ok(![...document.body.children].some((el) => /Away|Copy/.test(el.textContent)), 'what went to the body went with them');
});

test('an input and a textarea hydrate without a mismatch, then their buttons and their height work', async () => {
    const { Input, Textarea } = kit;
    const problems = [];
    const value = Vue.ref('hunter2');
    const app = () => {
        const made = Vue.createSSRApp({
            render: () =>
                h('div', null, [
                    h(Input, { name: 'password', type: 'password', clearable: true, copyable: true, revealable: true, prefix: 'key', modelValue: value.value, 'onUpdate:modelValue': (next) => (value.value = next) }),
                    h(Textarea, { name: 'bio', modelValue: 'Hello' }),
                ]),
        });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    assert.match(html, /data-control-id="input"/, 'the server drew the page');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    const input = host.querySelector('input');
    const [, clear, reveal] = host.querySelectorAll('[data-slot=input-actions] > button');
    reveal.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
    await settle();
    assert.equal(input.type, 'text', 'revealed');
    clear.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
    await settle();
    assert.deepEqual([input.value, value.value], ['', ''], 'cleared, v-model too');
    const area = host.querySelector('textarea');
    Object.defineProperty(area, 'scrollHeight', { value: 130, configurable: true });
    area.dispatchEvent(new window.Event('input', { bubbles: true }));
    await settle();
    assert.equal(area.style.height, '130px', 'fitted');
    client.unmount();
    host.remove();
});

test('a checkbox, a radio group and a switch hydrate without a mismatch, then toggle', async () => {
    const { Checkbox, CheckboxGroup, RadioGroup, RadioItem, Switch } = kit;
    const problems = [];
    const app = () => {
        const made = Vue.createSSRApp({
            render: () =>
                h('form', null, [
                    h(Checkbox, { name: 'terms', label: 'Terms', description: 'Read them', defaultChecked: true }),
                    h(Checkbox, { label: 'All', indeterminate: true }),
                    h(CheckboxGroup, { variant: 'cards', defaultValue: ['b'] }, () => [h(Checkbox, { value: 'a', label: 'A' }), h(Checkbox, { value: 'b', label: 'B' })]),
                    h(RadioGroup, { label: 'Plan', defaultValue: 'pro' }, () => [h(RadioItem, { value: 'free', label: 'Free' }), h(RadioItem, { value: 'pro', label: 'Pro' })]),
                    h(Switch, { name: 'notify', label: 'Notify' }),
                ]),
        });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    assert.match(html, /role="radiogroup"/, 'the server drew the page');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    const click = async (el) => {
        el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
        await settle();
    };
    const [terms, all] = host.querySelectorAll('[data-slot=checkbox-indicator]');
    const label = host.querySelector('[data-slot=checkbox-label]');
    assert.ok(host.ownerDocument.getElementById(terms.getAttribute('aria-labelledby')) === label, 'the label the server named is the one on the page');
    await click(terms);
    await click(all);
    assert.deepEqual([terms.getAttribute('aria-checked'), all.getAttribute('aria-checked')], ['false', 'true']);
    const cards = host.querySelectorAll('[data-slot=checkbox-group] [data-slot=checkbox-wrapper] > [role=checkbox]');
    await click(cards[0]);
    assert.deepEqual([...cards].map((card) => card.getAttribute('aria-checked')), ['true', 'true']);
    const radios = host.querySelectorAll('input[type=radio]');
    await click(host.querySelector(`label[for="${radios[0].id}"]`));
    assert.deepEqual([...radios].map((radio) => radio.checked), [true, false]);
    const button = host.querySelector('button[role=switch]');
    await click(button);
    assert.equal(button.getAttribute('aria-checked'), 'true');
    assert.equal(host.querySelector('input[name=notify]').value, '1');
    client.unmount();
    host.remove();
});

test('an accordion, tabs and a timeline hydrate without a mismatch, then open, shut and switch', async () => {
    const { Accordion, AccordionItem, Tabs, TabsList, TabsTrigger, TabsContent, Timeline, TimelineItem } = kit;
    const problems = [];
    const tabs = (props) =>
        h(Tabs, props, () => [
            h(TabsList, null, () => [h(TabsTrigger, { value: 'a' }, () => 'A'), h(TabsTrigger, { value: 'b' }, () => 'B')]),
            h(TabsContent, { value: 'a' }, () => 'First'),
            h(TabsContent, { value: 'b' }, () => 'Second'),
        ]);
    const app = () => {
        const made = Vue.createSSRApp({
            render: () =>
                h('div', null, [
                    h(Accordion, null, () => [h(AccordionItem, { trigger: 'A', expanded: true }, () => 'One'), h(AccordionItem, { trigger: 'B' }, () => 'Two')]),
                    tabs({ id: 'given', defaultTab: 'b', variant: 'pills' }),
                    tabs({ id: 'none' }),
                    h(Timeline, null, () => [h(TimelineItem, { title: 'Ordered', date: 'Mon', completed: true })]),
                ]),
        });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    assert.match(html, /role="tablist"/, 'the server drew the page');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    const click = async (el) => {
        el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
        await settle();
    };
    const pause = async (ms) => {
        await new Promise((resolve) => setTimeout(resolve, ms));
        await settle();
    };
    await checkHydratedDisclosure(host, click, pause);
    client.unmount();
    host.remove();
});

test('a rating and a one-time code hydrate without a mismatch, then take a click, a key and a paste', async () => {
    const { Rating, Otp, OtpInput, OtpSeparator } = kit;
    const problems = [];
    const app = () => {
        const made = Vue.createSSRApp({
            render: () =>
                h('div', null, [
                    h(Rating, { id: 'rate', name: 'score', defaultValue: 4.3, labels: true }),
                    h(Rating, { id: 'fixed', readonly: true, modelValue: 4.3, count: 87 }),
                    h(Otp, { id: 'code', name: 'code', defaultValue: '12' }),
                    h(Otp, { id: 'pin' }, () => [h(OtpInput), h(OtpInput), h(OtpSeparator), h(OtpInput)]),
                ]),
        });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    assert.match(html, /role="slider"/, 'the server drew the page');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    const fire = async (el, event) => {
        el.dispatchEvent(event);
        await settle();
    };
    await checkHydratedRating(host, {
        click: (el) => fire(el, new window.MouseEvent('click', { bubbles: true, cancelable: true })),
        type: (el, value) => {
            Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(el, value);
            return fire(el, new window.Event('input', { bubbles: true }));
        },
        paste: (el, text) => fire(el, pasteEvent(el, text)),
        pause: async (ms) => {
            await new Promise((resolve) => setTimeout(resolve, ms));
            await settle();
        },
    });
    client.unmount();
    host.remove();
});

test('a navigation list hydrates without a mismatch, then marks the page and folds a group', async () => {
    const { Navlist, NavlistGroup, NavlistItem } = kit;
    const problems = [];
    const app = () => {
        const made = Vue.createSSRApp({
            render: () =>
                h('div', null, [
                    h(Navlist, { id: 'side', currentUrl: 'https://app.test/inbox' }, () => [
                        h(NavlistItem, { href: '/inbox', label: 'Inbox', badge: 3 }),
                        h(NavlistGroup, { label: 'Mail', collapsable: true }, () => [h(NavlistItem, { href: '/drafts', label: 'Drafts' }), h(NavlistItem, { href: '/sent', label: 'Sent' })]),
                    ]),
                    h(Navlist, { id: 'plain' }, () => [h(NavlistItem, { href: '/', label: 'Home' })]),
                ]),
        });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    assert.match(html, /data-slot="navlist"/, 'the server drew the page');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    await checkHydratedNavlist(host, {
        click: async (el) => {
            el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
            await settle();
        },
        pause: async (ms) => {
            await new Promise((resolve) => setTimeout(resolve, ms));
            await settle();
        },
    });
    client.unmount();
    host.remove();
});

test('an action button, a split button and a confirm morph hydrate without a mismatch, then run', async () => {
    const problems = [];
    const app = () => {
        const made = Vue.createSSRApp({ render: actionsPage(kit, h) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    assert.match(html, /class="nk-confirm/, 'the server drew the page');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    await checkHydratedActions(host, {
        click: async (el) => {
            el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
            await settle();
        },
        pause: async (ms) => {
            await new Promise((resolve) => setTimeout(resolve, ms));
            await settle();
        },
    });
    client.unmount();
    host.remove();
});

test('the AI widgets hydrate without a mismatch, then measure, open, say they are done and fold', async () => {
    stubLines(window);
    const problems = [];
    const app = () => {
        const made = Vue.createSSRApp({ render: aiPage(kit, h) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    assert.match(html, /class="nk-ws/, 'the server drew the page');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const heard = [];
    const hear = (event) => heard.push(`${event.type}: ${JSON.stringify(event.detail)}`);
    for (const name of ['web-search-done', 'todo-list-done']) document.addEventListener(name, hear);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    await checkHydratedAi(host, {
        heard,
        click: async (el) => {
            el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
            await settle();
        },
        pause: async (ms) => {
            await new Promise((resolve) => setTimeout(resolve, ms));
            await settle();
        },
    });
    for (const name of ['web-search-done', 'todo-list-done']) document.removeEventListener(name, hear);
    client.unmount();
    host.remove();
});

test('the JSON viewer hydrates without a mismatch, then highlights, shuts and searches', async () => {
    const problems = [];
    const app = () => {
        const made = Vue.createSSRApp({ render: dataPage(kit, h) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    assert.match(html, /class="nk-json-row/, 'the server drew the rows');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    await checkHydratedData(host, {
        click: async (el) => {
            el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
            await settle();
        },
        type: async (input, text) => {
            Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(input, text);
            input.dispatchEvent(new window.Event('input', { bubbles: true }));
            await settle();
        },
        pause: async (ms) => {
            await new Promise((resolve) => setTimeout(resolve, ms));
            await settle();
        },
    });
    client.unmount();
    host.remove();
});

test("the number field's server text is Blade's: its figure, its affixes and its input's value", async () => {
    const cases = fixture.filter((entry) => entry.component === 'number-field');
    assert.ok(cases.length > 10);
    const parse = (html) => {
        const box = document.createElement('div');
        box.innerHTML = html;
        return box;
    };
    await checkServerNumberFields((props) => SSR(h(kit.NumberField, props)), cases, parse);
});

test('the number field hydrates without a mismatch, then draws its digits and steps', async () => {
    const problems = [];
    const heard = [];
    const app = () => {
        const made = Vue.createSSRApp({ render: numberPage(kit, h, (value) => heard.push(value)) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    assert.match(html, /role="spinbutton"/, 'the server drew the field');
    assert.match(html, / value="2"/, 'the input written');
    assert.doesNotMatch(html, /nk-num-column/, 'and no digits');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    await checkHydratedNumberField(host, {
        heard,
        key: async (el, name) => {
            el.dispatchEvent(new window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
            await settle();
        },
    });
    client.unmount();
    host.remove();
});

test('the date reel hydrates without a mismatch, its reels built in the browser, then turns', async () => {
    const problems = [];
    const heard = [];
    const app = () => {
        const made = Vue.createSSRApp({ render: reelPage(kit, h, (value) => heard.push(value)) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    assert.match(html, /<div class="nk-reel-stage"><\/div>/, 'the server left the stage empty, as Blade does');
    assert.doesNotMatch(html, /nk-reel-chip/, 'and the quick picks to the browser');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    await checkHydratedDateReel(host, {
        heard,
        key: async (el, name) => {
            el.dispatchEvent(new window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
            await settle();
        },
    });
    client.unmount();
    host.remove();
});

test('the mention input hydrates without a mismatch, its mirror painted in the browser, then takes a mention', async () => {
    stubEditing(window);
    const problems = [];
    const heard = [];
    const app = () => {
        const made = Vue.createSSRApp({ render: mentionPage(kit, h, (value) => heard.push(value)) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    assert.match(html, /<div class="nk-mention-mirror" aria-hidden="true"><\/div>/, 'the server left the mirror empty, as Blade does');
    assert.match(html, />Hi @Alice Martin<\/textarea>/, 'and wrote the text in the field');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    await checkHydratedMentionInput(host, { heard, play: (el, steps) => play(el, steps, { wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)) }) });
    client.unmount();
    host.remove();
});

test('the orbs and the preloader hydrate without a mismatch, then start', async () => {
    const problems = [];
    const app = () => {
        const made = Vue.createSSRApp({ render: orbPage(kit, h) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    checkServerOrbs(html);
    delete window.NeuraKitPreloader;
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    await checkHydratedOrbs(host, {
        call: async (fn) => {
            fn();
            await settle();
        },
        until,
    });
    client.unmount();
    host.remove();
});

test('the signature pad hydrates without a mismatch, then places its glides and draws', async () => {
    const problems = [];
    const heard = [];
    const app = () => {
        const made = Vue.createSSRApp({ render: signaturePage(kit, h, (svg) => heard.push(svg)) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    checkServerSignature(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    await checkHydratedSignature(host, {
        call: async (fn) => {
            fn();
            await settle();
        },
        until,
        heard,
    });
    client.unmount();
    host.remove();
});

test('the charts hydrate without a mismatch, then draw', async () => {
    const problems = [];
    const charts = [];
    const refs = [0, 1].map((i) => (chart) => chart && (charts[i] = chart));
    const app = () => {
        const made = Vue.createSSRApp({ render: chartPage(kit, h, refs) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    checkServerChart(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const canvas = host.querySelector('canvas');
    const { getContext } = window.HTMLCanvasElement.prototype;
    stubContext2d(window);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    assert.equal(host.querySelector('canvas'), canvas, "the server's canvas");
    await checkHydratedChart(host, charts);
    client.unmount();
    host.remove();
    window.HTMLCanvasElement.prototype.getContext = getContext;
});

test('the map hydrates without a mismatch, then draws', async () => {
    const problems = [];
    const app = () => {
        const made = Vue.createSSRApp({ render: mapPage(kit, h) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    checkServerMap(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const viewport = host.querySelector('.nk-map-viewport');
    const { fetch } = globalThis;
    const geo = stubGeo(window);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    assert.equal(host.querySelector('.nk-map-viewport'), viewport, "the server's viewport");
    await checkHydratedMap(host, {
        call: async (fn) => {
            fn();
            await settle();
        },
        until,
    });
    assert.deepEqual(geo.asked, ['/divisions.json']);
    client.unmount();
    host.remove();
    window.fetch = globalThis.fetch = fetch;
});

test('the network map hydrates without a mismatch, then draws', async () => {
    const problems = [];
    const app = () => {
        const made = Vue.createSSRApp({ render: () => h('div', null, [h(kit.NetworkMap, SERVED_NETWORK)]) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    checkServerNetwork(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const viewport = host.querySelector('.nk-network-viewport');
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    assert.ok(host.querySelector('.nk-network-viewport') === viewport, "the server's viewport");
    await checkHydratedNetwork(host, {
        call: async (fn) => {
            fn();
            await settle();
        },
    });
    client.unmount();
    host.remove();
});

for (const [name, draw] of [['its v-model', composerPage], ['its default text', composerDefaultPage]])
test(`the composer hydrates without a mismatch, then fits its text and sends it (${name})`, async () => {
    const problems = [];
    const sent = [];
    const app = () => {
        const made = Vue.createSSRApp({ render: draw(kit, h, (text) => sent.push(text)) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    checkServerComposer(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    await checkHydratedComposer(host, {
        call: async (fn) => {
            fn();
            await settle();
        },
        until,
        sent,
    });
    client.unmount();
    host.remove();
});

test('the image gallery hydrates without a mismatch, then opens its viewer', async () => {
    const problems = [];
    const app = () => {
        const made = Vue.createSSRApp({ render: galleryPage(kit, h) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    checkServerGallery(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    await checkHydratedGallery(host, {
        call: async (fn) => {
            fn();
            await settle();
        },
        until,
    });
    client.unmount();
    host.remove();
});

test('the color picker hydrates without a mismatch, then picks and reads', async () => {
    const problems = [];
    const app = () => {
        const made = Vue.createSSRApp({ render: colorPage(kit, h) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    checkServerColorPicker(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    await checkHydratedColorPicker(host, {
        call: async (fn) => {
            fn();
            await settle();
        },
        until,
    });
    client.unmount();
    host.remove();
});

test('the autocomplete and the tags input hydrate without a mismatch, then pick and take a tag', async () => {
    const problems = [];
    const app = () => {
        const made = Vue.createSSRApp({ render: autocompletePage(kit, h) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    checkServerAutocomplete(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    await checkHydratedAutocomplete(host, {
        call: async (fn) => {
            fn();
            await settle();
        },
        until,
    });
    client.unmount();
    host.remove();
});

test('the calendar hydrates without a mismatch, its months drawn in the browser, then picks', async () => {
    const problems = [];
    const heard = [];
    const app = () => {
        const made = Vue.createSSRApp({ render: calendarPage(kit, h, (value) => heard.push(value)) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    checkServerCalendar(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    await checkHydratedCalendar(host, {
        heard,
        call: async (fn) => {
            fn();
            await settle();
        },
        until,
    });
    client.unmount();
    host.remove();
});

test('the flow hydrates without a mismatch, its nodes drawn in the browser, then chosen', async () => {
    const problems = [];
    const heard = [];
    const app = () => {
        const made = Vue.createSSRApp({ render: flowPage(kit, h, (detail) => heard.push(detail)) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    checkServerFlow(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    await checkHydratedFlow(host, {
        heard,
        call: async (fn) => {
            fn();
            await settle();
        },
        until,
    });
    client.unmount();
    host.remove();
});

test('the time picker and its columns hydrate without a mismatch, their times drawn in the browser, then pick', async () => {
    const problems = [];
    const heard = [];
    const app = () => {
        const made = Vue.createSSRApp({ render: timePage(kit, h, (value) => heard.push(value)) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    checkServerTimePicker(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    await checkHydratedTimePicker(host, {
        heard,
        call: async (fn) => {
            fn();
            await settle();
        },
        until,
    });
    client.unmount();
    host.remove();
});

test('the date picker hydrates without a mismatch, its day written in the browser, then picks', async () => {
    const problems = [];
    const heard = [];
    const app = () => {
        const made = Vue.createSSRApp({ render: datePage(kit, h, (value) => heard.push(value)) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    checkServerDatePicker(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    await checkHydratedDatePicker(host, {
        heard,
        call: async (fn) => {
            fn();
            await settle();
        },
        until,
    });
    client.unmount();
    host.remove();
});

test('the recurrence editor hydrates without a mismatch, its sentence and dates drawn in the browser, then changes', async () => {
    const problems = [];
    const heard = [];
    const app = () => {
        const made = Vue.createSSRApp({ render: recurrencePage(kit, h, (value) => heard.push(value)) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    checkServerRecurrence(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    await checkHydratedRecurrence(host, {
        heard,
        call: async (fn) => {
            fn();
            await settle();
        },
        until,
    });
    client.unmount();
    host.remove();
});

test('the phone input hydrates without a mismatch, then picks a country', async () => {
    const problems = [];
    const app = () => {
        const made = Vue.createSSRApp({ render: phonePage(kit, h) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    checkServerPhoneInput(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    await checkHydratedPhoneInput(host, {
        call: async (fn) => {
            fn();
            await settle();
        },
        until,
    });
    client.unmount();
    host.remove();
});

test('the theme switchers hydrate without a mismatch, then read the page and mark its theme', async () => {
    const problems = [];
    const app = () => {
        const made = Vue.createSSRApp({ render: themePage(kit, h) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    checkServerThemeSwitchers(html);
    localStorage.setItem('theme', 'dark');
    delete window.__nkTheme;
    const heard = [];
    const listen = (event) => heard.push(`theme-changed: ${JSON.stringify(event.detail)}`);
    window.addEventListener('theme-changed', listen);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    await checkHydratedThemeSwitchers(host, {
        heard,
        click: async (el) => {
            el.click();
            await settle();
        },
    });
    client.unmount();
    host.remove();
    window.removeEventListener('theme-changed', listen);
    localStorage.clear();
    document.documentElement.classList.remove('dark');
});

test('the time dial hydrates without a mismatch, its weekday drawn in the browser, then steps', async () => {
    const problems = [];
    const heard = [];
    const app = () => {
        const made = Vue.createSSRApp({ render: dialPage(kit, h, (value) => heard.push(value)) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    assert.match(html, /role="slider"/, 'the server drew the dial');
    assert.match(html, /<p class="nk-dial-day"><\/p>/, 'and no weekday: the server does not know the browser\'s language');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    await checkHydratedTimeDial(host, {
        heard,
        key: async (el, name) => {
            el.dispatchEvent(new window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
            await settle();
        },
    });
    client.unmount();
    host.remove();
});

test('the rule builder hydrates without a mismatch, the ids it made on the server kept, then takes rules', async () => {
    const problems = [];
    const heard = [];
    const app = () => {
        const made = Vue.createSSRApp({ render: rulesPage(kit, h, (value) => heard.push(value)) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    assert.match(html, /nk-rule-builder-when/, 'the server drew the builder');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    await checkHydratedRuleBuilder(host, {
        heard,
        click: async (el) => {
            el.click();
            await settle();
        },
    });
    client.unmount();
    host.remove();

    // Saved, then given back to a page drawn the same way: the same instance id, the ids it made held.
    const given = heard.at(-1);
    const again = () => {
        const made = Vue.createSSRApp({ render: rulesPage(kit, h, undefined, given) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const next = document.createElement('div');
    next.innerHTML = await renderToString(again());
    document.body.appendChild(next);
    const second = again();
    second.mount(next);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch, given back');
    await checkHydratedRuleIdsAgain(next, {
        given,
        click: async (el) => {
            el.click();
            await settle();
        },
    });
    second.unmount();
    next.remove();

    // Drawn empty, then given the saved value by the app (fetched once mounted): the same again.
    const model = Vue.shallowRef(null);
    const empty = () => {
        const made = Vue.createSSRApp({ render: rulesPage(kit, h, undefined, undefined, model) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const third = document.createElement('div');
    third.innerHTML = await renderToString(empty());
    document.body.appendChild(third);
    const late = empty();
    late.mount(third);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch, empty');
    model.value = given;
    await settle();
    await checkHydratedRuleIdsAgain(third, {
        given,
        click: async (el) => {
            el.click();
            await settle();
        },
    });
    late.unmount();
    third.remove();
});

test('the tree hydrates without a mismatch, then shuts a folder and selects a row', async () => {
    const problems = [];
    const app = () => {
        const made = Vue.createSSRApp({ render: treePage(kit, h) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    assert.match(html, /role="treeitem"/, 'the server drew the rows');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const heard = [];
    const hear = (event) => heard.push(`${event.type}: ${JSON.stringify(event.detail)}`);
    document.addEventListener('tree:select', hear);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    await checkHydratedTree(host, {
        heard,
        click: async (el) => {
            el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
            await settle();
        },
    });
    document.removeEventListener('tree:select', hear);
    client.unmount();
    host.remove();
});

test('the activity rings hydrate without a mismatch, then draw, fill and change day', async () => {
    const problems = [];
    const app = () => {
        const made = Vue.createSSRApp({ render: ringsPage(kit, h) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    assert.match(html, /class="nk-rings-svg/, 'the server drew the face');
    assert.doesNotMatch(html, /nk-rings-row/, 'and no figure');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const heard = [];
    const hear = (event) => heard.push(`${event.type}: ${JSON.stringify(event.detail)}`);
    document.addEventListener('activity-rings-day', hear);
    const matchMedia = window.matchMedia;
    window.matchMedia = (query) => ({ matches: query.includes('reduce'), media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    await checkHydratedRings(host, {
        heard,
        click: async (el) => {
            el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
            await settle();
        },
        pause: async (ms) => {
            await new Promise((resolve) => setTimeout(resolve, ms));
            await settle();
        },
    });
    window.matchMedia = matchMedia;
    document.removeEventListener('activity-rings-day', hear);
    client.unmount();
    host.remove();
});

test('an expanding group and a button group hydrate without a mismatch, then run', async () => {
    const problems = [];
    const app = () => {
        const made = Vue.createSSRApp({ render: groupsPage(kit, h) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    assert.match(html, /class="nk-group/, 'the server drew the page');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    await checkHydratedGroups(host, {
        click: async (el) => {
            el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
            await settle();
        },
        pause: async (ms) => {
            await new Promise((resolve) => setTimeout(resolve, ms));
            await settle();
        },
    });
    client.unmount();
    host.remove();
});

test('the select hydrates without a mismatch, its label drawn in the browser, then picks', async () => {
    const problems = [];
    const app = () => {
        const made = Vue.createSSRApp({ render: selectPage(kit, h) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    checkServerSelect(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    await checkHydratedSelect(host, {
        call: async (fn) => {
            fn();
            await settle();
        },
        until,
    });
    client.unmount();
    host.remove();
});

test('the command palette hydrates without a mismatch, its rows drawn in the browser, then runs one', async () => {
    const problems = [];
    const heard = [];
    const app = () => {
        const made = Vue.createSSRApp({ render: commandPage(kit, h, (id) => heard.push(id)) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    checkServerCommand(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    await checkHydratedCommand(host, {
        call: async (fn) => {
            fn();
            await settle();
        },
        until,
        heard,
    });
    client.unmount();
    host.remove();
});

test('the modal and sideover managers hydrate without a mismatch, then open and close', async () => {
    const problems = [];
    const app = () => {
        const made = Vue.createSSRApp({ render: managersPage(kit, h) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    checkServerManagers(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    await checkHydratedManagers(host, {
        call: async (fn) => {
            fn();
            await settle();
        },
        until,
    });
    client.unmount();
    host.remove();
});

test('the spotlight hydrates without a mismatch, then opens, finds and closes', async () => {
    const problems = [];
    const app = () => {
        const made = Vue.createSSRApp({ render: spotlightPage(kit, h) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    checkServerSpotlight(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    await checkHydratedSpotlight(host, {
        call: async (fn) => {
            fn();
            await settle();
        },
        until,
    });
    client.unmount();
    host.remove();
});

test('a table hydrates without a mismatch, then sorts, ticks and is edited; one that loads asks for its rows', async () => {
    const { default: fr } = await import('@neura-kit/core/lang/fr');
    const [problems, heard, asked] = [[], [], []];
    const app = () => {
        const made = Vue.createSSRApp({ render: tablePage(kit, h, fr, { heard: (request) => heard.push(request), load: async (request) => (asked.push(request), loadedTable()) }) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    checkServerTable(html, asked);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    await checkHydratedTable(host, {
        call: async (fn) => {
            fn();
            await settle();
        },
        until,
        heard,
        asked,
    });
    client.unmount();
    host.remove();
});

test('the filters hydrate without a mismatch, the ids the server made kept, then one is added and one removed', async () => {
    const problems = [];
    const heard = [];
    const app = () => {
        const made = Vue.createSSRApp({ render: filtersPage(kit, h, (value) => heard.push(value)) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    checkServerFilters(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const ids = JSON.parse(host.querySelector('input[type=hidden]').value).map(({ id }) => id);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    await checkHydratedFilters(host, {
        heard,
        ids,
        until,
        call: async (fn) => {
            fn();
            await settle();
        },
    });
    client.unmount();
    host.remove();
});

test('the emoji picker hydrates without a mismatch, its emojis drawn in the browser, then picks', async () => {
    const problems = [];
    const heard = [];
    const app = () => {
        const made = Vue.createSSRApp({ render: emojiPage(kit, h, (value) => heard.push(value)) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    checkServerEmojis(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    caretAsServed(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    await checkHydratedEmojis(host, {
        heard,
        until,
        call: async (fn) => {
            fn();
            await settle();
        },
    });
    client.unmount();
    host.remove();
});

test('no errors or Vue warnings', () => {
    assert.deepEqual(errors, []);
});

// A failing case still unmounts: what it left in the body would fail every case after it.
afterEach(cleanup);
after(teardown);

test('the editor hydrates without a mismatch, its document drawn in the browser, then a list is made', async () => {
    const problems = [];
    const heard = [];
    const app = () => {
        const made = Vue.createSSRApp({ render: editorPage(kit, h, (value) => heard.push(value)) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    checkServerEditor(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    await checkHydratedEditor(host, {
        heard,
        call: async (fn) => {
            fn();
            await settle();
        },
        until,
    });
    client.unmount();
    host.remove();
});

test('the event calendar hydrates without a mismatch, its days drawn in the browser, then moves', async () => {
    const problems = [];
    const heard = [];
    const app = () => {
        const made = Vue.createSSRApp({ render: eventCalendarPage(kit, h, (range) => heard.push(range)) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    checkServerEventCalendar(html);
    assert.deepEqual(heard, [], 'a server tells nothing');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    await checkHydratedEventCalendar(host, {
        heard,
        call: async (fn) => {
            fn();
            await settle();
        },
    });
    client.unmount();
    host.remove();
});

test('the time grid hydrates without a mismatch, its slots painted in the browser, then takes a stroke', async () => {
    const problems = [];
    const heard = [];
    const app = () => {
        const made = Vue.createSSRApp({ render: timeGridPage(kit, h, (slots) => heard.push(slots)) });
        made.config.warnHandler = (message) => problems.push(message);
        made.config.errorHandler = (error) => problems.push(String(error));
        return made;
    };
    const html = await renderToString(app());
    checkServerTimeGrid(html);
    assert.deepEqual(heard, [], 'a server tells nothing');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const client = app();
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    await checkHydratedTimeGrid(host, {
        heard,
        call: async (fn) => {
            await fn();
            await settle();
        },
    });
    client.unmount();
    host.remove();
});
