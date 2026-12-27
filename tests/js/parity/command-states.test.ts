import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { freeze, likeABrowser, play } from '../../../packages/shared/test/live.mjs';
import { COMMANDS, COMMAND_FIELD, COMMAND_LIST, COMMAND_ROOT, commandFocus, commandOver, commandRow } from '../../../packages/shared/test/commands.mjs';
import { focusLikeABrowser } from '../../../packages/shared/test/wizard.mjs';

/**
 * The command palette (<neura::command>, CommandSpotlight() in packages/laravel/resources/js/features/overlays/
 * command.ts) as Alpine runs it: each state of COMMANDS drawn from its case in
 * tests/fixtures/markup.json, then played (opened, walked, searched, shut). Frozen in
 * tests/fixtures/command-states.json (rewritten with NEURA_KIT_UPDATE_FIXTURES=1);
 * packages/{react,vue}/test/command.test.mjs replay each state.
 *
 * Below, what a state cannot show: what the page hears, and what a command does.
 */

const FIXTURE = new URL('../../fixtures/command-states.json', import.meta.url);
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;

likeABrowser(window);
focusLikeABrowser(window);
const scrolled: Array<[string, string]> = [];
(window as any).Element.prototype.scrollIntoView = function (how: ScrollIntoViewOptions) {
    scrolled.push([this.querySelector('[data-slot=text]')!.textContent!.trim(), how.behavior!]);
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
            focus: commandFocus(root),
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
const OPEN = [{ key: 'k', ctrl: true, on: COMMAND_ROOT }, { wait: 250 }];
const SETTLED = { wait: 250 };
const ICONS = 'command: icons and shortcuts';
/** A palette of these commands: what the view hands its script. */
const holding = (commands: unknown[]) => blade('command: default').replace(/commands: JSON\.parse\('[^]*?'\)/, () => `commands: ${JSON.stringify(commands).replaceAll('"', '&quot;')}`);

test('the highlight is brought into view: as the palette opens, as the arrows walk it, as the list changes', async () => {
    const root = await draw(blade('command: default'));
    scrolled.length = 0;
    await play(root, [...OPEN, { key: 'ArrowUp', on: COMMAND_FIELD }], steps);
    assert.deepEqual(scrolled, [['Go to Home', 'auto'], ['Documentation', 'smooth']]);
    await play(root, [{ type: 'settings', on: COMMAND_FIELD }, SETTLED], steps);
    assert.deepEqual(scrolled.at(-1), ['Settings', 'auto']);
    await leave();
});

test('a command’s shortcut runs it while the search finds nothing', async () => {
    const root = await draw(blade(ICONS));
    await play(root, [...OPEN, { type: 'zz', on: COMMAND_FIELD }, { key: 'h', ctrl: true, on: COMMAND_FIELD }, SETTLED], steps);
    assert.equal(alive(root).isOpen, false);
    await leave();
});

test('a command’s shortcut that holds the palette’s key leaves the palette shut', async () => {
    const root = await draw(blade(ICONS).replaceAll('ctrl.k', 'ctrl.s'));
    await play(root, [{ key: 's', ctrl: true, on: COMMAND_ROOT }, SETTLED], steps);
    assert.equal(alive(root).isOpen, true);
    await play(root, [{ key: 'S', ctrl: true, shift: true, on: COMMAND_FIELD }, SETTLED], steps);
    assert.equal(alive(root).isOpen, false);
    await play(root, [{ key: 's', ctrl: true, on: COMMAND_ROOT }, SETTLED], steps);
    assert.equal(alive(root).isOpen, true, 'and its key opens it again');
    await leave();
});

test('the field has the focus as the palette opens, and gives it back as it shuts', async () => {
    const root = await draw(blade('command: default'));
    const button = document.body.appendChild(document.createElement('button'));
    const elsewhere = document.body.appendChild(document.createElement('button'));
    for (const shut of [{ key: 'Escape', on: COMMAND_FIELD }, { click: commandRow(2) }, { emit: 'command-close-all' }]) {
        button.focus();
        await play(root, OPEN, steps);
        assert.equal(commandFocus(root), 'field');
        await play(root, [shut, SETTLED], steps);
        assert.equal(shown(root), false);
        assert.ok(document.activeElement === button, `back where it was: ${JSON.stringify(shut)}`);
    }
    await play(root, OPEN, steps);
    elsewhere.focus();
    await play(root, [{ emit: 'command-close-all' }, SETTLED], steps);
    assert.ok(document.activeElement === elsewhere, 'a focus moved since is left there');
    button.remove();
    elsewhere.remove();
    await leave();
});

test('one palette at a time: the focus goes back to where the first took it', async () => {
    const host = await mount(`<div>${blade('command: default')}${blade('command: default').replaceAll('ctrl.k', 'ctrl.j')}</div>`);
    await wait(30);
    const [first, second] = [...host.querySelectorAll<HTMLElement>(COMMAND_ROOT)];
    const button = document.body.appendChild(document.createElement('button'));
    button.focus();
    await play(first, OPEN, steps);
    await play(second, [{ key: 'j', ctrl: true, on: COMMAND_ROOT }, SETTLED], steps);
    assert.deepEqual([shown(first), shown(second), commandFocus(second)], [false, true, 'field']);
    await play(second, [{ key: 'Escape', on: COMMAND_FIELD }, SETTLED], steps);
    assert.deepEqual([shown(first), shown(second)], [false, false]);
    assert.ok(document.activeElement === button);
    button.remove();
    await leave();
});

test('Escape shuts the palette alone: the page (a modal under it) does not hear it, and hears the next', async () => {
    const root = await draw(blade('command: default'));
    const heard: string[] = [];
    const listen = (event: KeyboardEvent) => heard.push(event.key);
    window.addEventListener('keydown', listen);
    await play(root, [...OPEN, { key: 'Escape', on: COMMAND_FIELD }, SETTLED], steps);
    assert.equal(shown(root), false);
    assert.deepEqual(heard, ['k']);
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    window.removeEventListener('keydown', listen);
    assert.deepEqual(heard, ['k', 'Escape']);
    await leave();
});

test('the spotlight is told to leave the palette’s press alone, and that one only', async () => {
    const root = await draw(blade('command: default'));
    const seen: unknown[] = [];
    const listen = () => seen.push((window as any).__nkCmdHandled);
    window.addEventListener('keydown', listen);
    await play(root, OPEN, steps);
    window.removeEventListener('keydown', listen);
    assert.deepEqual([...seen, (window as any).__nkCmdHandled], [true, false]);
    await leave();
});

test('its listeners are set once, a view that calls init() again included, and go with it', async () => {
    const was = window.addEventListener;
    const off = window.removeEventListener;
    let count = 0;
    (window as any).addEventListener = function (type: string, ...rest: any[]) {
        if (type === 'keydown') count++;
        return (was as any).call(this, type, ...rest);
    };
    (window as any).removeEventListener = function (type: string, ...rest: any[]) {
        if (type === 'keydown') count--;
        return (off as any).call(this, type, ...rest);
    };
    const manager = (window as any).CommandSpotlightManager;
    const palettes = manager.instances.length;
    const root = await draw(blade('command: default').replace('x-show="isOpen"', 'x-init="init()" x-show="isOpen"'));
    // Its own two, and the view's Cmd+K and Ctrl+K.
    assert.deepEqual([count, manager.instances.length - palettes], [4, 1]);
    await play(root, OPEN, steps);
    await cleanup();
    await wait(60);
    assert.deepEqual([count, manager.instances.length - palettes, manager.currentOpen], [0, 0, null]);
    window.addEventListener = was;
    window.removeEventListener = off;
    // The next one opens: the page's one palette is not the one that went.
    const next = await draw(blade('command: default'));
    await play(next, OPEN, steps);
    assert.equal(shown(next), true);
    await leave();
});

test('a command goes to its page, with Livewire’s navigate when asked, and is found by its synonyms', async () => {
    const went: string[] = [];
    (window as any).Livewire = { navigate: (href: string) => went.push(href) };
    const root = await draw(holding([{ id: 'a', name: 'Docs', href: '#docs', synonyms: ['manual'] }, { id: 'b', name: 'Users', href: '/users', navigate: true }]));
    await play(root, [...OPEN, { type: 'manual', on: COMMAND_FIELD }, SETTLED, { key: 'Enter', on: COMMAND_FIELD }, SETTLED], steps);
    assert.deepEqual([window.location.hash, went], ['#docs', []]);
    window.location.hash = '';
    await play(root, [...OPEN, { click: commandRow(2) }, SETTLED], steps);
    assert.deepEqual(went, ['/users']);
    delete (window as any).Livewire;
    await leave();
});

test('a command’s wireClick calls the Livewire component around, else the page is told', async () => {
    const called: unknown[] = [];
    Alpine.magic('wire', () => ({ call: (method: string) => called.push(method), remove: (id: number) => called.push(['remove', id]) }));
    const commands = holding([{ id: 'a', name: 'Refresh', wireClick: 'refresh' }, { id: 'b', name: 'Remove', wireClick: 'remove(3)' }]);
    const both = [...OPEN, { click: commandRow(1) }, SETTLED, ...OPEN, { click: commandRow(2) }, SETTLED];
    await play(await draw(`<div wire:id="page" x-data>${commands}</div>`), both, steps);
    assert.deepEqual(called, ['refresh', ['remove', 3]]);
    await leave();

    const told: unknown[] = [];
    const listen = (event: Event) => told.push((event as CustomEvent).detail);
    const warn = console.warn;
    console.warn = () => {};
    window.addEventListener('command-selected', listen);
    await play(await draw(commands), both, steps);
    window.removeEventListener('command-selected', listen);
    console.warn = warn;
    assert.deepEqual([called.length, told], [2, [{ id: 'a', wireClick: 'refresh' }, { id: 'b', wireClick: 'remove(3)' }]]);
    Alpine.magic('wire', () => undefined);
    await leave();
});

test('no errors', () => assert.deepEqual(errors, []));
