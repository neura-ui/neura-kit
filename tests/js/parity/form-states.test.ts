import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { FORMS, freeze, likeABrowser, play, stubMedia } from '../../../packages/shared/test/live.mjs';

/**
 * The form widgets (<neura::number-field>, <neura::time-dial>) as Alpine runs them, as ai-states.test.ts does the
 * AI widgets: each state of FORMS drawn from its Blade case in tests/fixtures/markup.json, then
 * played. Frozen in tests/fixtures/form-states.json (rewritten with NEURA_KIT_UPDATE_FIXTURES=1);
 * packages/{react,vue}/test/form-widgets.test.mjs replay each state and compare.
 */

const FIXTURE = new URL('../../fixtures/form-states.json', import.meta.url);
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;

const media = stubMedia(window);
likeABrowser(window);
await import('../../../packages/laravel/resources/js/features/forms/number-field.ts');
await import('../../../packages/laravel/resources/js/features/forms/time-dial.ts');
start();
after(teardown);

// What the page heard: the time dial's events.
const events: string[] = [];
for (const name of ['time-dial-change', 'time-dial-home']) document.addEventListener(name, (event) => events.push(`${name}: ${JSON.stringify((event as CustomEvent).detail)}`));

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
async function formStates() {
    const states: Array<Record<string, unknown>> = [];
    for (const state of FORMS) {
        media.reset({ reduced: !!state.reduced });
        events.length = 0;
        const root = await mount(blade(state.case));
        await wait(20);
        await settle();
        await play(root, state.steps, {
            wait: async (ms: number) => {
                await wait(ms);
                await settle();
            },
        });
        await settle();
        const focused = document.activeElement && document.activeElement !== document.body ? (document.activeElement as HTMLElement).className : null;
        // What the field's input holds: its text is the script's, not its attribute.
        const typed = (root.querySelector('.nk-num-input') as HTMLInputElement | null)?.value ?? null;
        // The home city's pin stays hidden under the cursor, however the value moved.
        const rows = [...root.querySelectorAll('.nk-dial-row')];
        const home = rows.findIndex((row) => row.getAttribute('aria-pressed') === 'true');
        const pin = root.querySelectorAll<HTMLElement>('.nk-dial-pin')[home];
        if (pin) assert.equal(pin.style.display, 'none', `${state.name}: the home city's pin is hidden`);
        states.push({ ...state, html: freeze(root).outerHTML, events: [...events], focused, typed });
        (document.activeElement as HTMLElement | null)?.blur?.();
        await cleanup();
        await wait(10);
    }

    return states;
}

test('the Blade form widgets, as Alpine runs them, are frozen in form-states.json', async () => {
    const states = await formStates();
    assert.deepEqual(errors, []);

    const json = `${JSON.stringify(states, null, 4)}\n`;
    if (process.env.NEURA_KIT_UPDATE_FIXTURES) {
        writeFileSync(FIXTURE, json);
        return;
    }

    const known = JSON.parse(readFileSync(FIXTURE, 'utf8'));
    assert.deepEqual(states.map((s) => s.name), known.map((s: any) => s.name), 'The states changed: rewrite the fixture.');
    states.forEach((state, i) => assert.deepEqual(state, known[i], `${state.name}: the Blade views or their Alpine code changed; rewrite the fixture (NEURA_KIT_UPDATE_FIXTURES=1) and bring React and Vue in line.`));
});
