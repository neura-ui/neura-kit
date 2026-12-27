import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from './alpine-dom.ts';
import { freeze, likeABrowser, noTransforms, play, stubMotion } from '../../../packages/shared/test/live.mjs';
import { CALENDARS, calendarEvents, calendarFocus, freezeDay, layDays, reduceMotion } from '../../../packages/shared/test/calendars.mjs';

/**
 * The calendar (<neura::calendar>, its inline Alpine and its plain words field's script) as
 * Alpine runs it: each state of CALENDARS drawn from its case in tests/fixtures/markup.json,
 * then played (days picked with the mouse or reached with the keys, ranges, several days, the
 * months, their menus, the presets, Today and Reset, a date written in plain words, the app's
 * value changed). x-model states sit in an x-data that holds the app's value; wire:model
 * states on a $wire bound as Livewire binds it (x-model on the element). Recorded with the
 * calendar as drawn, its discs and tint placed on days laid out seven to a row, what was
 * animated, the focus, the events sent, the app's value and each value it was sent. Today is
 * held on 13 May 2026. Frozen in tests/fixtures/calendar-{days,ranges,words}.json, one a part
 * and a test file of its own (rewritten with NEURA_KIT_UPDATE_FIXTURES=1);
 * packages/{react,vue}/test/calendar-{days,ranges,words}.test.mjs replay each state.
 */

type Part = 'days' | 'ranges' | 'words';
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
export const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;

likeABrowser(window);
const motion = stubMotion(window);
noTransforms(window);
layDays(window);
freezeDay(globalThis);
reduceMotion(window, false);
await import('../../../packages/laravel/resources/js/features/forms/natural-date/index.ts');

// wire:model as Livewire binds it (its `model` directive): x-model on the element, read from
// and written to $wire. Each value written is one sent.
const wire = Alpine.reactive({} as Record<string, unknown>);
const sets: unknown[] = [];
let withWire = false;
Alpine.magic('wire', () => (withWire ? { get: (name: string) => wire[name], set: (name: string, value: unknown) => (wire[name] = value) } : undefined));
(Alpine as any).interceptInit((el: Element) => {
    if (!withWire) return;
    const attribute = Array.from(el.attributes).find((a) => a.name.startsWith('wire:model'));
    if (!attribute) return;
    Alpine.bind(el as HTMLElement, {
        'x-model'() {
            return {
                get: () => wire[attribute.value],
                set: (value: unknown) => {
                    sets.push(JSON.parse(JSON.stringify(value ?? null)));
                    wire[attribute.value] = value;
                },
            };
        },
    } as any);
});
start();
after(teardown);

export const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
/** The name the case binds (x-model="day", wire:model="days"). */
const bound = (kase: string) => /(?:x-model|wire:model)="(\w+)"/.exec(blade(kase))![1];

/**
 * The case, in an x-data that holds the app's value for x-model: `held` behind a setter, so
 * each value the calendar sends is counted, and the app's own changes (`sync`) are not.
 */
const page = (state: any) => {
    if (!state.case.endsWith('x-model')) return blade(state.case);
    const name = bound(state.case);
    const data = `{ held: ${JSON.stringify(state.model ?? null)}, get ${name}() { return this.held }, set ${name}(value) { window.calendarSets.push(JSON.parse(JSON.stringify(value ?? null))); this.held = value } }`;
    return `<div x-data='${data}'>${blade(state.case)}</div>`;
};
(window as any).calendarSets = sets;

/**
 * The calendar as drawn, without what Alpine reads and never draws: its templates and its
 * attributes, forty kilobytes a state, which the comparison skips (but x-show's).
 */
function drawn(root: Element): string {
    const copy = freeze(root) as Element;
    copy.querySelectorAll('template').forEach((template) => template.remove());
    for (const el of [copy, ...copy.querySelectorAll('*')]) {
        for (const { name } of [...el.attributes]) if (/^(x-|@|:|wire:)/.test(name) && name !== 'x-show') el.removeAttribute(name);
    }
    return copy.outerHTML.replace(/<!--.*?-->/gs, '').replace(/>\s+</g, '><');
}

async function calendarStates(part: Part) {
    const states: Array<Record<string, unknown>> = [];
    for (const state of CALENDARS[part] as any[]) {
        motion.reset();
        reduceMotion(window, Boolean(state.reduced));
        const modelled = 'model' in state;
        withWire = state.case.endsWith('wire:model');
        const name = modelled ? bound(state.case) : '';
        if (withWire) wire[name] = JSON.parse(JSON.stringify(state.model ?? null));
        sets.length = 0;
        const host = await mount(page(state));
        const root = state.case.endsWith('x-model') ? (host.firstElementChild as HTMLElement) : host;
        const events = calendarEvents(root);
        await wait(40);
        await settle();
        const steps = {
            wait: async (ms: number) => {
                await wait(ms);
                await settle();
            },
            sync: async (next: { value: unknown }) => {
                if (withWire) wire[name] = next.value;
                else (Alpine as any).$data(host).held = next.value;
                await settle();
            },
        };
        // Each step's own drawing, and what waits for it, before the next.
        for (const step of state.steps) {
            await play(root, [step], steps).catch((error: Error) => {
                throw new Error(`${state.name}: ${error.message}`);
            });
            await wait(5);
            await settle();
        }
        await wait(40);
        await settle();
        const value = !modelled ? undefined : withWire ? wire[name] : (Alpine as any).$data(host).held;
        states.push({
            ...state,
            html: drawn(root),
            focus: calendarFocus(root),
            events,
            motion: motion.record(),
            ...(modelled ? { value: JSON.parse(JSON.stringify(value ?? null)), sets: [...sets] } : {}),
        });
        (document.activeElement as HTMLElement | null)?.blur?.();
        await cleanup();
        await wait(5);
    }
    return JSON.parse(JSON.stringify(states));
}

/** The part's test: its states recorded again, against its fixture. */
export function checkBladeCalendars(part: Part) {
    const fixture = new URL(`../../fixtures/calendar-${part}.json`, import.meta.url);

    test(`the Blade calendar, as Alpine runs it, is frozen in calendar-${part}.json`, async () => {
        const states = await calendarStates(part);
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
}
