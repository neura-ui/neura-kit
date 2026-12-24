import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { likeABrowser } from '../../../packages/shared/test/live.mjs';
import { FRAME, STATES, focused, gesture, gridMarkup, layGrid, shownGrid } from '../../../packages/shared/test/time-grids.mjs';

/**
 * The time grid (<neura::time-grid> and its script) as Alpine runs it: each state of STATES
 * (packages/shared/test/time-grids.mjs) drawn from its case in tests/fixtures/markup.json, bound
 * with x-model to the app's slots, then played. Recorded with what shows, the slots the app was
 * given, the cell with the focus and what the page was kept from doing. Frozen in
 * tests/fixtures/time-grid-states.json (rewritten with NEURA_KIT_UPDATE_FIXTURES=1);
 * packages/{react,vue}/test/time-grid.test.mjs replay each state.
 */

const fixture = new URL('../../fixtures/time-grid-states.json', import.meta.url);

likeABrowser(window);
layGrid(window);
await import('../../../packages/laravel/resources/js/features/forms/time-grid/index.ts');
start();
after(teardown);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The grid in an app that holds its slots, as x-model binds them. */
async function draw(state: any) {
    const told: unknown[] = [];
    (window as any).toldSlots = (value: unknown) => told.push(JSON.parse(JSON.stringify(value)));
    const app = document.createElement('div');
    app.setAttribute('x-data', JSON.stringify({ slots: state.value }));
    app.setAttribute('x-init', "$watch('slots', (value) => window.toldSlots(value))");
    app.innerHTML = gridMarkup(state);
    app.firstElementChild!.setAttribute('x-model', 'slots');
    const host = await mount(app.outerHTML);
    await wait(FRAME);
    await settle();

    return { app: host, root: host.firstElementChild as HTMLElement, told };
}

/** What Alpine reads and never draws is left out: the templates, the x- attributes. */
function drawn(root: Element): string {
    const copy = shownGrid(root) as Element;
    copy.querySelectorAll('template').forEach((template) => template.remove());
    for (const el of [copy, ...copy.querySelectorAll('*')]) {
        for (const { name } of [...el.attributes]) if (/^(x-|@|:|wire:)/.test(name)) el.removeAttribute(name);
    }

    return copy.outerHTML.replace(/<!--.*?-->/gs, '').replace(/>\s+</g, '><');
}

async function play(state: any) {
    const { app, root, told } = await draw(state);
    const prevented: unknown[] = [];
    for (const step of state.steps) {
        if (step.wait) await wait(step.wait);
        else if ('give' in step) {
            (Alpine as any).$data(app).slots = step.give;
            await settle();
            // The app's own change is not one it is told of.
            told.pop();
        } else {
            const kept = gesture(root, step);
            if (kept !== undefined) prevented.push(kept);
        }
        await settle();
        await wait(FRAME);
        await settle();
    }

    return { app, root, told, prevented };
}

async function record() {
    const states: Array<Record<string, unknown>> = [];
    // A state that ends as an earlier one did names it: the drawing is written once.
    const seen = new Map<string, string>();
    for (const state of STATES as any[]) {
        const { root, told, prevented } = await play(state);
        const html = drawn(root);
        const same = seen.get(html);
        if (!same) seen.set(html, state.name);
        states.push({ ...state, ...(same ? { as: same } : { html }), told, prevented, focus: focused(root) });
        (document.activeElement as HTMLElement | null)?.blur?.();
        await cleanup();
    }

    return JSON.parse(JSON.stringify(states));
}

test('the Blade time grid, as its script runs it, is frozen in time-grid-states.json', async () => {
    const states = await record();
    if (process.env.NEURA_KIT_UPDATE_FIXTURES) writeFileSync(fixture, `${JSON.stringify(states, null, 1)}\n`);
    assert.deepEqual(states, JSON.parse(readFileSync(fixture, 'utf8')));
    assert.deepEqual(errors, []);
});
