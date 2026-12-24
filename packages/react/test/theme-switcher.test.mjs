import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { React, act, cleanup, errors, h, kit, render, teardown } from './support/dom.mjs';
import { likeABrowser, play, stubMedia, stubMotion, stubViewTransition } from '../../shared/test/live.mjs';
import { checkThemeState, endThemeState, listenThemes, startThemeState, themeCase, themeStates } from '../../shared/test/themes.mjs';
import * as behaviour from '../../shared/test/theme-behaviour.mjs';

/**
 * The theme switcher against the Blade views as Alpine runs them, with the kit's `$theme`
 * (tests/fixtures/theme-states.json, from tests/js/parity/theme-states.test.ts): each state
 * drawn from its described case on a page started as the recorder starts it, played, then
 * checked (shared/test/themes.mjs); then what the states cannot show
 * (shared/test/theme-behaviour.mjs).
 */

const media = stubMedia(window);
const motion = stubMotion(window);
const vt = stubViewTransition(window);
likeABrowser(window);
const heard = listenThemes(window);
const icon = () => h('svg', null, h('path'));
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

afterEach(async () => {
    document.activeElement?.blur?.();
    await cleanup();
    motion.manual(false);
    vt.enable(false);
    media.reset();
});
after(teardown);

for (const state of themeStates()) {
    test(`theme switcher: ${state.name}`, async () => {
        let host = null;
        const film = startThemeState(window, state, { media, vt, motion }, () => host.firstElementChild);
        heard.length = 0;
        ({ host } = await render(h(kit.ThemeSwitcher, themeCase(state.case, icon))));
        await pause(20);
        await play(host.firstElementChild, state.steps, { wrap: (fn) => act(fn), wait: pause });
        await pause(10);
        checkThemeState(state, host.firstElementChild, endThemeState(window, { vt, motion }, heard, film));
    });
}

const drive = {
    async mount(...many) {
        const draw = (list) => h(React.Fragment, null, ...list.map((props, index) => h(kit.ThemeSwitcher, { ...props, key: index })));
        const { host, root, rerender } = await render(draw(many));
        await pause(20);
        return {
            host,
            current: (index = 0) => host.children[index],
            update: async (...next) => {
                await rerender(draw(next));
                await pause(10);
            },
            unmount: () => act(async () => root.unmount()),
        };
    },
    play: (el, steps) => play(el, steps, { wrap: (fn) => act(fn), wait: pause }),
    act: (fn) => act(async () => fn()),
    pause,
    media,
    motion,
    vt,
    heard,
    store: () => kit.themeStore(),
    icon: (name) => h('svg', { 'data-icon': name }, h('path', { d: 'M0 0h1' })),
    className: (text) => ({ className: text }),
};
const behave = (name, check) => test(name, () => check(drive));

behave('theme switcher: the default icons are the Heroicons Blade draws, in each variant', behaviour.checkThemeIcons);
behave('theme switcher: two switchers on a page agree', behaviour.checkThemeTwoAgree);
behave("theme switcher: the app's store", behaviour.checkThemeStore);
behave('theme switcher: its props reach its root', behaviour.checkThemeRootProps);
behave("theme switcher: Livewire's navigation draws the stored theme again", behaviour.checkThemeNavigated);
behave('theme switcher: the cord stops when taken away', behaviour.checkThemeCordUnmount);
behave('theme switcher: new settings start the cord again', behaviour.checkThemeCordSettings);

test('no errors or React warnings', () => assert.deepEqual(errors, []));
