import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from './alpine-dom.ts';
import { freeze, likeABrowser, noTransforms, play, stubMotion, widePage } from '../../../packages/shared/test/live.mjs';
import { calendarEvents, freezeDay, layDays, reduceMotion } from '../../../packages/shared/test/calendars.mjs';

/**
 * The page the date picker (and the recurrence editor, which holds one) is recorded on: Alpine
 * with its anchor, the plain words field's script, the kit's popup motion, the days laid out
 * seven to a row, today held on 13 May 2026. Each state is drawn from its case in
 * tests/fixtures/markup.json, then played. x-model states sit in an x-data that holds the
 * app's value; wire:model states on a $wire bound as Livewire binds it (x-model on the element).
 */

const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
export const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;

likeABrowser(window);
const motion = stubMotion(window);
widePage(window);
noTransforms(window);
layDays(window);
freezeDay(globalThis);
reduceMotion(window, false);
// happy-dom does not scroll: where the keys bring an option is left to the browser.
(window as any).Element.prototype.scrollIntoView = function () {};
await import('../../../packages/laravel/resources/js/features/forms/natural-date/index.ts');
await import('../../../packages/laravel/resources/js/features/forms/recurrence/index.ts');
const anchorModule: any = await import('@alpinejs/anchor');
Alpine.plugin(typeof anchorModule.default === 'function' ? anchorModule.default : anchorModule.default.default);
const { installMenuMorph } = await import('../../../packages/laravel/resources/js/features/overlays/menu-morph.ts');
installMenuMorph();

const wire = Alpine.reactive({} as Record<string, unknown>);
/** What the app was sent, in order. */
export const sets: unknown[] = [];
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
(window as any).dateSets = sets;

export const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
/** The name the root of the case binds. */
const bound = (kase: string) => /(?:x-model|wire:model)="(\w+)"/.exec(markup.find((entry: any) => entry.name === kase).blade)![1];

/** The markup in an x-data that holds the app's value: `held` behind a setter, so each value sent is counted, and the app's own changes are not. */
export const inApp = (html: string, name: string, model: unknown) => {
    const data = `{ held: ${JSON.stringify(model ?? null)}, get ${name}() { return this.held }, set ${name}(value) { window.dateSets.push(JSON.parse(JSON.stringify(value ?? null))); this.held = value } }`;
    return `<div x-data='${data}'>${html}</div>`;
};

/** As drawn, without what Alpine reads and never draws: its templates and its attributes (but x-show's). */
export function drawn(root: Element): string {
    const copy = freeze(root) as Element;
    copy.querySelectorAll('template').forEach((template) => template.remove());
    for (const el of [copy, ...copy.querySelectorAll('*')]) {
        for (const { name } of [...el.attributes]) if (/^(x-|@|:|wire:)/.test(name) && name !== 'x-show') el.removeAttribute(name);
    }
    return copy.outerHTML.replace(/<!--.*?-->/gs, '').replace(/>\s+</g, '><');
}

async function record(list: any[], focus: (root: Element) => string | null, listen: (root: Element) => unknown[], redraw?: (root: Element) => Promise<unknown>) {
    const states: Array<Record<string, unknown>> = [];
    for (const state of list) {
        motion.reset();
        const modelled = 'model' in state;
        withWire = state.case.endsWith('wire:model');
        const name = modelled ? bound(state.case) : '';
        if (withWire) wire[name] = JSON.parse(JSON.stringify(state.model ?? null));
        sets.length = 0;
        const boxed = state.case.endsWith('x-model');
        // Listening before Alpine runs: what is sent at once counts too.
        const events = listen(document.body);
        const host = await mount(boxed ? inApp(blade(state.case), name, state.model) : blade(state.case));
        const root = (boxed ? host.firstElementChild : host) as HTMLElement;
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
        for (const step of state.steps) {
            await play(root, [step], steps).catch((error: Error) => {
                throw new Error(`${state.name}: ${error.message}`);
            });
            await wait(5);
            await settle();
        }
        await wait(40);
        await settle();
        // What the view leaves stale is kept for the pin, then drawn again as it should have been.
        const stale = state.redrawn && redraw ? { stale: await redraw(root) } : {};
        const value = !modelled ? undefined : withWire ? wire[name] : (Alpine as any).$data(host).held;
        states.push({
            ...state,
            ...stale,
            html: drawn(root),
            ...(root.querySelector('select') ? { menus: [...root.querySelectorAll('select')].map((menu) => menu.value) } : {}),
            focus: focus(root),
            events: [...events],
            ...(modelled ? { value: JSON.parse(JSON.stringify(value ?? null)), sets: [...sets] } : {}),
        });
        (document.activeElement as HTMLElement | null)?.blur?.();
        await cleanup();
        await wait(20);
    }
    return JSON.parse(JSON.stringify(states));
}

/** A fixture's test: its states recorded again, against it (rewritten with NEURA_KIT_UPDATE_FIXTURES=1). */
export function checkBladeStates(what: string, file: string, list: any[], focus: (root: Element) => string | null, listen: (root: Element) => unknown[] = calendarEvents, redraw?: (root: Element) => Promise<unknown>) {
    const fixture = new URL(`../../fixtures/${file}`, import.meta.url);

    test(`${what}, as Alpine runs it, is frozen in ${file}`, async () => {
        const states = await record(list, focus, listen, redraw);
        assert.deepEqual(errors.map(String), []);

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
