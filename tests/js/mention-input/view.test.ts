import { after, afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanup, data, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { stubWire, wired } from '../support/wire.ts';
import { likeABrowser, play, stubEditing, stubMedia, stubMentionLayout, stubMotion } from '../../../packages/shared/test/live.mjs';

/**
 * The mention input (<neura::mention-input>) where tests/js/parity/mention-states.test.ts cannot
 * reach: the app's text through x-model (as wire:model binds it) and wire:model's first value,
 * mentions that do not read as their token, a press outside and the focus gone elsewhere, two
 * people with one id, the panel as it leaves after a channel is chosen, and the frames the panel
 * first shows and is placed in.
 */

const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html.trim() as string;

const media = stubMedia(window);
const motion = stubMotion(window);
stubEditing(window);
stubMentionLayout(window);
likeABrowser(window);
const wire = stubWire();
await import('../../../packages/laravel/resources/js/features/forms/mention-input.ts');
start();
after(teardown);

const events: string[] = [];
for (const name of ['mention-add', 'mention-submit']) document.addEventListener(name, (event) => events.push(`${name}: ${JSON.stringify((event as CustomEvent).detail)}`));

beforeEach(() => {
    media.reset({ reduced: false });
    motion.reset();
    events.length = 0;
    wire.give(null);
});
afterEach(async () => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    await cleanup();
});

const T = '.nk-mention-input';
const PEOPLE_CASE = 'mention input: people and channels';
const VALUE_CASE = 'mention input: a value with mentions';
const TEXT = 'Hi @Alice Martin, see #design';
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const drive = (root: HTMLElement, steps: unknown[]) => play(root, steps.flatMap((step) => [step, { wait: 20 }]), {
    wait: async (ms: number) => {
        await wait(ms);
        await settle();
    },
});
const type = (text: string) => [{ focus: T }, { insert: text, on: T }];

/** The view's config, changed: what a Blade case does not give. */
function withConfig(html: string, change: (config: Record<string, any>) => void): string {
    const host = document.createElement('div');
    host.innerHTML = html;
    const root = host.firstElementChild!;
    const call = root.getAttribute('x-data')!;
    const config = JSON.parse(call.slice('neuraMentionInput('.length, -1));
    change(config);
    root.setAttribute('x-data', `neuraMentionInput(${JSON.stringify(config)})`);
    return host.innerHTML;
}

/**
 * The input bound to `draft` in an app's x-data, as `<x-neura::mention-input x-model="draft">`
 * binds it (a model named `text` would read the input's own).
 */
async function bound(name: string, draft: unknown) {
    const app = await mount(`<div x-data='${JSON.stringify({ draft }).replace(/'/g, '&#39;')}'>${blade(name).replace(/^<div\s/, '<div x-model="draft" ')}</div>`);
    await settle();
    await wait(20);
    await settle();
    return { app, root: app.firstElementChild as HTMLElement };
}

const field = (root: HTMLElement) => root.querySelector<HTMLTextAreaElement>(T)!;
const hidden = (root: HTMLElement) => root.querySelector<HTMLInputElement>('input[type=hidden]')!.value;
const tokens = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('.nk-mention-mirror .nk-mention-token')].map((token) => `${token.dataset.kind}:${token.textContent}`);
const open = (root: HTMLElement) => field(root).getAttribute('aria-expanded') === 'true';
const panel = (root: HTMLElement) => root.querySelector<HTMLElement>('.nk-mention-panel')!;
const options = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('.nk-mention-option')].map((option) => option.querySelector('.nk-mention-name')!.textContent);

test("the app's text through x-model keeps the mentions it still reads, at their new places, and is not sent back", async () => {
    const { app, root } = await bound(VALUE_CASE, `Oh, ${TEXT}`);
    assert.equal(field(root).value, `Oh, ${TEXT}`, "the app's text, not the view's");
    assert.deepEqual(tokens(root), ['person:@Alice Martin', 'channel:#design'], 'the mentions moved with it');
    assert.equal(hidden(root), 'Oh, Hi <@u1>, see <#c2>');

    data(app).draft = `Oh, ${TEXT}!`;
    await settle();
    assert.equal(field(root).value, `Oh, ${TEXT}!`);
    assert.deepEqual(tokens(root), ['person:@Alice Martin', 'channel:#design'], 'kept');
    assert.equal(hidden(root), 'Oh, Hi <@u1>, see <#c2>!');

    data(app).draft = 'Good morning everyone';
    await settle();
    assert.deepEqual(tokens(root), [], 'none read in a new text');
    assert.equal(root.querySelector('.nk-mention-mirror')!.innerHTML, 'Good morning everyone');
    assert.equal(hidden(root), 'Good morning everyone', 'not "Goo<@u1>ryone<#c2>"');

    data(app).draft = TEXT;
    await settle();
    assert.equal(hidden(root), TEXT, 'mentions once gone stay gone');

    data(app).draft = '';
    await settle();
    assert.equal(field(root).value, '');
    assert.equal(hidden(root), '', 'not "<#c<@u1>"');

    data(app).draft = null;
    await settle();
    assert.equal(field(root).value, '', 'none: an empty field');
    assert.equal(data(app).draft, null, 'the app value left as written');
    assert.deepEqual(events, []);

    await drive(root, type('@b'));
    assert.equal(data(app).draft, '@b', 'what the user types reaches the app');
    await drive(root, [{ key: 'Enter', on: T }]);
    assert.equal(data(app).draft, '@Bob Stone ');
    assert.equal(hidden(root), '<@u2> ');
    assert.deepEqual(errors, []);
});

test("wire:model's text keeps the mentions it still reads", async () => {
    wire.give({ held: `Oh, ${TEXT}` });
    const root = await mount(wired(blade(VALUE_CASE), true));
    await settle();
    await wait(20);
    assert.equal(field(root).value, `Oh, ${TEXT}`);
    assert.equal(hidden(root), 'Oh, Hi <@u1>, see <#c2>');
    assert.deepEqual(wire.sent, [], 'not sent back');
});

test('a plain wire:model waits for the next request, .live sends each change, .blur once the field is left', async () => {
    const play1 = async (html: string) => {
        wire.give({ held: '' });
        const root = await mount(html);
        await settle();
        await drive(root, type('Hi'));
        field(root).blur();
        await wait(20);
        await settle();
        await cleanup();
        return [...wire.sent];
    };
    const view = blade(PEOPLE_CASE);
    assert.deepEqual(await play1(wired(view, false)), [['Hi', false]]);
    assert.deepEqual(await play1(wired(view, true)), [['Hi', true]]);
    assert.deepEqual(await play1(wired(view, false, true)), [['Hi', false], ['Hi', true]]);
    assert.deepEqual(await play1(wired(view)), [['Hi', true]], 'a view published before wireLive: as it did');
    assert.deepEqual(errors, []);
});

test('mentions that do not read as their token where they are said to be are left out', async () => {
    const root = await mount(withConfig(blade(VALUE_CASE), (config) => {
        config.text = 'Hello there, how are you doing';
    }));
    await settle();
    await wait(20);
    assert.deepEqual(tokens(root), [], 'nothing tinted');
    assert.equal(hidden(root), 'Hello there, how are you doing', 'not "Hel<@u1> are y<#c2>g"');
    await cleanup();

    // Overlapping: the first kept.
    const again = await mount(withConfig(blade(VALUE_CASE), (config) => {
        config.mentions = [config.mentions[0], { kind: 'person', id: 'u9', label: 'Alice', start: 3, end: 9 }, config.mentions[1]];
    }));
    await settle();
    await wait(20);
    assert.deepEqual(tokens(again), ['person:@Alice Martin', 'channel:#design']);
    assert.equal(hidden(again), 'Hi <@u1>, see <#c2>');
});

test('a press outside, or the focus gone elsewhere, shuts the suggestions', async () => {
    const root = await mount(blade(PEOPLE_CASE));
    await settle();
    const outside = document.createElement('button');
    document.body.append(outside);
    await drive(root, type('@'));
    assert.ok(open(root));
    await drive(root, [{ press: '.nk-mention-panel-label' }]);
    assert.ok(open(root), 'a press on the panel keeps them');

    const press = new PointerEvent('pointerdown', { bubbles: true, cancelable: true });
    root.querySelector('.nk-mention-option')!.dispatchEvent(press);
    assert.ok(press.defaultPrevented, 'a press on an option keeps the focus in the field');
    await wait(20);
    await settle();
    assert.equal(field(root).value, '@Alice Martin ', 'and chooses it');

    await drive(root, [{ insert: '@', on: T }]);
    assert.ok(open(root), 'a new @ opens them');
    await drive(root, [{ press: 'body > button:last-child' }]);
    assert.ok(!open(root), 'a press outside shuts them');

    await drive(root, [{ insert: 'b', on: T }]);
    assert.ok(open(root), 'typing opens them again');
    await drive(root, [{ blur: T }]);
    assert.ok(open(root), 'the focus gone nowhere (the window left) keeps them');
    await drive(root, [{ focus: T }, { insert: 'o', on: T }, { blurTo: 'body > button:last-child', from: T }]);
    assert.ok(!open(root), 'the focus gone elsewhere shuts them');
    outside.remove();
    assert.deepEqual(errors, []);
});

test('two people with one id are each listed', async () => {
    const root = await mount(withConfig(blade(PEOPLE_CASE), (config) => {
        config.people[1].id = config.people[0].id;
    }));
    await settle();
    await drive(root, type('@'));
    assert.deepEqual(options(root), ['Alice Martin', 'Bob Stone', 'Chloé Durand', 'Dan Alvarez']);
    await drive(root, [{ insert: 'd', on: T }]);
    assert.deepEqual(options(root), ['Dan Alvarez', 'Chloé Durand', 'Alice Martin']);
    await drive(root, [{ caret: T, at: 1, to: 2 }, { insert: '', on: T }]);
    assert.deepEqual(options(root), ['Alice Martin', 'Bob Stone', 'Chloé Durand', 'Dan Alvarez']);
    assert.deepEqual(errors, []);
});

test('after a channel is chosen, the panel leaves as channels', async () => {
    const root = await mount(blade(PEOPLE_CASE));
    await settle();
    await drive(root, type('See #de'));
    field(root).dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
    await settle();
    assert.ok(panel(root).classList.contains('nk-menu-leaving'), 'leaving');
    assert.notEqual(panel(root).style.display, 'none', 'still drawn');
    assert.equal(panel(root).querySelector('.nk-mention-panel-label')!.textContent, 'Channels');
    assert.deepEqual([...panel(root).querySelectorAll<HTMLElement>('.nk-mention-option')].map((option) => `${option.dataset.kind}:${option.querySelector('.nk-mention-avatar')!.textContent!.trim()}`), ['channel:#']);
    await wait(300);
    await settle();
    assert.equal(panel(root).style.display, 'none', 'gone');
    assert.equal(field(root).value, 'See #design ');
});

test('an option turns active under a moving pointer, not when it comes under a still one', async () => {
    const root = await mount(blade(PEOPLE_CASE));
    await settle();
    await drive(root, [...type('@'), { key: 'ArrowDown', on: T }]);
    const active = () => root.querySelector('.nk-mention-option[aria-selected="true"] .nk-mention-name')!.textContent;
    assert.equal(active(), 'Bob Stone');
    const glide = root.querySelector<HTMLElement>('.nk-mention-glide')!;
    const animate = glide.animate.bind(glide);
    let glides = 0;
    glide.animate = ((...args: Parameters<HTMLElement['animate']>) => {
        glides += 1;
        return animate(...args);
    }) as HTMLElement['animate'];
    // The list growing out of the field (the kit's popup motion) slides its options under a
    // pointer resting on the field: the pointer enters them without moving.
    await drive(root, [{ hover: '.nk-mention-option[data-index="0"]' }]);
    assert.equal(active(), 'Bob Stone', 'the arrows keep their choice');
    assert.equal(glides, 0);
    await drive(root, [{ move: '.nk-mention-option[data-index="0"]' }, { move: '.nk-mention-option[data-index="0"]' }]);
    assert.equal(active(), 'Alice Martin', 'a pointer moved over it chooses it');
    assert.equal(glides, 1, 'the glide set off once, not again at each move');
    await drive(root, [{ move: '.nk-mention-option[data-index="0"]' }, { key: 'ArrowDown', on: T }, { move: '.nk-mention-option[data-index="1"]' }]);
    assert.equal(active(), 'Bob Stone');
    assert.deepEqual(errors, []);
});

test('the panel shows in its "from" classes, and is placed once its "to" classes are on', async () => {
    // x-show with x-transition: shown a frame in its first classes, then its $nextTick (place)
    // runs as the second go on (Alpine holds it until then). The packages: checkMentionShownInMotion.
    const root = await mount(blade(PEOPLE_CASE));
    await settle();
    const shell = root.querySelector<HTMLElement>('.nk-mention-shell')!;
    const panel = root.querySelector<HTMLElement>('.nk-mention-panel')!;
    const stageOf = () => panel.className.match(/nk-menu-(from|to|leaving)/)?.[0] ?? 'none';
    const measure = shell.getBoundingClientRect.bind(shell);
    const shown: string[] = [];
    const measured: string[] = [];
    let fresh = true;
    let hidden = true;
    const watch = new MutationObserver(() => {
        const now = panel.style.display === 'none';
        if (hidden && !now) shown.push(stageOf());
        hidden = now;
    });
    watch.observe(panel, { attributes: true, attributeFilter: ['style'] });
    shell.getBoundingClientRect = () => {
        if (fresh && panel.style.display !== 'none') {
            measured.push(stageOf());
            fresh = false;
        }
        return measure();
    };
    await drive(root, type('@'));
    await drive(root, [{ key: 'Escape', on: T }]);
    await wait(300);
    await settle();
    assert.equal(panel.style.display, 'none', 'gone');
    fresh = true;
    await drive(root, [{ insert: ' #', on: T }]);
    watch.disconnect();
    assert.deepEqual(shown, ['nk-menu-from', 'nk-menu-from'], 'each opening shows in its "from" classes');
    assert.deepEqual(measured, ['nk-menu-to', 'nk-menu-to'], 'and is placed once its "to" classes are on');
});

test("the mentions given keep their ids as the app wrote them, as a chosen one does", async () => {
    const root = await mount(withConfig(blade(VALUE_CASE), (config) => {
        config.mentions[0].id = 1;
    }));
    await settle();
    await wait(20);
    assert.equal(hidden(root), 'Hi <@1>, see <#c2>');
    assert.deepEqual(data(root).mentions.map((mention: { id: unknown }) => mention.id), [1, 'c2']);
});
