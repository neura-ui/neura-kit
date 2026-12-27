import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { likeABrowser } from '../../../packages/shared/test/live.mjs';
import { untilStill } from '../../../packages/shared/test/still.mjs';
import { WIZARDS, focusLikeABrowser, playWizard, shownPanels, wizardButton, wizardServer, wizardTabs } from '../../../packages/shared/test/wizard.mjs';

/**
 * The wizard (<neura::wizard> and its parts, their inline Alpine) as Alpine runs it: each
 * state of WIZARDS drawn from its case in tests/fixtures/markup.json, then played. The server
 * is a stand-in: `@entangle` is Livewire's own interceptor over a step held here, wire:click
 * asks it (next, previous, complete, restart, as the docs write them) and wire:loading does
 * what Livewire's toggleBooleanStateDirective() does while it answers. Recorded with the
 * wizard as drawn: what the server was asked and the steps gone through. Frozen in
 * tests/fixtures/wizard-states.json (rewritten with NEURA_KIT_UPDATE_FIXTURES=1);
 * packages/{react,vue}/test/wizard.test.mjs replay each state.
 */

const FIXTURE = new URL('../../fixtures/wizard-states.json', import.meta.url);
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;

likeABrowser(window);
focusLikeABrowser(window);

const server = wizardServer() as any;
const held = Alpine.reactive({ step: 1 }) as { step: number };
const went: number[] = [];
const go = (step: number) => {
    if (step === held.step) return;
    held.step = step;
    went.push(step);
};
server.set = (step: number) => {
    held.step = step;
};

/** livewire.esm.js, generateEntangleFunction(), over the step held here. */
(window as any).Livewire = {
    find: () => ({
        entangle: () =>
            Alpine.interceptor(
                (_: unknown, getter: () => unknown, setter: (value: unknown) => void) => {
                    Alpine.entangle({ get: () => held.step, set: go }, { get: getter, set: setter });
                    return held.step;
                },
                (obj: object) => Object.defineProperty(obj, 'live', { get: () => obj }),
            )(held.step),
    }),
};
let page = 0;
Alpine.magic('wire', () => ({ id: `page-${page}` }));

/** What each method does, as the docs write them. */
const METHODS: Record<string, () => number> = { next: () => held.step + 1, previous: () => held.step - 1, complete: () => held.step + 1, restart: () => 1 };

/** livewire.esm.js, toggleBooleanStateDirective(), for the elements that wait on a method. */
let shows = true;
function loading(method: string, on: boolean) {
    if (!shows) return;
    for (const el of document.querySelectorAll<HTMLElement>('*')) {
        const target = el.getAttribute('wire:target') ?? el.getAttribute('wire:click');
        if (target !== method) continue;
        const name = el.getAttribute('wire:loading.attr');
        if (name) on ? el.setAttribute(name, 'true') : el.removeAttribute(name);
        if (el.hasAttribute('wire:loading')) el.style.display = on ? 'inline-block' : 'none';
        if (el.hasAttribute('wire:loading.remove')) el.style.display = on ? 'none' : '';
    }
}
document.addEventListener('click', async (event) => {
    const button = (event.target as Element).closest('[wire\\:click]');
    if (!button || button.hasAttribute('disabled')) return;
    const method = button.getAttribute('wire:click')!;
    loading(method, true);
    const passes = await server.ask(method, held.step);
    if (passes) go(METHODS[method]());
    loading(method, false);
});
start();
after(teardown);

const pause = async (ms: number) => {
    await new Promise((resolve) => setTimeout(resolve, ms));
    await settle();
};
const wait = (ms: number) => untilStill(document, pause, ms);
const draw = async (html: string, step = 1) => {
    page++;
    held.step = step;
    server.reset();
    const host = await mount(html);
    // Livewire's stylesheet: [wire\:loading] { display: none }.
    host.querySelectorAll<HTMLElement>('[wire\\:loading]').forEach((el) => (el.style.display = 'none'));
    await wait(20);
    went.length = 0;
    return host;
};

/** The markup without what Alpine and Livewire read, and the templates: what is on the page. */
const drawn = (html: string) => {
    const host = document.createElement('div');
    host.innerHTML = html;
    host.querySelectorAll('template').forEach((template) => template.remove());
    host.querySelectorAll('*').forEach((el) => {
        for (const { name } of [...el.attributes]) if (/^(x-|@|:|wire:)/.test(name) && name !== 'x-show') el.removeAttribute(name);
    });
    return host.innerHTML;
};

test('the Blade wizard, as Alpine runs it, is frozen in wizard-states.json', async () => {
    const states: any[] = [];
    for (const state of WIZARDS as any[]) {
        const root = await draw(blade(state.case), state.start);
        await playWizard(root, state.steps, { wait, server });
        if (state.focused) assert.equal(wizardTabs(root).indexOf(document.activeElement) + 1, state.focused, `${state.name}: the tab with the focus`);
        states.push({ ...state, html: drawn(root.outerHTML), calls: server.calls.slice(), went: went.slice() });
        await cleanup();
    }
    assert.deepEqual(errors, []);

    const json = `${JSON.stringify(states, null, 1)}\n`;
    if (process.env.NEURA_KIT_UPDATE_FIXTURES) {
        writeFileSync(FIXTURE, json);
        return;
    }

    const known = JSON.parse(readFileSync(FIXTURE, 'utf8'));
    assert.deepEqual(states.map((s) => s.name), known.map((s: any) => s.name), 'The states changed: rewrite the fixture.');
    states.forEach((state, i) => assert.deepEqual(state, known[i], `${state.name}: the Blade view or its Alpine code changed; rewrite the fixture (NEURA_KIT_UPDATE_FIXTURES=1) and bring React and Vue in line.`));
});

const TABS = 'wizard: tabs';

test('the focus follows a button that goes away: to the step\u2019s panel, or to the last button shown', async () => {
    for (const [start, press, to] of [[2, 'next', 'neura-wizard-panel-3'], [2, 'previous', 'neura-wizard-panel-1'], [3, 'complete', 'Start Over']] as Array<[number, string, string]>) {
        const root = await draw(blade(TABS), start);
        const button = wizardButton(root, press)!;
        await playWizard(root, [{ press }], { wait, server });
        assert.equal(button.style.display, 'none', press);
        assert.equal(document.activeElement!.id || document.activeElement!.textContent!.trim(), to, press);
        await cleanup();
    }
});

test('Finish, disabled while the server answers, has its focus back when the step stays', async () => {
    const root = await draw(blade(TABS), 3);
    const finish = wizardButton(root, 'complete')!;
    server.answer = 'refuse';
    finish.focus();
    finish.click();
    assert.equal(finish.hasAttribute('disabled'), true);
    // A browser takes the focus off a disabled button.
    finish.blur();
    await wait(60);
    assert.equal(finish.hasAttribute('disabled'), false);
    assert.ok(document.activeElement === finish);
    await cleanup();
});

test('a focus moved while the server answers is left where it is', async () => {
    const elsewhere = document.body.appendChild(document.createElement('button'));
    for (const move of [() => elsewhere.focus(), () => (document.activeElement as HTMLElement).blur()]) {
        const root = await draw(blade(TABS), 2);
        await playWizard(root, [{ press: 'next', answer: 'hold' }], { wait, server });
        move();
        const now = document.activeElement;
        await playWizard(root, [{ release: true }], { wait, server });
        assert.deepEqual(shownPanels(root), [3]);
        assert.ok(document.activeElement === now);
        await cleanup();
    }
    elsewhere.remove();
});

test('one answer at a time: a click while the server answers is dropped, the next one is heard', async () => {
    const root = await draw(blade(TABS), 2);
    await playWizard(root, [{ press: 'next', answer: 'hold' }], { wait, server });
    wizardButton(root, 'next')!.click();
    wizardButton(root, 'previous')!.click();
    await playWizard(root, [{ release: true }], { wait, server });
    assert.deepEqual([server.calls, went], [[['next', 2]], [3]]);
    // Refused, or failed: asked again.
    await playWizard(root, [{ press: 'complete', answer: 'refuse' }, { press: 'complete' }], { wait, server });
    assert.deepEqual([server.calls.length, went], [3, [3, 4]]);
    await cleanup();

    // Livewire says it waits some ms after the click: two clicks at once are one all the same.
    shows = false;
    const next = wizardButton(await draw(blade(TABS)), 'next')!;
    next.click();
    next.click();
    await wait(60);
    assert.deepEqual([server.calls.length, went], [1, [2]]);
    next.click();
    await wait(60);
    assert.deepEqual([server.calls.length, went], [2, [2, 3]]);
    shows = true;
    await cleanup();
});

const ALONE = JSON.parse(readFileSync(new URL('../../fixtures/wizard-client-only.json', import.meta.url), 'utf8'));
const labelled = (root: Element, label: string) => [...root.querySelectorAll<HTMLElement>('button[data-slot=button]')].find((button) => button.textContent!.trim() === label)!;
const buttons = (root: Element) => ['Back', 'Next', 'Finish', 'Start Over'].filter((label) => labelled(root, label).style.display !== 'none');
const stands = (root: Element) => [shownPanels(root), wizardTabs(root).map((tab: Element) => tab.getAttribute('data-state')), buttons(root)];
const press = async (root: Element, label: string) => {
    labelled(root, label).focus();
    labelled(root, label).click();
    await wait(60);
};

test('without a server the parts share the step, from Next to Finish and Start Over', async () => {
    const root = await draw(ALONE.wizard);
    assert.deepEqual(stands(root), [[1], ['active', 'inactive', 'inactive'], ['Next']]);
    await press(root, 'Next');
    assert.deepEqual(stands(root), [[2], ['complete', 'active', 'inactive'], ['Back', 'Next']]);
    await press(root, 'Next');
    assert.deepEqual(stands(root), [[3], ['complete', 'complete', 'active'], ['Back', 'Finish']]);
    assert.equal(document.activeElement!.id, 'alone-panel-3');
    wizardTabs(root)[0].click();
    await wait(60);
    assert.deepEqual(stands(root), [[1], ['active', 'inactive', 'inactive'], ['Next']], 'a step reached, from the header');
    wizardTabs(root)[2].click();
    await wait(60);
    await press(root, 'Finish');
    assert.deepEqual(stands(root), [[], ['complete', 'complete', 'complete'], ['Start Over']]);
    await press(root, 'Start Over');
    assert.deepEqual(stands(root), [[1], ['active', 'inactive', 'inactive'], ['Next']]);
    wizardTabs(root)[2].click();
    await wait(60);
    assert.deepEqual(shownPanels(root), [1], 'the steps reached are to reach again');
    assert.deepEqual(server.calls, []);
    await cleanup();
});

test('two wizards without a server each have their step, and a part on its own has its own', async () => {
    const host = await draw(`<div>${ALONE.wizard}${ALONE['on the second, markers']}${ALONE['navigation on its own']}</div>`);
    const [first, second, alone] = [...host.children];
    await press(first, 'Next');
    await press(first, 'Next');
    assert.deepEqual([shownPanels(first), shownPanels(second)], [[3], [2]]);
    await press(second, 'Back');
    assert.deepEqual([shownPanels(first), shownPanels(second)], [[3], [1]]);
    assert.deepEqual(buttons(alone), ['Next']);
    await press(alone, 'Next');
    assert.deepEqual([buttons(alone), shownPanels(first), shownPanels(second)], [['Back', 'Next'], [3], [1]]);
    await cleanup();
});

// The views draw the parts before the wizard around them, so none can hand the others an id of
// its own that Livewire would find again at the next request: an app gives each its `id`.
test('two wizards given no id have the same ids', async () => {
    const root = await draw(`<div>${blade(TABS)}${blade('wizard: markers')}</div>`);
    const ids = wizardTabs(root).map((tab: Element) => tab.id);
    assert.equal(new Set(ids).size, ids.length / 2);
    await cleanup();
});

test('no errors', () => assert.deepEqual(errors, []));
