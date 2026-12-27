import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { renderToString } from 'react-dom/server';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { stubContext2d, stubGeo } from '../../shared/test/graph-page.mjs';
import { composerPage, galleryPage, colorPage, phonePage, autocompletePage, calendarPage, flowPage, timePage, filtersPage, emojiPage, actionsPage, aiPage, dataPage, dialPage, mentionPage, orbPage, signaturePage, themePage, reelPage, numberPage, rulesPage, ringsPage, treePage, choicesPage, disclosurePage, fieldsPage, groupsPage, menusPage, navlistPage, page, ratingPage, datePage, recurrencePage, selectPage, commandPage, managersPage, spotlightPage, editorPage, chartPage, mapPage, networkPage, tablePage, eventCalendarPage, timeGridPage } from './support/hydrated-trail.mjs';
import { checkServerComposer, checkHydratedComposer, checkServerGallery, checkHydratedGallery, checkServerColorPicker, checkHydratedColorPicker, checkServerPhoneInput, checkHydratedPhoneInput, checkServerAutocomplete, checkHydratedAutocomplete, checkServerCalendar, checkServerFlow, checkHydratedFlow, checkHydratedCalendar, checkServerTimePicker, checkHydratedTimePicker, checkServerFilters, checkHydratedFilters, checkServerEmojis, caretAsServed, checkHydratedEmojis, checkHydratedActions, checkHydratedAi, checkHydratedData, checkHydratedRings, checkHydratedTree, checkHydratedNumberField, checkHydratedTimeDial, checkHydratedDateReel, checkHydratedMentionInput, checkHydratedThemeSwitchers, checkServerThemeSwitchers, checkHydratedOrbs, checkServerOrbs, checkHydratedSignature, checkServerSignature, checkHydratedRuleBuilder, checkHydratedRuleIdsAgain, checkServerNumberFields, checkHydratedDisclosure, checkHydratedGroups, checkHydratedNavlist, checkHydratedRating, checkServerDatePicker, checkHydratedDatePicker, checkServerRecurrence, checkHydratedRecurrence, checkServerSelect, checkHydratedSelect, checkServerCommand, checkHydratedCommand, checkServerManagers, checkHydratedManagers, checkServerSpotlight, checkHydratedSpotlight, checkServerEditor, checkHydratedEditor, checkServerChart, checkHydratedChart, checkServerMap, checkHydratedMap, checkServerNetwork, checkHydratedNetwork, checkServerTable, checkHydratedTable, loadedTable, checkServerEventCalendar, checkHydratedEventCalendar, checkServerTimeGrid, checkHydratedTimeGrid } from '../../shared/test/ssr.mjs';
import { play, stubEditing, stubLines } from '../../shared/test/live.mjs';
import { fixture } from '../../shared/test/markup.mjs';
import { paste as pasteEvent } from '../../shared/test/rating.mjs';
import { act, cleanup, errors, fire, h, kit, React, render, teardown, until } from './support/dom.mjs';

/** What the static components do past their markup: the avatar's image, the navbar's current page, the graph's day. */

const { Avatar, ContributionGraph, NavbarItem } = kit;
const SSR = async (element) => renderToString(element);
const { hydrateRoot } = await import('react-dom/client');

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

test('an avatar image that fails goes, the initials stay, and a new address brings it back', async () => {
    const { host, rerender } = await render(h(Avatar, { name: 'Ada Lovelace', src: '/ada.png' }));
    const img = host.querySelector('img');
    assert.ok(img, 'the image is drawn');
    assert.equal(host.querySelector('span').getAttribute('aria-hidden'), 'true', 'the initials are behind it');

    await fire(img, new window.Event('error'));
    assert.equal(host.querySelector('img') === null, true, 'a broken image is removed');
    assert.equal(host.querySelector('span').textContent, 'AL', 'the initials show');

    await rerender(h(Avatar, { name: 'Ada Lovelace', src: '/ada-2.png' }));
    assert.equal(host.querySelector('img')?.getAttribute('src'), '/ada-2.png');
    await cleanup();
});

test('an avatar image that failed before the page ran is removed once mounted', async () => {
    const restore = brokenImages();
    try {
        const { host } = await render(h(Avatar, { name: 'Ada Lovelace', src: '/ada.png' }));
        await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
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
        const { host } = await render(h(Avatar, { name: 'Ada Lovelace', src: '/ada.svg' }));
        await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
        assert.ok(host.querySelector('img'));
    } finally {
        restore();
        await cleanup();
    }
});

test("an avatar's own icon is hidden from screen readers behind an image only", async () => {
    const star = h('svg', null, h('path'));
    const { host } = await render(h('div', null, h(Avatar, { icon: star, src: '/ada.png' }), h(Avatar, { icon: star })));
    const [behind, alone] = host.querySelectorAll('svg');
    assert.equal(behind.getAttribute('aria-hidden'), 'true');
    assert.equal(behind.getAttribute('data-slot'), 'icon');
    assert.equal(alone.hasAttribute('aria-hidden'), false);
    await cleanup();
});

test('a navbar item with no `active` follows the page address once mounted', async () => {
    window.history.replaceState(null, '', '/docs/');
    try {
        const { host } = await render(
            h('nav', null, h(NavbarItem, { href: '/docs', label: 'Docs' }), h(NavbarItem, { href: '/docs?tab=1', label: 'Query' }), h(NavbarItem, { href: '/blog', label: 'Blog' }), h(NavbarItem, { label: 'Menu' })),
        );
        const marks = [...host.querySelectorAll('[data-slot=navlist-item]')].map((item) => item.getAttribute('data-active-link'));
        assert.deepEqual(marks, ['true', null, null, null]);
    } finally {
        window.history.replaceState(null, '', '/');
        await cleanup();
    }
});

test('a navbar item hydrates without a mismatch, then marks the current page', async () => {
    const element = h(NavbarItem, { href: '/', label: 'Home' });
    const html = renderToString(element);
    assert.doesNotMatch(html, /\sdata-active-link=/, 'the server knows no address');

    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    let root;
    await act(async () => {
        root = hydrateRoot(host, element);
    });
    assert.equal(host.firstElementChild.getAttribute('data-active-link'), 'true');
    await act(async () => root.unmount());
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
    // The server's HTML from a process with no page, as a real server has none.
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url))], { encoding: 'utf8' });
    const element = page(h, kit);
    assert.match(html, /data-slot="breadcrumbs"/, 'the server drew the page');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const recovered = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, element, { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    // Hydrated, the handlers run: the tooltip names its tip, the switch menu opens.
    const trigger = host.querySelector('[data-slot=tooltip] button');
    assert.ok(/nk-tooltip-/.test(trigger.getAttribute('aria-describedby') ?? ''), 'described by its tip');
    const toggle = host.querySelector('.nk-bc-switch');
    await act(async () => toggle.dispatchEvent(new window.MouseEvent('click', { bubbles: true })));
    assert.equal(toggle.getAttribute('aria-expanded'), 'true');
    // The hover card's card goes to the body once on the page; the popover opens on a click.
    assert.match(document.querySelector('[data-slot=hover-card-content]')?.textContent ?? '', /Ada Lovelace/, 'the card in the body');
    const opener = host.querySelector('.cursor-pointer');
    await act(async () => opener.dispatchEvent(new window.MouseEvent('click', { bubbles: true })));
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    assert.notEqual(opener.nextElementSibling.style.display, 'none', 'the popover open');
    await act(async () => root.unmount());
    host.remove();
    assert.ok(!document.querySelector('[data-slot=hover-card-content]'), 'the card went with it');
});

test('a dropdown, a portaled dropdown and a context menu hydrate without a mismatch, then open', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'menus'], { encoding: 'utf8' });
    assert.match(html, /role="menu"/, 'the server drew the page');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const recovered = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, menusPage(h, kit), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    const [near, far] = host.querySelectorAll('.rounded-field');
    const panelIn = (button) => document.getElementById(button.nextElementSibling?.id || '') ?? null;
    await act(async () => near.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true })));
    assert.ok(await until(() => panelIn(near)?.style.display !== 'none'), 'the dropdown opens');
    const away = [...document.body.children].find((el) => el.getAttribute('role') === 'menu');
    assert.match(away?.textContent ?? '', /Away/, 'the portaled panel in the body');
    await act(async () => far.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true })));
    assert.ok(await until(() => away.style.display !== 'none'), 'and it opens');
    const area = host.querySelector('.inline-block');
    await act(async () => area.firstElementChild.dispatchEvent(new window.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 12, clientY: 8 })));
    const menu = [...document.body.children].find((el) => /Copy/.test(el.textContent) && el.classList.contains('fixed'));
    assert.ok(menu && (await until(() => menu.style.display !== 'none')), 'the context menu opens in the body');
    assert.deepEqual([menu.style.left, menu.style.top], ['12px', '8px']);
    await act(async () => root.unmount());
    host.remove();
    assert.ok(![...document.body.children].some((el) => /Away|Copy/.test(el.textContent)), 'what went to the body went with them');
});

test('an input and a textarea hydrate without a mismatch, then their buttons and their height work', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'fields'], { encoding: 'utf8' });
    assert.match(html, /data-control-id="input"/, 'the server drew the page');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const recovered = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, fieldsPage(h, kit), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    const input = host.querySelector('input');
    const [, clear, reveal] = host.querySelectorAll('[data-slot=input-actions] > button');
    await act(async () => reveal.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true })));
    assert.equal(input.type, 'text', 'revealed');
    await act(async () => clear.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true })));
    assert.equal(input.value, '', 'cleared');
    const area = host.querySelector('textarea');
    Object.defineProperty(area, 'scrollHeight', { value: 130, configurable: true });
    await act(async () => area.dispatchEvent(new window.Event('input', { bubbles: true })));
    assert.equal(area.style.height, '130px', 'fitted');
    await act(async () => root.unmount());
    host.remove();
});

test('a checkbox, a radio group and a switch hydrate without a mismatch, then toggle', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'choices'], { encoding: 'utf8' });
    assert.match(html, /role="radiogroup"/, 'the server drew the page');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const recovered = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, choicesPage(h, kit), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    const click = (el) => act(async () => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true })));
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
    await act(async () => root.unmount());
    host.remove();
});

test('an accordion, tabs and a timeline hydrate without a mismatch, then open, shut and switch', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'disclosure'], { encoding: 'utf8' });
    assert.match(html, /role="tablist"/, 'the server drew the page');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const recovered = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, disclosurePage(h, kit), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    const click = (el) => act(async () => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true })));
    const pause = (ms) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));
    await checkHydratedDisclosure(host, click, pause);
    await act(async () => root.unmount());
    host.remove();
});

test('an action button, a split button and a confirm morph hydrate without a mismatch, then run', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'actions'], { encoding: 'utf8' });
    assert.match(html, /class="nk-confirm/, 'the server drew the page');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const recovered = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, actionsPage(h, kit), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    await checkHydratedActions(host, {
        click: (el) => act(async () => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }))),
        pause: (ms) => act(() => new Promise((resolve) => setTimeout(resolve, ms))),
    });
    await act(async () => root.unmount());
    host.remove();
});

test('an expanding group and a button group hydrate without a mismatch, then run', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'groups'], { encoding: 'utf8' });
    assert.match(html, /class="nk-group/, 'the server drew the page');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const recovered = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, groupsPage(h, kit), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    await checkHydratedGroups(host, {
        click: (el) => act(async () => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }))),
        pause: (ms) => act(() => new Promise((resolve) => setTimeout(resolve, ms))),
    });
    await act(async () => root.unmount());
    host.remove();
});

test('the AI widgets hydrate without a mismatch, then measure, open, say they are done and fold', async () => {
    stubLines(window);
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'ai'], { encoding: 'utf8' });
    assert.match(html, /class="nk-ws/, 'the server drew the page');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const heard = [];
    const hear = (event) => heard.push(`${event.type}: ${JSON.stringify(event.detail)}`);
    for (const name of ['web-search-done', 'todo-list-done']) document.addEventListener(name, hear);
    const recovered = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, aiPage(h, kit), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    await checkHydratedAi(host, {
        heard,
        click: (el) => act(async () => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }))),
        pause: (ms) => act(() => new Promise((resolve) => setTimeout(resolve, ms))),
    });
    for (const name of ['web-search-done', 'todo-list-done']) document.removeEventListener(name, hear);
    await act(async () => root.unmount());
    host.remove();
});

test('the JSON viewer hydrates without a mismatch, then highlights, shuts and searches', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'data'], { encoding: 'utf8' });
    assert.match(html, /class="nk-json-row/, 'the server drew the rows');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const recovered = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, dataPage(h, kit), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    await checkHydratedData(host, {
        click: (el) => act(async () => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }))),
        type: (input, text) =>
            act(async () => {
                Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(input, text);
                input.dispatchEvent(new window.Event('input', { bubbles: true }));
            }),
        pause: (ms) => act(() => new Promise((resolve) => setTimeout(resolve, ms))),
    });
    await act(async () => root.unmount());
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
    // Rendered in a process of their own, with no page, as a server renders them.
    const props = cases.map((entry) => {
        const given = { ...entry.props };
        if ('value' in given) {
            given.defaultValue = given.value;
            delete given.value;
        }
        return given;
    });
    const html = JSON.parse(execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'number-fields'], { input: JSON.stringify(props), encoding: 'utf8' }));
    let at = 0;
    await checkServerNumberFields(() => html[at++], cases, parse);
});

test('the number field hydrates without a mismatch, then draws its digits and steps', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'number'], { encoding: 'utf8' });
    assert.match(html, /role="spinbutton"/, 'the server drew the field');
    assert.doesNotMatch(html, /nk-num-column/, 'and no digits');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const heard = [];
    const recovered = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, numberPage(h, kit, (value) => heard.push(value)), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    await checkHydratedNumberField(host, {
        heard,
        key: (el, name) => act(async () => el.dispatchEvent(new window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }))),
    });
    await act(async () => root.unmount());
    host.remove();
});

test('the date reel hydrates without a mismatch, its reels built in the browser, then turns', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'reel'], { encoding: 'utf8' });
    assert.match(html, /<div class="nk-reel-stage"><\/div>/, 'the server left the stage empty, as Blade does');
    assert.doesNotMatch(html, /nk-reel-chip/, 'and the quick picks to the browser');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const heard = [];
    const recovered = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, reelPage(h, kit, (value) => heard.push(value)), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    await checkHydratedDateReel(host, {
        heard,
        key: (el, name) => act(async () => el.dispatchEvent(new window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }))),
    });
    await act(async () => root.unmount());
    host.remove();
});

test('the mention input hydrates without a mismatch, its mirror painted in the browser, then takes a mention', async () => {
    stubEditing(window);
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'mention'], { encoding: 'utf8' });
    assert.match(html, /<div class="nk-mention-mirror" aria-hidden="true"><\/div>/, 'the server left the mirror empty, as Blade does');
    assert.match(html, />Hi @Alice Martin<\/textarea>/, 'and wrote the text in the field');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const heard = [];
    const recovered = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, mentionPage(h, kit, (value) => heard.push(value)), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    await checkHydratedMentionInput(host, { heard, play: (el, steps) => play(el, steps, { wrap: (fn) => act(fn), wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)) }) });
    await act(async () => root.unmount());
    host.remove();
});

test('the theme switchers hydrate without a mismatch, then read the page and mark its theme', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'theme'], { encoding: 'utf8' });
    checkServerThemeSwitchers(html);
    localStorage.setItem('theme', 'dark');
    delete window.__nkTheme;
    const heard = [];
    const listen = (event) => heard.push(`theme-changed: ${JSON.stringify(event.detail)}`);
    window.addEventListener('theme-changed', listen);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const recovered = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, themePage(h, kit), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    await checkHydratedThemeSwitchers(host, { heard, click: (el) => act(async () => el.click()) });
    await act(async () => root.unmount());
    host.remove();
    window.removeEventListener('theme-changed', listen);
    localStorage.clear();
    document.documentElement.classList.remove('dark');
});

test('the orbs and the preloader hydrate without a mismatch, then start', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'orb'], { encoding: 'utf8' });
    checkServerOrbs(html);
    delete window.NeuraKitPreloader;
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const recovered = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, orbPage(h, kit), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    await checkHydratedOrbs(host, { call: (fn) => act(async () => fn()), until });
    await act(async () => root.unmount());
    host.remove();
});

test('the signature pad hydrates without a mismatch, then places its glides and draws', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'signature'], { encoding: 'utf8' });
    checkServerSignature(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const heard = [];
    const recovered = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, signaturePage(h, kit, (svg) => heard.push(svg)), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    await checkHydratedSignature(host, { call: (fn) => act(async () => fn()), until, heard });
    await act(async () => root.unmount());
    host.remove();
});

test('the charts hydrate without a mismatch, then draw', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'chart'], { encoding: 'utf8' });
    checkServerChart(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const canvas = host.querySelector('canvas');
    const refs = [{ current: null }, { current: null }];
    const recovered = [];
    const { getContext } = window.HTMLCanvasElement.prototype;
    stubContext2d(window);
    let root;
    await act(async () => {
        root = hydrateRoot(host, chartPage(h, kit, refs), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    assert.equal(host.querySelector('canvas'), canvas, "the server's canvas");
    await checkHydratedChart(host, refs.map((ref) => ref.current));
    await act(async () => root.unmount());
    host.remove();
    window.HTMLCanvasElement.prototype.getContext = getContext;
});

test('the network map hydrates without a mismatch, then draws', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'network'], { encoding: 'utf8' });
    checkServerNetwork(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const viewport = host.querySelector('.nk-network-viewport');
    const recovered = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, networkPage(h, kit), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    assert.ok(host.querySelector('.nk-network-viewport') === viewport, "the server's viewport");
    await checkHydratedNetwork(host, { call: (fn) => act(async () => fn()) });
    await act(async () => root.unmount());
    host.remove();
});

test('the map hydrates without a mismatch, then draws', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'map'], { encoding: 'utf8' });
    checkServerMap(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const viewport = host.querySelector('.nk-map-viewport');
    const { fetch } = globalThis;
    const geo = stubGeo(window);
    const recovered = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, mapPage(h, kit), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    assert.equal(host.querySelector('.nk-map-viewport'), viewport, "the server's viewport");
    await checkHydratedMap(host, { call: (fn) => act(async () => fn()), until });
    assert.deepEqual(geo.asked, ['/divisions.json']);
    await act(async () => root.unmount());
    host.remove();
    window.fetch = globalThis.fetch = fetch;
});

test('the composer hydrates without a mismatch, then fits its text and sends it', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'composer'], { encoding: 'utf8' });
    checkServerComposer(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const sent = [];
    const recovered = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, composerPage(h, kit, (text) => sent.push(text)), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    await checkHydratedComposer(host, { call: (fn) => act(async () => fn()), until, sent });
    await act(async () => root.unmount());
    host.remove();
});

test('the image gallery hydrates without a mismatch, then opens its viewer', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'gallery'], { encoding: 'utf8' });
    checkServerGallery(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const recovered = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, galleryPage(h, kit), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    await checkHydratedGallery(host, { call: (fn) => act(async () => fn()), until });
    await act(async () => root.unmount());
    host.remove();
});

test('the color picker hydrates without a mismatch, then picks and reads', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'color'], { encoding: 'utf8' });
    checkServerColorPicker(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const recovered = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, colorPage(h, kit), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    await checkHydratedColorPicker(host, { call: (fn) => act(async () => fn()), until });
    await act(async () => root.unmount());
    host.remove();
});

test('the phone input hydrates without a mismatch, then picks a country', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'phone'], { encoding: 'utf8' });
    checkServerPhoneInput(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const recovered = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, phonePage(h, kit), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    await checkHydratedPhoneInput(host, { call: (fn) => act(async () => fn()), until });
    await act(async () => root.unmount());
    host.remove();
});

test('the autocomplete and the tags input hydrate without a mismatch, then pick and take a tag', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'autocomplete'], { encoding: 'utf8' });
    checkServerAutocomplete(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const recovered = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, autocompletePage(h, kit), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    await checkHydratedAutocomplete(host, { call: (fn) => act(async () => fn()), until });
    await act(async () => root.unmount());
    host.remove();
});

test('the calendar hydrates without a mismatch, its months drawn in the browser, then picks', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'calendar'], { encoding: 'utf8' });
    checkServerCalendar(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const recovered = [];
    const heard = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, calendarPage(h, kit, (value) => heard.push(value)), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    await checkHydratedCalendar(host, { call: (fn) => act(async () => fn()), until, heard });
    await act(async () => root.unmount());
    host.remove();
});

test('the flow hydrates without a mismatch, its nodes drawn in the browser, then chosen', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'flow'], { encoding: 'utf8' });
    checkServerFlow(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const recovered = [];
    const heard = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, flowPage(h, kit, (detail) => heard.push(detail)), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    await checkHydratedFlow(host, { call: (fn) => act(async () => fn()), until, heard });
    await act(async () => root.unmount());
    host.remove();
});

test('the time picker and its columns hydrate without a mismatch, their times drawn in the browser, then pick', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'time'], { encoding: 'utf8' });
    checkServerTimePicker(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const recovered = [];
    const heard = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, timePage(h, kit, (value) => heard.push(value)), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    await checkHydratedTimePicker(host, { call: (fn) => act(async () => fn()), until, heard });
    await act(async () => root.unmount());
    host.remove();
});

test('the date picker hydrates without a mismatch, its day written in the browser, then picks', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'date'], { encoding: 'utf8' });
    checkServerDatePicker(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const recovered = [];
    const heard = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, datePage(h, kit, (value) => heard.push(value)), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    await checkHydratedDatePicker(host, { call: (fn) => act(async () => fn()), until, heard });
    await act(async () => root.unmount());
    host.remove();
});

test('the recurrence editor hydrates without a mismatch, its sentence and dates drawn in the browser, then changes', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'recurrence'], { encoding: 'utf8' });
    checkServerRecurrence(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const recovered = [];
    const heard = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, recurrencePage(h, kit, (value) => heard.push(value)), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    await checkHydratedRecurrence(host, { call: (fn) => act(async () => fn()), until, heard });
    await act(async () => root.unmount());
    host.remove();
});

test('the time dial hydrates without a mismatch, its weekday drawn in the browser, then steps', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'dial'], { encoding: 'utf8' });
    assert.match(html, /role="slider"/, 'the server drew the dial');
    assert.match(html, /<p class="nk-dial-day"><\/p>/, 'and no weekday: the server does not know the browser\'s language');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const heard = [];
    const recovered = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, dialPage(h, kit, (value) => heard.push(value)), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    await checkHydratedTimeDial(host, {
        heard,
        key: (el, name) => act(async () => el.dispatchEvent(new window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }))),
    });
    await act(async () => root.unmount());
    host.remove();
});

test('the rule builder hydrates without a mismatch, the ids it made on the server kept, then takes rules', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'rules'], { encoding: 'utf8' });
    assert.match(html, /nk-rule-builder-when/, 'the server drew the builder');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const heard = [];
    const recovered = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, rulesPage(h, kit, (value) => heard.push(value)), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    await checkHydratedRuleBuilder(host, { heard, click: (el) => act(async () => el.click()) });
    await act(async () => root.unmount());
    host.remove();

    // Saved, then given back to a page drawn the same way: the same instance id, the ids it made held.
    const given = heard.at(-1);
    const again = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'rules', JSON.stringify(given)], { encoding: 'utf8' });
    const next = document.createElement('div');
    next.innerHTML = again;
    document.body.appendChild(next);
    let second;
    await act(async () => {
        second = hydrateRoot(next, rulesPage(h, kit, undefined, given), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch, given back');
    await checkHydratedRuleIdsAgain(next, { given, click: (el) => act(async () => el.click()) });
    await act(async () => second.unmount());
    next.remove();

    // Drawn empty, then given the saved value by the app (fetched once mounted): the same again.
    const third = document.createElement('div');
    third.innerHTML = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'rules'], { encoding: 'utf8' });
    document.body.appendChild(third);
    let late;
    await act(async () => {
        late = hydrateRoot(third, rulesPage(h, kit, undefined, undefined, null), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch, empty');
    await act(async () => late.render(rulesPage(h, kit, undefined, undefined, given)));
    await checkHydratedRuleIdsAgain(third, { given, click: (el) => act(async () => el.click()) });
    await act(async () => late.unmount());
    third.remove();
});

test('the tree hydrates without a mismatch, then shuts a folder and selects a row', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'tree'], { encoding: 'utf8' });
    assert.match(html, /role="treeitem"/, 'the server drew the rows');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const heard = [];
    const hear = (event) => heard.push(`${event.type}: ${JSON.stringify(event.detail)}`);
    document.addEventListener('tree:select', hear);
    const recovered = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, treePage(h, kit), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    await checkHydratedTree(host, { heard, click: (el) => act(async () => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }))) });
    document.removeEventListener('tree:select', hear);
    await act(async () => root.unmount());
    host.remove();
});

test('the activity rings hydrate without a mismatch, then draw, fill and change day', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'rings'], { encoding: 'utf8' });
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
    const recovered = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, ringsPage(h, kit), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    await checkHydratedRings(host, {
        heard,
        click: (el) => act(async () => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }))),
        pause: (ms) => act(() => new Promise((resolve) => setTimeout(resolve, ms))),
    });
    window.matchMedia = matchMedia;
    document.removeEventListener('activity-rings-day', hear);
    await act(async () => root.unmount());
    host.remove();
});

test('a rating and a one-time code hydrate without a mismatch, then take a click, a key and a paste', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'rating'], { encoding: 'utf8' });
    assert.match(html, /role="slider"/, 'the server drew the page');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const recovered = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, ratingPage(h, kit), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    const fire = (el, event) => act(async () => el.dispatchEvent(event));
    await checkHydratedRating(host, {
        click: (el) => fire(el, new window.MouseEvent('click', { bubbles: true, cancelable: true })),
        type: (el, value) => act(async () => {
            Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(el, value);
            el.dispatchEvent(new window.Event('input', { bubbles: true }));
        }),
        paste: (el, text) => fire(el, pasteEvent(el, text)),
        pause: (ms) => act(() => new Promise((resolve) => setTimeout(resolve, ms))),
    });
    await act(async () => root.unmount());
    host.remove();
});

test('a navigation list hydrates without a mismatch, then marks the page and folds a group', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'navlist'], { encoding: 'utf8' });
    assert.match(html, /data-slot="navlist"/, 'the server drew the page');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const recovered = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, navlistPage(h, kit), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    await checkHydratedNavlist(host, {
        click: (el) => act(async () => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }))),
        pause: (ms) => act(() => new Promise((resolve) => setTimeout(resolve, ms))),
    });
    await act(async () => root.unmount());
    host.remove();
});

test('the select hydrates without a mismatch, its label drawn in the browser, then picks', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'select'], { encoding: 'utf8' });
    checkServerSelect(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const recovered = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, selectPage(h, kit), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    await checkHydratedSelect(host, { call: (fn) => act(async () => fn()), until });
    await act(async () => root.unmount());
    host.remove();
});

test('the command palette hydrates without a mismatch, its rows drawn in the browser, then runs one', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'command'], { encoding: 'utf8' });
    checkServerCommand(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const recovered = [];
    const heard = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, commandPage(h, kit, (id) => heard.push(id)), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    await checkHydratedCommand(host, { call: (fn) => act(async () => fn()), until, heard });
    await act(async () => root.unmount());
    host.remove();
});

test('the modal and sideover managers hydrate without a mismatch, then open and close', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'managers'], { encoding: 'utf8' });
    checkServerManagers(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const recovered = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, managersPage(h, kit), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    await checkHydratedManagers(host, { call: (fn) => act(async () => fn()), until });
    await act(async () => root.unmount());
    host.remove();
});

test('the spotlight hydrates without a mismatch, then opens, finds and closes', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'spotlight'], { encoding: 'utf8' });
    checkServerSpotlight(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const recovered = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, spotlightPage(h, kit), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    await checkHydratedSpotlight(host, { call: (fn) => act(async () => fn()), until });
    await act(async () => root.unmount());
    host.remove();
});

test('a table hydrates without a mismatch, then sorts, ticks and is edited; one that loads asks for its rows', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'table'], { encoding: 'utf8' });
    checkServerTable(html, []);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const [recovered, heard, asked] = [[], [], []];
    const element = await tablePage(h, kit, { heard: (request) => heard.push(request), load: async (request) => (asked.push(request), loadedTable()) });
    let root;
    await act(async () => {
        root = hydrateRoot(host, element, { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    await checkHydratedTable(host, { call: (fn) => act(async () => fn()), until, heard, asked });
    await act(async () => root.unmount());
    host.remove();
});

test('the filters hydrate without a mismatch, the ids the server made kept, then one is added and one removed', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'filters'], { encoding: 'utf8' });
    checkServerFilters(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const ids = JSON.parse(host.querySelector('input[type=hidden]').value).map(({ id }) => id);
    const recovered = [];
    const heard = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, filtersPage(h, kit, (value) => heard.push(value)), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    await checkHydratedFilters(host, { call: (fn) => act(async () => fn()), until, heard, ids });
    await act(async () => root.unmount());
    host.remove();
});

test('the emoji picker hydrates without a mismatch, its emojis drawn in the browser, then picks', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'emojis'], { encoding: 'utf8' });
    checkServerEmojis(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    caretAsServed(host);
    const recovered = [];
    const heard = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, emojiPage(h, kit, (value) => heard.push(value)), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    await checkHydratedEmojis(host, { call: (fn) => act(async () => fn()), until, heard });
    await act(async () => root.unmount());
    host.remove();
});

test('no errors or React warnings', () => {
    assert.deepEqual(errors, []);
});

// A failing case still unmounts: what it left in the body would fail every case after it.
afterEach(cleanup);
after(teardown);

test('the editor hydrates without a mismatch, its document drawn in the browser, then a list is made', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'editor'], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
    checkServerEditor(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const recovered = [];
    const heard = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, editorPage(h, kit, (value) => heard.push(value)), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    await checkHydratedEditor(host, { call: (fn) => act(async () => fn()), until, heard });
    await act(async () => root.unmount());
    host.remove();
});

test('the event calendar hydrates without a mismatch, its days drawn in the browser, then moves', async () => {
    // A server in another time zone: nothing it writes takes its day.
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'event-calendar'], { encoding: 'utf8', env: { ...process.env, TZ: 'Pacific/Auckland' } });
    checkServerEventCalendar(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const recovered = [];
    const heard = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, eventCalendarPage(h, kit, (range) => heard.push(range)), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    await checkHydratedEventCalendar(host, { call: (fn) => act(async () => fn()), heard });
    await act(async () => root.unmount());
    host.remove();
});

test('the time grid hydrates without a mismatch, its slots painted in the browser, then takes a stroke', async () => {
    // A server in another time zone: the names of the days are not its own.
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/hydrated-trail.mjs', import.meta.url)), 'time-grid'], { encoding: 'utf8', env: { ...process.env, TZ: 'Pacific/Auckland' } });
    checkServerTimeGrid(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const recovered = [];
    const heard = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, timeGridPage(h, kit, (slots) => heard.push(slots)), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    await checkHydratedTimeGrid(host, { call: (fn) => act(async () => fn()), heard });
    await act(async () => root.unmount());
    host.remove();
});
