import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bladeRoot, compare } from './markup.mjs';
import { freeze } from './live.mjs';

/**
 * The modal and sideover managers' states: tests/fixtures/manager-states.json, from
 * tests/js/parity/manager-states.test.ts (the Blade views under Alpine and the kit's own
 * scripts, answered with what the Livewire components answered in PHP,
 * tests/fixtures/manager-transcripts.json), played and checked here by
 * packages/{react,vue}/test/overlay-managers.test.mjs. No imports of the packages: the root
 * tests run before they are built.
 */

const read = (name) => JSON.parse(readFileSync(new URL(`../../../tests/fixtures/${name}.json`, import.meta.url), 'utf8'));
export const managerStates = () => read('manager-states');
export const managerTranscripts = () => read('manager-transcripts');

const FIRST = { open: 'First' };
const SECOND = { open: 'Second' };
const THIRD = { open: 'Third' };
const CLOSE = { close: {} };
const FORCE = { close: { force: true } };
const X = { click: 'button[aria-label="Close"]', in: 'front' };
const NEXT = { focus: 'button[data-next]', in: 'front' };
const ESCAPE = { key: 'Escape', on: 'focused' };
// Opened: past its frames and the trap's 15 ms (nothing is animated here: no transition lasts).
const OPENED = { wait: 120 };
// Closed: past the teardown (260 ms), the panels' own (300) and the push (350).
const SETTLED = { wait: 400 };
const KEPT = { destroyOnClose: false };

/** What both managers do: [name, the transcript's sequence, steps, extra]. `manual`: frames by hand (stubMotion). */
const BOTH = [
    ['at rest', 'one', []],
    ['opened', 'one', [FIRST, OPENED]],
    ['opened, a frame in', 'one', [FIRST, { tick: 1 }], { manual: true }],
    ['opened, two frames in', 'one', [FIRST, { tick: 2 }], { manual: true }],
    ['opened, three frames in', 'one', [FIRST, { tick: 3 }], { manual: true }],
    ['opened, its frames run', 'one', [FIRST, { tick: true }, OPENED], { manual: true }],
    ['closed', 'one', [FIRST, OPENED, CLOSE, SETTLED]],
    ['closed, a frame out', 'one', [FIRST, { tick: true }, OPENED, CLOSE, { tick: 1 }], { manual: true }],
    ['closed, two frames out', 'one', [FIRST, { tick: true }, OPENED, CLOSE, { tick: 2 }], { manual: true }],
    ['closed by its button', 'one', [FIRST, OPENED, X, SETTLED]],
    ['closed by Escape', 'one, forced', [FIRST, OPENED, ESCAPE, SETTLED]],
    ['closed by a press outside', 'one', [FIRST, OPENED, { click: '.inset-0:not([data-manager])', in: 'manager' }, SETTLED]],
    ['a press inside', 'one', [FIRST, OPENED, { click: 'input[name="note"]' }, SETTLED]],
    ['opened again', 'one, again', [FIRST, OPENED, CLOSE, SETTLED, FIRST, OPENED]],
    ['another, once the first has closed', 'one, then another', [FIRST, OPENED, CLOSE, SETTLED, SECOND, OPENED]],
    ['the same, asked twice', 'the same twice', [FIRST, OPENED, FIRST, OPENED]],
    ['one over another', 'two', [FIRST, OPENED, NEXT, SECOND, OPENED]],
    ['one over another, a frame in', 'two', [FIRST, { tick: true }, OPENED, NEXT, SECOND, { tick: 1 }], { manual: true }],
    ['one over another, two frames in', 'two', [FIRST, { tick: true }, OPENED, NEXT, SECOND, { tick: 2 }], { manual: true }],
    ['back to the first', 'two', [FIRST, OPENED, NEXT, SECOND, OPENED, CLOSE, SETTLED]],
    ['back to the first, a frame in', 'two', [FIRST, { tick: true }, OPENED, NEXT, SECOND, { tick: true }, OPENED, CLOSE, { tick: 1 }], { manual: true }],
    ['back to the first, two frames in', 'two', [FIRST, { tick: true }, OPENED, NEXT, SECOND, { tick: true }, OPENED, CLOSE, { tick: 2 }], { manual: true }],
    ['back, then closed', 'two', [FIRST, OPENED, NEXT, SECOND, OPENED, CLOSE, SETTLED, CLOSE, SETTLED]],
    ['back by goBack', 'two, forced', [FIRST, OPENED, NEXT, SECOND, OPENED, { close: { force: true }, goBack: true }, SETTLED]],
    ['three deep', 'three', [FIRST, OPENED, SECOND, OPENED, THIRD, OPENED]],
    ['three deep, back one', 'three', [FIRST, OPENED, SECOND, OPENED, THIRD, OPENED, CLOSE, SETTLED]],
    ['three deep, all closed', 'three', [FIRST, OPENED, SECOND, OPENED, THIRD, OPENED, CLOSE, SETTLED, CLOSE, SETTLED, CLOSE, SETTLED]],
    ['the first asked for again over the second', 'the first again over the second', [FIRST, OPENED, SECOND, OPENED, FIRST, OPENED]],
    ['the first asked for again, closed', 'the first again over the second', [FIRST, OPENED, SECOND, OPENED, FIRST, OPENED, CLOSE, SETTLED]],
    ['kept when closed', 'two, the second kept', [FIRST, OPENED, { ...SECOND, attributes: KEPT }, OPENED, CLOSE, SETTLED]],
    ['kept, opened again', 'two, the second kept', [FIRST, OPENED, { ...SECOND, attributes: KEPT }, OPENED, CLOSE, SETTLED, SECOND, OPENED]],
    ['kept, forced out', 'two, the second kept, forced', [FIRST, OPENED, { ...SECOND, attributes: KEPT }, OPENED, FORCE, SETTLED]],
    ['one kept, closed', 'one kept', [{ ...FIRST, attributes: KEPT }, OPENED, CLOSE, SETTLED]],
    ['deaf to a press and to Escape', 'not closed by a press or Escape', [{ ...FIRST, attributes: { closeOnClickAway: false, closeOnEscape: false } }, OPENED, { click: '.inset-0:not([data-manager])', in: 'manager' }, ESCAPE, SETTLED]],
    ['an Escape that does not force', 'Escape not forceful', [FIRST, OPENED, { ...SECOND, attributes: { ...KEPT, closeOnEscapeIsForceful: false } }, OPENED, ESCAPE, SETTLED]],
];

const OF = {
    modal: [
        ['max width class', 'max width class', [{ ...FIRST, attributes: { maxWidthClass: 'max-w-[42rem]' } }, OPENED]],
        ['max width sm', 'max width sm', [{ ...FIRST, attributes: { maxWidth: 'sm' } }, OPENED]],
        ['max width sm, its class', 'max width sm, its class', [{ ...FIRST, attributes: { maxWidth: 'sm', maxWidthClass: 'max-w-sm' } }, OPENED]],
        ['max width 42rem', 'max width 42rem', [{ ...FIRST, attributes: { maxWidth: '42rem' } }, OPENED]],
    ],
    sideover: [
        ['left', 'left', [{ ...FIRST, attributes: { side: 'left' } }, OPENED]],
        ['left, a frame in', 'left', [{ ...FIRST, attributes: { side: 'left' } }, { tick: 2 }], { manual: true }],
        ['left, lg', 'left, lg', [{ ...FIRST, attributes: { side: 'left', width: 'lg' } }, OPENED]],
        ['full', 'width full', [{ ...FIRST, attributes: { width: 'full' } }, OPENED]],
        ['width 30rem', 'width 30rem', [{ ...FIRST, attributes: { width: '30rem' } }, OPENED]],
        ['width class', 'width class', [{ ...FIRST, attributes: { widthClass: 'w-[30rem] max-w-full', width: '30rem' } }, OPENED]],
        ['width class alone', 'width class alone', [{ ...FIRST, attributes: { widthClass: 'w-[30rem] max-w-full' } }, OPENED]],
        ['lg, a width class', 'lg, a width class', [{ ...FIRST, attributes: { width: 'lg', widthClass: 'w-[30rem] max-w-full' } }, OPENED]],
        // Over the page, which stays where it is; one that pushes keeps it pushed while it is open.
        ['over the page', 'over', [{ ...FIRST, attributes: { mode: 'over' } }, OPENED]],
        ['over one that pushes', 'over one that pushes', [FIRST, OPENED, { ...SECOND, attributes: { mode: 'over', width: 'sm' } }, OPENED]],
        ['over one that pushes, both closed', 'over one that pushes', [FIRST, OPENED, { ...SECOND, attributes: { mode: 'over', width: 'sm' } }, OPENED, CLOSE, SETTLED, CLOSE, SETTLED]],
        ['one that pushes, over one that covers', 'push over one that covers', [{ ...FIRST, attributes: { mode: 'over' } }, OPENED, { ...SECOND, attributes: { mode: 'push' } }, OPENED]],
        ['one that pushes, over one that covers, back', 'push over one that covers', [{ ...FIRST, attributes: { mode: 'over' } }, OPENED, { ...SECOND, attributes: { mode: 'push' } }, OPENED, CLOSE, SETTLED]],
        ['one on each side', 'two sides', [{ ...FIRST, attributes: { side: 'left' } }, OPENED, { ...SECOND, attributes: { width: 'xl' } }, OPENED]],
        ['one on each side, back', 'two sides', [{ ...FIRST, attributes: { side: 'left' } }, OPENED, { ...SECOND, attributes: { width: 'xl' } }, OPENED, CLOSE, SETTLED]],
    ],
};

export const MANAGERS = ['modal', 'sideover'].flatMap((kind) =>
    [...BOTH, ...OF[kind]].map(([name, sequence, steps, extra = {}]) => ({ name: `${kind} manager: ${name}`, kind, sequence: `${kind}: ${sequence}`, steps, ...extra })),
);

/** The page a manager is over: its content, and the button that opened. */
export function managerPage(document) {
    const main = document.createElement('main');
    main.setAttribute('data-slot', 'main');
    main.innerHTML = '<button type="button" id="opener">Open</button>';
    document.body.prepend(main);
    main.firstElementChild.focus();

    return main;
}

/** The panel in front: the one shown, not leaving. */
export const frontPanel = (root, kind) =>
    [...root.querySelectorAll(`[data-${kind}-id]`)].filter((el) => el.style.display !== 'none' && !/-leave( |$)/.test(el.className)).at(-1) ?? null;

const titleOf = (panel) => panel.querySelector('.flex-1.min-w-0')?.textContent.trim();

/** What the page shows besides the manager: its scroll, what is held or hidden of it, how far it is pushed, where the focus is. */
export function pageUnder(root, kind) {
    const { document } = root.ownerDocument.defaultView;
    const main = document.querySelector('main');
    const active = document.activeElement;
    const panel = active?.closest?.(`[data-${kind}-id]`);
    const name = active?.getAttribute?.('aria-label') ?? active?.textContent?.trim().slice(0, 20) ?? '';

    return {
        scroll: { page: document.documentElement.style.overflow, body: document.body.style.overflow },
        main: { inert: main.hasAttribute('inert'), hidden: main.getAttribute('aria-hidden') === 'true', left: main.style.marginLeft, right: main.style.marginRight },
        focus: !active || active === document.body ? null : active === root || active.getAttribute('role') === 'dialog' ? 'the dialog' : `${panel ? `${titleOf(panel)}: ` : ''}${name}`,
    };
}

/** Plays a state: `drive` opens and closes, `play` does the rest (live.mjs), a step `in` the panel in front or the manager. */
export async function playManager(root, state, { open, close, goBack, play }) {
    for (const step of state.steps) {
        if (step.open) await open(step.open, step.attributes);
        else if (step.close) await (step.goBack ? goBack() : close(step.close));
        else if (step.in) await play(step.in === 'front' ? frontPanel(root(), state.kind) : root(), step);
        else await play(root(), step);
    }
}

/** The Blade side's ids (an md5) and Livewire's marks, as the components have them: named in the order they were opened. */
export function named(html, kind, ids) {
    return ids.reduce((text, id, i) => text.replaceAll(id, `${kind}-${i + 1}`), html);
}

/**
 * Nothing is animated on this page, so the panel left is hidden while the focus is still in it
 * (in a browser it leaves for 240 ms, the focus moved long before): the components take it off
 * the page then, and the trap moves the focus on; Blade's stays 300 ms, hidden, with the focus.
 */
const HIDDEN_FOCUS = { 'modal manager: back to the first, two frames in': 'First: Close' };

/** The state against what the component drew and the page it left. */
export function checkManagerState(state, root, page) {
    compare(bladeRoot(state.html), freeze(root), { live: true });
    assert.deepEqual(page, { ...state.page, focus: HIDDEN_FOCUS[state.name] ?? state.page.focus }, 'the page under it');
}

/* ------------------------------------------------------------------------------------------ */

/**
 * Livewire on the page, for one manager: what the script calls is answered with the next answer
 * PHP recorded (and must be the call PHP was given), in Livewire's own order: the new view morphed
 * in two microtasks after the answer, a panel at a time, then the events sent from the component's
 * root, before Alpine has started what was added (as Chromium shows it with Livewire 3.7 and 3.8);
 * then an event the component listens to calls it again. `latency`: how long
 * an answer takes, in ms (none: at once).
 */
export function serveManager(window, kind, answers, { latency = 0 } = {}) {
    const { document } = window;
    const Kind = kind === 'modal' ? 'Modal' : 'Sideover';
    const removing = window.NEURA_KIT_MORPH_HOOKS;
    let at = 0;
    let root = null;
    const calls = [];

    const panelsOf = (el) => [...el.querySelectorAll(`[data-${kind}-id]`)];
    const send = (target, name, params = {}) => target.dispatchEvent(Object.assign(new window.CustomEvent(name, { bubbles: true, detail: params }), { __livewire: { name, params } }));

    // Alpine's morph, by key: a panel takes the place of the one it finds there, which goes unheard
    // (moved that way, it loses the focus), and what is left over is removed if the script lets it.
    const morph = (html) => {
        const box = document.createElement('div');
        box.innerHTML = html;
        const keyOf = (el) => el.getAttribute('wire:key');
        const after = (el) => (el.nextElementSibling?.matches(`[data-${kind}-id]`) ? el.nextElementSibling : null);
        const has = new Map(panelsOf(root).map((el) => [keyOf(el), el]));
        const list = kind === 'modal' ? root.querySelector('[role="dialog"]') : root;
        let at = panelsOf(root)[0] ?? null;
        for (const next of panelsOf(box)) {
            const panel = has.get(keyOf(next)) ?? next;
            if (!at) list.appendChild(panel);
            else if (at !== panel) at.replaceWith(panel);
            at = after(panel);
        }
        while (at) {
            const left = at;
            at = after(left);
            let skipped = false;
            for (const hook of removing) hook({ el: left, skip: () => (skipped = true) });
            if (!skipped) left.remove();
        }
    };
    const answer = ({ html, events }) => {
        queueMicrotask(() => queueMicrotask(() => {
            morph(html);
            // On a page, Alpine starts what was added once the events have been heard.
            for (const { name, params } of events) send(root, name, params);
        }));
    };
    const call = (method, ...args) => {
        const held = answers[at].components ?? [];
        // A component's listener, called back by the event it sent itself.
        if (method === '__dispatch') {
            const [name, detail] = args;
            method = name;
            args = [detail.force ?? false, detail[`skipPrevious${Kind}s`] ?? 0, detail.destroySkipped ?? false];
        }
        // Nothing open: closeModal() only resets its state (the 'nothing open' sequence).
        if (method === `close${Kind}` && !held.length) return;
        calls.push([method, ...args]);
        at += 1;
        assert.deepEqual(JSON.parse(JSON.stringify([method, ...args])), answers[at]?.call, 'the call PHP answered');
        const next = answers[at];
        if (latency) window.setTimeout(() => answer(next), latency);
        else answer(next);
    };
    const wire = { call, on: (name, callback) => root.addEventListener(name, (event) => callback(event.detail)) };
    window.NEURA_KIT_LIVEWIRE = { find: () => wire };

    const heard = (event) => {
        if (root) call('__dispatch', `close${Kind}`, event.detail ?? {});
    };
    window.addEventListener(`close${Kind}`, heard);
    // The header's wire:click: its own component is asked, and sends the event from its root.
    const pressed = (event) => {
        const method = event.target.closest?.('[wire\\:click]')?.getAttribute('wire:click');
        if (method !== `close${Kind}`) return;
        const child = event.target.closest(`[data-${kind}-id]`).firstElementChild;
        queueMicrotask(() => send(child, method, { force: false, [`skipPrevious${Kind}s`]: 0, destroySkipped: false }));
    };
    window.addEventListener('click', pressed, true);

    return {
        calls,
        html: answers[0].html,
        /** The manager's root, once on the page. */
        root(el) {
            root = el;
        },
        /** The ids opened, in order. */
        ids: () => [...new Set(answers.slice(1, at + 1).flatMap((step) => step.components ?? []))],
        stop() {
            window.removeEventListener(`close${Kind}`, heard);
            window.removeEventListener('click', pressed, true);
        },
    };
}
