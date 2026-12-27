import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { likeABrowser, noTransforms, play, stubMotion } from '../../../packages/shared/test/live.mjs';
import { layDays, reduceMotion } from '../../../packages/shared/test/calendars.mjs';
import { CLOCK_CHANGES, HOURS_KEPT, NEXT, TODAY, calendarNews, changesTold, gridEvent, gridEvents, holdClock, layMonth, passMinutes, resetClock } from '../../../packages/shared/test/event-calendars.mjs';
import { CHECKS } from '../../../packages/shared/test/event-calendar-behaviour.mjs';

/**
 * The event calendar where the clocks change, from the sources: the Blade one as Alpine runs it,
 * then the packages' engine, drawn by Vue. What it is worked with is CLOCK_CHANGES
 * (packages/shared/test/event-calendars.mjs); packages/{react,vue}/test play it on what they publish.
 */

const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));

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
for (const loaded of [await import('@alpinejs/anchor'), await import('@alpinejs/focus')] as any[]) Alpine.plugin(typeof loaded.default === 'function' ? loaded.default : loaded.default.default);
start();
after(teardown);
afterEach(resetClock);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A case of the view, its script started with other options. */
async function draw(name: string, more: Record<string, unknown>) {
    const holder = document.createElement('div');
    holder.innerHTML = markup.find((entry: any) => entry.name === name).html;
    const root = holder.firstElementChild!;
    const options = new Function('neuraEventCalendar', `return ${root.getAttribute('x-data')}`)((given: Record<string, unknown>) => given);
    root.setAttribute('x-data', `neuraEventCalendar(${JSON.stringify({ ...options, ...more })})`);
    const drawn = await mount(holder.innerHTML);
    await wait(20);
    await settle();

    return drawn;
}

const texts = (root: Element, selector: string) => [...root.querySelectorAll(selector)].map((el) => el.textContent!.replace(/\s+/g, ' ').trim());
const blocks = (root: Element, column: number) => ([...root.querySelectorAll(gridEvents(column))] as HTMLElement[]).map((el) => `${el.firstElementChild!.textContent}: ${el.style.top}, ${el.style.height}`);
const press = async (root: Element, selector: string) => {
    (root.querySelector(selector) as HTMLElement).click();
    await wait(5);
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

for (const { name, zone, view, date, event, steps, told, options } of [...CLOCK_CHANGES, ...HOURS_KEPT] as any[]) {
    test(`Blade, ${name}`, () =>
        inZone(zone, async () => {
            const heard = calendarNews(document.body);
            const root = await draw('event calendar: worked with', { events: [event], view, date, firstDayOfWeek: 1, scrollTo: 0, ...options });
            await play(root, steps, {
                wait: async (ms: number) => {
                    await wait(ms);
                    await settle();
                },
            });
            assert.deepEqual(changesTold(heard), told);
        }));
}

test('Blade, an event written in the hour that is missing is drawn there', () =>
    inZone('Europe/Paris', async () => {
        const root = await draw('event calendar: day', { events: [{ id: 1, title: 'Early', start: '2026-03-29 02:30', end: '2026-03-29 03:30' }], date: '2026-03-29' });
        assert.deepEqual(blocks(root, 1), ['Early: 140px, 56px']);
        assert.match(root.querySelector(gridEvent(1, 1))!.textContent!, /2:30 AM – 3:30 AM/);
    }));

test('Blade, now and today are the browser’s, wherever it is', async () => {
    for (const zone of ['UTC', 'Asia/Tokyo', 'America/Los_Angeles', 'Pacific/Kiritimati']) {
        await inZone(zone, async () => {
            passMinutes(2026, 4, 13, 23, 30);
            const root = (await draw('event calendar: week', { events: [] })) as HTMLElement;
            assert.deepEqual(texts(root, '.nk-ec-heading[data-today]').map((text) => text.match(/\d+/)![0]), ['13'], zone);
            assert.equal(root.querySelector<HTMLElement>('.nk-ec-now')!.style.top, `${23.5 * 56}px`, zone);
            assert.match(root.querySelector('.nk-ec-now-time')!.textContent!, /11:30 PM/, zone);
            await press(root, NEXT);
            await press(root, TODAY);
            assert.match(root.querySelector('h2')!.textContent!, /May 10 – 16, 2026/, zone);
        });
    }
});

test('Blade, the small month follows', async () => {
    const root = await draw('event calendar: a small month beside', {});
    const picked = () => [...root.querySelectorAll<HTMLElement>('.nk-cal-days [aria-selected=true] > [data-date]')].map((el) => el.dataset.date);
    const news = calendarNews(root);
    assert.deepEqual(picked(), ['2026-05-13']);
    await press(root, NEXT);
    await press(root, NEXT);
    assert.equal(root.querySelector('.nk-cal-days [data-date="2026-07-15"]') !== null, true, 'two months on');
    await press(root, '.nk-cal-days [data-date="2026-07-15"]');
    assert.deepEqual(picked(), ['2026-07-15']);
    await press(root, TODAY);
    assert.deepEqual(picked(), ['2026-05-13']);
    assert.equal(news.filter(({ type }: any) => type === 'date-selected').length, 1, 'only the day picked in it is told');
    await press(root, '.nk-cal-days [data-date="2026-05-14"]');
    await press(root, '.nk-cal-days [data-date="2026-05-13"]');
    await press(root, NEXT);
    await press(root, TODAY);
    assert.deepEqual(picked(), ['2026-05-13'], 'back on the day last picked in it');
    await cleanup();
});

/* ------------------------------------------------------------ the packages' */

const { createApp, h, nextTick, shallowRef } = await import('vue');
const { EventCalendar } = await import('../../../packages/vue/src/event-calendar.ts' as string);

/** The checks' props, as Vue takes them. */
const vue = ({ onDateChange, onViewChange, ...rest }: Record<string, unknown>) => ({ ...rest, 'onUpdate:date': onDateChange, 'onUpdate:view': onViewChange });
const drive = {
    async mount(props: Record<string, unknown>) {
        const host = document.createElement('div');
        document.body.append(host);
        const given = shallowRef(props);
        const app = createApp({ render: () => h(EventCalendar, vue(given.value)) });
        app.mount(host);
        const settled = async () => {
            await nextTick();
            await wait(5);
            await nextTick();
        };
        await settled();

        return {
            current: () => host.firstElementChild!,
            update: async (next: Record<string, unknown>) => {
                given.value = next;
                await settled();
            },
            click: async (selector: string) => {
                host.querySelector<HTMLElement>(selector)!.click();
                await settled();
            },
            play: (steps: unknown[]) => play(host.firstElementChild!, steps, { wait }),
            unmount: async () => {
                app.unmount();
                host.remove();
            },
        };
    },
};

for (const name of ['the days the clocks change', 'worked with on the days the clocks change', 'now and today, wherever the browser is', 'the view shown no longer offered', 'the small month follows']) {
    test(`the packages, ${name}`, () => (CHECKS as Record<string, (by: unknown, page: unknown) => Promise<void>>)[name](drive, window));
}

test('no error', () => assert.deepEqual(errors, []));
