import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { likeABrowser } from '../../../packages/shared/test/live.mjs';
import { untilStill } from '../../../packages/shared/test/still.mjs';
import { WIZARDS, playWizard, shownPanels, wizardButton, wizardServer, wizardTabs } from '../../../packages/shared/test/wizard.mjs';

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
function loading(method: string, on: boolean) {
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

// What the views do otherwise than the components, each Blade's own fault, pinned here.

const TABS = 'wizard: tabs';

test("Blade's Next, Back and Finish lose the focus when they go away", async () => {
    for (const [start, press] of [[2, 'next'], [2, 'previous'], [3, 'complete']] as Array<[number, string]>) {
        const root = await draw(blade(TABS), start);
        const button = wizardButton(root, press)!;
        await playWizard(root, [{ press }], { wait, server });
        // The browser takes the focus off an element no longer drawn: it is nowhere.
        assert.equal(button.style.display, 'none', press);
        assert.ok(document.activeElement === button || document.activeElement === document.body, press);
        await cleanup();
    }
});

test('a second click on Next in Blade, while the server answers, goes two steps', async () => {
    const root = await draw(blade(TABS));
    const button = wizardButton(root, 'next')!;
    button.click();
    button.click();
    await wait(60);
    assert.deepEqual([server.calls.length, went], [2, [2, 3]]);
    await cleanup();
});

test("no tab of Blade's header is in the reach of Tab once finished", async () => {
    const root = await draw(blade(TABS), 4);
    assert.deepEqual(wizardTabs(root).map((tab: Element) => tab.getAttribute('tabindex')), ['-1', '-1', '-1']);
    await cleanup();
});

test('two Blade wizards with no id have the same ids', async () => {
    const root = await draw(`<div>${blade(TABS)}${blade('wizard: markers')}</div>`);
    const ids = wizardTabs(root).map((tab: Element) => tab.id);
    assert.equal(new Set(ids).size, ids.length / 2);
    await cleanup();
});

test("a Blade wizard's parts without a server each hold their own step", async () => {
    // <neura::wizard :step-property="false">, which the docs offer: next() moves the buttons alone.
    const alone = blade(TABS)
        .replaceAll(/step:\s*window\.Livewire\.find\('wizard'\)\.entangle\('step'\)\.live\s*,/g, 'step: 1,')
        .replace('wire:click="next"', 'x-on:click="next()"')
        .replace('wire:click="previous"', 'x-on:click="previous()"');
    const root = await draw(alone);
    wizardButton(root, 'next')!.click();
    await wait(60);
    assert.notEqual(wizardButton(root, 'previous')!.style.display, 'none', 'the buttons are on the second step');
    assert.deepEqual([shownPanels(root), wizardTabs(root).map((tab: Element) => tab.getAttribute('data-state'))], [[1], ['active', 'inactive', 'inactive']], 'the panels and the header on the first');
    await cleanup();
});
