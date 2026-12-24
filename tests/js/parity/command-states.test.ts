import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { freeze, likeABrowser, play } from '../../../packages/shared/test/live.mjs';
import { COMMANDS, COMMAND_FIELD, COMMAND_LIST, COMMAND_ROOT, commandFocus, commandOver, commandRow } from '../../../packages/shared/test/commands.mjs';

/**
 * The command palette (<neura::command>, CommandSpotlight() in packages/laravel/resources/js/features/overlays/
 * command.ts) as Alpine runs it: each state of COMMANDS drawn from its case in
 * tests/fixtures/markup.json, then played (opened, walked, searched, shut). Frozen in
 * tests/fixtures/command-states.json (rewritten with NEURA_KIT_UPDATE_FIXTURES=1);
 * packages/{react,vue}/test/command.test.mjs replay each state.
 *
 * Below, what the components do otherwise: each a fault of the view or its script, pinned.
 */

const FIXTURE = new URL('../../fixtures/command-states.json', import.meta.url);
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;

likeABrowser(window);
const scrolled: Element[] = [];
(window as any).Element.prototype.scrollIntoView = function () {
    scrolled.push(this);
};
await import('../../../packages/laravel/resources/js/features/overlays/command.ts');
start();
after(teardown);

const wait = async (ms: number) => {
    await new Promise((resolve) => setTimeout(resolve, ms));
    await settle();
};

async function draw(html: string) {
    const host = await mount(`<div>${html}</div>`);
    await wait(30);
    return host.querySelector(COMMAND_ROOT) as HTMLElement;
}
const leave = async () => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    // What is open is shut: the script's one palette at a time outlives its element.
    window.dispatchEvent(new CustomEvent('command-close-all'));
    await wait(20);
    await cleanup();
    await wait(60);
};
const alive = (root: Element) => (Alpine as any).$data(root);
const shown = (root: HTMLElement) => root.style.display !== 'none';

test('the Blade palette, as Alpine runs it, is frozen in command-states.json', async () => {
    const states: Array<Record<string, unknown>> = [];
    for (const state of COMMANDS as any[]) {
        const root = await draw(blade(state.case));
        await play(root, state.steps, { wait, sync: (next: any) => commandOver(root, next) } as any).catch((error: Error) => {
            throw new Error(`${state.name}: ${error.message}`);
        });
        states.push({
            ...state,
            html: freeze(root).outerHTML.replace(/ (?:x-data|x-init|x-cloak|:class|@[^=\s]*|x-(?:on|bind|transition)[:.][^=\s]*)="[^"]*"/g, ''),
            bladeFocus: commandFocus(root),
        });
        await leave();
    }
    assert.deepEqual(errors, []);

    const json = `${JSON.stringify(states, null, 1)}\n`;
    if (process.env.NEURA_KIT_UPDATE_FIXTURES) {
        writeFileSync(FIXTURE, json);
        return;
    }

    const known = JSON.parse(readFileSync(FIXTURE, 'utf8'));
    assert.deepEqual(states.map((s) => s.name), known.map((s: any) => s.name), 'The states changed: rewrite the fixture.');
    states.forEach((state, i) => assert.deepEqual(JSON.parse(JSON.stringify(state)), known[i], `${state.name}: the Blade view or its script changed; rewrite the fixture (NEURA_KIT_UPDATE_FIXTURES=1) and bring React and Vue in line.`));
});

const steps = { wait } as any;
const OPEN = [{ key: 'k', ctrl: true, on: COMMAND_ROOT }, { wait: 120 }];
const ICONS = 'command: icons and shortcuts';

test('Blade scrolls no command into view: the script looks for data-visible-index, which no view writes (the components scroll the highlight)', async () => {
    const root = await draw(blade('command: default'));
    scrolled.length = 0;
    await play(root, [...OPEN, { key: 'ArrowUp', on: COMMAND_FIELD }], steps);
    assert.equal(alive(root).activeIndex, 3);
    assert.equal(root.querySelector('[data-visible-index]'), null);
    assert.deepEqual(scrolled, []);
    await leave();
});

test('Blade’s shortcuts run nothing while the search finds nothing (the components run theirs)', async () => {
    const root = await draw(blade(ICONS));
    await play(root, [...OPEN, { type: 'zz', on: COMMAND_FIELD }, { key: 'h', ctrl: true, on: COMMAND_FIELD }, { wait: 120 }], steps);
    assert.equal(alive(root).isOpen, true);
    await leave();
});

test('Blade opens the palette again on a command’s shortcut that holds the palette’s key (the components leave it shut)', async () => {
    const root = await draw(blade(ICONS).replaceAll('ctrl.k', 'ctrl.s'));
    await play(root, [{ key: 's', ctrl: true, on: COMMAND_ROOT }, { wait: 120 }], steps);
    let shut = 0;
    const close = alive(root).close;
    alive(root).close = function () {
        shut++;
        close.call(this);
    };
    await play(root, [{ key: 'S', ctrl: true, shift: true, on: COMMAND_FIELD }, { wait: 120 }], steps);
    assert.deepEqual([shut, alive(root).isOpen], [1, true]);
    await leave();
});

test('Blade never gives its field the focus: <neura::input> has an x-data of its own, whose $refs the palette’s script does not see (the components focus it, and give the focus back)', async () => {
    const root = await draw(blade('command: default'));
    const button = document.body.appendChild(document.createElement('button'));
    button.focus();
    await play(root, [...OPEN, { wait: 250 }], steps);
    assert.equal(shown(root), true);
    assert.equal(alive(root).$refs.input, undefined);
    assert.ok(document.activeElement === button, 'the arrows and what is typed go to the page');
    button.remove();
    await leave();
});

test('Blade lets Escape through to the page: a modal under the palette shuts with it (the components stop it)', async () => {
    const root = await draw(blade('command: default'));
    const heard: string[] = [];
    const listen = (event: KeyboardEvent) => heard.push(event.key);
    window.addEventListener('keydown', listen);
    await play(root, [...OPEN, { key: 'Escape', on: COMMAND_FIELD }], steps);
    window.removeEventListener('keydown', listen);
    assert.deepEqual(heard, ['k', 'Escape']);
    await leave();
});

test('Blade leaves window.__nkCmdHandled on for good: the spotlight’s keys are dead after the palette’s first (the components’ lasts the press)', async () => {
    (window as any).__nkCmdHandled = false;
    const root = await draw(blade('command: default'));
    await play(root, [...OPEN, { key: 'Escape', on: COMMAND_FIELD }, { wait: 200 }], steps);
    assert.equal((window as any).__nkCmdHandled, true);
    await leave();
});

test('Blade’s script starts twice (Alpine calls init(), x-init again) and never takes its listener off (the components’ go with them)', async () => {
    const was = window.addEventListener;
    const off = window.removeEventListener;
    let count = 0;
    (window as any).addEventListener = function (type: string, fn: any, ...rest: any[]) {
        if (type === 'keydown' && /handleKeydown/.test(String(fn))) count++;
        return was.call(this, type, fn, ...rest);
    };
    (window as any).removeEventListener = function (type: string, fn: any, ...rest: any[]) {
        if (type === 'keydown' && /handleKeydown/.test(String(fn))) count--;
        return off.call(this, type, fn, ...rest);
    };
    await draw(blade('command: default'));
    assert.equal(count, 2);
    await leave();
    assert.equal(count, 2, 'and stay once it is gone');
    window.addEventListener = was;
    window.removeEventListener = off;
});
