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
 * packages/{react,vue}/test/select.test.mjs replay each state. Below, what no state holds; what
 * the views do in PHP: tests/Feature/SelectViewTest.php.
 */

const FIXTURE = new URL('../../fixtures/select-states.json', import.meta.url);
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;
const en = JSON.parse(readFileSync(new URL('../../../packages/laravel/resources/lang/en.json', import.meta.url), 'utf8'));

likeABrowser(window);
noTransforms(window);
widePage(window);
const motion = stubMotion(window);
const scrolled: unknown[] = [];
(window as any).Element.prototype.scrollIntoView = function (this: HTMLElement, how?: ScrollIntoViewOptions) {
    scrolled.push([this.dataset.value, how?.block]);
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
            focus: selectFocus(root),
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

const OPEN = [{ focus: SELECT_CONTROL }, { click: SELECT_CONTROL }, { wait: 120 }];
const steps = { wait } as any;
const alive = (root: Element) => (Alpine as any).$data(root);
const down = (on: string) => ({ key: 'ArrowDown', on });

test('several: after a pick the search still filters what the keys walk', async () => {
    const { root } = await draw('select: several, searchable');
    await play(root, [...OPEN, { type: 'an', on: SELECT_SEARCH }, { wait: 60 }] as any[], steps);
    const visible = () => [...root.querySelectorAll<HTMLElement>('[data-slot=option]')].filter((el) => el.style.display !== 'none').map((el) => el.dataset.value);
    assert.deepEqual(visible(), ['fr', 'de']);
    const enter = { key: 'Enter', on: SELECT_SEARCH };
    await play(root, [down(SELECT_SEARCH), enter, { wait: 60 }, down(SELECT_SEARCH), enter, { wait: 60 }] as any[], steps);
    assert.deepEqual(visible(), ['fr', 'de'], 'the list still searched');
    assert.deepEqual([...alive(root).state], ['uk', 'fr', 'de'], 'only what it shows');
    await leave();
});

test('the chosen option is scrolled into view as the list opens, and the highlight as the arrows walk it', async () => {
    const { root } = await draw('select: numbers');
    scrolled.length = 0;
    await play(root, OPEN as any[], steps);
    assert.deepEqual(scrolled, [['10', 'nearest']]);
    await play(root, [down(SELECT_CONTROL), down(SELECT_CONTROL)] as any[], steps);
    assert.deepEqual(scrolled.slice(1), [['11', 'nearest'], ['12', 'nearest']]);
    await leave();
});

test('what the keys scroll under a pointer that did not move is not hovered', async () => {
    const { root } = await draw('select: numbers');
    const over = (n: number, x: number) => {
        const event = new MouseEvent('mouseover', { bubbles: true, clientX: x, clientY: 5 });
        // Only the browser's own events say where the pointer is.
        Object.defineProperty(event, 'isTrusted', { value: true });
        root.querySelector(selectOption(n))!.dispatchEvent(event);
    };
    await play(root, OPEN as any[], steps);
    over(4, 50);
    await play(root, [down(SELECT_CONTROL)] as any[], steps);
    assert.equal(alive(root).activeIndex, 4);
    over(9, 50);
    assert.equal(alive(root).activeIndex, 4, 'the list moved, not the pointer');
    over(9, 51);
    assert.equal(alive(root).activeIndex, 8);
    await leave();
});

test('a press on the icons over the button opens the list, and shuts it', async () => {
    const { root } = await draw('select: default');
    const chevrons = { click: `${SELECT_CONTROL} + [data-slot=icon]`, detail: 1 };
    await play(root, [chevrons, { wait: 120 }] as any[], steps);
    assert.deepEqual([alive(root).open, selectFocus(root)], [true, 'control']);
    await play(root, [chevrons, { wait: 120 }] as any[], steps);
    assert.equal(alive(root).open, false);
    await leave();

    const locked = (await draw('select: disabled, an icon, clearable')).root;
    await play(locked, [{ click: '[data-slot=trigger] > [data-slot=icon]', detail: 1 }, { wait: 60 }] as any[], steps);
    assert.equal(alive(locked).open, false, 'a disabled one stays shut');
    await leave();
});

test('the trash of a disabled select does nothing', async () => {
    const { root } = await draw('select: disabled, an icon, clearable');
    await play(root, [{ click: '[data-slot=select-clear]', detail: 1 }] as any[], steps);
    assert.equal(alive(root).state, 'uk');
    await leave();
});

test('Escape shuts the list and goes no further; with nothing open it is the page’s', async () => {
    const { root } = await draw('select: default');
    const heard: string[] = [];
    const listen = (event: KeyboardEvent) => heard.push(event.key);
    window.addEventListener('keydown', listen);
    const escape = { key: 'Escape', on: SELECT_CONTROL };
    await play(root, [...OPEN, escape, { wait: 60 }] as any[], steps);
    assert.deepEqual([alive(root).open, heard], [false, []]);
    await play(root, [escape] as any[], steps);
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

test('an option’s value reaches the app as it was given, whatever picked it', async () => {
    const { root } = await draw('select: numbers');
    await play(root, [...OPEN, down(SELECT_CONTROL), { key: 'Enter', on: SELECT_CONTROL }, { wait: 60 }] as any[], steps);
    assert.equal(alive(root).state, 11, 'the keys');
    await play(root, [...OPEN, { mouseenter: selectOption(3) }, { click: selectOption(3) }, { wait: 60 }] as any[], steps);
    assert.equal(alive(root).state, 3, 'the mouse');
    await play(root, [...OPEN, { mouseenter: selectOption(5) }, { wait: 40 }, { key: 'Enter', on: 'focused' }, { wait: 60 }] as any[], steps);
    assert.equal(alive(root).state, 5, 'Enter in the list');
    await leave();
});

test('a select in one of its panels keeps its options to itself', async () => {
    const outer = blade('select: actions and panels').replace('<p>Bare</p>', blade('select: numbers'));
    const host = await mount(`<div>${outer}</div>`);
    await wait(90);
    const root = host.firstElementChild as HTMLElement;
    assert.deepEqual(alive(root).options.map((option: any) => option.value), ['ada', 'bob', 'cyd']);
    const inner = root.querySelector('[data-panel=bare] [x-data]') as HTMLElement;
    assert.equal(alive(inner).options.length, 12);
    await leave();
});

test('an action keeps its own `disabled`', async () => {
    const html = blade('select: actions and panels');
    const own = html.replace(/x-bind:disabled="isDisabled \|\| false"([^>]*data-test="remove")/, 'x-bind:disabled="isDisabled || true"$1');
    assert.notEqual(own, html);
    const host = await mount(`<div>${own}</div>`);
    await wait(90);
    const actions = [...host.querySelectorAll<HTMLButtonElement>(SELECT_ACTION)];
    assert.deepEqual(actions.map((action) => action.disabled), [false, true]);
    await leave();
});

test('with a search field, the pointer leaving the option it clicked gives it the focus back', async () => {
    const { root } = await draw('select: several, searchable');
    await play(root, [...OPEN, { mouseenter: selectOption(3) }, { down: selectOption(3) }, { up: selectOption(3) }, { wait: 60 }] as any[], steps);
    assert.equal(selectFocus(root), 'option fr');
    await play(root, [{ mouseleave: selectOption(3) }] as any[], steps);
    assert.equal(selectFocus(root), 'search');
    await leave();
});
