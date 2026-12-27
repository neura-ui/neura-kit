import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bladeRoot, byName, compare } from './markup.mjs';
import { cordFrame, freeze, themePage, themeReset } from './live.mjs';

/**
 * The theme switcher's states, for the packages' tests: tests/fixtures/theme-states.json, from
 * tests/js/parity/theme-states.test.ts, each drawn from its described case, played and checked
 * here, with the page's theme, its events, its transitions and the cord's film.
 */

export const themeStates = () => JSON.parse(readFileSync(new URL('../../../tests/fixtures/theme-states.json', import.meta.url), 'utf8'));

/** A described case's props, its Heroicon names drawn as stand-ins (`icon(name)`). */
export function themeCase(name, icon) {
    const props = { ...byName[name].props };
    for (const key of ['darkIcon', 'lightIcon', 'systemIcon']) if (typeof props[key] === 'string') props[key] = icon(props[key]);

    return props;
}

/** The page's ears: its `theme-changed` events, as the recorder hears them. */
export function listenThemes(window) {
    const events = [];
    window.addEventListener('theme-changed', (event) => events.push(`theme-changed: ${JSON.stringify(event.detail)}`));
    return events;
}

/**
 * The page as a state starts it, as the recorder does: storage, the system's mode, motion,
 * view transitions, the cord's frames by hand (each one filmed); and the page's theme store
 * forgotten, so the switcher reads the page again as a page load does. `root()` is what the
 * film is taken from.
 */
export function startThemeState(window, state, { media, vt, motion }, root) {
    media.reset({ reduced: !!state.reduced, dark: state.system === 'dark' });
    themeReset(window, state.stored);
    vt.enable(!!state.vt);
    motion.reset();
    delete window.__nkTheme;
    const film = [];
    motion.manual(!!state.manual, state.manual ? () => film.push(cordFrame(root())) : null);

    return film;
}

/** What a state records once played, and the page set back to frames by the clock. */
export function endThemeState(window, { vt, motion }, events, film) {
    const html = window.document.documentElement;
    const record = {
        events: [...events],
        page: themePage(window),
        transitions: [...vt.log],
        animations: motion.calls.filter((a) => a.target === html).map((a) => ({ keyframes: a.keyframes, options: a.options })),
        film,
    };
    motion.manual(false);
    vt.enable(false);

    return record;
}

/** The cord's svg is the view's own: compared path for path, its two ids as one. */
export const CORD_OPTIONS = { svg: 'exact', ids: /(?<=nk-pc-knob-(?:sh-)?)pc[A-Za-z0-9_-]+/g };

/** The state against what the component drew (`mine`) and what the page did (`record`). */
export function checkThemeState(state, mine, record) {
    compare(bladeRoot(state.html), freeze(mine), { live: true, ...(state.case.includes('pullcord') ? CORD_OPTIONS : {}) });
    assert.deepEqual(record.events, state.events, 'the events sent');
    assert.deepEqual(record.page, state.page, "the page's theme");
    assert.deepEqual(record.transitions, state.transitions, 'the view transitions');
    assert.deepEqual(record.animations, state.animations, 'how they animate the page');
    assert.deepEqual(record.film, state.film, "the cord's frames");
}

/**
 * A page whose theme is not read yet, as Blade's markup is before Alpine runs (and the server
 * renders): the switchers' static walk (markup tests) draws against it.
 */
export function unreadTheme(window) {
    const none = Object.freeze({ stored: null, current: null });
    const nothing = () => {};
    window.__nkTheme = {
        state: () => none,
        subscribe: () => nothing,
        install: nothing,
        set: nothing,
        light: nothing,
        dark: nothing,
        system: nothing,
        toggle: nothing,
        setLight: nothing,
        setDark: nothing,
        setSystem: nothing,
        configure: nothing,
        animation: () => ({}),
        isLight: false,
        isDark: false,
        isSystem: false,
        resolvedLight: false,
        resolvedDark: false,
        isResolvedToLight: false,
        isResolvedToDark: false,
    };
}
