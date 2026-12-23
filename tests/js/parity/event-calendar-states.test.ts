import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { likeABrowser, noTransforms, play, stubMotion } from '../../../packages/shared/test/live.mjs';
import { layDays, reduceMotion } from '../../../packages/shared/test/calendars.mjs';
import {
    STATES,
    calendarNews,
    forgetTimers,
    gridSlot,
    heading,
    holdClock,
    layMonth,
    minuteTimers,
    passMinutes,
    resetClock,
    scrolledTo,
    shownCalendar,
    tab,
} from '../../../packages/shared/test/event-calendars.mjs';

/**
 * The event calendar (<neura::event-calendar> and its inline Alpine) as Alpine runs it: each
 * state of STATES (packages/shared/test/event-calendars.mjs) drawn from its case in
 * tests/fixtures/markup.json with the state's events, then played. Recorded with what shows, the
 * events sent and where the hours were scrolled to. Frozen in
 * tests/fixtures/event-calendar-states.json (rewritten with NEURA_KIT_UPDATE_FIXTURES=1);
 * packages/{react,vue}/test/event-calendar.test.mjs replay each state. Under them, the view's
 * faults that the packages leave out.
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
await import('../../../packages/laravel/resources/js/features/forms/natural-date/index.ts');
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
    let data = root.getAttribute('x-data')!.replace(/events: (?:JSON\.parse\('.*?'\)|\[\]),\n/, () => `events: ${JSON.stringify(events)},\n`);
    if (date) data = data.replace(/focusedKey: '[\d-]+'/, `focusedKey: '${date}'`);
    assert.ok(data.includes(`events: ${JSON.stringify(events)},`), 'the view writes its events another way');
    assert.ok(!date || data.includes(`focusedKey: '${date}'`), 'the view writes its date another way');
    root.setAttribute('x-data', data);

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

/* ------------------------------------------------------------------ faults */

/**
 * What the view does wrong and the packages do not copy, held here as the view has it, so that a
 * view put right says so (packages/shared/test/event-calendar-behaviour.mjs holds what they do).
 */
const texts = (root: Element, selector: string) => [...root.querySelectorAll(selector)].map((el) => el.textContent!.replace(/\s+/g, ' ').trim());
const bars = (root: Element) => [...root.querySelectorAll('.p-1.gap-1')].map((column) => texts(column, 'button').join(', '));
const blocks = (root: Element, column: number) => [...root.querySelectorAll(`.relative.flex > .relative.flex-1:nth-of-type(${column + 1}) > button`)] as HTMLElement[];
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

test("Blade's timer outlives the calendar", async () => {
    forgetTimers();
    await draw('event calendar: default');
    assert.equal(minuteTimers(), 1);
    await cleanup();
    assert.equal(minuteTimers(), 1, 'nothing stops it');
    forgetTimers();
});

test('Blade carries an event that ends at midnight over to the next day, as a bar', async () => {
    const root = await draw('event calendar: week', [
        { id: 1, title: 'Late', start: '2026-05-13 22:00', end: '2026-05-14 00:00' },
        { id: 2, title: 'No end', start: '2026-05-15 23:30' },
    ]);
    assert.deepEqual(bars(root), ['', '', '', 'Late', 'Late', 'No end', 'No end']);
    assert.equal(blocks(root, 4).length + blocks(root, 6).length, 0, 'none in the hours');
    await cleanup();
});

test('Blade draws on the first hour shown an event that ended before it', async () => {
    const root = await draw('event calendar: office hours', [
        { id: 1, title: 'Early', start: '2026-05-13 05:00', end: '2026-05-13 06:00' },
        { id: 2, title: 'Late', start: '2026-05-13 19:00', end: '2026-05-13 20:00' },
    ]);
    assert.deepEqual(blocks(root, 4).map((el) => [el.firstElementChild!.textContent, el.style.top]), [['Early', '0px']]);
    await cleanup();
});

test('Blade reads 10:30Z as ten', async () => {
    const root = await draw('event calendar: day', [{ id: 1, title: 'Zulu', start: '2026-05-13T10:30Z', end: '2026-05-13T11:45Z' }]);
    assert.match(blocks(root, 1)[0].textContent!, /10 AM – 11 AM/);
    await cleanup();
});

test("Blade's headings open a day view the calendar does not offer, and no button leaves it", async () => {
    const root = await draw('event calendar: a view it does not offer');
    assert.deepEqual(texts(root, '[role=tab]'), ['Week', 'Agenda']);
    await press(root, heading(3));
    assert.equal(root.querySelector('h2')!.textContent, 'Tuesday, May 12, 2026');
    assert.equal(root.querySelectorAll('[role=tab][aria-selected=true]').length, 0);
    await press(root, tab(1));
    await cleanup();
});

test("Blade's line between the sixth and the seventh day of the month is missing: x-for's template counts as a child", async () => {
    const root = await draw('event calendar: default');
    const row = root.querySelector('.grid-rows-6 > div')!;
    const cells = [...row.children].filter((el) => el.hasAttribute('data-cell'));
    assert.deepEqual(cells.map((cell) => [...row.children].indexOf(cell) + 1).filter((place) => place % 7 === 0), [7]);
    assert.equal([...row.children].indexOf(cells[5]) + 1, 7, 'the sixth takes [&:nth-child(7n)]:border-e-0');
    await cleanup();
});

test('Blade draws neither of two events of a day that share an id (x-for loses a repeated key)', async () => {
    const twins = [1, 2].map((n) => ({ id: 'same', title: `Twin ${n}`, start: `2026-05-13 0${n}:00`, end: `2026-05-13 0${n + 1}:00` }));
    const root = await draw('event calendar: day', twins);
    assert.deepEqual(texts(root, '[data-cell] button'), [], 'in the month');
    assert.equal(blocks(root, 1).length, 0, 'in the hours');
    await cleanup();
});

test('the night the clocks go back, Blade gives a slot that ends when it starts', async () => {
    await inZone('Europe/Paris', async () => {
        const heard = calendarNews(document.body);
        const root = await draw('event calendar: day', [], '2026-10-25');
        await press(root, gridSlot(1, 2));
        assert.deepEqual(heard.at(-1), { type: 'slot-selected', detail: { start: '2026-10-25 02:00', end: '2026-10-25 02:00' } });
    });
});

test("where the clocks change at midnight, Blade's list drops the month's last day", async () => {
    await inZone('Africa/Cairo', async () => {
        const events = ['2026-04-29', '2026-04-30'].map((start) => ({ id: start, title: start, start, allDay: true }));
        const root = await draw('event calendar: agenda', events, '2026-04-10');
        assert.deepEqual(texts(root, '.space-y-1 p:first-child'), ['2026-04-29']);
    });
});
