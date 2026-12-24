import assert from 'node:assert/strict';
import { titles } from './kanban-behaviour.mjs';
import { hidden, shownPanels, wizardButton, wizardPanels, wizardTabs } from './wizard.mjs';

/**
 * The kanban and the wizard as a server renders them, then hydrated: a page of a board with
 * columns (#board), one with none (#none), a wizard on its first step (#setup), and one with
 * no id, held on its second (its panels named "Two 1", "Two 2").
 */

const style = (tag) => /style="([^"]*)"/.exec(tag)?.[1] ?? '';
const shut = (tag) => /display:\s?none/.test(style(tag));

export function checkServerBoards(html) {
    const board = html.slice(0, html.indexOf('id="none"'));
    assert.match(board, /role="status"/);
    assert.match(board, /class="nk-kanban-scroll[^"]*"[^>]*><div class="nk-kanban-board[^"]*"[^>]*>(<!--.*?-->)*<\/div>/, 'the columns are drawn in the browser, as Alpine draws them');
    assert.doesNotMatch(board, /nk-kanban-col\b/);
    assert.match(html.slice(html.indexOf('id="none"')), /No cards yet\./);

    const panels = [...html.matchAll(/<div[^>]*data-slot="wizard-step"[^>]*>/g)].map(([tag]) => tag);
    assert.deepEqual(panels.map(shut), [false, true, true, true, false], 'the step of each wizard shows, and no other');
    const tabs = [...html.matchAll(/<button[^>]*role="tab"[^>]*>/g)].map(([tag]) => tag);
    assert.deepEqual(tabs.map((tag) => /data-state="(\w+)"/.exec(tag)[1]), ['active', 'inactive', 'inactive', 'complete', 'active']);
    assert.deepEqual(tabs.map((tag) => /aria-selected="(\w+)"/.exec(tag)[1]), ['true', 'false', 'false', 'false', 'true']);
    const buttons = (part) => [...part.matchAll(/<button[^>]*data-slot="button"[^>]*>/g)].map(([tag]) => shut(tag));
    const [first, second] = html.split('data-slot="wizard-navigation"').slice(1);
    // Back, Next, Finish, Start Over.
    assert.deepEqual(buttons(first).slice(0, 4), [true, false, true, true], 'the first step: Next alone');
    assert.deepEqual(buttons(second), [false, true, false, true], 'the last: Back and Finish');
}

export async function checkHydratedBoards(host, { call, wait, heard }) {
    assert.deepEqual(titles(host.querySelector('#board')), ['Plan,Write', ''], 'the columns, once hydrated');
    const [setup, other] = host.querySelectorAll('[data-slot=wizard]');
    assert.deepEqual([shownPanels(setup), shownPanels(other)], [[1], [2]]);
    for (const root of [setup, other]) wizardTabs(root).forEach((tab, index) => assert.equal(tab.getAttribute('aria-controls'), wizardPanels(root)[index].id));
    await call(() => wizardButton(setup, 'next').click());
    await wait(60);
    assert.deepEqual([shownPanels(setup), hidden(wizardButton(setup, 'previous')), heard], [[2], false, [2]]);
    await call(() => host.querySelector('.nk-kanban-move').click());
    await wait(60);
    assert.deepEqual(titles(host.querySelector('#board')), ['Write', 'Plan']);
}
