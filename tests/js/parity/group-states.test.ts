import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { GROUPS, describeMotion, freeze, lastingMotion, likeABrowser, play, stubMedia, stubMotion, stubWire } from '../../../packages/shared/test/live.mjs';

/**
 * The button groups (<neura::button-group>, <neura::expanding-button-group>) as Alpine runs
 * them, as action-states.test.ts does the action buttons: each state of GROUPS drawn from its
 * Blade case in tests/fixtures/markup.json, with $wire answering as the state says (or no
 * $wire), motion reduced or not, then played. Frozen in tests/fixtures/group-states.json
 * (rewritten with NEURA_KIT_UPDATE_FIXTURES=1); packages/{react,vue}/test/groups.test.mjs
 * replay each state and compare.
 */

const FIXTURE = new URL('../../fixtures/group-states.json', import.meta.url);
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;

const media = stubMedia(window);
likeABrowser(window);
const motion = stubMotion(window);
const wire = stubWire(window);
await import('../../../packages/laravel/resources/js/features/actions/expanding-button-group.ts');
// The kit's popup motion, as its runtime starts it on a page (kit.ts): the menu grows out of its trigger.
const { installMenuMorph } = await import('../../../packages/laravel/resources/js/features/overlays/menu-morph.ts');
installMenuMorph();
// The button group's script remembers each counter's value by its segment's key, page-wide
// (for Livewire's next drawing of it): each state is a page of its own, with the script anew.
let page = 0;
const freshGroupScript = () => import(`../../../packages/laravel/resources/js/features/actions/button-group.ts?page=${++page}`);
await freshGroupScript();
const anchorModule: any = await import('@alpinejs/anchor');
Alpine.plugin(typeof anchorModule.default === 'function' ? anchorModule.default : anchorModule.default.default);
// $wire is Livewire's: a state without one is a page without Livewire.
let withWire = false;
Alpine.magic('wire', () => (withWire ? wire.magic : undefined));
start();
after(teardown);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
// Alpine rejects an x-show transition cut short ({ isFromCancelledTransition: true }) and
// nothing catches it: a page logs it as an error. Which states do is checked (CUT). None, now
// that $wire answers after a frame: a method failing before the icons' transitions end (an
// instant answer) did it.
// node:test counts any rejection nobody catches as a failure: its handler goes, any other
// rejection is still one (`stray`).
let current = '';
const cut: string[] = [];
const stray: unknown[] = [];
process.removeAllListeners('unhandledRejection');
process.on('unhandledRejection', (reason: any) => {
    if (reason?.isFromCancelledTransition) cut.push(current);
    else stray.push(reason);
});
/** A press answered at once: the spinner's x-show turns back before its enter transition is over. */
const CUT: string[] = [];
const events: string[] = [];
document.addEventListener('action-error', (event) => events.push(`action-error: ${JSON.stringify((event as CustomEvent).detail)}`));

async function groupStates() {
    const states: Array<Record<string, unknown>> = [];
    for (const state of GROUPS) {
        current = state.name;
        media.reset({ reduced: !!state.reduced });
        motion.reset();
        wire.reset(state.wire ?? {});
        withWire = state.wire !== undefined;
        events.length = 0;
        await freshGroupScript();
        const root = await mount(blade(state.case));
        // The page laid out and its boxes measured, every report in, before anyone presses: Floating
        // UI observes the menu again a frame after the trigger's first report, and its report
        // places the menu; a press before it would move the trigger under that placing.
        await wait(40);
        await settle();
        for (let i = 0; i < 10 && motion.moving(); i++) {
            await wait(16);
            await settle();
        }
        await play(root, state.steps, { wait: async (ms: number) => {
            await wait(ms);
            await settle();
        } });
        await settle();
        // What x-teleport put in the body, shown or not, without the mark Alpine leaves on it.
        const body = [...document.body.querySelectorAll(':scope > .nk-group-menu')]
            .map((el) => {
                const copy = freeze(el);
                copy.removeAttribute('data-teleport-target');
                return copy.outerHTML;
            });
        const focused = document.activeElement && document.activeElement !== document.body ? `${describeMotion(document.activeElement)} "${(document.activeElement.textContent ?? '').replace(/\s+/g, ' ').trim()}"` : null;
        states.push({ ...state, html: freeze(root).outerHTML, ...(body.length ? { body } : {}), motion: lastingMotion(motion.record()), calls: [...wire.calls], events: [...events], focused });
        (document.activeElement as HTMLElement | null)?.blur?.();
        await cleanup();
        await wait(20);
        for (const menu of document.body.querySelectorAll(':scope > .nk-group-menu')) menu.remove();
    }
    withWire = false;

    return states;
}

test('the Blade button groups, as Alpine runs them, are frozen in group-states.json', async () => {
    const states = await groupStates();
    assert.deepEqual(errors, []);
    assert.deepEqual(stray, []);
    assert.deepEqual([...new Set(cut)], CUT, 'the states where Alpine cuts a transition short and the page logs it');

    const json = `${JSON.stringify(states, null, 4)}\n`;
    if (process.env.NEURA_KIT_UPDATE_FIXTURES) {
        writeFileSync(FIXTURE, json);
        return;
    }

    const known = JSON.parse(readFileSync(FIXTURE, 'utf8'));
    assert.deepEqual(states.map((s) => s.name), known.map((s: any) => s.name), 'The states changed: rewrite the fixture.');
    states.forEach((state, i) => assert.deepEqual(state, known[i], `${state.name}: the Blade views or their Alpine code changed; rewrite the fixture (NEURA_KIT_UPDATE_FIXTURES=1) and bring React and Vue in line.`));
});
