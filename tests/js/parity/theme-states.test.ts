import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { THEMES, cordFrame, freeze, likeABrowser, play, stubMedia, stubMotion, stubViewTransition, themePage, themeReset } from '../../../packages/shared/test/live.mjs';

/**
 * The theme switcher (<neura::theme-switcher>) as Alpine runs it, with the kit's `$theme`
 * (packages/laravel/resources/js/features/system/theme.ts) and its cord (pullcord.ts): each state of THEMES
 * drawn from its Blade case in tests/fixtures/markup.json on a page that starts as the state
 * says (what storage holds, the system's mode, motion reduced or not, view transitions or
 * none), played, then recorded with the page's theme (<html>, storage), the `theme-changed`
 * events, each view transition (its style and how it animates the page) and the cord's film
 * (its rope and knob in each frame, the frames run by hand). Frozen in
 * tests/fixtures/theme-states.json (rewritten with NEURA_KIT_UPDATE_FIXTURES=1);
 * packages/{react,vue}/test/theme-switcher.test.mjs replay each state and compare.
 */

const FIXTURE = new URL('../../fixtures/theme-states.json', import.meta.url);
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;
const en = JSON.parse(readFileSync(new URL('../../../packages/laravel/resources/lang/en.json', import.meta.url), 'utf8'));

const media = stubMedia(window);
likeABrowser(window);
const motion = stubMotion(window);
const vt = stubViewTransition(window);
// window.t, with the kit's English strings handed over as the plain HTML bundle does.
(window as any).NeuraKitPreloadedTranslations = { messages: en, locale: 'en' };
await import('../../../packages/laravel/resources/js/features/overlays/dropdown.ts');
await import('../../../packages/laravel/resources/js/features/system/translations.ts');
await import('../../../packages/laravel/resources/js/features/system/theme.ts');
await import('../../../packages/laravel/resources/js/features/system/pullcord.ts');
const { installMenuMorph } = await import('../../../packages/laravel/resources/js/features/overlays/menu-morph.ts');
installMenuMorph();
const anchorModule: any = await import('@alpinejs/anchor');
Alpine.plugin(typeof anchorModule.default === 'function' ? anchorModule.default : anchorModule.default.default);
start();
after(teardown);

// What the page heard.
const events: string[] = [];
window.addEventListener('theme-changed', (event) => events.push(`theme-changed: ${JSON.stringify((event as CustomEvent).detail)}`));

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function themeStates() {
    const states: Array<Record<string, unknown>> = [];
    for (const state of THEMES) {
        media.reset({ reduced: !!state.reduced, dark: state.system === 'dark' });
        themeReset(window, state.stored);
        vt.enable(!!state.vt);
        motion.reset();
        const film: string[] = [];
        let root: HTMLElement | null = null;
        motion.manual(!!state.manual, state.manual ? () => film.push(cordFrame(root!)) : null);
        events.length = 0;
        // A page load: `$theme` reads the page and draws it, as Alpine starting does.
        (window as any).Theme.init();
        root = await mount(blade(state.case));
        await wait(20);
        await settle();
        await play(root, state.steps, {
            wait: async (ms: number) => {
                await wait(ms);
                await settle();
            },
        }).catch((error) => {
            throw new Error(`${state.name}: ${error.message}`);
        });
        await settle();
        const html = document.documentElement;
        states.push({
            ...state,
            html: freeze(root).outerHTML,
            events: [...events],
            page: themePage(window),
            transitions: [...vt.log],
            animations: motion.calls.filter((a: any) => a.target === html).map((a: any) => ({ keyframes: a.keyframes, options: a.options })),
            film,
        });
        motion.manual(false);
        vt.enable(false);
        (document.activeElement as HTMLElement | null)?.blur?.();
        await cleanup();
        await wait(10);
    }

    return states;
}

test('the Blade theme switcher, as Alpine runs it, is frozen in theme-states.json', async () => {
    const states = await themeStates();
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
