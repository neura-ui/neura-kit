import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { freeze, likeABrowser, noTransforms, play, stubMotion, widePage } from '../../../packages/shared/test/live.mjs';
import { TIME_ADD, TIME_PICKERS, freezeHour, timeField, timeOption, timePickerFocus, timeRemove } from '../../../packages/shared/test/time-pickers.mjs';

/**
 * The time picker (<neura::time-picker> and <neura::time-picker.columns>, their inline Alpine)
 * as Alpine runs them: each state of TIME_PICKERS drawn from its case in
 * tests/fixtures/markup.json, then played (opened with a click or the keys, its hours, minutes
 * and AM / PM picked with the mouse or walked with the keys, shut with Escape or a click
 * outside; a range's start and end; slots added, timed and removed; the app's value changed).
 * x-model states sit in an x-data that holds the app's value; wire:model states on a $wire bound
 * as Livewire binds it (x-model on the element). Recorded with the picker as drawn, the focus,
 * the app's value and each value it was sent. The clock is held at 10 for a minute picked
 * first. Frozen in tests/fixtures/time-picker-states.json (rewritten with
 * NEURA_KIT_UPDATE_FIXTURES=1); packages/{react,vue}/test/time-picker.test.mjs replay each state.
 */

const FIXTURE = new URL('../../fixtures/time-picker-states.json', import.meta.url);
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;
const en = JSON.parse(readFileSync(new URL('../../../packages/laravel/resources/lang/en.json', import.meta.url), 'utf8'));

likeABrowser(window);
const motion = stubMotion(window);
widePage(window);
noTransforms(window);
freezeHour(globalThis);
// happy-dom does not scroll: where the keys bring an option is left to the browser.
(window as any).Element.prototype.scrollIntoView = function () {};
// window.t, with the kit's English strings handed over as the plain HTML bundle does.
(window as any).NeuraKitPreloadedTranslations = { messages: en, locale: 'en' };
await import('../../../packages/laravel/resources/js/features/system/translations.ts');
const anchorModule: any = await import('@alpinejs/anchor');
Alpine.plugin(typeof anchorModule.default === 'function' ? anchorModule.default : anchorModule.default.default);
// The kit's popup motion, which the packages run as they draw a panel.
const { installMenuMorph } = await import('../../../packages/laravel/resources/js/features/overlays/menu-morph.ts');
installMenuMorph();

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

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
/** The name the case binds (x-model="time", wire:model="slots"). */
const bound = (kase: string) => /(?:x-model|wire:model)="(\w+)"/.exec(blade(kase))![1];

/**
 * The case, in an x-data that holds the app's value for x-model: `held` behind a setter, so
 * each value the picker sends is counted, and the app's own changes (`sync`) are not.
 */
const page = (state: any) => {
    if (!state.case.endsWith('x-model')) return blade(state.case);
    const name = bound(state.case);
    const data = `{ held: ${JSON.stringify(state.model ?? null)}, get ${name}() { return this.held }, set ${name}(value) { window.timeSets.push(JSON.parse(JSON.stringify(value ?? null))); this.held = value } }`;
    return `<div x-data='${data}'>${blade(state.case)}</div>`;
};
(window as any).timeSets = sets;

async function timePickerStates() {
    const states: Array<Record<string, unknown>> = [];
    for (const state of TIME_PICKERS as any[]) {
        motion.reset();
        const modelled = 'model' in state;
        withWire = state.case.endsWith('wire:model');
        const name = modelled ? bound(state.case) : '';
        if (withWire) wire[name] = JSON.parse(JSON.stringify(state.model ?? null));
        sets.length = 0;
        const host = await mount(page(state));
        const root = state.case.endsWith('x-model') ? (host.firstElementChild as HTMLElement) : host;
        await wait(20);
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
        await play(root, state.steps, steps).catch((error: Error) => {
            throw new Error(`${state.name}: ${error.message}`);
        });
        await wait(20);
        await settle();
        const value = !modelled ? undefined : withWire ? wire[name] : (Alpine as any).$data(host).held;
        states.push({
            ...state,
            html: freeze(root).outerHTML,
            focus: timePickerFocus(root),
            ...(modelled ? { value: JSON.parse(JSON.stringify(value ?? null)), sets: [...sets] } : {}),
        });
        (document.activeElement as HTMLElement | null)?.blur?.();
        await cleanup();
        await wait(30);
    }
    return states;
}

test('the Blade time picker, as Alpine runs it, is frozen in time-picker-states.json', async () => {
    const states = await timePickerStates();
    assert.deepEqual(errors, []);

    const json = `${JSON.stringify(states, null, 4)}\n`;
    if (process.env.NEURA_KIT_UPDATE_FIXTURES) {
        writeFileSync(FIXTURE, json);
        return;
    }

    const known = JSON.parse(readFileSync(FIXTURE, 'utf8'));
    assert.deepEqual(states.map((s) => s.name), known.map((s: any) => s.name), 'The states changed: rewrite the fixture.');
    states.forEach((state, i) => assert.deepEqual(state, known[i], `${state.name}: the Blade view or its Alpine code changed; rewrite the fixture (NEURA_KIT_UPDATE_FIXTURES=1) and bring React and Vue in line.`));
});

// Beside the states: what the packages do too.

const click = async (root: Element, selector: string) => {
    (root.querySelector(selector) as HTMLElement).click();
    await wait(20);
    await settle();
};

test("a range's start stops at its end while it has none, and moves it once it has one", async () => {
    withWire = false;
    sets.length = 0;
    const host = await mount(`<div x-data='{ held: null, get hours() { return this.held }, set hours(value) { this.held = value } }'>${blade('time picker: range, x-model')}</div>`);
    await wait(20);
    await settle();
    await click(host, timeField(1));
    await click(host, timeOption(1, 'end', 'hour', 11));
    await click(host, timeOption(1, 'end', 'period', 1));
    assert.deepEqual((Alpine as any).$data(host).held, { start: null, end: '10:00' });
    const late = host.querySelector(timeOption(1, 'start', 'hour', 12)) as HTMLButtonElement;
    assert.equal(late.disabled, true, 'eleven is no start');
    await click(host, timeOption(1, 'start', 'hour', 10));
    await click(host, timeOption(1, 'start', 'minute', 12));
    assert.deepEqual((Alpine as any).$data(host).held, { start: '09:55', end: '10:55' }, 'and once it has one, moving it moves the end');
    await cleanup();
});

test('a slot added and not timed yet is neither sent nor posted when another is removed', async () => {
    withWire = false;
    sets.length = 0;
    const host = await mount(`<div x-data='{ held: ["08:00", "20:15"], get time() { return this.held }, set time(value) { window.timeSets.push(JSON.parse(JSON.stringify(value))); this.held = value } }'>${blade('time picker: several, a name').replace('x-data="{', 'x-model="time" x-data="{')}</div>`);
    await wait(20);
    await settle();
    await click(host, TIME_ADD);
    await click(host, timeRemove(1));
    assert.deepEqual(sets, [['20:15']]);
    assert.deepEqual([...host.querySelectorAll('input[type=hidden]')].map((input) => (input as HTMLInputElement).value), ['20:15']);
    assert.equal(host.querySelectorAll('[data-slot=time-picker-row]').length, 2, 'the slot stays to be timed');
    document.body.click();
    await wait(250);
    await settle();
    assert.equal(host.querySelectorAll('[data-slot=time-picker-row]').length, 1, 'then goes');
    assert.deepEqual((Alpine as any).$data(host).held, ['20:15']);
    await cleanup();
});

/** The case, its x-model as the view writes it for another name (tests/Feature/TimePickerComponentTest.php). */
const bindTo = (kase: string, attribute: string) => blade(kase).replace(/x-model(?:\.[\w.]+)?="\w+"/, () => attribute);

test('an x-model named like a field of the picker or of its columns reaches the app', async () => {
    withWire = false;
    const columns = await mount(`<div x-data="{ time: '16:40' }">${bindTo('time columns: x-model', 'x-model.parent="time"')}</div>`);
    await wait(20);
    await settle();
    assert.equal(columns.querySelector('[data-slot=time-columns] .tabular-nums')!.textContent, '4:40 PM', "the app's time shown");
    await click(columns, timeOption(0, 'start', 'hour', 4));
    assert.equal((Alpine as any).$data(columns).time, '15:40', 'and sent');
    await cleanup();

    const picker = await mount(`<div x-data="{ value: '07:45' }">${bindTo('time picker: x-model', 'x-model.parent="value"')}</div>`);
    await wait(20);
    await settle();
    assert.equal((picker.querySelector(timeField(1)) as HTMLInputElement).value, '7:45 AM');
    await click(picker, timeField(1));
    await click(picker, timeOption(1, 'start', 'hour', 3));
    assert.equal((Alpine as any).$data(picker).value, '02:45');
    await cleanup();
});

test('the views know each name of their own x-data, which an x-model may share', async () => {
    withWire = false;
    for (const [file, kase] of [['index', 'time picker: default'], ['columns', 'time columns: default']]) {
        const view = readFileSync(new URL(`../../../packages/laravel/resources/views/neura/time-picker/${file}.blade.php`, import.meta.url), 'utf8');
        const known = [...view.slice(view.indexOf('$own ='), view.indexOf('$attributes->setAttributes')).matchAll(/'([\w ]{3,})'/g)].map(([, names]) => names).join('').trim().split(/ +/);
        const root = await mount(blade(kase));
        assert.deepEqual(known.sort(), Object.keys((root as any)._x_dataStack[0]).sort(), file);
        await cleanup();
    }
});

test('straight under an x-for, the picker and its columns are bound to its variable', async () => {
    withWire = false;
    for (const kase of ['time picker: x-model', 'time columns: x-model']) {
        const host = await mount(`<div x-data="{ slots: [{ time: '09:00' }] }"><template x-for="slot in slots">${bindTo(kase, 'x-model="slot.time"')}</template></div>`);
        await wait(20);
        await settle();
        const alone = kase.startsWith('time columns');
        assert.equal(alone ? host.querySelector('.tabular-nums')!.textContent : (host.querySelector(timeField(1)) as HTMLInputElement).value, '9:00 AM', kase);
        if (!alone) await click(host, timeField(1));
        await click(host, timeOption(alone ? 0 : 1, 'start', 'hour', 3));
        assert.equal((Alpine as any).$data(host).slots[0].time, '02:00', kase);
        await cleanup();
    }
});
