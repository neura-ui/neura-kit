import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { LAYOUTS, freeze, likeABrowser, play, stubLayout, stubMedia } from '../../../packages/shared/test/live.mjs';

/**
 * The app shell (<neura::layout>, <neura::sidebar>) as Alpine runs it: each state of
 * LAYOUTS drawn from its Blade case in tests/fixtures/markup.json, on a screen of its width,
 * with the runtime script run as the page is read and Alpine's $persist keeping the folded
 * sidebar, then played. Frozen in tests/fixtures/layout-states.json (rewritten with
 * NEURA_KIT_UPDATE_FIXTURES=1) with the state Alpine holds and what it left in storage;
 * packages/{react,vue}/test/layout.test.mjs replay each state and compare.
 */

const FIXTURE = new URL('../../fixtures/layout-states.json', import.meta.url);
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;

const media = stubMedia(window);
stubLayout(window);
likeABrowser(window);
(Element.prototype as any).animate = function () {
    return { cancel() {}, finished: Promise.resolve() };
};
(Element.prototype as any).getAnimations = () => [];
// The navigation list's tooltips, as on a page.
await import('../../../packages/laravel/resources/js/features/system/tooltip.ts');
const persistModule: any = await import('@alpinejs/persist');
Alpine.plugin(typeof persistModule.default === 'function' ? persistModule.default : persistModule.default.default);
const anchorModule: any = await import('@alpinejs/anchor');
Alpine.plugin(typeof anchorModule.default === 'function' ? anchorModule.default : anchorModule.default.default);
start();
after(teardown);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const KEY = '_x_collapsedSidebar';

async function layoutStates() {
    const states: Array<Record<string, unknown>> = [];
    for (const state of LAYOUTS) {
        localStorage.clear();
        if (state.storage !== undefined) localStorage.setItem(KEY, state.storage);
        media.reset({ width: state.width, coarse: !!state.coarse });
        const root = await mount(blade(state.case), { scripts: true });
        await play(root, state.steps, { wait: async (ms: number) => {
            await wait(ms);
            await settle();
        } });
        await settle();
        const data = Alpine.$data(root) as any;
        const held = 'collapsedSidebar' in data ? { collapsedSidebar: data.collapsedSidebar, sidebarOpen: data.sidebarOpen, isMobile: data.isMobile, isTablet: data.isTablet } : null;
        const body = [...document.body.querySelectorAll(':scope > .nk-tooltip[role=tooltip]')].map((el) => freeze(el).outerHTML);
        states.push({ ...state, held, stored: localStorage.getItem(KEY), html: freeze(root).outerHTML, ...(body.length ? { body } : {}) });
        await cleanup();
        await wait(350);
        for (const tip of document.body.querySelectorAll(':scope > .nk-tooltip[role=tooltip]')) tip.remove();
    }
    localStorage.clear();

    return states;
}

test('the Blade app shell, as Alpine runs it on a phone, a tablet and a desktop, is frozen in layout-states.json', async () => {
    const states = await layoutStates();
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
