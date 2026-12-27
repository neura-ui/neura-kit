import { after, afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanup, data, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { likeABrowser, stubIntersection, stubMedia, stubMotion } from '../../../packages/shared/test/live.mjs';

/**
 * The date reel (<neura::date-reel>) where tests/js/parity/reel-states.test.ts cannot reach:
 * the app's value through x-model (as wire:model binds it), the browser's day with no `today`,
 * a value the reels cannot hold, a spin the tab hides, an entry back from past a reel's end,
 * and quick picks with the same label.
 */

const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html.trim() as string;

const media = stubMedia(window);
const motion = stubMotion(window);
const view = stubIntersection(window);
likeABrowser(window);
await import('../../../packages/laravel/resources/js/features/forms/date-reel.ts');
start();
after(teardown);

const events: string[] = [];
for (const name of ['date-reel-change', 'date-reel-confirm']) document.addEventListener(name, (event) => events.push(`${name}: ${(event as CustomEvent).detail.value}`));

beforeEach(() => {
    media.reset({ reduced: false });
    motion.reset();
    view.reset();
    events.length = 0;
});
afterEach(async () => {
    motion.hide(false);
    await cleanup();
});

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
/** Until the springs rest. */
async function still() {
    await wait(50);
    while (motion.moving()) await wait(25);
    await wait(50);
    await settle();
}

/** The view's config, changed: the props a Blade case does not give. */
function withConfig(html: string, change: (config: Record<string, unknown>) => void): string {
    return html.replace(/JSON\.parse\('([^']*)'\)/, (_, raw: string) => {
        const config = JSON.parse(JSON.parse(`"${raw}"`));
        change(config);
        const text = JSON.stringify(JSON.stringify(config)).slice(1, -1).replace(/\\"/g, '\\u0022').replace(/'/g, '\\u0027');
        return `JSON.parse('${text}')`;
    });
}

/** The reel bound to `when` in an app's x-data, as `<x-neura::date-reel x-model="when">` binds it. */
async function bound(name: string, when: unknown, change?: (config: Record<string, unknown>) => void) {
    const html = change ? withConfig(blade(name), change) : blade(name);
    const app = await mount(`<div x-data='${JSON.stringify({ when })}'>${html.replace(/^<div\s/, '<div x-model="when" ')}</div>`);
    await settle();
    return { app, reel: app.firstElementChild as HTMLElement };
}

const summary = (root: HTMLElement) => root.querySelector('.nk-reel-summary')!.textContent;
const hidden = (root: HTMLElement) => root.querySelector<HTMLInputElement>('input[type=hidden]')!.value;
const reel = (root: HTMLElement, id: string) => root.querySelector<HTMLElement>(`[data-reel=${id}]`)!;
/** The entries one sees on a reel: drawn, and not faded out. */
const seen = (root: HTMLElement, id: string) => [...reel(root, id).querySelectorAll<HTMLElement>('.nk-reel-item')].filter((node) => parseFloat(node.style.opacity) > 0).map((node) => node.textContent);
async function key(el: HTMLElement, name: string) {
    el.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
    await settle();
}
const pad = (n: number) => String(n).padStart(2, '0');
const localDay = (days: number) => {
    const now = new Date();
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
    return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
};

test("the app's value turns the reels, at mount and each time it changes, and is not sent back", async () => {
    const { app, reel: root } = await bound('date reel: paused', '2026-12-25T09:15');
    assert.equal(summary(root), 'In 5 days at 9:15 AM', 'the app value, not the view one');
    assert.equal(hidden(root), '2026-12-25T09:15');
    assert.equal(reel(root, 'hour').getAttribute('aria-valuetext'), '9');
    assert.equal(reel(root, 'period').getAttribute('aria-valuetext'), 'AM');

    data(app).when = '2026-12-26 18:30:00';
    await settle();
    assert.equal(summary(root), 'In 6 days at 6:30 PM', 'a new value, as Livewire writes a datetime');
    assert.equal(hidden(root), '2026-12-26T18:30');
    assert.equal(data(app).when, '2026-12-26 18:30:00', 'the app value left as written');
    assert.deepEqual(events, [], 'not sent back');

    data(app).when = 'soon';
    await settle();
    assert.equal(hidden(root), '2026-12-26T18:30', 'what is not a date leaves the reels');
    data(app).when = null;
    await settle();
    assert.equal(hidden(root), '2026-12-26T18:30', 'and so does none');

    await key(reel(root, 'minute'), 'ArrowDown');
    assert.equal(data(app).when, '2026-12-26T18:35', 'a gesture reaches the app');
    assert.deepEqual(events, ['date-reel-change: 2026-12-26T18:35'], 'once');
    assert.deepEqual(errors, []);
});

test('a value the reels cannot hold is drawn as near as they hold it, and not sent back', async () => {
    const { app, reel: root } = await bound('date reel: sprung', '2026-12-24T18:32', (config) => {
        config.min = { y: 2026, m: 10, d: 20, h: 0, min: 0 };
    });
    await still();
    assert.equal(summary(root), 'In 4 days at 6:30 PM');
    assert.equal(hidden(root), '2026-12-24T18:30', 'the form holds what the reels show');
    assert.equal(data(app).when, '2026-12-24T18:32', "the app's value kept");

    data(app).when = '2026-11-01T10:00';
    await settle();
    await still();
    assert.equal(hidden(root), '2026-11-20T10:00', 'past the first day: the first day');
    assert.equal(data(app).when, '2026-11-01T10:00');
    assert.deepEqual(events, [], 'no event');

    await key(reel(root, 'minute'), 'ArrowDown');
    await still();
    assert.deepEqual(events, ['date-reel-change: 2026-11-20T10:05'], 'the next gesture is sent');
    assert.equal(data(app).when, '2026-11-20T10:05');
});

test('a date from long ago, or far ahead, is kept where the app sets no limit', async () => {
    const { app, reel: root } = await bound('date reel: sprung', '2026-09-03T10:00');
    await still();
    assert.equal(hidden(root), '2026-09-03T10:00', 'at mount');
    data(app).when = '2025-02-28T08:15';
    await settle();
    await still();
    assert.equal(hidden(root), '2025-02-28T08:15');
    assert.equal(reel(root, 'day').getAttribute('aria-valuenow'), '0', 'the first of its days');
    data(app).when = '2028-02-29T08:15';
    await settle();
    await still();
    assert.equal(hidden(root), '2028-02-29T08:15');
    assert.equal(reel(root, 'day').getAttribute('aria-valuenow'), reel(root, 'day').getAttribute('aria-valuemax'), 'the last');
    await key(reel(root, 'day'), 'ArrowUp');
    await still();
    assert.equal(data(app).when, '2028-02-28T08:15');
    assert.deepEqual(events, ['date-reel-change: 2028-02-28T08:15'], 'only the gesture is sent');
});

test('a value of the view off the step is not sent at the end of the entrance', async () => {
    const root = await mount(withConfig(blade('date reel: entrance'), (config) => {
        config.value = { y: 2026, m: 11, d: 24, h: 18, min: 32 };
    }));
    await still();
    assert.equal(summary(root), 'In 4 days at 6:30 PM');
    assert.equal(hidden(root), '2026-12-24T18:30');
    assert.deepEqual(events, []);
    motion.hide(true);
    motion.hide(false);
    await still();
    assert.deepEqual(events, [], 'nor when the tab hides it');
});

test("with no today, the days count from the browser's", async () => {
    const root = await mount(blade('date reel: default'));
    await still();
    assert.equal(hidden(root), `${localDay(1)}T09:00`, 'tomorrow at 9');
    assert.equal(summary(root), 'Tomorrow at 9:00 AM');
    const { reel: bound2 } = await bound('date reel: default', `${localDay(3)} 10:00`);
    await still();
    assert.equal(summary(bound2), 'In 3 days at 10:00 AM');
});

test('a spin the tab hides is the value, and is sent', async () => {
    const root = await mount(blade('date reel: sprung'));
    await still();
    await key(reel(root, 'hour'), 'ArrowDown');
    motion.hide(true);
    await settle();
    assert.equal(summary(root), 'In 4 days at 10:30 PM');
    assert.equal(hidden(root), '2026-12-24T22:30', 'the form holds what the reels show');
    assert.deepEqual(events, ['date-reel-change: 2026-12-24T22:30']);
    motion.hide(false);
    await still();
    assert.deepEqual(events, ['date-reel-change: 2026-12-24T22:30'], 'once');
});

test('an entry back from past a reel end is drawn again', async () => {
    const root = await mount(blade('date reel: paused'));
    await settle();
    assert.deepEqual(seen(root, 'period'), ['AM'], 'at PM, AM above it');
    await key(reel(root, 'period'), 'ArrowUp');
    assert.deepEqual(seen(root, 'period'), ['PM'], 'at AM, PM below it');
    await key(reel(root, 'period'), 'ArrowDown');
    await key(reel(root, 'period'), 'ArrowUp');
    assert.deepEqual(seen(root, 'period'), ['PM'], 'and again, after two turns');
    const hour = reel(root, 'hour');
    for (const name of ['End', 'ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowUp']) await key(hour, name);
    assert.deepEqual(seen(root, 'hour'), ['6', '7', '8', '10', '11'], 'the last hours, there each time');
});

test('quick picks with the same label are each drawn', async () => {
    const root = await mount(blade('date reel: paused'));
    data(root).presets = [
        { label: 'Soon', value: '2026-12-21T08:00' },
        { label: 'Soon', value: '2026-12-22T08:15' },
    ];
    await settle();
    const chips = [...root.querySelectorAll<HTMLButtonElement>('.nk-reel-chip')];
    assert.deepEqual(chips.map((chip) => chip.textContent), ['Soon', 'Soon']);
    chips[1].click();
    await wait(50);
    await settle();
    assert.equal(hidden(root), '2026-12-22T08:15', 'the second one, picked');
    assert.deepEqual([...root.querySelectorAll('.nk-reel-chip')].map((chip) => chip.getAttribute('aria-pressed')), ['false', 'true']);
});

test('a quick pick is heard once, with its value, however the reels move', async () => {
    for (const [name, reduced] of [['date reel: paused', false], ['date reel: sprung', true], ['date reel: sprung', false]] as const) {
        media.reset({ reduced });
        events.length = 0;
        const root = await mount(blade(name));
        await still();
        root.querySelectorAll<HTMLButtonElement>('.nk-reel-chip')[1].click();
        await wait(50);
        await still();
        assert.equal(hidden(root), '2026-12-21T09:00', `${name}${reduced ? ', reduced' : ''}: tomorrow at 9`);
        assert.deepEqual(events, ['date-reel-change: 2026-12-21T09:00'], `${name}${reduced ? ', reduced' : ''}: once`);
        await cleanup();
    }
});

test("the app's value wins over a quick pick under way", async () => {
    const { app, reel: root } = await bound('date reel: sprung', '2026-12-24T21:30');
    await still();
    root.querySelectorAll<HTMLButtonElement>('.nk-reel-chip')[1].click();
    data(app).when = '2026-12-25T07:00';
    await settle();
    await still();
    assert.equal(hidden(root), '2026-12-25T07:00');
    assert.equal(summary(root), 'In 5 days at 7:00 AM');
    assert.deepEqual(events, [], 'nothing sent');
});

test('the confirm button sends what the reels hold', async () => {
    const { reel: root } = await bound('date reel: paused', '2026-12-24T18:32');
    root.querySelector<HTMLButtonElement>('.nk-reel-confirm')!.click();
    await settle();
    assert.deepEqual(events, ['date-reel-confirm: 2026-12-24T18:30']);
});
