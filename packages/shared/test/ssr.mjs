import assert from 'node:assert/strict';
import { checkSpotlightAtRest } from './spotlight.mjs';
import { byName } from './markup.mjs';
import { readFileSync } from 'node:fs';

/**
 * An accordion whose first item is expanded, tabs given `b` (by defaultTab, and by the value
 * they are held to) and tabs given nothing, as a server renders them: what is open and chosen
 * is in the HTML; without a tab, every panel shows and no trigger is active, as in Blade's
 * HTML until Alpine runs.
 */
export function checkServerDisclosure(html) {
    const [first, second] = html.match(/<div[^>]*role="region"[\s\S]*?(?=<div[^>]*role="region"|<div[^>]*data-slot="tabs")/g);
    assert.match(first, /<button[^>]*aria-expanded="true"/);
    assert.match(first, /<\/button><div><div class="px-6 pb-4 pt-2">One/, 'the expanded panel has no style');
    assert.match(first, /<span class="flex-1[^"]*">A<\/span><span><svg/, 'its up chevron shows');
    assert.match(second, /<button[^>]*aria-expanded="false"/);
    assert.match(second, /<\/button><div style="display:\s?none;?"><div class="px-6 pb-4 pt-2">Two/);
    const tabs = (id) => html.slice(html.indexOf(`id="${id}"`), html.indexOf('</div></div>', html.indexOf(`id="${id}"`) + 1) + 12);
    const part = (id, pattern) => [...tabs(id).matchAll(pattern)].map((match) => match[1]);
    for (const id of ['given', 'held']) {
        assert.deepEqual(part(id, /data-state="(\w+)"/g), ['inactive', 'active'], id);
        assert.deepEqual(part(id, /aria-selected="(\w+)"/g), ['false', 'true'], id);
        assert.match(tabs(id), /<div[^>]*role="tabpanel"[^>]*aria-hidden="true"[^>]*style="display:\s?none;?"[^>]*>First|<div[^>]*role="tabpanel"[^>]*style="display:\s?none;?"[^>]*aria-hidden="true"[^>]*>First/, id);
        assert.match(tabs(id), /<div role="tabpanel" class="mt-6" data-slot="tab-content">Second/, id);
    }
    assert.deepEqual(part('none', /data-state="(\w+)"/g), ['inactive', 'inactive']);
    assert.doesNotMatch(tabs('none'), /display:\s?none;?"[^>]*>(First|Second)/, 'every panel shows');
    assert.doesNotMatch(tabs('none'), /aria-hidden="true"[^>]*>(First|Second)/);
    assert.match(html, /<div[^>]*id="given"[^>]*style="--nk-tab-dir:\s?1;?"|<div[^>]*style="--nk-tab-dir:\s?1;?"[^>]*id="given"/);
    assert.match(tabs('given'), /<span[^>]*style="display:\s?none;?"[^>]*data-slot="tab-indicator"/, 'the indicator waits for a layout');
    assert.match(html, /<h4 class="[^"]*font-semibold mb-1" data-slot="heading">Ordered<\/h4>/);
}

/**
 * The page above (an expanded accordion item, tabs given `b`, tabs given nothing, a
 * timeline), hydrated: the tabs given nothing choose their first tab and hide the other
 * panel; then the accordion opens and shuts and the tabs switch.
 */
export async function checkHydratedDisclosure(host, click, pause) {
    const panels = (id) => [...host.querySelector(`#${id}`).querySelectorAll('[role=tabpanel]')].map((el) => (el.style.display === 'none' ? '-' : el.textContent));
    const triggers = (id) => [...host.querySelector(`#${id}`).querySelectorAll('[role=tab]')];
    assert.deepEqual(panels('given'), ['-', 'Second']);
    assert.deepEqual(panels('none'), ['First', '-']);
    assert.deepEqual(triggers('none').map((el) => el.getAttribute('data-state')), ['active', 'inactive']);
    const [a, b] = host.querySelectorAll('[role=region]');
    const open = (item) => item.querySelector('button').getAttribute('aria-expanded');
    assert.deepEqual([open(a), open(b)], ['true', 'false']);
    assert.equal(a.querySelector(':scope > div').getAttribute('style'), null, 'the open panel was left as the server drew it');
    await click(b.querySelector('button'));
    await pause(350);
    assert.deepEqual([open(a), open(b)], ['false', 'true']);
    assert.equal(a.querySelector(':scope > div').hidden, true);
    assert.equal(b.querySelector(':scope > div').getAttribute('style'), 'height: auto;');
    await click(triggers('given')[0]);
    await click(triggers('none')[1]);
    assert.deepEqual(panels('given'), ['First', '-']);
    assert.deepEqual(panels('none'), ['-', 'Second']);
    assert.match(host.textContent, /MonOrdered$/, 'the date over the title, as the view draws them');
}

/** Each <input> of a piece of server HTML, its attributes by name (in any order). */
const inputsOf = (html) => [...html.matchAll(/<input\b([^>]*)>/g)].map((match) => Object.fromEntries([...match[1].matchAll(/([\w:-]+)(?:="([^"]*)")?/g)].map(([, name, value]) => [name, value ?? ''])));
const between = (html, from, to) => html.slice(html.indexOf(`id="${from}"`), to ? html.indexOf(`id="${to}"`) : undefined);

/**
 * A rating (4.3 given, the built-in words), a read-only one, a code with two characters and
 * a name, and a code of your own boxes, as the server draws them: the rating kept to its
 * step with its word, as the Alpine one shows it once running; the read-only note as given;
 * the code's boxes past it disabled, each named "of" its count, one hidden input for a form.
 */
export function checkServerRating(html) {
    const rate = between(html, 'rate', 'fixed');
    assert.match(rate, /aria-valuenow="4"/);
    assert.match(rate, /aria-valuetext="4 out of 5, Good"/);
    assert.match(rate, /<span class="nk-rating-caption" aria-hidden="true">Good<\/span>/);
    assert.deepEqual([...rate.matchAll(/--nk-rating-fill:\s?([\d.]+%)/g)].map((match) => match[1]), ['100%', '100%', '100%', '100%', '0%']);
    assert.deepEqual(inputsOf(rate).map((input) => [input.type, input.name, input.value]), [['hidden', 'score', '4']]);
    const fixed = between(html, 'fixed', 'code');
    assert.match(fixed, /role="img"[^>]*aria-label="4.3 out of 5"|aria-label="4.3 out of 5"[^>]*role="img"/);
    assert.deepEqual([...fixed.matchAll(/--nk-rating-fill:\s?([\d.]+%)/g)].map((match) => match[1]), ['100%', '100%', '100%', '100%', '30%']);
    assert.match(fixed, />87 reviews</);
    const code = inputsOf(between(html, 'code', 'pin'));
    const boxes = code.filter((input) => input['data-slot'] === 'otp-input');
    assert.deepEqual(boxes.map((box) => box.value ?? ''), ['1', '2', '', '']);
    assert.deepEqual(boxes.map((box) => 'disabled' in box), [false, false, false, true]);
    assert.deepEqual(boxes.map((box) => box['aria-label']), ['Digit 1 of 4', 'Digit 2 of 4', 'Digit 3 of 4', 'Digit 4 of 4']);
    assert.deepEqual(boxes.map((box) => box.name), [undefined, undefined, undefined, undefined]);
    assert.deepEqual(code.filter((input) => input.type === 'hidden').map((input) => [input.name, input.value]), [['code', '12']]);
    const pin = between(html, 'pin');
    assert.deepEqual(inputsOf(pin).map((box) => box['aria-label']), ['Digit 1 of 3', 'Digit 2 of 3', 'Digit 3 of 3']);
    assert.match(pin, /data-slot="separator"/);
}

/**
 * The page above, hydrated: a star clicked, a character typed in the code, a paste across a
 * separator. `type(el, value)` sets a box and sends input; `paste(el, text)` sends a paste.
 */
export async function checkHydratedRating(host, { click, type, paste, pause }) {
    const rate = host.querySelector('#rate');
    await click(rate.querySelectorAll('.nk-rating-star')[1]);
    assert.equal(rate.querySelector('[role=slider]').getAttribute('aria-valuenow'), '2');
    assert.equal(rate.querySelector('.nk-rating-caption').textContent, 'Bad');
    assert.equal(rate.querySelector('input[type=hidden]').value, '2');
    const code = host.querySelector('#code').parentElement;
    const boxes = [...code.querySelectorAll('[data-slot=otp-input]')];
    await type(boxes[2], '3');
    await pause(40);
    assert.equal(code.querySelector('input[type=hidden]').value, '123');
    assert.equal(boxes[3].disabled, false, 'the next box opened');
    const pin = [...host.querySelector('#pin').querySelectorAll('[data-slot=otp-input]')];
    await paste(pin[0], '987');
    assert.deepEqual(pin.map((box) => box.value), ['9', '8', '7']);
}

/**
 * Two lists: `#side` given the page's address (https://app.test/inbox), with a badge and a
 * group that folds; `#plain` given none, its item for "/". As the server draws them: the
 * inbox marked current, the group open (its button says so, its chevron turned), and the
 * list that knows no address marking nothing.
 */
export function checkServerNavlist(html) {
    const side = between(html, 'side', 'plain');
    const links = [...side.matchAll(/<a\b([^>]*)>/g)].map((match) => match[1]);
    assert.equal(links.length, 3);
    assert.match(links[0], /aria-label="Inbox \(3\)"/);
    // An empty attribute, written data-active-link="" (React) or bare (Vue).
    const marked = /\sdata-active-link(?:=""|(?=[\s>]|$))/;
    assert.match(links[0], marked);
    assert.match(links[0], /aria-current="page"/);
    for (const link of links.slice(1)) {
        assert.doesNotMatch(link, marked);
        assert.doesNotMatch(link, /\saria-current=/);
    }
    assert.match(side, /aria-label="Navigation"/);
    const button = /<button\b([^>]*\baria-expanded=[^>]*)>/.exec(side)[1];
    assert.match(button, /aria-expanded="true"/);
    const id = /id="(navlist-group-[^"]+)"/.exec(button)[1];
    assert.match(side, new RegExp(`role="group"[^>]*aria-labelledby="${id}"|aria-labelledby="${id}"[^>]*role="group"`));
    assert.match(side, /<svg\b[^>]*class="[^"]*\brotate-90\b/);
    assert.doesNotMatch(side, /display:\s?none/, 'the group open');
    assert.doesNotMatch(between(html, 'plain'), marked, 'no address, nothing marked');
}

/**
 * The page above, hydrated in a page at http://localhost/: the list that knew no address
 * marks "/" once mounted; the group folds when its label is clicked.
 */
export async function checkHydratedNavlist(host, { click, pause }) {
    await pause(20);
    const plain = host.querySelector('#plain a');
    assert.equal(plain.getAttribute('data-active-link'), '');
    assert.equal(plain.getAttribute('aria-current'), 'page');
    assert.equal(host.querySelector('#side a').getAttribute('aria-current'), 'page', 'the given address kept');
    const button = host.querySelector('#side [data-slot=navlist-group-label] button');
    await click(button);
    await pause(350);
    assert.equal(button.getAttribute('aria-expanded'), 'false');
    assert.match(button.querySelector('svg').getAttribute('class'), /\brotate-0\b/);
    assert.equal(button.closest('[data-slot=navlist-group]').querySelector('ul').style.display, 'none');
}

/**
 * The action buttons' page (support/hydrated-trail.mjs, actionsPage): on the server as Blade
 * draws them before Alpine, the menu and the confirm morph's later faces left for the page.
 */
export function checkServerActions(html) {
    assert.match(html, /id="save"[^>]*data-state="idle"|data-state="idle"[^>]*id="save"/);
    assert.match(html, /class="sr-only">Save changes</, "the action button's name");
    assert.match(html, /class="sr-only">Merge</, "the split button's main half is named on the server");
    assert.match(html, /aria-label="Merge more actions"/);
    assert.doesNotMatch(html, /role="menu"/, 'the menu waits for the page, as Blade teleports it');
    for (const face of ['confirming', 'pending', 'done', 'error']) assert.match(html, new RegExp(`data-face="${face}"[^>]*hidden`), `the ${face} face hidden`);
    assert.doesNotMatch(html, /data-face="idle"[^>]*hidden/);
    assert.match(html, /aria-label="Drop all\?"/);
}

/** The page above, hydrated: each runs. */
export async function checkHydratedActions(host, { click, pause }) {
    const save = host.querySelector('#save');
    await click(save);
    await pause(20);
    assert.equal(save.dataset.state, 'pending', 'the action button runs its action');
    const trigger = host.querySelector('#merge .nk-split-trigger');
    await click(trigger);
    await pause(20);
    assert.equal(trigger.getAttribute('aria-expanded'), 'true', 'the split button opens');
    const menu = document.body.querySelector('.nk-split-menu');
    assert.ok(menu, 'its menu in the body');
    assert.deepEqual([...menu.querySelectorAll('[role=menuitem]')].map((item) => item.textContent.trim()), ['Squash', 'Rebase', 'Close']);
    const drop = host.querySelector('#drop');
    await click(drop.querySelector('.nk-confirm-trigger'));
    await pause(40);
    assert.equal(drop.dataset.state, 'confirming', 'the confirm morph asks');
    assert.equal(drop.querySelector('[data-face=confirming]').hidden, false);
    assert.equal(drop.querySelector('[data-face=idle]').hasAttribute('data-leaving'), true, 'the rest face slides away');
}

/**
 * The button groups of groupsPage(), hydrated: an expanding group's item done, a counter
 * stepped, a confirmation shown, the menu opened in the body.
 */
export async function checkHydratedGroups(host, { click, pause }) {
    const drop = host.querySelector('#ebg [data-id=drop]');
    await click(drop);
    await pause(20);
    assert.equal(drop.dataset.state, 'done', 'the expanding group runs its item');
    assert.equal(host.querySelector('#ebg [role=status]').textContent, 'Gone', 'and says so');
    const group = host.querySelector('#bg');
    await click(group.querySelector('[data-key=less]'));
    await pause(20);
    assert.equal(group.querySelector('[data-reel]').dataset.reel, '2', 'the counter steps down');
    await click(group.querySelector('[data-key=save]'));
    await pause(20);
    assert.equal(group.querySelector('[data-key=save] .nk-group-phase-in').hasAttribute('data-on'), true, 'the confirmation shows');
    assert.equal(group.querySelector('[aria-live]').textContent, 'Saved');
    const trigger = group.querySelector('.nk-group-trigger');
    await click(trigger);
    await pause(20);
    assert.equal(trigger.getAttribute('aria-expanded'), 'true', 'the menu opens');
    const menu = document.body.querySelector('.nk-group-menu');
    assert.ok(menu, 'in the body');
    assert.deepEqual([...menu.querySelectorAll('[role=menuitem]')].map((item) => item.textContent.trim()), ['Rename', 'Help']);
}

/**
 * The AI widgets of aiPage(), hydrated (`heard`: the page's web-search-done and
 * todo-list-done events since): the steps measured, a reasoning opened, a search done once
 * and shut, a to-do list folded.
 */
export async function checkHydratedAi(host, { click, pause, heard }) {
    await pause(20);
    const thinking = host.querySelector('#think');
    assert.equal(thinking.querySelectorAll('.nk-tr-sentence').length, 1, 'one step shown');
    assert.equal(thinking.querySelector('.nk-tr-viewport').style.height, '20px', 'and measured');
    const thought = host.querySelector('#thought');
    await click(thought.querySelector('.nk-tr-header'));
    await pause(20);
    assert.equal(thought.querySelector('.nk-tr-header').getAttribute('aria-expanded'), 'true', 'a reasoning opens');
    assert.equal(thought.querySelector('.nk-tr-viewport').style.height, '68px');
    const search = host.querySelector('#search');
    assert.equal(search.dataset.state, 'done');
    assert.deepEqual(heard.filter((event) => event.startsWith('web-search-done')).length, 1, 'the search says it is done, once');
    await click(search.querySelector('.nk-ws-chevron'));
    assert.ok(search.querySelector('.nk-ws-collapsible').classList.contains('nk-ws-collapsed'), 'and shuts');
    const todo = host.querySelector('#todo');
    assert.equal(todo.querySelector('.nk-roll-count').textContent, '1/3');
    await click(todo.querySelector('.nk-todo-head'));
    assert.ok(todo.classList.contains('nk-todo-collapsed-card'), 'the list folds');
}

/**
 * The data widgets once hydrated (dataPage() in each package's support): the rows the server
 * drew are the client's, the selected one highlighted, a branch shuts by its chevron, and a
 * search narrows the rows to its hits.
 */
export async function checkHydratedData(host, { click, type, pause }) {
    await pause(20);
    const viewer = host.querySelector('#json');
    const keys = () => [...viewer.querySelectorAll('.nk-json-row .nk-json-key')].map((key) => key.textContent);
    assert.deepEqual(keys(), ['payload', 'name', 'tags', 'nested'], 'the rows');
    assert.equal(viewer.querySelector('.nk-json-row').getAttribute('aria-selected'), 'true', 'the root selected');
    assert.match(viewer.querySelector('.nk-json-highlight').getAttribute('style'), /opacity: 1/, 'and highlighted');
    await click(viewer.querySelector('.nk-json-row .nk-json-chevron'));
    assert.deepEqual(keys(), ['payload'], 'the root shuts');
    await type(viewer.querySelector('.nk-json-search'), 'deep');
    assert.deepEqual(keys(), ['payload', 'nested', 'deep'], 'a search opens what holds its hits');
    assert.equal(viewer.querySelector('.nk-json-count').textContent, '1 / 1');
}

/**
 * The activity rings once hydrated (ringsPage()): the server drew no figure, as the view's
 * server markup has none; once in the page, the rings are drawn and filled, a day is chosen
 * and announced.
 */
export async function checkHydratedRings(host, { click, pause, heard }) {
    await pause(30);
    const rings = host.querySelector('#rings');
    assert.equal(rings.querySelectorAll('g[data-ring]').length, 2, 'a ring a goal');
    assert.equal(rings.querySelector('.nk-rings-score').textContent, '75%', 'the day shown, filled at once with motion reduced');
    assert.deepEqual([...rings.querySelectorAll('.nk-rings-day')].map((day) => day.getAttribute('aria-checked')), ['false', 'true']);
    await click(rings.querySelector('.nk-rings-day'));
    assert.equal(rings.querySelector('.nk-rings-score').textContent, '25%');
    assert.equal(rings.querySelector('.nk-rings-status').textContent, 'Activity. Move 25%. Stand 25%', 'announced');
    assert.deepEqual(heard, ['activity-rings-day: {"day":"mon"}']);
}

/**
 * The tree once hydrated (treePage()): the server drew its rows; once in the page, a folder
 * shuts and a row is selected, the `tree:select` event sent from the row.
 */
export async function checkHydratedTree(host, { click, heard }) {
    const tree = host.querySelector('#files');
    const names = () => [...tree.querySelectorAll('[role=treeitem]')].map((row) => row.querySelector('span').textContent);
    assert.deepEqual(names(), ['src', 'app.ts', 'README.md']);
    await click(tree.querySelector('[role=treeitem] > button'));
    assert.deepEqual(names(), ['src', 'README.md'], 'the folder shut');
    await click(tree.querySelectorAll('[role=treeitem]')[1]);
    assert.equal(tree.querySelectorAll('[role=treeitem]')[1].getAttribute('aria-selected'), 'true');
    assert.deepEqual(heard, ['tree:select: {"selected":["readme"],"item":{"id":"readme","type":"file","name":"README.md","level":0}}']);
}

/** The number field hydrated: its digits drawn, its input written, a key heard. `key(el, name)` presses one; `heard` holds the changes. */
export async function checkHydratedNumberField(host, { key, heard }) {
    const field = host.querySelector('.nk-num');
    const input = field.querySelector('#qty');
    assert.ok(field.classList.contains('is-ready'), 'ready once hydrated');
    assert.equal(field.querySelectorAll('.nk-num-reels .nk-num-column').length, 1, 'the digit drawn');
    assert.equal(input.value, '2');
    await key(input, 'ArrowUp');
    assert.equal(input.getAttribute('aria-valuenow'), '3');
    assert.equal(input.value, '3');
    assert.equal(field.querySelector('.nk-num-affix').textContent, ' guests');
    assert.deepEqual(heard, [3]);
}

/** The time dial hydrated: its weekday drawn once mounted (the browser's language), a key heard. */
export async function checkHydratedTimeDial(host, { key, heard }) {
    const dial = host.querySelector('#dial');
    const stage = dial.querySelector('.nk-dial-stage');
    assert.equal(dial.querySelector('.nk-dial-day').textContent, new Intl.DateTimeFormat(undefined, { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, 8))), 'Monday, as the browser writes it');
    assert.equal(stage.getAttribute('aria-valuetext'), 'Paris 1:00 PM');
    await key(stage, 'ArrowRight');
    assert.equal(stage.getAttribute('aria-valuetext'), 'Paris 1:15 PM');
    assert.equal(dial.querySelector('input[type=hidden]').value, '735');
    assert.deepEqual(heard, [735]);
}

/** The date reel hydrated: its reels built in the stage the server left empty, its words and quick picks written, a key heard. */
export async function checkHydratedDateReel(host, { key, heard }) {
    const reel = host.querySelector('#reel');
    const stage = reel.querySelector('.nk-reel-stage');
    assert.deepEqual([...stage.querySelectorAll(':scope > .nk-reel')].map((el) => el.getAttribute('data-reel')), ['day', 'hour', 'minute', 'period'], 'the reels, once');
    assert.equal(stage.querySelectorAll('.nk-reel-lens').length, 1);
    assert.equal(reel.querySelector('.nk-reel-summary').textContent, 'In 4 days at 6:30 PM');
    assert.equal(reel.querySelector('input[type=hidden]').value, '2026-12-24T18:30');
    assert.deepEqual([...reel.querySelectorAll('.nk-reel-chip')].map((chip) => chip.textContent), ['This evening', 'Tomorrow', 'Monday']);
    await key(stage.querySelector('[data-reel=hour]'), 'ArrowDown');
    assert.equal(reel.querySelector('.nk-reel-summary').textContent, 'In 4 days at 7:30 PM');
    assert.deepEqual(heard, ['2026-12-24T19:30']);
}

/**
 * The mention input hydrated: its id made from the framework's (the label names it), the mirror
 * the server left empty painted with the tokens, then a person chosen. `play(root, steps)` plays
 * steps; `heard` holds the texts the app heard.
 */
export async function checkHydratedMentionInput(host, { play, heard }) {
    const root = host.querySelector('.nk-mention');
    const field = root.querySelector('.nk-mention-input');
    assert.match(field.id, /^nk-mention-[0-9a-f]{8}$/, "its id, made from the framework's");
    assert.equal(root.querySelector('label').getAttribute('for'), field.id, 'the label names it');
    assert.equal(root.querySelector('.nk-mention-list').id, `${field.id}-list`);
    assert.equal(field.value, 'Hi @Alice Martin');
    assert.deepEqual([...root.querySelectorAll('.nk-mention-mirror .nk-mention-token')].map((token) => token.textContent), ['@Alice Martin'], 'the mirror painted');
    assert.equal(root.querySelector('input[type=hidden]').value, 'Hi <@u1>');
    const T = '.nk-mention-input';
    await play(root, [{ caret: T, at: 16 }, { insert: ' @b', on: T }, { wait: 20 }, { key: 'Enter', on: T }, { wait: 20 }]);
    assert.equal(root.querySelector('input[type=hidden]').value, 'Hi <@u1> <@u2> ');
    assert.deepEqual(heard, ['Hi @Alice Martin @b', 'Hi @Alice Martin @Bob Stone ']);
}

/**
 * The rule builder hydrated with no value: the ids it made on the server are kept (the hidden
 * input holds them), an empty builder takes a rule, and a group it makes takes a condition.
 * `click(el)` presses one; `heard` holds the changes.
 */
export async function checkHydratedRuleBuilder(host, { click, heard }) {
    const builder = host.querySelector('#rules');
    const input = builder.querySelector('input[type=hidden]');
    const start = JSON.parse(input.value);
    assert.match(start.when.id, /^g[0-9a-z]{8}$/, 'an id made on the server');
    assert.deepEqual(start.when.children, []);
    const [addRule, addGroup] = builder.querySelectorAll('.nk-rule-builder-when > .flex-col > .flex-wrap > button');
    assert.equal(addRule.disabled, false, 'an empty builder takes a rule');
    await click(addRule);
    await click(addGroup);
    const group = builder.querySelector('.rounded-2xl');
    const [toggle, remove] = group.querySelectorAll(':scope > .mb-3 > button');
    const condition = group.querySelector(':scope > .flex-col > .ps-7 > button');
    for (const button of [toggle, remove, condition]) assert.equal(button.disabled, false, 'a group the builder made is open');
    await click(condition);
    await click(toggle);
    const value = JSON.parse(input.value);
    assert.equal(value.when.id, start.when.id, 'the same root');
    assert.deepEqual(value.when.children.map((child) => [child.kind, child.field ?? child.combinator, child.children?.length]), [['rule', 'status', undefined], ['group', 'and', 2]]);
    assert.equal(new Set(JSON.stringify(value).match(/"[rga][0-9a-z]{8}"/g)).size, 5, 'five ids, none twice');
    assert.equal(heard.length, 4, 'a change each press');
    assert.deepEqual(heard.at(-1), value);
}

/**
 * The rule builder given back the value it made, in the same place (so the same instance id):
 * the ids it makes now skip the ones the value holds. `click(el)` presses one.
 */
export async function checkHydratedRuleIdsAgain(host, { click, given }) {
    const builder = host.querySelector('#rules');
    const input = builder.querySelector('input[type=hidden]');
    const ids = (value) => JSON.stringify(value).match(/"[rga][0-9a-z]{8}"/g);
    assert.deepEqual(ids(JSON.parse(input.value)), ids(given), 'the ids given, kept (`locked` is filled in, as the script fills it)');
    const [addRule, addGroup] = builder.querySelectorAll('.nk-rule-builder-when > .flex-col > .flex-wrap > button');
    for (const button of [addRule, addRule, addGroup, addRule]) await click(button);
    const all = ids(JSON.parse(input.value));
    assert.equal(all.length, 10, 'five given, five made');
    assert.equal(new Set(all).size, all.length, 'none twice');
    assert.equal(builder.querySelectorAll('.nk-rule-builder-when > .flex-col > div.relative').length, 6);
}

/**
 * The number field's server text, case by case, is Blade's: the figure's sizer, the prefix and
 * the suffix (one or many, as PHP picks it), and the input's value, which Alpine leaves until
 * it paints. `server(props)` renders a NumberField to HTML.
 */
export async function checkServerNumberFields(server, cases, parse) {
    const texts = (html) => {
        const root = parse(html).querySelector('.nk-num');
        return { sizer: root.querySelector('.nk-num-sizer').textContent, affixes: [...root.querySelectorAll('.nk-num-affix')].map((affix) => affix.textContent), value: root.querySelector('.nk-num-input').getAttribute('value') };
    };
    for (const entry of cases) {
        const props = { ...entry.props };
        if ('value' in props) {
            props.defaultValue = props.value;
            delete props.value;
        }
        assert.deepEqual(texts(await server(props)), texts(entry.html), entry.name);
    }
}

/**
 * The theme switchers (a stacked one, an inline one, the cord and a dropdown) rendered on the server, where
 * the page's theme is not read: nothing marked, the inline buttons both hidden, the rope at rest
 * as the view writes it. `html` is the server's.
 */
export function checkServerThemeSwitchers(html) {
    const parsed = document.createElement('template');
    parsed.innerHTML = html;
    const items = [...parsed.content.querySelectorAll('[data-slot=dropdown-item]')];
    assert.equal(items.length, 3, "the dropdown's items written, its menu shut");
    assert.ok(items.every((item) => !item.classList.contains('bg-black/5')), 'none of them chosen');
    assert.doesNotMatch(html, /aria-pressed="(true|false)"[^>]*aria-label="Activate system theme"/, 'the stacked buttons not marked');
    assert.equal((html.match(/style="display:\s*none;?"[^>]*aria-pressed="true"/g) ?? []).length, 2, 'the inline buttons both hidden, as the view writes them');
    assert.match(html, /d="M 32 0 L 32 176"/, 'the rope at rest');
    assert.doesNotMatch(html, /nk-pullcord-knob"[^>]*aria-pressed/, 'the knob not marked');
}

/**
 * The same page hydrated in a browser that stored "dark": the page read once mounted, each
 * switcher marking it, <html> drawn and the page told once; a light chosen in one, all follow.
 * `heard` holds the theme-changed events; `click(el)` presses one.
 */
export async function checkHydratedThemeSwitchers(host, { heard, click }) {
    const [stacked, inline, cord, dropdown] = host.firstElementChild.children;
    const chosen = () => [...dropdown.querySelectorAll('[data-slot=dropdown-item]')].map((item) => (item.classList.contains('bg-black/5') ? 1 : 0)).join('');
    const pressed = () => [...stacked.querySelectorAll('button')].map((button) => button.getAttribute('aria-pressed'));
    const shown = () => [...inline.querySelectorAll('button')].map((button) => button.style.display !== 'none');
    const knob = () => cord.querySelector('.nk-pullcord-knob').getAttribute('aria-pressed');
    assert.deepEqual(pressed(), ['false', 'true', 'false'], 'dark marked');
    assert.deepEqual(shown(), [false, true], 'the moon shown');
    assert.equal(knob(), 'false', 'the cord not pulled: the page is dark');
    assert.equal(chosen(), '010', "the dropdown's dark item chosen");
    assert.ok(document.documentElement.classList.contains('dark'));
    assert.deepEqual(heard, ['theme-changed: {"theme":"dark"}']);
    await click(stacked.querySelector('.nk-btn-group > button:nth-child(1)'));
    assert.deepEqual(pressed(), ['true', 'false', 'false']);
    assert.deepEqual(shown(), [true, false]);
    assert.equal(knob(), 'true');
    assert.equal(chosen(), '100');
    assert.equal(localStorage.getItem('theme'), 'light');
}

/**
 * The orbs, a button loading with one and the preloader, as a server renders them: the
 * canvas waits for its script (no size of its own, nothing drawn), the CSS orb's nodes are in
 * the HTML, and the preloader shows (it hides once the browser has read the page).
 */
export function checkServerOrbs(html) {
    const host = document.createElement('template');
    host.innerHTML = html;
    const page = host.content.firstElementChild;
    const canvas = page.querySelector('canvas[data-slot=orb]');
    assert.equal(canvas.getAttribute('data-engine'), 'canvas');
    assert.equal(canvas.getAttribute('data-state'), 'working');
    assert.equal(canvas.getAttribute('width'), null, 'the script sizes it');
    assert.deepEqual([canvas.style.width, canvas.style.height], ['64px', '64px']);
    const css = page.querySelector('[data-slot=orb][data-engine=css]');
    assert.equal(css.getAttribute('data-variant'), 'G3');
    assert.ok(css.querySelectorAll('.nk-orb-glyph [data-variant] > span').length > 0, 'its nodes are drawn');
    assert.equal(css.querySelector('.nk-orb-pill-label').textContent, 'Searching');
    const loader = page.querySelector('[data-slot=button] [data-slot=loading-indicator]');
    assert.equal(loader.getAttribute('data-engine'), 'css', "the button's orb");
    const preloader = page.querySelector('[data-slot=preloader]');
    assert.ok(!/display:\s*none/.test(preloader.getAttribute('style') ?? ''), 'the preloader shows');
}

/**
 * Hydrated: the canvas sized by its start (80 by 80 on a screen of one pixel to the point),
 * the page's handle on the preloader, which hides then leaves the page.
 */
export async function checkHydratedOrbs(host, { call, until }) {
    const canvas = host.querySelector('canvas[data-slot=orb]');
    assert.equal(canvas.width, 80, 'started');
    assert.equal(typeof window.NeuraKitPreloader?.hide, 'function', 'the page has its handle');
    await call(() => window.NeuraKitPreloader.hide());
    assert.ok(await until(() => host.querySelector('[data-slot=preloader]')?.style.display === 'none', 1000), 'hidden');
    assert.ok(await until(() => !host.querySelector('[data-slot=preloader]'), 1500), 'then off the page');
}

/**
 * The signature pad as a server draws it: the view's markup before its script runs (no glide
 * placed, no stroke, Blue picked, the field without its value: the view binds it in the browser).
 */
export function checkServerSignature(html) {
    const host = document.createElement('template');
    host.innerHTML = html;
    const root = host.content.querySelector('.nk-sign');
    assert.equal(root.getAttribute('data-variant'), 'outline');
    assert.equal(root.classList.contains('is-signed'), false);
    const pad = root.querySelector('.nk-sign-pad');
    assert.equal(pad.getAttribute('aria-label'), 'Signature pad, 0 strokes');
    assert.equal(pad.getAttribute('aria-describedby'), 'sig-note');
    assert.equal(root.querySelector('.nk-sign-note').id, 'sig-note');
    assert.equal(root.querySelector('.nk-sign-svg g').children.length, 0, 'no ink');
    assert.deepEqual([...root.querySelectorAll('.nk-sign-glide')].map((glide) => glide.getAttribute('style')), [null, null], 'the glides placed in the browser');
    assert.equal(root.querySelector('[role="radio"][aria-checked="true"]').getAttribute('aria-label'), 'Blue');
    assert.equal(root.querySelector('.nk-sign-signer').textContent, 'Ada Lovelace');
    const field = root.querySelector('input[type="hidden"]');
    assert.equal(field.getAttribute('name'), 'signature');
    assert.equal(field.getAttribute('value'), null, 'the field is filled in the browser');
}

/** Hydrated: the field filled, the glides placed, then a dot drawn and heard. */
export async function checkHydratedSignature(host, { call, until, heard }) {
    const root = host.querySelector('.nk-sign');
    assert.equal(root.querySelector('input[type="hidden"]').value, '<svg/>', "the app's value in the field");
    assert.ok(await until(() => root.querySelector('.nk-sign-glide').style.transform !== '', 500), 'the glides placed');
    const pad = root.querySelector('.nk-sign-pad');
    const { PointerEvent } = window;
    await call(() => pad.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, clientX: 10, clientY: 10 })));
    await call(() => window.dispatchEvent(new PointerEvent('pointerup', { clientX: 10, clientY: 10 })));
    assert.ok(await until(() => pad.getAttribute('aria-label') === 'Signature pad, 1 stroke', 500), 'a dot drawn');
    assert.equal(root.querySelectorAll('.nk-sign-svg g path').length, 1);
    assert.equal(heard.length, 1, 'and heard');
    assert.ok(heard[0].startsWith('<svg xmlns'));
    assert.equal(root.querySelector('input[type="hidden"]').value, heard[0]);
}


/**
 * The composer as a server draws it: the view's markup, its textarea as tall as its rows (no
 * height: the browser fits it), the app's text in it, its hint hidden until the browser reads
 * the text (Blade's shows until Alpine hides it: no flash here).
 */
export function checkServerComposer(html) {
    const host = document.createElement('template');
    host.innerHTML = html;
    const root = host.content.querySelector('[data-slot=composer]');
    const field = root.querySelector('textarea');
    assert.equal(field.getAttribute('rows'), '2');
    // Vue ends a style with a semicolon, React does not.
    const style = (el) => el.getAttribute('style')?.replace(/;$/, '');
    assert.equal(style(field), 'min-height:3rem');
    assert.equal(field.textContent, 'Hello');
    assert.equal(root.querySelector('label').getAttribute('for'), 'ask');
    assert.equal(style(root.querySelector('[data-slot=composer-footer] p')), 'display:none');
}

/** Hydrated: fitted, its hint shown for the app's text, then Enter sends it. */
export async function checkHydratedComposer(host, { call, until, sent }) {
    const root = host.querySelector('[data-slot=composer]');
    const field = root.querySelector('textarea');
    assert.equal(field.value, 'Hello');
    assert.ok(await until(() => field.style.height !== '', 500), 'fitted');
    assert.ok(await until(() => root.querySelector('[data-slot=composer-footer] p').style.display !== 'none', 500), 'its hint shown');
    await call(() => field.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })));
    assert.deepEqual(sent, ['Hello'], 'Enter sends it');
}

/** The gallery as a server draws it: its pictures, numbered; its viewer comes with the page. */
export function checkServerGallery(html) {
    const host = document.createElement('template');
    host.innerHTML = html;
    const pictures = [...host.content.querySelectorAll('li > img')];
    assert.deepEqual(pictures.map((img) => [img.getAttribute('src'), img.getAttribute('alt'), img.dataset.index]), [['/img/a.jpg', 'A lake', '1'], ['/img/b.jpg', 'A hill', '2'], ['/img/c.jpg', '', '3']]);
    assert.equal(host.content.querySelector('.cursor-zoom-out'), null, 'no viewer yet');
}

/** Hydrated: its viewer in the body, shut; a picture opens it, Escape shuts it. */
export async function checkHydratedGallery(host, { call, until }) {
    const viewer = () => [...document.body.children].find((el) => el !== host && el.classList.contains('cursor-zoom-out'));
    assert.ok(await until(() => viewer(), 500), 'its viewer in the body');
    assert.equal(viewer().style.display, 'none', 'shut');
    await call(() => host.querySelector('img[data-index="2"]').click());
    assert.ok(await until(() => viewer().style.display !== 'none' && viewer().querySelector('img').getAttribute('src') === 'http://localhost/img/b.jpg', 1000), 'open on the second');
    await call(() => document.body.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })));
    assert.ok(await until(() => viewer().style.display === 'none', 1000), 'shut again');
}

/** The color picker as a server draws it: its value read (red-500), its hidden input holding it, its palette shut. */
export function checkServerColorPicker(html) {
    const host = document.createElement('template');
    host.innerHTML = html;
    const root = host.content.querySelector('[data-nk-color-picker]');
    assert.equal(root.querySelector('input[data-slot=control]').getAttribute('value'), 'red-500');
    assert.equal(root.querySelector('input[type=hidden]').getAttribute('value'), '#ef4444');
    assert.equal(root.querySelector('[data-slot=input-actions] > div').getAttribute('title'), '#ef4444');
    assert.match(root.querySelector('.nk-menu-motion').getAttribute('style'), /display:\s*none/);
    assert.equal(root.querySelectorAll('.grid-cols-6 > button').length, 130);
}

/** Hydrated: its swatch button opens the palette, a swatch picked fills it, a short hex typed stays short. */
export async function checkHydratedColorPicker(host, { call, until }) {
    const root = host.querySelector('[data-nk-color-picker]');
    const field = root.querySelector('input[data-slot=control]');
    const hidden = root.querySelector('input[type=hidden]');
    const panel = root.querySelector('.nk-menu-motion');
    await call(() => root.querySelector('[data-slot=input-actions] > button').click());
    assert.ok(await until(() => panel.style.display !== 'none', 1000), 'open');
    await call(() => root.querySelector('.grid-cols-6 > button[title="blue-500 #3b82f6"]').click());
    assert.ok(await until(() => panel.style.display === 'none', 1000), 'shut once picked');
    assert.equal(field.value, 'blue-500');
    assert.equal(hidden.value, '#3b82f6');
    await call(() => {
        Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(field, '#ef4');
        field.dispatchEvent(new window.Event('input', { bubbles: true }));
    });
    assert.equal(field.value, '#EF4');
    assert.equal(hidden.value, '#eeff44');
}

/** The phone input as a server draws it: France, its number formatted, its hidden input holding the full number. */
export function checkServerPhoneInput(html) {
    const host = document.createElement('template');
    host.innerHTML = html;
    const root = host.content.querySelector('[data-nk-phone-input]');
    const field = root.querySelector('input[type=tel]');
    assert.equal(field.getAttribute('value'), '6 12 34 56 78');
    assert.equal(field.getAttribute('placeholder'), '6 12 34 56 78');
    assert.equal(root.querySelector('input[type=hidden]').getAttribute('value'), '+33612345678');
    assert.deepEqual([...root.querySelectorAll('button[data-menu-trigger] span')].map((span) => span.textContent), ['🇫🇷', '+33']);
    assert.match(root.querySelector('.nk-menu-motion').getAttribute('style'), /display:\s*none/);
}

/** Hydrated: its country button opens the list, the search takes the focus, a country picked is the field's. */
export async function checkHydratedPhoneInput(host, { call, until }) {
    const root = host.querySelector('[data-nk-phone-input]');
    const panel = root.querySelector('.nk-menu-motion');
    const search = root.querySelector('.p-2.border-b input');
    await call(() => root.querySelector('button[data-menu-trigger]').click());
    assert.ok(await until(() => panel.style.display !== 'none' && document.activeElement === search, 1000), 'open, the search focused');
    await call(() => root.querySelector('.overflow-y-auto > div > button:nth-of-type(2)').click());
    assert.ok(await until(() => panel.style.display === 'none', 1000), 'shut once picked');
    assert.equal(root.querySelector('input[type=hidden]').value, '+44612345678');
    assert.equal(document.activeElement, root.querySelector('input[type=tel]'));
}

/**
 * The autocomplete and the tags input as a server draws them. The autocomplete reads its
 * options from the page, as Blade's script does a tick after it loads: its field is empty
 * until then. The tags input draws its tags and counter at once.
 */
export function checkServerAutocomplete(html) {
    const host = document.createElement('template');
    host.innerHTML = html;
    const root = host.content.querySelector('#town');
    assert.equal(root.querySelector('input[data-control-id=input]').getAttribute('value'), '');
    assert.equal(root.querySelector('input[type=hidden]').getAttribute('value'), '');
    assert.deepEqual([...root.querySelectorAll('[data-slot=option]')].map((li) => li.getAttribute('data-label')), ['Paris', 'Lyon', 'Marseille']);
    assert.match(root.querySelector('.nk-menu-motion').getAttribute('style'), /display:\s*none/);
    const tags = host.content.querySelector('#labels');
    assert.deepEqual([...tags.querySelectorAll('.flex-wrap > div > span')].map((span) => span.textContent), ['vue', 'react']);
    assert.equal(tags.querySelector('.text-fg-muted').textContent.replace(/\s+/g, ' ').trim(), '2 / 3 tags');
    assert.match(tags.querySelector('.max-w-40').getAttribute('style'), /display:\s*none/);
    assert.match(tags.querySelector('[id$="-error"]').getAttribute('style'), /display:\s*none/);
}

/** Hydrated: the autocomplete shows its value's label, then a city typed and picked; the tags input takes a third tag and is full. */
export async function checkHydratedAutocomplete(host, { call, until }) {
    const root = host.querySelector('#town');
    const field = root.querySelector('input[data-control-id=input]');
    const hidden = root.querySelector('input[type=hidden]');
    assert.ok(await until(() => field.value === 'Lyon', 1000), "its value's label");
    assert.equal(hidden.value, 'lyo');
    await call(() => {
        field.focus();
        Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(field, 'mar');
        field.dispatchEvent(new window.Event('input', { bubbles: true }));
    });
    assert.ok(await until(() => root.querySelector('[role=listbox] > li')?.dataset.label === 'Marseille' && root.querySelector('.nk-menu-motion').style.display !== 'none', 1000), 'Marseille offered');
    await call(() => root.querySelector('[role=listbox] > li').click());
    assert.equal(field.value, 'Marseille');
    assert.equal(hidden.value, 'mar');
    const tags = host.querySelector('#labels');
    const input = tags.querySelector('input[role=textbox]');
    await call(() => {
        input.focus();
        Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(input, 'svelte,');
        input.dispatchEvent(new window.Event('input', { bubbles: true }));
    });
    assert.deepEqual([...tags.querySelectorAll('.flex-wrap > div > span')].map((span) => span.textContent), ['vue', 'react', 'svelte']);
    assert.ok(input.disabled, 'full: three at most');
}

/**
 * The time picker and its columns as a server draws them: a time's and a range's hidden inputs
 * with their times, and no row (a row's field writes the time in the browser's words, drawn
 * once mounted, as Alpine draws it); several times' inputs, like their rows, once mounted (the
 * view draws both from one x-for); the columns' head, their shown time and lists left for the
 * browser.
 */
export function checkServerTimePicker(html) {
    const host = document.createElement('template');
    host.innerHTML = html;
    const picker = host.content.querySelector('#when');
    assert.equal(picker.querySelector('input[type=hidden]').getAttribute('value'), '09:30');
    assert.equal(picker.querySelector('input[type=hidden]').getAttribute('name'), 'meet');
    assert.equal(picker.querySelectorAll('[data-slot=time-picker-row]').length, 0, 'no row yet');
    const shift = host.content.querySelector('#shift');
    assert.deepEqual([...shift.querySelectorAll('input[type=hidden]')].map((input) => [input.getAttribute('name'), input.getAttribute('value')]), [['shift[start]', '09:00'], ['shift[end]', '18:00']]);
    assert.equal(shift.querySelectorAll('[data-slot=time-picker-row]').length, 0);
    const alarms = host.content.querySelector('#alarms');
    assert.equal(alarms.querySelectorAll('input[type=hidden]').length, 0, "several times' inputs once mounted");
    assert.equal(alarms.querySelectorAll('[data-slot=time-picker-row]').length, 0);
    const columns = host.content.querySelector('#hours');
    assert.equal(columns.querySelector('.tabular-nums').textContent, '');
    assert.deepEqual([...columns.querySelectorAll('[role=listbox]')].map((list) => list.children.length), [0, 0], 'the lists empty');
}

/**
 * Hydrated: the picker's row drawn, its panel opened from the field and an hour picked; the
 * columns' lists drawn, AM / PM with them, and a minute picked. `heard` holds what both sent.
 */
export async function checkHydratedTimePicker(host, { call, until, heard }) {
    const picker = host.querySelector('#when');
    const field = picker.querySelector('input[data-control-id=input]');
    assert.ok(field, 'the row drawn');
    assert.equal(field.value, '9:30 AM');
    const panel = picker.querySelector('[data-side]');
    await call(() => field.click());
    assert.ok(await until(() => panel.style.display !== 'none', 1000), 'open');
    await call(() => panel.querySelector('[aria-label=Hour] > button:nth-of-type(3)').click());
    assert.equal(field.value, '2:30 AM');
    assert.equal(picker.querySelector('input[type=hidden]').value, '02:30');
    const columns = host.querySelector('#hours');
    assert.deepEqual([...columns.querySelectorAll('[role=listbox]')].map((list) => list.getAttribute('aria-label')), ['Hour', 'Minute', 'AM or PM']);
    assert.equal(columns.querySelector('.tabular-nums').textContent, '2:00 PM');
    await call(() => columns.querySelector('[aria-label=Minute] > button:nth-of-type(2)').click());
    assert.equal(columns.querySelector('.tabular-nums').textContent, '2:05 PM');
    assert.deepEqual(heard, ['02:30', '14:05']);
    const shift = host.querySelector('#shift');
    assert.equal(shift.querySelector('input[data-control-id=input]').value, '9:00 AM – 6:00 PM');
    const alarms = host.querySelector('#alarms');
    assert.deepEqual([...alarms.querySelectorAll('input[data-control-id=input]')].map((input) => input.value), ['8:00 AM', '8:15 PM']);
    assert.deepEqual([...alarms.querySelectorAll('input[type=hidden]')].map((input) => [input.name, input.value]), [['alarms[]', '08:00'], ['alarms[]', '20:15']]);
}

/**
 * The calendar as a server draws it: its hidden inputs with their days and its skeleton, and no
 * month (the browser's day and words, drawn once mounted, as Alpine draws them): no day, no
 * preset, no month menu.
 */
export function checkServerCalendar(html) {
    const host = document.createElement('template');
    host.innerHTML = html;
    const inputs = (id) => [...host.content.querySelectorAll(`#${id} > input[type=hidden]`)].map((input) => [input.getAttribute('name'), input.getAttribute('value')]);
    assert.deepEqual(inputs('day'), [['day', '2026-05-06']]);
    assert.deepEqual(inputs('stay'), [['stay[start]', '2026-05-08'], ['stay[end]', '2026-05-20']]);
    assert.deepEqual(inputs('days'), [['days[]', '2026-05-04'], ['days[]', '2026-05-29']], "several days' too");
    for (const id of ['day', 'stay', 'days']) {
        const calendar = host.content.querySelector(`#${id}`);
        assert.equal(calendar.querySelectorAll('[data-date], select, button.text-start').length, 0, 'no month yet');
        const bones = calendar.querySelector('div.pointer-events-none[aria-hidden=true]');
        assert.equal(bones.getAttribute('style') ?? '', '', 'the skeleton shown');
        assert.match(bones.nextElementSibling.getAttribute('style'), /display:\s?none/, 'the months hidden');
    }
}

/**
 * Hydrated: the months drawn over the skeleton, a day picked, a range started and ended, a
 * preset, a date written in plain words. `heard` holds what the first one sent.
 */
export async function checkHydratedCalendar(host, { call, heard }) {
    const at = (id, date) => host.querySelector(`#${id} [data-date="${date}"]:not([data-outside])`);
    assert.ok(at('day', '2026-05-06'), 'the months drawn');
    assert.equal(host.querySelector('#day div.pointer-events-none[aria-hidden=true]').style.display, 'none', 'the skeleton hidden');
    await call(() => at('day', '2026-05-20').click());
    assert.deepEqual(heard, ['2026-05-20']);
    assert.equal(host.querySelector('#day input[type=hidden]').value, '2026-05-20');
    await call(() => at('stay', '2026-05-12').click());
    await call(() => at('stay', '2026-05-10').click());
    assert.deepEqual([...host.querySelectorAll('#stay > input[type=hidden]')].map((input) => input.value), ['2026-05-10', '2026-05-12'], 'put in order');
    await call(() => host.querySelector('#stay button.text-start').click());
    assert.deepEqual([...host.querySelectorAll('#stay > input[type=hidden]')].map((input) => input.value), ['2026-06-01', '2026-06-30'], 'the preset');
    await call(() => at('days', '2026-05-04').click());
    assert.deepEqual([...host.querySelectorAll('#days > input[type=hidden]')].map((input) => input.value), ['2026-05-29']);
}

/**
 * The date picker as a server draws it: its field with its placeholder and no day (the browser
 * writes it in its own words), its hidden inputs with their values, under its name, and its
 * panel shut, its calendar's skeleton in it.
 */
export function checkServerDatePicker(html) {
    const host = document.createElement('template');
    host.innerHTML = html;
    const inputs = (id) => [...host.content.querySelectorAll(`#${id} input[type=hidden]`)].map((input) => [input.getAttribute('name'), input.getAttribute('value')]);
    assert.deepEqual(inputs('due'), [['due', '2026-05-06']]);
    assert.deepEqual(inputs('stay'), [['stay[start]', '2026-05-08'], ['stay[end]', '2026-05-20']]);
    assert.deepEqual(inputs('at'), [['at', '2026-05-06T14:30']]);
    for (const [id, placeholder] of [['due', 'Select date'], ['stay', 'Select date'], ['at', 'Select date and time']]) {
        const picker = host.content.querySelector(`#${id}`);
        const field = picker.querySelector('input[data-control-id=input]');
        assert.equal(field.getAttribute('value') ?? '', '', 'no day yet');
        assert.equal(field.getAttribute('placeholder'), placeholder);
        assert.match(picker.querySelector('.nk-menu-motion').getAttribute('style'), /display:\s?none/, 'shut');
        assert.equal(picker.querySelectorAll('[data-date], [role=option]').length, 0, 'no month, no hour');
    }
}

/** Hydrated: the fields written, a day picked, a range started and ended, an hour. `heard` holds what the first one sent. */
export async function checkHydratedDatePicker(host, { call, until, heard }) {
    const field = (id) => host.querySelector(`#${id} input[data-control-id=input]`);
    const at = (id, date) => host.querySelector(`#${id} [data-date="${date}"]:not([data-outside])`);
    const panel = (id) => host.querySelector(`#${id} .nk-menu-motion`);
    assert.deepEqual(['due', 'stay', 'at'].map((id) => field(id).value.replace(/\u202f/g, ' ')), ['May 6, 2026', 'May 8, 2026 - May 20, 2026', 'May 6, 2026, 2:30 PM']);
    await call(() => field('due').click());
    assert.ok(await until(() => panel('due').style.display !== 'none', 1000), 'open');
    await call(() => at('due', '2026-05-20').click());
    assert.deepEqual(heard, ['2026-05-20']);
    assert.equal(field('due').value, 'May 20, 2026');
    assert.equal(host.querySelector('#due input[type=hidden]').value, '2026-05-20');
    assert.ok(await until(() => panel('due').style.display === 'none', 1000), 'shut');
    await call(() => at('stay', '2026-05-12').click());
    await call(() => at('stay', '2026-05-10').click());
    assert.equal(field('stay').value, 'May 10, 2026 - May 12, 2026');
    await call(() => host.querySelector('#at [aria-label=Hour] > button:nth-of-type(5)').click());
    assert.equal(host.querySelector('#at input[type=hidden]').value, '2026-05-06T16:30');
}

/**
 * The recurrence editor as a server draws it: its words, its menus and the value it was given in
 * its field, and nothing that takes the browser's day or words: no button pressed, no sentence,
 * no date. The rows of another frequency are hidden already, the value says which.
 */
export function checkServerRecurrence(html) {
    const host = document.createElement('template');
    host.innerHTML = html;
    const root = host.content.querySelector('#repeat');
    assert.equal(root.querySelector('input[type=hidden]').getAttribute('value'), 'FREQ=MONTHLY;BYDAY=1MO;BYHOUR=9;BYMINUTE=0');
    assert.equal(root.querySelectorAll('[aria-pressed=true]').length, 0, 'nothing pressed yet');
    assert.equal(root.querySelector('.nk-recurrence-summary').textContent, '');
    assert.equal(root.querySelectorAll('.nk-recurrence-dates > li').length, 0);
    assert.equal(root.querySelectorAll('.nk-recurrence-chip').length, 4);
    const gone = (el) => /display:\s?none/.test(el.getAttribute('style') ?? '');
    const rows = [...root.querySelectorAll('.nk-recurrence-rows > .nk-recurrence-row')].map(gone);
    assert.deepEqual(rows, [false, true, false, true, false, false], 'the month row only');
    assert.ok(gone(host.content.querySelector('#maybe .nk-recurrence-rows')), 'none: no row');
}

/** Hydrated: its sentence and dates drawn, another frequency, a sentence. `heard` holds what the first one sent. */
export async function checkHydratedRecurrence(host, { call, heard }) {
    const at = (selector) => host.querySelector(`#repeat ${selector}`);
    assert.equal(at('.nk-recurrence-summary').textContent.replace(/\u202f/g, ' '), 'Every month on the first Monday at 9:00 AM');
    assert.equal(host.querySelectorAll('#repeat .nk-recurrence-dates > li').length, 5);
    assert.equal(at('[aria-label="Weekday"]').value, '1');
    assert.equal(host.querySelector('#maybe .nk-recurrence-summary').textContent, 'Does not repeat');
    await call(() => at('.nk-recurrence-segmented > button:nth-of-type(1)').click());
    await call(() => at('.nk-recurrence-chip:nth-of-type(2)').click());
    assert.deepEqual(heard, ['FREQ=DAILY;BYHOUR=9;BYMINUTE=0', 'FREQ=WEEKLY;INTERVAL=2;BYDAY=TU;BYHOUR=9;BYMINUTE=0']);
    assert.equal(at('input[type=hidden]').value, heard[1]);
}

/** A select by its id, which is its button's: a <label for> reaches it. */
const selectNamed = (root, id) => root.querySelector(`button#${id}`).closest('[class*="--popup-round"]');

/**
 * The select as a server draws it: the value in its hidden input and on its option, the
 * placeholder on the button until the page runs, as Blade's; several: the values joined, the
 * empty strip. The list is there, hidden.
 */
export function checkServerSelect(html) {
    const host = document.createElement('template');
    host.innerHTML = html;
    const one = selectNamed(host.content, 'country');
    assert.equal(one.querySelector('input[type=hidden]').getAttribute('value'), 'fr');
    assert.equal(one.querySelector('[data-slot=select-control]').textContent.replace(/\s+/g, ''), 'PickPick', 'the placeholder, spoken and drawn');
    assert.deepEqual([...one.querySelectorAll('[data-slot=option]')].map((li) => [li.getAttribute('data-label'), li.getAttribute('aria-selected')]), [['United Kingdom', 'false'], ['France', 'true'], ['Germany', 'false']]);
    assert.match(one.querySelector('.nk-menu-motion').getAttribute('style'), /display:\s*none/);
    const several = selectNamed(host.content, 'countries');
    assert.equal(several.querySelector('input[type=hidden]').getAttribute('value'), 'uk,de');
    assert.equal(several.querySelectorAll('.nk-multi-slot').length, 0, 'the chips are the script\u2019s');
}

/** Hydrated: the value's label on the button, another picked with the pointer; several: their chips, one searched for and taken off with the keys. */
export async function checkHydratedSelect(host, { call, until }) {
    const one = selectNamed(host, 'country');
    const spoken = one.querySelector('.nk-select-value > .sr-only');
    const shown = (root) => root.querySelector('.nk-menu-motion').style.display !== 'none';
    assert.equal(spoken.textContent, 'France', "its value's label");
    const button = one.querySelector('[data-slot=select-control]');
    await call(() => button.click());
    assert.ok(await until(() => shown(one), 1000), 'the list shown');
    assert.equal(button.getAttribute('aria-expanded'), 'true');
    await call(() => {
        // The press gives an option the focus: the pick gives it back to the button.
        one.querySelector('[data-value=de]').focus();
        one.querySelector('[data-value=de]').click();
    });
    assert.equal(spoken.textContent, 'Germany');
    assert.equal(one.querySelector('input[type=hidden]').value, 'de');
    assert.ok(await until(() => document.activeElement === button, 1000), 'the button has the focus back');
    const several = selectNamed(host, 'countries');
    const chips = () => [...several.querySelectorAll('.nk-multi-slot')].filter((slot) => !slot.classList.contains('is-leaving')).map((slot) => slot.textContent);
    assert.ok(await until(() => chips().length === 2, 1000));
    await call(() => several.querySelector('[data-slot=select-control]').click());
    const field = several.querySelector('input[data-slot=control]');
    assert.ok(await until(() => document.activeElement === field, 1000), 'the search focused');
    await call(() => {
        Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(field, 'ger');
        field.dispatchEvent(new window.Event('input', { bubbles: true }));
    });
    const press = (key) => call(() => field.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })));
    await press('ArrowDown');
    await press('Enter');
    assert.equal(several.querySelector('input[type=hidden]').value, 'uk');
}

/** The command palette as a server draws it: hidden, its field empty, no row yet (the view's are its template's). */
export function checkServerCommand(html) {
    const host = document.createElement('template');
    host.innerHTML = html;
    for (const id of ['palette', 'composed']) {
        const root = host.content.querySelector(`#${id}`);
        assert.match(root.getAttribute('style'), /display:\s*none/);
        assert.equal(root.querySelector('input[name=input]').getAttribute('placeholder'), 'Search');
        assert.equal(root.querySelectorAll('button').length, 0);
    }
}

/** Hydrated: each opened by its key, searched, a command run. `heard` holds what was chosen. */
export async function checkHydratedCommand(host, { call, until, heard }) {
    const press = (on, key, more = {}) => call(() => on.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more })));
    for (const [id, opens, names, typed, found, runs] of [
        ['palette', 'k', ['Home', 'Settings'], 'set', ['Settings'], 'settings'],
        ['composed', 'j', ['One', 'Two'], 'tw', ['Two'], 'Two'],
    ]) {
        const root = host.querySelector(`#${id}`);
        const field = root.querySelector('input[name=input]');
        const rows = () => [...root.querySelectorAll('.max-h-96 > button')].map((row) => row.querySelector('[data-slot=text]').textContent.trim());
        heard.length = 0;
        assert.deepEqual(rows(), names, 'its rows, once the page runs');
        await press(document.body, opens, { ctrlKey: true });
        assert.ok(await until(() => root.style.display !== 'none', 1000), 'opened');
        assert.ok(await until(() => document.activeElement === field, 1000), 'its field focused');
        await call(() => {
            Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(field, typed);
            field.dispatchEvent(new window.Event('input', { bubbles: true }));
        });
        assert.deepEqual(rows(), found);
        await press(field, 'Enter');
        assert.ok(await until(() => heard.length === 1, 1000), 'run once it is shut');
        assert.deepEqual(heard, [runs]);
    }
}

/** The flow as a server draws it: its frame and its icons, no node yet, its toolbar and its map hidden. */
export function checkServerFlow(html) {
    const host = document.createElement('template');
    host.innerHTML = html;
    const flow = host.content.querySelector('#steps');
    assert.equal(flow.querySelectorAll('.flow-node, .flow-edge-group, .flow-map-node').length, 0, 'the nodes are the browser\'s');
    assert.equal(flow.querySelectorAll('marker').length, 4);
    assert.ok(flow.querySelector('[data-flow-icon=mail] > svg[data-slot=icon]'));
    for (const part of ['.flow-empty', '.flow-tools', '.flow-map']) assert.match(flow.querySelector(part).getAttribute('style'), /display:\s?none/, part);
}

/** Hydrated: the nodes drawn with their icons, one chosen, one deactivated. `heard` holds what was chosen. */
export async function checkHydratedFlow(host, { call, until, heard }) {
    const node = (id) => host.querySelector(`#steps [data-node-id="${id}"]`);
    assert.ok(node('a') && node('b'), 'the nodes drawn');
    assert.ok(await until(() => node('a').querySelector('.flow-glyph svg[data-slot=icon]')), 'with their icons');
    assert.equal(host.querySelector('#steps .flow-tools').style.display, '');
    assert.notEqual(host.querySelector('#none .flow-empty').style.display, 'none');
    await call(() => node('b').querySelector('.flow-card').dispatchEvent(new window.PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 })));
    assert.ok(await until(() => node('b').classList.contains('is-on')));
    assert.deepEqual(heard.map((detail) => detail.ids), [['b']]);
    await call(() => node('a').querySelector('.flow-action:nth-child(2)').click());
    assert.ok(await until(() => node('a').classList.contains('is-disabled')));
    // Two flows, two sets of arrow heads.
    const ids = [...host.querySelectorAll('marker')].map((el) => el.id);
    assert.equal(new Set(ids).size, 8);
}

/** The managers as a server draws them: after the page's own content, shut, with nothing in them. */
export function checkServerManagers(html) {
    const host = document.createElement('template');
    host.innerHTML = html;
    const [app, ...after] = host.content.querySelector('#managers').children;
    assert.equal(app.textContent, 'ModalSideover');
    assert.equal(after.length, 2, 'both managers');
    for (const root of after) {
        assert.match(root.getAttribute('style'), /display:\s?none/, 'shut');
        assert.equal(root.querySelectorAll('[data-modal-id], [data-sideover-id]').length, 0);
    }
}

/** Hydrated: a modal and a sideover open by name; each one's header button closes it. */
export async function checkHydratedManagers(host, { call, until }) {
    for (const [i, kind] of ['modal', 'sideover'].entries()) {
        await call(() => host.querySelectorAll('#managers > div:first-child > button')[i].click());
        const panel = () => host.querySelector(`[data-${kind}-id="${kind}-1"]`);
        assert.ok(await until(() => panel() && panel().style.display !== 'none', 1000), `the ${kind} open`);
        assert.match(panel().textContent, /Order 12/, 'with its props');
        await call(() => panel().querySelector('button').click());
        assert.ok(await until(() => !panel(), 1000), `the ${kind} gone`);
    }
}

/** The spotlight as a server draws it: after the page's own content, shut, as Blade's before Alpine runs. */
export function checkServerSpotlight(html) {
    const host = document.createElement('template');
    host.innerHTML = html;
    const [app, spotlight, ...more] = host.content.querySelector('#spotlight').children;
    assert.deepEqual([app.textContent, more.length], ['Find', 0]);
    checkSpotlightAtRest(spotlight);
}

/** Hydrated: it opens from code and by its shortcut, finds, and closes. */
export async function checkHydratedSpotlight(host, { call, until }) {
    const [app, spotlight] = host.querySelector('#spotlight').children;
    const panel = spotlight.children[1];
    const field = panel.querySelector('input');
    await call(() => app.click());
    assert.ok(await until(() => panel.style.display !== 'none' && document.activeElement === field, 1000), 'open, the focus in its field');
    await call(() => {
        Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(field, 're');
        field.dispatchEvent(new window.Event('input', { bubbles: true }));
    });
    assert.ok(await until(() => panel.querySelectorAll('[role="option"]').length === 2, 1000), 'what it found');
    await call(() => window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'k', ctrlKey: true, cancelable: true })));
    assert.ok(await until(() => panel.style.display === 'none', 1000), 'shut');
}

/**
 * The editor as a server draws it: its menus, its toolbar, its ruler and an empty page, which
 * the script fills, as on Blade's page; the value in the form's field and nowhere else. The
 * dialogs' widths and the grid's background, min() and color-mix(), which happy-dom drops from
 * a style (described.mjs editorSizes()), are held here to Blade's own.
 */
export function checkServerEditor(html) {
    const host = document.createElement('template');
    host.innerHTML = html;
    const [story, plan] = ['story', 'plan'].map((id) => host.content.querySelector(`#${id}`));
    assert.equal(story.querySelector(':scope > input[type=hidden][name=story]').getAttribute('value'), EDITOR_STORY);
    assert.equal(JSON.parse(plan.querySelector(':scope > input[type=hidden]').getAttribute('value')).type, 'doc');
    for (const editor of [story, plan]) {
        assert.equal(editor.querySelectorAll('.nk-pages .nk-page').length, 1);
        assert.equal(editor.querySelector('.nk-pages .nk-page-body').textContent.trim(), '', 'the document waits for the browser');
        assert.equal(editor.querySelector('.nk-page-header').textContent.trim(), '', 'and the header');
        assert.ok(editor.querySelectorAll('.nk-ruler-tick').length > 10, 'the ruler is drawn');
    }
    assert.equal(host.content.querySelector('script, [onerror], [onclick], [href^="javascript:"]'), null);
    const drawn = (text) => [...text.replace(/<template[\s\S]*?<\/template>/g, '').matchAll(/style="([^"]*(?:min\(|color-mix\()[^"]*)"/g)].map(([, style]) => style.replace(/\s*([:;])\s*/g, '$1').replace(/;$/, ''));
    const blade = drawn(byName['editor: default'].html);
    assert.ok(blade.length >= 3);
    assert.deepEqual(drawn(html).slice(0, blade.length), blade, "the dialogs' widths");
}

export const EDITOR_STORY = '<p>Hello world.</p><p onclick="x()">Then <img src="x" onerror="x()"></p>';

/** Hydrated: the document in its page, cleaned; a menu opened; a list made, and told to the app. */
export async function checkHydratedEditor(host, { call, until, heard }) {
    const story = host.querySelector('#story');
    const page = story.querySelector('.nk-page-body');
    assert.ok(await until(() => page.textContent.includes('Hello world.')), 'the document drawn');
    assert.equal(page.querySelector('[onclick], [onerror]'), null);
    assert.equal(story.querySelector('.nk-page-header').textContent, 'A story');
    const file = story.querySelector('[data-menubar-trigger]');
    await call(() => file.click());
    assert.ok(await until(() => file.getAttribute('aria-expanded') === 'true'), 'the File menu opens');
    await call(() => document.body.click());
    await call(() => {
        story.querySelector('.nk-pages').focus();
        window.getSelection().collapse(page.querySelector('p').firstChild, 3);
    });
    await call(() => story.querySelector('.nk-native-toolbar [title^="Bulleted list"]').click());
    assert.ok(await until(() => heard.length > 0), 'told');
    assert.match(heard.at(-1), /^<ul><li>Hello world\.<\/li><\/ul>/);
    assert.equal(story.querySelector(':scope > input[type=hidden]').value, heard.at(-1));
    const plan = host.querySelector('#plan');
    assert.equal(plan.querySelector('.nk-page-body').textContent, 'Later');
    assert.equal(plan.querySelector('.nk-pages').getAttribute('contenteditable'), null);
}

/** The charts, as a server renders them: the frame at its height, the canvas empty, its id the page's own. */
export function checkServerChart(html) {
    const host = document.createElement('template');
    host.innerHTML = html;
    const [line, bar] = host.content.querySelectorAll('[data-nk-chart]');
    assert.equal(line.className, 'relative rounded-lg border border-edge bg-surface p-4 shadow-sm');
    assert.equal(line.getAttribute('style').replace(/\s/g, ''), 'height:400px;'.slice(0, line.getAttribute('style').endsWith(';') ? undefined : -1));
    assert.equal(bar.className, 'relative bg-transparent');
    const ids = [line, bar].map((chart) => chart.querySelector('canvas').id);
    assert.ok(ids.every((id) => /^chart-[\w-]+$/.test(id)) && ids[0] !== ids[1], `each its own id: ${ids}`);
    for (const chart of [line, bar]) {
        const canvas = chart.querySelector('canvas');
        assert.deepEqual([canvas.className, canvas.getAttribute('width'), canvas.getAttribute('style')], ['block max-w-full', null, null], 'drawn in the browser');
    }
}

/** Taken over by the client: the same nodes, each with its chart. */
export async function checkHydratedChart(host, charts) {
    assert.equal(host.querySelectorAll('[data-nk-chart]').length, 2);
    for (const chart of charts) {
        assert.ok(chart.chart(), 'drawn');
        assert.equal(chart.element.closest('body'), document.body);
    }
}

/** The map, as a server renders it: its frame, its buttons, an empty viewport; no window, no network. */
export function checkServerMap(html) {
    const host = document.createElement('template');
    host.innerHTML = html;
    const root = host.content.querySelector('[data-nk-map]');
    assert.equal(root.className, 'nk-map border border-edge rounded-lg shadow-sm');
    assert.match(root.getAttribute('style'), /^height:\s?320px;\s?--nk-map-highlight:\s?var\(--color-orange-500, var\(--color-orange\)\);?$/);
    const viewport = root.querySelector('.nk-map-viewport');
    assert.equal(viewport.childNodes.length, 0, 'drawn in the browser');
    assert.deepEqual(['tabindex', 'role', 'aria-roledescription', 'aria-label', 'style'].map((name) => viewport.getAttribute(name)), ['0', 'region', 'map', 'Map', null]);
    assert.deepEqual([...root.querySelectorAll('.nk-map-control')].map((el) => el.getAttribute('aria-label')), ['Zoom in', 'Zoom out']);
    assert.deepEqual([...root.querySelectorAll('[role=radio]')].map((el) => `${el.textContent} ${el.getAttribute('aria-checked')} ${el.className}`), ['Standard true nk-map-style is-active', 'Dots false nk-map-style']);
    assert.deepEqual([...root.querySelectorAll('.nk-map-back, .nk-map-status')].map((el) => /display:\s?none/.test(el.getAttribute('style'))), [true, true], 'hidden, as Blade cloaks them');
}

/** The network map, as a server renders it: its frame, its bars, an empty viewport; no window. */
export function checkServerNetwork(html) {
    const host = document.createElement('template');
    host.innerHTML = html;
    const root = host.content.querySelector('[data-nk-network]');
    assert.equal(root.className, 'nk-network border border-edge rounded-lg shadow-sm');
    assert.match(root.getAttribute('style'), /^height:\s?320px;?$/);
    const viewport = root.querySelector('.nk-network-viewport');
    assert.equal(viewport.childNodes.length, 0, 'drawn in the browser');
    assert.deepEqual(['tabindex', 'role', 'aria-label', 'style'].map((name) => viewport.getAttribute(name)), ['0', 'region', 'Network map', null]);
    assert.deepEqual([...root.querySelectorAll('.nk-network-control')].map((el) => el.getAttribute('aria-label')), ['Zoom out', 'Zoom in', 'Show everything']);
    assert.deepEqual([...root.querySelectorAll('.nk-network-legend li')].map((el) => el.textContent), ['Strong', 'Good', 'Weak', 'Cold', 'Your team']);
    assert.match(root.querySelector('.nk-network-back').getAttribute('style'), /display:\s?none/, 'hidden, as Blade cloaks it');
}

/** Taken over by the client: the server's viewport, drawn in; then a group is shown alone. */
export async function checkHydratedNetwork(host, { call }) {
    const viewport = host.querySelector('.nk-network-viewport');
    assert.deepEqual([...viewport.querySelectorAll('.nk-network-node')].map((el) => el.dataset.key), ['member:a', 'group:g', 'person:g:p', 'group:h']);
    await call(() => viewport.querySelector('[data-key="group:g"]').click());
    assert.equal(viewport.querySelector('[data-key="group:g"]').getAttribute('aria-pressed'), 'true');
    assert.ok(viewport.querySelector('[data-key="group:h"]').hasAttribute('inert'));
}

/** Taken over by the client: the server's viewport, drawn in; then a button works. */
export async function checkHydratedMap(host, { call, until }) {
    const viewport = host.querySelector('.nk-map-viewport');
    assert.ok(await until(() => viewport.querySelector('.nk-map-land')?.getAttribute('d'), 1000), 'the land drawn');
    assert.equal(viewport.querySelector('.nk-map-marker').getAttribute('aria-label'), 'Office');
    await call(() => host.querySelectorAll('[role=radio]')[1].click());
    assert.equal(viewport.dataset.land, 'dots');
    assert.equal(host.querySelector('[aria-checked=true]').textContent, 'Dots');
}

/** What a table is given on the server: a page of people, sorted, two of them ticked, a cell to edit. */
export function servedTable(icon, heard = () => {}) {
    const { data } = JSON.parse(readFileSync(new URL('../../../tests/fixtures/table-markup.json', import.meta.url), 'utf8')).cases.find((entry) => entry.name === 'people: sorted');

    return {
        data,
        onRequest: (request) => void heard(request),
        onUpdate: () => {},
        defaultSelected: ['2', '4'],
        bulkActions: [{ label: 'Export' }],
        actions: [{ label: 'Open', icon, href: (row) => `/people/${row.key}`, tooltip: 'Open' }],
        columnOptions: { name: { editable: true, resizable: true } },
    };
}

/** That table, and one that loads its rows itself, as a server draws them: every row there is, no request made. */
export function checkServerTable(html, asked) {
    assert.deepEqual(asked, [], 'a server loads nothing');
    const [given, loading] = html.split(/(?=<div[^>]*class="nk-table w-full)/).filter((part) => part.includes('nk-table w-full'));
    assert.equal(given.match(/<tr\b/g).length, 5, 'a header and four rows');
    assert.deepEqual([...given.matchAll(/class="nk-table-value"[^>]*>([^<]+)</g)].map((match) => match[1]).filter((_, index) => index % 2 === 0), ['Ada', 'Bob', 'Cyd', 'Dee']);
    assert.match(given, /<th[^>]*aria-sort="ascending"/);
    assert.equal(given.match(/is-selected/g).length, 2);
    assert.match(given, /2 lignes sélectionnées/);
    assert.match(given, /<strong>1–4<\/strong> sur <strong>11<\/strong>/);
    assert.match(given, /<button[^>]*aria-current="page"[^>]*>1</);
    assert.match(given, /href="\/people\/1"/);
    assert.equal(loading.includes('nk-table-empty'), false, 'nothing found is not said before it is known');
    assert.equal(loading.match(/<tr\b/g).length, 1);
}

/** The rows the second table is answered: the fixture's, not sorted. */
export const loadedTable = () => JSON.parse(readFileSync(new URL('../../../tests/fixtures/table-markup.json', import.meta.url), 'utf8')).cases.find((entry) => entry.name === 'people').data;

/** Both tables, once the page runs: the one that loads asks, the other sorts, ticks and is edited. */
export async function checkHydratedTable(host, { call, until, heard, asked }) {
    const [given, loading] = [...host.querySelectorAll('.nk-table')];
    const names = (root) => [...root.querySelectorAll('tbody > tr')].map((row) => row.querySelectorAll('.nk-table-value')[0].textContent.trim());
    assert.ok(await until(() => loading.querySelectorAll('tbody > tr').length === 4, 1000), 'its rows, once the page runs');
    assert.deepEqual([asked.length, names(loading)], [1, ['Ada', 'Bob', 'Cyd', 'Dee']]);

    const click = (el) => call(() => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true })));
    await click(given.querySelector('th[aria-sort=ascending]'));
    assert.deepEqual(heard.map(({ sort, direction }) => [sort, direction]), [['name', 'desc']]);
    await click(given.querySelector('tbody > tr:nth-child(1) [role=checkbox]'));
    assert.match(given.querySelector('.nk-table-bar').textContent, /3 lignes sélectionnées/);
    await click(given.querySelector('tbody .cursor-text'));
    assert.ok(await until(() => document.activeElement?.matches('.nk-table-editor'), 1000), 'a cell opens, its field focused');
    assert.equal(document.activeElement.value, 'Ada');
}

/**
 * The event calendar as a server draws it: its frame, its height, its toolbar and the view it
 * starts with; no title, no day, no hour and no event, which take the browser's day and words.
 */
export function checkServerEventCalendar(html) {
    const host = document.createElement('template');
    host.innerHTML = html;
    for (const [id, tab, shown] of [['team', 'Month', [true, false, false]], ['mine', 'Week', [false, true, false]]]) {
        const root = host.content.querySelector(`#${id}`);
        assert.match(root.getAttribute('style'), /height:\s?40rem/);
        assert.equal(root.querySelector('h2').textContent, '');
        assert.equal(root.querySelector('[role=tab][aria-selected=true]').textContent, tab);
        assert.equal(root.querySelectorAll('[data-cell], [data-event], [data-date], .nk-ec-heading, .nk-ec-slot, .nk-ec-hour').length, 0, 'nothing of a day');
        assert.ok(!root.textContent.includes('No events this month'), 'not yet said to be empty');
        const frames = [...root.querySelectorAll('.nk-ec-stage > [data-view]')].map((frame) => !/display:\s?none/.test(frame.getAttribute('style') ?? ''));
        assert.deepEqual(frames, shown);
    }
}

/** Hydrated: the days drawn, a month on, a day clicked, a date picked in the small month. `heard` holds what the first one sent. */
export async function checkHydratedEventCalendar(host, { call, heard }) {
    const team = host.querySelector('#team');
    assert.equal(team.querySelector('h2').textContent, 'May 2026');
    assert.equal(team.querySelectorAll('[data-cell]').length, 42);
    assert.equal(team.querySelector('.nk-ec-week > [data-event]').textContent, 'Standup9 AM');
    assert.deepEqual(heard.splice(0), [{ view: 'month', start: '2026-05-01', end: '2026-05-31' }], 'the range told once');
    await call(() => team.querySelector('[aria-label="Next"]').click());
    assert.equal(team.querySelector('h2').textContent, 'June 2026');
    assert.deepEqual(heard, [{ view: 'month', start: '2026-06-01', end: '2026-06-30' }]);
    const mine = host.querySelector('#mine');
    assert.equal(mine.querySelector('h2').textContent, 'May 10 – 16, 2026');
    await call(() => mine.querySelector('[data-date="2026-05-21"]').click());
    assert.equal(mine.querySelector('h2').textContent, 'May 17 – 23, 2026');
}

/** The time grids a server draws: the headings and the cells, empty as Blade's, the slots in the form's inputs. */
export function checkServerTimeGrid(html) {
    const host = document.createElement('template');
    host.innerHTML = html;
    const root = host.content.querySelector('#open');
    assert.equal(root.querySelectorAll('[role=gridcell][data-state=free][aria-selected=false]').length, 7 * 10, 'every cell, none painted');
    assert.deepEqual([...root.querySelectorAll('[data-tg-column]')].map((el) => el.textContent), ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
    assert.equal(root.querySelectorAll('[tabindex="0"]').length, 1);
    assert.deepEqual([...root.querySelectorAll('input')].map((el) => [el.getAttribute('name'), el.getAttribute('value')]), [['open[0][day]', 'mon'], ['open[0][start]', '08:00'], ['open[0][end]', '10:00']]);
    assert.equal(host.content.querySelector('#rooms [data-orientation]').getAttribute('data-orientation'), 'columns');
}

/** Hydrated: the slots painted, a heading filled. `heard` holds what the first one said. */
export async function checkHydratedTimeGrid(host, { call, heard }) {
    const root = host.querySelector('#open');
    const full = () => [...root.querySelectorAll('[data-state=full]')].map((cell) => `${cell.getAttribute('data-ci')}.${cell.getAttribute('data-si')}`);
    assert.deepEqual(full(), ['1.0', '1.1']);
    assert.deepEqual(heard, [], 'nothing told of what the app gave');
    await call(() => root.querySelector('[data-tg-slot="0"]').click());
    await call(() => new Promise((resolve) => setTimeout(resolve, 25)));
    assert.deepEqual(full(), ['0.0', '1.0', '1.1', '2.0', '3.0', '4.0', '5.0', '6.0']);
    assert.equal(heard.length, 1);
    assert.equal(heard[0].length, 7);
}

/** The filters as a server draws them: the chips, a hidden input with the ids made there, every menu hidden. */
export function checkServerFilters(html) {
    const host = document.createElement('template');
    host.innerHTML = html;
    const bar = host.content.querySelector('#bar');
    const filters = JSON.parse(bar.querySelector('input[type=hidden]').getAttribute('value'));
    assert.deepEqual(filters.map(({ id: _id, ...filter }) => filter), [{ field: 'status', operator: 'is', values: ['open'] }, { field: 'title', operator: 'contains', values: ['a'] }]);
    assert.match(filters[0].id, /^f[0-9a-z]{8}$/);
    assert.equal(bar.querySelectorAll('.divide-x').length, 2);
    for (const menu of bar.querySelectorAll('[data-side]')) assert.match(menu.getAttribute('style'), /display:\s?none/);
}

/** Hydrated: the ids the server made, then a field picked, its option, and the first filter removed. */
export async function checkHydratedFilters(host, { call, until, heard, ids }) {
    const bar = host.querySelector('#bar');
    const held = () => JSON.parse(bar.querySelector('input[type=hidden]').value);
    assert.deepEqual(held().map(({ id }) => id), ids, "the server's ids");
    const menu = bar.querySelector(':scope > .relative > [data-side]');
    await call(() => bar.querySelector(':scope > .relative > button').click());
    assert.ok(await until(() => menu.style.display !== 'none', 1000), 'open');
    await call(() => menu.querySelector(':scope > div > button').click());
    await call(() => menu.querySelectorAll(':scope > div:nth-of-type(2) .overflow-y-auto button')[1].click());
    await call(() => bar.querySelector('.divide-x > button').click());
    assert.equal(heard.length, 2);
    assert.deepEqual(held().map(({ field, values }) => [field, values]), [['title', ['a']], ['status', ['closed']]]);
    assert.deepEqual(heard[1], held());
}

/**
 * The emoji picker as a server draws it: its text in its field and its hidden input, its panel
 * shut, and none of the emojis (the view's are its templates', drawn once Alpine runs).
 */
export function checkServerEmojis(html) {
    const host = document.createElement('template');
    host.innerHTML = html;
    const picker = host.content.querySelector('#face');
    assert.equal(picker.querySelector('input[data-slot=control]').getAttribute('value'), 'Hello');
    assert.deepEqual([...picker.querySelectorAll('input[type=hidden]')].map((input) => [input.getAttribute('name'), input.getAttribute('value')]), [['message', 'Hello']]);
    assert.match(picker.querySelector('[role=dialog]').getAttribute('style'), /display:\s?none/);
    assert.equal(picker.querySelectorAll('.grid-cols-8 button').length, 0);
    assert.equal(picker.querySelectorAll('.border-b button').length, 1, 'the recent ones alone');
}

/** The server's field as a browser has it (happy-dom does not): its caret before its text. */
export const caretAsServed = (host) => host.querySelector('#face input[data-slot=control]').setSelectionRange(0, 0);

/** Hydrated: the emojis come, a file apart; one is picked, after the text, then the text is cleared. */
export async function checkHydratedEmojis(host, { call, until, heard }) {
    const picker = host.querySelector('#face');
    const field = picker.querySelector('input[data-slot=control]');
    const panel = picker.querySelector('[role=dialog]');
    assert.equal(field.value, 'Hello');
    assert.ok(await until(() => picker.querySelectorAll('.grid-cols-8 button').length > 100, 1000), 'the emojis');
    assert.deepEqual([field.selectionStart, field.selectionEnd], [5, 5], 'the caret after the text');
    await call(() => picker.querySelector('button[aria-expanded]').click());
    assert.ok(await until(() => panel.style.display !== 'none', 1000), 'open');
    await call(() => picker.querySelector('.grid-cols-8 button').click());
    assert.equal(field.value, 'Hello😀');
    assert.equal(picker.querySelector('input[type=hidden]').value, 'Hello😀');
    await call(() => picker.querySelector('.border-t button').click());
    assert.deepEqual(heard, ['Hello😀', '']);
    localStorage.clear();
}
