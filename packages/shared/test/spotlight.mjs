import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bladeRoot, compare } from './markup.mjs';
import { freeze } from './live.mjs';

/**
 * The spotlight's states: tests/fixtures/spotlight-states.json, from
 * tests/js/parity/spotlight-states.test.ts (the Blade view under Alpine and the kit's own script,
 * answered with what the Livewire component answered in PHP, tests/fixtures/spotlight-transcripts.json),
 * played and checked here by packages/{react,vue}/test/spotlight.test.mjs. No imports of the
 * packages: the root tests run before they are built.
 */

const read = (name) => JSON.parse(readFileSync(new URL(`../../../tests/fixtures/${name}.json`, import.meta.url), 'utf8'));
export const spotlightStates = () => read('spotlight-states');
export const spotlightTranscripts = () => read('spotlight-transcripts');

const shortcut = (key) => ({ key, ctrl: true, on: 'focused' });
const K = shortcut('k');
const P = shortcut('p');
const I = shortcut('i');
const press = (key, more = {}) => ({ key, on: 'input', ...more });
const DOWN = press('ArrowDown');
const UP = press('ArrowUp');
const ENTER = press('Enter');
const TAB = press('Tab');
const ESCAPE = { key: 'Escape', on: 'focused' };
const type = (text) => [{ type: text, on: 'input' }, { wait: 260 }];
// Opened, or answered: past its frames, the trap's 15 ms and the spinner's 150 and 75.
const DONE = { wait: 260 };
const RUN = { tick: true };
const option = (n) => `[role="option"]:nth-of-type(${n})`;

/** [name, the transcript's sequence, steps, extra]. `manual`: frames by hand (stubMotion). */
export const SPOTLIGHTS = [
    ['at rest', 'opened', []],
    ['opened', 'opened', [K, DONE]],
    ['opened, a frame in', 'opened', [K, { tick: 1 }], { manual: true }],
    ['opened, two frames in', 'opened', [K, { tick: 2 }], { manual: true }],
    ['opened, three frames in', 'opened', [K, { tick: 3 }], { manual: true }],
    ['opened, its frames run', 'opened', [K, RUN, DONE], { manual: true }],
    ['closed by Escape', 'closed', [K, DONE, ESCAPE, DONE]],
    ['closed, a frame out', 'closed', [K, RUN, DONE, ESCAPE, { tick: 1 }], { manual: true }],
    ['closed, two frames out', 'closed', [K, RUN, DONE, ESCAPE, { tick: 2 }], { manual: true }],
    ['closed by its shortcut', 'opened', [K, DONE, K, DONE]],
    ['closed by a press outside', 'closed', [K, DONE, { click: '.fixed[aria-hidden="true"]' }, DONE]],
    ['closed by its button', 'closed', [K, DONE, { click: 'button[title="Close"]' }, DONE]],
    ['closed by its cross', 'closed', [K, DONE, { click: 'button[aria-label="Close"]:not([title])' }, DONE]],
    ['a press inside', 'opened', [K, DONE, { click: 'input' }, DONE]],
    ['nothing found', 'nothing found', [K, DONE, ...type('zz')]],
    ['emptied', 'emptied', [K, DONE, ...type('re'), ...type('')]],
    ['found', 'found', [K, DONE, ...type('re')]],
    ['found, the next', 'found', [K, DONE, ...type('re'), DOWN, DONE]],
    ['found, past the last', 'found', [K, DONE, ...type('re'), DOWN, DONE, DOWN, DONE]],
    ['found, before the first', 'found', [K, DONE, ...type('re'), DOWN, DONE, UP, DONE, UP, DONE]],
    ['found, one under the pointer', 'found', [K, DONE, ...type('re'), { mouseenter: option(2) }, DONE]],
    ['every kind of result', 'every result', [K, DONE, ...type('i')]],
    ['closed while found, opened again', 'closed while found', [K, DONE, ...type('re'), ESCAPE, DONE, K, DONE]],
    ['the commands', 'commands', [P, DONE]],
    ['the commands, two frames in', 'commands', [P, { tick: 2 }], { manual: true }],
    ['the commands, the second', 'commands', [P, DONE, DOWN, DONE]],
    ['the commands, past the last', 'commands', [P, DONE, DOWN, DONE, DOWN, DONE, DOWN, DONE]],
    ['the next mode', 'modes', [K, DONE, TAB, DONE]],
    ['the next mode, a frame in', 'modes', [K, RUN, DONE, TAB, { tick: 1 }], { manual: true }],
    ['the next mode, two frames in', 'modes', [K, RUN, DONE, TAB, { tick: 2 }], { manual: true }],
    ['the mode after', 'modes', [K, DONE, TAB, DONE, TAB, DONE]],
    ['the mode after, two frames in', 'modes', [K, RUN, DONE, TAB, RUN, DONE, TAB, { tick: 2 }], { manual: true }],
    ['every mode, back to the first', 'modes', [K, DONE, TAB, DONE, TAB, DONE, TAB, DONE]],
    ['a mode chosen by its tab', 'a mode chosen', [K, DONE, ...type('re'), { click: '[role="tab"]:nth-of-type(2)' }, DONE]],
    ['a mode chosen by its icon', 'a mode chosen', [K, DONE, ...type('re'), { click: '[role="tab"]:nth-of-type(2)' }, DONE, { click: 'button.p-2:nth-of-type(3)' }, DONE]],
    ['another mode by its shortcut', 'another shortcut', [K, DONE, P, DONE]],
    ['closed by the shortcut of the mode it went to', 'another shortcut', [K, DONE, P, DONE, I, DONE, I, DONE]],
    ['the AI', 'asked', [I, DONE]],
    ['the AI, a question typed', 'asked', [I, DONE, ...type('hello')]],
    ['the AI, thinking', 'asked', [I, DONE, ...type('hello'), { think: true }, DONE]],
    ['the AI, answering', 'asked', [I, DONE, ...type('hello'), { think: true }, { say: 'You asked **hel' }, { say: 'lo** & <b>more</b>' }, DONE]],
    ['the AI, answered', 'asked', [I, DONE, ...type('hello'), ENTER, DONE]],
    ['the AI, another question typed', 'asked', [I, DONE, ...type('hello'), ENTER, DONE, ...type('again')]],
    ['the AI, answered again', 'asked', [I, DONE, ...type('hello'), ENTER, DONE, ...type('again'), ENTER, DONE]],
    ['the AI, closed', 'asked', [I, DONE, ...type('hello'), ENTER, DONE, ...type('again'), ENTER, DONE, ESCAPE, DONE]],
    ['a page, by Enter', 'a page', [K, DONE, ...type('reports'), ENTER, DONE]],
    ['a page, pressed', 'a page', [K, DONE, ...type('reports'), { click: option(1) }, DONE]],
    ['a site', 'a site', [K, DONE, ...type('site'), ENTER, DONE]],
    ['an event', 'an event', [K, DONE, ...type('refresh'), ENTER, DONE]],
    ['a modal', 'a modal', [K, DONE, ...type('invite'), ENTER, DONE]],
    ['nothing to do', 'nothing to do', [K, DONE, ...type('nothing'), ENTER, DONE]],
    ['a disabled one, by Enter', 'a disabled one', [K, DONE, ...type('archive'), ENTER, DONE]],
    ['a command that opens a page', 'a command that opens a page', [P, DONE, { click: option(2) }, DONE]],
    ['a command that sends an event', 'a command that sends an event', [P, DONE, ENTER, DONE]],
    ['a command that copies', 'a command that copies', [P, DONE, { click: option(3) }, DONE]],
    ['opened with options', 'opened with options', [{ api: ['open', { mode: 'search', query: 'arch', placeholder: 'Find it' }] }, DONE]],
    ['opened on a mode there is not', 'opened on nothing known', [{ api: ['open', { mode: 'nowhere' }] }, DONE]],
    ['opened, then toggled', 'opened on nothing known', [{ api: ['open', { mode: 'nowhere' }] }, DONE, { api: ['toggle', {}] }, DONE]],
    ['nothing registered', 'nothing registered', [K, DONE]],
].map(([name, sequence, steps, extra = {}]) => ({ name: `spotlight: ${name}`, sequence, steps, ...extra }));

/** The page a spotlight is over, the focus on its button. */
export function spotlightPage(document) {
    const main = document.createElement('main');
    main.innerHTML = '<button type="button" id="opener">Open</button>';
    document.body.prepend(main);
    main.firstElementChild.focus();

    return main;
}

/** What the page shows besides: its scroll, what is hidden of it, where the focus is. */
export function pageUnder(root) {
    const { document } = root.ownerDocument.defaultView;
    const active = document.activeElement;

    return {
        scroll: document.documentElement.style.overflow,
        hidden: document.querySelector('main').getAttribute('aria-hidden') === 'true',
        focus: !active || active === document.body ? null : active.tagName === 'INPUT' ? 'the field' : active.textContent.trim(),
    };
}

/** Plays a state: `api`, `think` and `say` are each side's own, `play` does the rest (live.mjs). */
export async function playSpotlight(root, state, { play, ...own }) {
    for (const step of state.steps) {
        const [name] = Object.keys(step);
        if (own[name]) await own[name](step[name]);
        else await play(root(), step);
    }
}

/** What a sequence did besides the spotlight, from PHP's answers: the events sent, the pages and windows opened, the text copied. */
export function outcomeOf(answers) {
    const outcome = { actions: [], followed: [], opened: [], copied: [] };
    const said = (script, start) => (script.includes(start) ? JSON.parse(/\((".*?")/.exec(script)[1]) : null);
    for (const { events = [], scripts = [], redirect } of answers) {
        if (redirect) outcome.followed.push(redirect);
        for (const script of scripts) {
            const url = said(script, 'window.open(');
            const text = said(script, 'clipboard.writeText(');
            if (url) outcome.opened.push(url);
            if (text) outcome.copied.push(text);
            assert.ok(url || text, script);
        }
        for (const { name, params } of events) {
            if (name === 'modal:open') outcome.actions.push({ type: 'modal', value: params.name, params: params.params });
            else if (name === 'spotlight:copied') outcome.actions.push({ type: 'copy', value: params.text, params: [] });
            else if (!/^spotlight-(opened|closed)$/.test(name)) outcome.actions.push({ type: 'dispatch', value: name, params });
        }
    }

    return outcome;
}

/** Alpine's own attributes and templates, which say nothing of what is drawn, out of the frozen HTML (x-show stays: compare() reads it). */
export function drawnOnly(copy) {
    for (const el of [copy, ...copy.querySelectorAll('*')]) {
        if (el.tagName === 'TEMPLATE') el.remove();
        else for (const { name } of [...el.attributes]) if (/^(@|:|wire:|x-(?!show$))/.test(name)) el.removeAttribute(name);
    }

    return copy;
}

/** What the app gives the components for what the stubs of tests/Support/Spotlight register. */
export function spotlightApp(transcripts) {
    const found = new Map();
    for (const answers of Object.values(transcripts)) {
        if (typeof answers === 'string') continue;
        for (const { step, state } of answers) {
            if (step?.[1] === 'query' && state.mode === 'search') found.set(step[2], state.results);
            if (step?.[1] === 'open' && step[2].query) found.set(step[2].query, state.results);
        }
    }

    // What each does, in the order the transcript lists them.
    const runs = { 'toggle-theme': () => ({ action: 'dispatch:theme:toggle' }), settings: () => ({ url: '/settings' }), 'copy-link': () => ({ actionType: 'copy', actionValue: 'https://example.com' }) };

    return {
        commands: transcripts.commands[1].state.results.map(({ id, title, description, icon, shortcut, group, priority }) => ({ id, name: title, description, icon, shortcut, group, priority, run: runs[id] })).reverse(),
        search: async (query) => found.get(query) ?? [],
        async *ask(query) {
            yield `You asked **${query}**.\n\n`;
            yield '- one\n- two';
        },
    };
}

/**
 * Where the components draw something else than Blade on purpose. `open({ placeholder })` never
 * reaches Blade's field; the modes' buttons on a phone have no name in Blade, and their icons no
 * width (each pinned in tests/js/parity/spotlight-states.test.ts).
 */
const PLACEHOLDER = { 'spotlight: opened with options': 'Find it' };
const PHONE = [0, 1, 2].map((i) => `root > div.fixed[1] > div.w-full[0] > div.flex[2] > div.flex[1] > button.p-2[${i}]`);
const NAMED = Object.fromEntries(PHONE.map((path) => [path, ['aria-label']]));
const SEEN = Object.fromEntries(PHONE.map((path) => [`${path} > span.size-4[0]`, { class: 'block size-4 text-fg-muted' }]));
const FIELD = 'root > div.fixed[1] > div.w-full[0] > div.flex[0] > input.flex-1[1]';

/** The component before anything has happened, on a server too, against the view PHP rendered. */
export function checkSpotlightAtRest(root) {
    compare(bladeRoot(spotlightStates()[0].html), freeze(root), { live: true, ownAt: NAMED, expect: SEEN });
}

/** The state against what the component drew, the page it left and what it asked of the app. */
export function checkSpotlightState(state, root, page, outcome) {
    // Nothing registered: Blade draws the three modes' tabs in a panel that never opens.
    if (state.sequence === 'nothing registered') {
        for (const el of [bladeRoot(state.html), root]) assert.deepEqual([...el.children].map((child) => child.style.display), ['none', 'none'], 'shut');
    } else {
        const expect = { ...SEEN, ...(PLACEHOLDER[state.name] ? { [FIELD]: { placeholder: PLACEHOLDER[state.name] } } : {}) };
        compare(bladeRoot(state.html), freeze(root), { live: true, ownAt: NAMED, expect });
    }
    assert.deepEqual(page, state.page, 'the page under it');
    assert.deepEqual(outcome, state.outcome, 'what it asked of the app');
}

/* ------------------------------------------------------------------------------------------ */

const FIELDS = ['isOpen', 'mode', 'query', 'results', 'selectedIndex', 'isLoading', 'aiResponse'];

/**
 * Livewire on the page, for the spotlight: what the view calls, and what it changes of what it
 * shares (@entangle(…).live), is answered with the next answer PHP recorded, and must be the call
 * PHP was given. An answer brings the page what the server changed, as Livewire's entangle does.
 * `latency`: how long an answer takes, in ms (none: at once).
 */
export function serveSpotlight(window, transcripts, sequence, { latency = 0 } = {}) {
    const answers = transcripts[sequence];
    const first = answers[0].state;
    let data = null;
    let known = { ...first };
    let at = 0;
    const events = new Map();
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

    const answer = ([...made]) => {
        const next = answers[at + 1];
        // An empty object is an empty array to PHP.
        const given = JSON.parse(JSON.stringify(made), (_, value) => (value && typeof value === 'object' && !Object.keys(value).length ? [] : value));
        assert.deepEqual(given, next?.step, 'the call PHP answered');
        const before = answers[at].state;
        at += 1;
        const come = () => {
            const changed = FIELDS.filter((name) => !same(before[name], next.state[name]) && !same(data[name], next.state[name]));
            for (const name of changed) known[name] = next.state[name];
            for (const name of changed) data[name] = structuredClone(next.state[name]);
            for (const { name, params } of next.events ?? []) for (const callback of events.get(name) ?? []) callback(params);
        };
        if (latency) window.setTimeout(come, latency);
        else queueMicrotask(() => queueMicrotask(come));
    };
    const call = (method, ...args) => answer(['call', method, ...args]);
    window.NEURA_KIT_SPOTLIGHT = {
        wire: new Proxy({}, { get: (_, name) => (name === 'call' ? call : typeof name === 'string' && name !== 'then' ? (...args) => call(name, ...args) : undefined) }),
        // As Livewire's own: gives what stops it.
        on: (name, callback) => {
            events.set(name, [...(events.get(name) ?? []), callback]);
            return () => events.set(name, events.get(name).filter((other) => other !== callback));
        },
    };
    const html = transcripts[sequence === 'nothing registered' ? 'html, nothing' : 'html, everything'].replace(
        /window\.Livewire\.find\('spotlight'\)\.entangle\('(\w+)'\)\.live/g,
        (_, name) => JSON.stringify(first[name]).replaceAll('"', "'"),
    );

    return {
        html,
        /** The view's data, once Alpine has started it: what the page changes of it goes to the server. */
        share(given, watch) {
            data = given;
            for (const name of ['query', 'selectedIndex']) {
                watch(() => data[name], (value) => {
                    if (same(value, known[name])) return;
                    known[name] = value;
                    answer(['set', name, value]);
                });
            }
        },
        answered: () => answers.slice(0, at + 1),
    };
}
