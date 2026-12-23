import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { freeze, likeABrowser, noTransforms, play, stubMotion, widePage } from '../../../packages/shared/test/live.mjs';
import { SELECTS, SELECT_ACTION, SELECT_CONTROL, SELECT_SEARCH, plain, selectFocus, selectOption, selectSynced } from '../../../packages/shared/test/selects.mjs';

/**
 * The select (<neura::select>, its inline Alpine) as Alpine runs it: each state of SELECTS drawn
 * from its case in tests/fixtures/markup.json, then played (opened, walked with the arrows,
 * picked with the mouse or Enter, searched, its panels opened, set by the app). Recorded with
 * the field as drawn, the focus, what moved (the label's roll, the chips) and the app's value.
 * Frozen in tests/fixtures/select-states.json (rewritten with NEURA_KIT_UPDATE_FIXTURES=1);
 * packages/{react,vue}/test/select.test.mjs replay each state.
 *
 * Below, what the components do otherwise: each a fault of the views, pinned.
 */

const FIXTURE = new URL('../../fixtures/select-states.json', import.meta.url);
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;
const en = JSON.parse(readFileSync(new URL('../../../packages/laravel/resources/lang/en.json', import.meta.url), 'utf8'));

likeABrowser(window);
noTransforms(window);
widePage(window);
const motion = stubMotion(window);
const scrolled: Element[] = [];
(window as any).Element.prototype.scrollIntoView = function () {
    scrolled.push(this);
};
(window as any).t = (key: string) => en[key] ?? key;

const anchorModule: any = await import('@alpinejs/anchor');
Alpine.plugin(anchorModule.default?.default ?? anchorModule.default);
const focusModule: any = await import('@alpinejs/focus');
Alpine.plugin(focusModule.default?.default ?? focusModule.default);
start();
after(teardown);

const wait = async (ms: number) => {
    await new Promise((resolve) => setTimeout(resolve, ms));
    await settle();
};

/** The case, in an x-data holding the app's value for x-model. */
const page = (name: string, model: unknown = null) => (name.endsWith('x-model') ? `<div x-data='{ member: ${JSON.stringify(model)} }'>${blade(name)}</div>` : `<div>${blade(name)}</div>`);
/** Drawn, its options read (the view waits 50 ms). */
async function draw(name: string, model?: unknown) {
    const host = await mount(page(name, model));
    await wait(90);
    return { host, root: host.firstElementChild as HTMLElement };
}
const leave = async () => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    await cleanup();
    await wait(30);
};

async function selectStates() {
    const states: Array<Record<string, unknown>> = [];
    for (const state of SELECTS as any[]) {
        motion.reset();
        const { host, root } = await draw(state.case, state.model);
        const sync = (next: unknown) => ((Alpine as any).$data(host).member = selectSynced(next));
        await play(root, state.steps, { wait, sync } as any).catch((error: Error) => {
            throw new Error(`${state.name}: ${error.message}`);
        });
        await wait(30);
        states.push({
            ...state,
            // Without what Alpine has done with: its bindings and listeners.
            html: freeze(root).outerHTML.replace(/ (?:x-data|x-(?:on|bind|transition):[^=\s]*)="[^"]*"/g, ''),
            bladeFocus: selectFocus(root),
            motion: plain(motion.record()),
            ...('model' in state ? { value: plain((Alpine as any).$data(host).member) } : {}),
        });
        await leave();
    }
    return states;
}

test('the Blade select, as Alpine runs it, is frozen in select-states.json', async () => {
    const states = await selectStates();
    assert.deepEqual(errors, []);

    const json = `${JSON.stringify(states, null, 1)}\n`;
    if (process.env.NEURA_KIT_UPDATE_FIXTURES) {
        writeFileSync(FIXTURE, json);
        return;
    }

    const known = JSON.parse(readFileSync(FIXTURE, 'utf8'));
    assert.deepEqual(states.map((s) => s.name), known.map((s: any) => s.name), 'The states changed: rewrite the fixture.');
    states.forEach((state, i) => assert.deepEqual(plain(state), known[i], `${state.name}: the Blade view or its Alpine code changed; rewrite the fixture (NEURA_KIT_UPDATE_FIXTURES=1) and bring React and Vue in line.`));
});

// What the components do otherwise, each a fault of the views, pinned here (the focus the views
// lose is in the states: `bladeFocus` beside `focus`). The PHP ones: tests/Feature/SelectViewTest.php.

const OPEN = [{ focus: SELECT_CONTROL }, { click: SELECT_CONTROL }, { wait: 120 }];
const steps = { wait } as any;
const alive = (root: Element) => (Alpine as any).$data(root);
const down = (on: string) => ({ key: 'ArrowDown', on });

test('Blade puts every option back under the keys after a pick with a search: Enter picks one the list hides (the components keep the search)', async () => {
    const { root } = await draw('select: several, searchable');
    await play(root, [...OPEN, { type: 'an', on: SELECT_SEARCH }, { wait: 60 }] as any[], steps);
    const visible = () => [...root.querySelectorAll<HTMLElement>('[data-slot=option]')].filter((el) => el.style.display !== 'none').map((el) => el.dataset.value);
    assert.deepEqual(visible(), ['fr', 'de']);
    await play(root, [down(SELECT_SEARCH), { key: 'Enter', on: SELECT_SEARCH }, { key: 'Enter', on: SELECT_SEARCH }, { wait: 60 }] as any[], steps);
    assert.deepEqual(visible(), ['fr', 'de'], 'the list still searched');
    assert.equal(alive(root).filteredOptions.length, 6, 'the keys walk all of them');
    assert.deepEqual([...alive(root).state], ['uk', 'fr', 'us'], 'the second Enter picks the United States, hidden');
    await leave();
});

test('Blade scrolls neither the chosen option as it opens nor the highlight: its search starts from the button, `this.$el` there (the components scroll both)', async () => {
    const { root } = await draw('select: numbers');
    scrolled.length = 0;
    await play(root, [...OPEN, down(SELECT_CONTROL), down(SELECT_CONTROL)] as any[], steps);
    assert.deepEqual(scrolled, []);
    assert.equal(alive(root).activeIndex, 11);
    await leave();
});

test('Blade’s chevrons lie over the button and take its click: the list does not open (the components open it)', async () => {
    const { root } = await draw('select: default');
    await play(root, [{ click: `${SELECT_CONTROL} + [data-slot=icon]`, detail: 1 }, { wait: 60 }] as any[], steps);
    assert.equal(alive(root).open, false);
    await leave();
});

test('Blade’s trash empties a disabled select (a click a script sends: a browser gives the mouse’s to the button over it; the components never do)', async () => {
    const { root } = await draw('select: disabled, an icon, clearable');
    await play(root, [{ click: '[data-slot=select-clear]', detail: 1 }] as any[], steps);
    assert.equal(alive(root).state, null);
    await leave();
});

test('Blade lets Escape on the button through to the page: a modal around it shuts with the list (the components stop it)', async () => {
    const { root } = await draw('select: default');
    const heard: string[] = [];
    const listen = (event: KeyboardEvent) => heard.push(event.key);
    window.addEventListener('keydown', listen);
    await play(root, [...OPEN, { key: 'Escape', on: SELECT_CONTROL }] as any[], steps);
    assert.deepEqual(heard, ['Escape']);
    window.removeEventListener('keydown', listen);
    await leave();
});

test('Each select’s options have ids of their own, an option a search hides none, and the control names the one the keys are on', async () => {
    const { root } = await draw('select: searchable, a name');
    const other = (await draw('select: default')).root;
    const ids = (select: Element) => [...select.querySelectorAll('[data-slot=option]')].map((el) => el.id).filter(Boolean);
    const all = [...ids(root), ...ids(other)];
    assert.ok(all.length > 2 && all.every((id) => /^select-\d+-option-\d+$/.test(id)), all.join(' '));
    assert.equal(new Set(all).size, all.length, 'none twice on the page');

    const total = ids(root).length;
    await play(root, [...OPEN, { type: '1', on: SELECT_SEARCH }, { wait: 60 }] as any[], steps);
    assert.equal(ids(root).length, total - 8, 'no id where the search hides');
    await play(root, [down(SELECT_SEARCH), { wait: 20 }] as any[], steps);
    const active = root.querySelector(SELECT_SEARCH)!.getAttribute('aria-activedescendant');
    assert.ok(active && root.querySelector(`#${active}`), 'the search field names it');

    await play(other, [...OPEN, down(SELECT_CONTROL), { wait: 20 }] as any[], steps);
    const chosen = other.querySelector(SELECT_CONTROL)!.getAttribute('aria-activedescendant');
    assert.ok(chosen && other.querySelector(`#${chosen}`), 'the button names its own');
    await leave();
});

test('Blade’s keys send the text of data-value, its click the value itself (the components always the value)', async () => {
    const { root } = await draw('select: numbers');
    await play(root, [...OPEN, { key: 'Enter', on: SELECT_CONTROL }, { wait: 60 }] as any[], steps);
    assert.equal(alive(root).state, '10');
    await play(root, [...OPEN, { mouseenter: selectOption(3) }, { click: selectOption(3) }, { wait: 60 }] as any[], steps);
    assert.equal(alive(root).state, 3);
    await leave();
});

test('Blade counts the options of a select in one of its panels as its own (the components keep them apart)', async () => {
    const outer = blade('select: actions and panels').replace('<p>Bare</p>', blade('select: numbers'));
    const host = await mount(`<div>${outer}</div>`);
    await wait(90);
    const root = host.firstElementChild as HTMLElement;
    assert.equal(alive(root).options.length, 15, 'three of its own, twelve in its panel');
    await leave();
});

test('Blade takes off an action’s own `disabled`: its binding follows the select (the components keep it)', async () => {
    const { root } = await draw('select: actions and panels');
    await cleanup();
    const host = await mount(`<div>${blade('select: actions and panels').replace('data-test="remove"', 'data-test="remove" disabled')}</div>`);
    await wait(90);
    assert.ok(root);
    assert.equal(host.querySelector<HTMLButtonElement>(`${SELECT_ACTION}[data-test=remove]`)!.disabled, false);
    await leave();
});

test('Blade drops the focus when the pointer leaves the option it clicked, with a search field (the components give it back to the field)', async () => {
    const { root } = await draw('select: several, searchable');
    await play(root, [...OPEN, { mouseenter: selectOption(3) }, { down: selectOption(3) }, { up: selectOption(3) }, { wait: 60 }] as any[], steps);
    assert.equal(selectFocus(root), 'option fr');
    await play(root, [{ mouseleave: selectOption(3) }] as any[], steps);
    assert.equal(document.activeElement, document.body);
    await leave();
});
