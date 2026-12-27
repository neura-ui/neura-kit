import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { likeABrowser, noTransforms, play, stubMotion } from '../../../packages/shared/test/live.mjs';
import { layDays, reduceMotion } from '../../../packages/shared/test/calendars.mjs';
import {
    ALL_DAY,
    STATES,
    besideCalendar,
    calendarNews,
    forgetTimers,
    gridEvent,
    gridEvents,
    gridSlot,
    heading,
    holdClock,
    layMonth,
    minuteTimers,
    monthEvent,
    passMinutes,
    resetClock,
    scrolledTo,
    shownCalendar,
} from '../../../packages/shared/test/event-calendars.mjs';

/**
 * The event calendar (<neura::event-calendar> and its script) as Alpine runs it: each
 * state of STATES (packages/shared/test/event-calendars.mjs) drawn from its case in
 * tests/fixtures/markup.json with the state's events, then played. Recorded with what shows, the
 * events sent and where the hours were scrolled to. Frozen in
 * tests/fixtures/event-calendar-states.json (rewritten with NEURA_KIT_UPDATE_FIXTURES=1);
 * packages/{react,vue}/test/event-calendar.test.mjs replay each state. Under them, what no state
 * holds.
 */

const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const fixture = new URL('../../fixtures/event-calendar-states.json', import.meta.url);

likeABrowser(window);
stubMotion(window);
noTransforms(window);
layDays(window);
layMonth(window);
holdClock(window);
reduceMotion(window, false);
await import('../../../packages/laravel/resources/js/features/overlays/dropdown.ts');
await import('../../../packages/laravel/resources/js/features/forms/natural-date/index.ts');
await import('../../../packages/laravel/resources/js/features/data/event-calendar.ts');
const anchorModule: any = await import('@alpinejs/anchor');
Alpine.plugin(typeof anchorModule.default === 'function' ? anchorModule.default : anchorModule.default.default);
const focusModule: any = await import('@alpinejs/focus');
Alpine.plugin(typeof focusModule.default === 'function' ? focusModule.default : focusModule.default.default);
start();
after(teardown);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The case's markup, its x-data holding other events (and another date): what the view writes there. */
function blade(name: string, events: unknown[], date?: string): string {
    const holder = document.createElement('div');
    holder.innerHTML = markup.find((entry: any) => entry.name === name).html;
    const root = holder.firstElementChild!;
    const written = root.getAttribute('x-data')!;
    assert.match(written, /^neuraEventCalendar\(/, 'the view starts its script another way');
    const options = new Function('neuraEventCalendar', `return ${written}`)((given: Record<string, unknown>) => given);
    root.setAttribute('x-data', `neuraEventCalendar(${JSON.stringify({ ...options, events, ...(date ? { date } : {}) })})`);

    return holder.innerHTML;
}

async function draw(name: string, events: unknown[] = [], date?: string) {
    const root = await mount(blade(name, events, date));
    await wait(20);
    await settle();

    return root;
}

/** What Alpine reads and never draws is left out: the templates, the x- attributes (but x-show's). */
function drawn(root: Element, whole?: boolean): string {
    const copy = shownCalendar(root, whole) as Element;
    copy.querySelectorAll('template').forEach((template) => template.remove());
    for (const el of [copy, ...copy.querySelectorAll('*')]) {
        for (const { name } of [...el.attributes]) if (/^(x-|@|:|wire:)/.test(name) && name !== 'x-show') el.removeAttribute(name);
    }

    return copy.outerHTML.replace(/<!--.*?-->/gs, '').replace(/>\s+</g, '><');
}

async function record() {
    const states: Array<Record<string, unknown>> = [];
    // A state that ends as an earlier one did names it: the drawing is written once.
    const seen = new Map<string, string>();
    for (const state of STATES as any[]) {
        resetClock();
        const heard = calendarNews(document.body);
        const gone = besideCalendar(state);
        const root = await draw(state.case, state.events, state.date);
        for (const step of state.steps) {
            if (step.clock) passMinutes(...step.clock);
            else {
                await play(root, [step], {
                    wait: async (ms: number) => {
                        await wait(ms);
                        await settle();
                    },
                    sync: async (next: any) => {
                        const data = (Alpine as any).$data(root);
                        if (next.events) data.events = next.events;
                        if (next.date) data.focusedKey = next.date;
                        if (next.view) data.view = next.view;
                        await settle();
                    },
                }).catch((error: Error) => {
                    throw new Error(`${state.name}: ${error.message}`);
                });
            }
            await wait(5);
            await settle();
        }
        const { events: _events, ...rest } = state;
        const html = drawn(root, state.whole);
        const same = seen.get(html);
        if (!same) seen.set(html, state.name);
        states.push({ ...rest, ...(same ? { as: same } : { html }), heard: [...heard], scroll: scrolledTo(root) });
        await cleanup();
        gone();
        forgetTimers();
        await wait(5);
    }

    return JSON.parse(JSON.stringify(states));
}

test('the Blade event calendar, as Alpine runs it, is frozen in event-calendar-states.json', async () => {
    const states = await record();
    assert.deepEqual(errors, []);
    const json = `${JSON.stringify(states, null, 4)}\n`;
    if (process.env.NEURA_KIT_UPDATE_FIXTURES) {
        writeFileSync(fixture, json);
        return;
    }
    const known = JSON.parse(readFileSync(fixture, 'utf8'));
    assert.deepEqual(states.map((s: any) => s.name), known.map((s: any) => s.name), 'The states changed: rewrite the fixture.');
    states.forEach((state: any, i: number) => assert.deepEqual(state, known[i], `${state.name}: the Blade view or its Alpine code changed; rewrite the fixture (NEURA_KIT_UPDATE_FIXTURES=1) and bring React and Vue in line.`));
});

/* ------------------------------------------------------- beside the states */

/** The same as the packages do (packages/shared/test/event-calendar-behaviour.mjs). */
const texts = (root: Element, selector: string) => [...root.querySelectorAll(selector)].map((el) => el.textContent!.replace(/\s+/g, ' ').trim());
/** The bars above the hours: 'title at its first day, over how many'. */
const bars = (root: Element) => ([...root.querySelectorAll(ALL_DAY)] as HTMLElement[]).map((el) => `${el.querySelector('.nk-ec-title')!.textContent} at ${el.style.getPropertyValue('--at')}, over ${el.style.getPropertyValue('--span')}`);
const blocks = (root: Element, column: number) => ([...root.querySelectorAll(gridEvents(column))] as HTMLElement[]).map((el) => `${el.firstElementChild!.textContent}: ${el.style.top}, ${el.style.height}`);
const press = async (root: Element, selector: string) => {
    (root.querySelector(selector) as HTMLElement).click();
    await settle();
};

async function inZone(zone: string, run: () => Promise<void>) {
    const own = process.env.TZ;
    process.env.TZ = zone;
    try {
        await run();
    } finally {
        if (own === undefined) delete process.env.TZ;
        else process.env.TZ = own;
        await cleanup();
    }
}

test('its timer and its ResizeObserver go with the calendar', async () => {
    const Real = globalThis.ResizeObserver;
    const watching = new Set<unknown>();
    (globalThis as any).ResizeObserver = class extends Real {
        observe(el: Element) {
            if (el.classList.contains('overflow-y-auto')) watching.add(this);
            super.observe(el);
        }
        disconnect() {
            watching.delete(this);
            super.disconnect();
        }
    };
    try {
        forgetTimers();
        await draw('event calendar: default');
        assert.deepEqual([minuteTimers(), watching.size], [1, 1]);
        await cleanup();
        assert.deepEqual([minuteTimers(), watching.size], [0, 0]);
    } finally {
        globalThis.ResizeObserver = Real;
    }
});

test('the events of a later Livewire render are drawn, the month looked at kept', async () => {
    const holder = document.createElement('div');
    holder.innerHTML = blade('event calendar: default', [], '2026-05-13');
    const given = document.createElement('template');
    given.setAttribute('x-ref', 'events');
    given.setAttribute('data-events', '[]');
    holder.firstElementChild!.prepend(given);
    const root = await mount(holder.innerHTML);
    await wait(20);
    assert.ok(!root.textContent!.includes('Stand-up'));
    const title = root.querySelector('h2')!.textContent;

    root.querySelector('template[data-events]')!.setAttribute('data-events', JSON.stringify([{ id: 1, title: 'Stand-up', start: '2026-05-13 09:00' }]));
    await wait(20);
    await settle();
    assert.ok(root.textContent!.includes('Stand-up'), 'drawn');
    assert.equal(root.querySelector('h2')!.textContent, title);
    await cleanup();
});

test('an event that ends at midnight, or has no end late in the evening, stays on its day', async () => {
    const root = await draw('event calendar: week', [
        { id: 1, title: 'Late', start: '2026-05-13 22:00', end: '2026-05-14 00:00' },
        { id: 2, title: 'No end', start: '2026-05-15 23:30' },
        { id: 3, title: 'To the 12th', start: '2026-05-10 20:00', end: '2026-05-13 00:00' },
        { id: 4, title: 'Overnight', start: '2026-05-15 22:00', end: '2026-05-16 02:00' },
        { id: 5, title: 'Two days', start: '2026-05-13', end: '2026-05-14 00:00', allDay: true },
    ]);
    assert.deepEqual(bars(root), ['To the 12th at 0, over 3', 'Two days at 3, over 2', 'Overnight at 5, over 2']);
    assert.deepEqual([blocks(root, 4), blocks(root, 5), blocks(root, 6)], [['Late: 1232px, 112px'], [], ['No end: 1316px, 28px']]);
    assert.match(root.querySelector(gridEvent(4, 1))!.textContent!, /10 PM – 12 AM/);
    await cleanup();
});

test('an event outside the hours shown is not drawn, before them no more than after', async () => {
    const root = await draw('event calendar: office hours', [
        { id: 1, title: 'Early', start: '2026-05-13 05:00', end: '2026-05-13 06:00' },
        { id: 2, title: 'To the opening', start: '2026-05-13 07:00', end: '2026-05-13 08:00' },
        { id: 3, title: 'Over it', start: '2026-05-13 07:00', end: '2026-05-13 08:30' },
        { id: 4, title: 'Late', start: '2026-05-13 19:00', end: '2026-05-13 20:00' },
    ]);
    assert.deepEqual(blocks(root, 4), ['Over it: 0px, 28px']);
    await cleanup();
});

test('the minutes are read with a zone after them, which counts for nothing', async () => {
    const root = await draw('event calendar: day', [{ id: 1, title: 'Zulu', start: '2026-05-13T10:30Z', end: '2026-05-13T11:45+09:00' }]);
    assert.match(root.querySelector(gridEvent(1, 1))!.textContent!, /10:30 AM – 11:45 AM/);
    await cleanup();
});

test('a heading moves the date, and stays in the week where there is no day view', async () => {
    const root = await draw('event calendar: a view it does not offer');
    assert.deepEqual(texts(root, '[role=tab]'), ['Week', 'Agenda']);
    await press(root, heading(3));
    assert.equal((Alpine as any).$data(root).focusedKey, '2026-05-12');
    assert.deepEqual(texts(root, '[role=tab][aria-selected=true]'), ['Week']);
    await cleanup();
});

test('events that share an id are all drawn, and one whose colour is no colour is blue', async () => {
    const twins = [1, 2, 3].map((n) => ({ id: 'same', title: `Twin ${n}`, start: `2026-05-13 0${n}:00`, end: `2026-05-13 0${n + 1}:00`, color: 'constructor' }));
    const root = await draw('event calendar: day', twins);
    assert.deepEqual(texts(root, '[data-view=month] .nk-ec-bar > .nk-ec-title'), ['Twin 1', 'Twin 2', 'Twin 3'], 'in the month');
    assert.equal(root.querySelector(monthEvent('same'))!.getAttribute('data-color'), 'blue');
    assert.equal(blocks(root, 1).length, 3, 'in the hours');
    await cleanup();
});

test('the night the clocks go back, a slot ends an hour after it starts', async () => {
    await inZone('Europe/Paris', async () => {
        const heard = calendarNews(document.body);
        const root = await draw('event calendar: day', [], '2026-10-25');
        for (const hour of [1, 2, 3, 23]) await press(root, gridSlot(1, hour));
        const slots = heard.filter(({ type }) => type === 'slot-selected').map(({ detail }: any) => `${detail.start} > ${detail.end}`);
        assert.deepEqual(slots, ['2026-10-25 01:00 > 2026-10-25 02:00', '2026-10-25 02:00 > 2026-10-25 03:00', '2026-10-25 03:00 > 2026-10-25 04:00', '2026-10-25 23:00 > 2026-10-26 00:00']);
        await cleanup();
        heard.length = 0;
        const spring = await draw('event calendar: day', [], '2026-03-29');
        for (const hour of [1, 2, 3]) await press(spring, gridSlot(1, hour));
        assert.deepEqual(heard.filter(({ type }) => type === 'slot-selected').map(({ detail }: any) => `${detail.start} > ${detail.end}`), ['2026-03-29 01:00 > 2026-03-29 02:00', '2026-03-29 02:00 > 2026-03-29 03:00', '2026-03-29 03:00 > 2026-03-29 04:00']);
    });
});

test("where the clocks change at midnight, the list keeps the month's last day", async () => {
    await inZone('Africa/Cairo', async () => {
        const events = ['2026-04-24', '2026-04-29', '2026-04-30'].map((start) => ({ id: start, title: start, start, allDay: true }));
        const root = await draw('event calendar: agenda', events, '2026-04-10');
        assert.deepEqual(texts(root, '.nk-ec-agenda-row > .truncate'), ['2026-04-24', '2026-04-29', '2026-04-30']);
    });
});

test("the headings and the all-day row leave the hours' scroll bar its room", async () => {
    const Real = globalThis.ResizeObserver;
    const watched: Array<() => void> = [];
    (globalThis as any).ResizeObserver = class {
        callback: () => void;
        constructor(callback: () => void) {
            this.callback = callback;
        }
        observe(el: Element) {
            if (el.classList.contains('overflow-y-auto')) watched.push(this.callback);
        }
        disconnect() {}
    };
    const width = Object.getOwnPropertyDescriptor(window.HTMLElement.prototype, 'offsetWidth')!;
    let bar = 15;
    Object.defineProperty(window.HTMLElement.prototype, 'offsetWidth', { configurable: true, get() { return this.classList.contains('overflow-y-auto') ? this.clientWidth + bar : width.get!.call(this); } });
    try {
        const root = await draw('event calendar: week', [{ id: 1, title: 'All day', start: '2026-05-13', allDay: true }]);
        const rows = () => ['.nk-ec-heading', '.nk-ec-allday'].map((name) => root.querySelector(name)!.parentElement!.style.getPropertyValue('padding-inline-end'));
        assert.equal(watched.length, 1);
        watched[0]();
        await settle();
        assert.deepEqual(rows(), ['15px', '15px']);
        bar = 0;
        watched[0]();
        await settle();
        assert.deepEqual(rows(), ['', ''], 'and none when it takes none');
        await cleanup();
    } finally {
        globalThis.ResizeObserver = Real;
        Object.defineProperty(window.HTMLElement.prototype, 'offsetWidth', width);
    }
});
