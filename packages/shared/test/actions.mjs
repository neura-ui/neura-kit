import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bladeRoot, byName, compare } from './markup.mjs';
import { describeMotion, freeze, motionParts, teleported } from './live.mjs';

/**
 * The action buttons' parity checks, the same for React and Vue: their static walk options,
 * and each state of tests/fixtures/action-states.json (from tests/js/parity/action-states.test.ts)
 * checked once the component has played it.
 */

/**
 * What the action buttons write that Blade's markup does not, before anything runs: the
 * letters x-for draws, and no aria-disabled where the view's static one goes once Alpine
 * runs (its binding is null at rest). Their svg is the views' own, path for path.
 */
export const ACTION_OPTIONS = { svg: 'exact', xFor: '[data-glyph]', expect: { root: { 'aria-disabled': null } } };

/** The static walk's options for a case: the action button's, the split button's, its item's. */
export function actionOptions(name) {
    if (name.startsWith('action button')) return ACTION_OPTIONS;
    return { svg: 'exact', xFor: '[data-glyph]' };
}

export const actionStates = (cases) => JSON.parse(readFileSync(new URL('../../../tests/fixtures/action-states.json', import.meta.url), 'utf8')).filter((state) => cases[state.case]);

/**
 * Where the packages part from Blade on purpose.
 * - 'slide': the view's script slides the letters a label keeps (FLIP) from $nextTick, which
 *   Alpine holds while an x-transition starts: two frames late, once the width springs, so a
 *   kept end is drawn where it lands for those frames, then jumps back and slides. The
 *   packages slide from the frame the label changes: the same slides, before the width springs.
 * - 'swap': once an action is swapped in, the split button's main half runs it (its own
 *   method, as the menu ran it); the view's runs its first method still, under the label of
 *   the other. All else as Blade draws it.
 */
export const ACTION_PARTS = {
    'action: a kept end slides along': 'slide',
    'action: no end kept of one letter': 'slide',
    'split: swapped, then main pressed': 'swap',
};

/** What the components call where they part from the view: the action swapped in, again. */
const SWAP_CALLS = { 'split: swapped, then main pressed': ['squash', 'squash'] };
const slide = (entry) => entry.on.startsWith('span.nk-action-glyph');

/** Where the focus is, named as the fixture names it. */
export function focusedName(document) {
    const el = document.activeElement;
    return el && el !== document.body ? `${describeMotion(el)} "${(el.textContent ?? '').replace(/\s+/g, ' ').trim()}"` : null;
}

/**
 * The state against what the component drew (`mine`, in `host`): element by element, what it
 * put in the body, what was animated and how it stands, what was called, the events sent and
 * where the focus is.
 */
export function checkActionState(state, states, mine, host, { record, calls, events }) {
    const document = host.ownerDocument;
    compare(bladeRoot(state.html), freeze(mine), { live: true, svg: 'exact', bladeTeleported: (state.body ?? []).map(bladeRoot), teleported: teleported(document, host).map(freeze) });
    if (ACTION_PARTS[state.name] === 'slide') {
        assert.deepEqual(record.filter((entry) => !slide(entry)), state.motion.filter((entry) => !slide(entry)), 'what was animated besides the letters');
        assert.deepEqual(record.filter(slide), state.motion.filter(slide), 'the kept letters slide as in Blade');
        assert.ok(state.motion.findIndex(slide) > state.motion.findIndex((entry) => !slide(entry)), 'Blade slides them once the width springs');
        assert.ok(record.findIndex(slide) < record.findIndex((entry) => !slide(entry)), 'the packages, before');
    } else {
        assert.deepEqual(motionParts(record), motionParts(state.motion), 'what was animated, and how it stands');
    }
    if (ACTION_PARTS[state.name] === 'swap') {
        assert.deepEqual(state.calls, ['squash', 'merge'], 'Blade runs its first method after a swap');
        assert.deepEqual(calls, SWAP_CALLS[state.name], 'what was called: the action swapped in');
    } else {
        assert.deepEqual(calls, state.calls, 'what was called');
    }
    assert.deepEqual(events, state.events, 'the events sent');
    // Without the white space: Blade's text keeps the template's indentation between elements.
    const bare = (name) => (name === null || name === undefined ? null : name.replace(/\s+/g, ''));
    assert.equal(bare(focusedName(document)), bare(state.focused), 'where the focus is');
}

/**
 * The x-transition of each element of a Blade case matching `selector`, as the components
 * name their transitions: enter, enterFrom (enter-start), enterTo (enter-end), leave…
 */
export function bladeTransitions(document, name, selector) {
    const template = document.createElement('template');
    template.innerHTML = byName[name].html;

    return [...template.content.querySelectorAll(selector)].map((el) => {
        const at = (part) => el.getAttribute(`x-transition:${part}`);
        return { enter: at('enter'), enterFrom: at('enter-start'), enterTo: at('enter-end'), leave: at('leave'), leaveFrom: at('leave-start'), leaveTo: at('leave-end') };
    });
}

/**
 * The classes a transition puts on at a stage, as Alpine does: 'enter-from', 'enter-to',
 * 'leave-from', 'leave-to'. Its first frame adds the start classes, then the during ones; the
 * next takes the start ones off and adds the end ones after the during ones.
 */
export function transitionAt(motion, stage) {
    const [kind, end] = stage.split('-');
    return end === 'from' ? `${motion[kind + 'From']} ${motion[kind]}` : `${motion[kind]} ${motion[kind + 'To']}`;
}

/**
 * The listeners of `types` put on the document from now on and not taken away: how many are
 * left of each, until `restore()`.
 */
export function documentListeners(document, types) {
    const left = new Map(types.map((type) => [type, new Set()]));
    const { addEventListener: add, removeEventListener: remove } = document;
    document.addEventListener = function (type, fn, options) {
        left.get(type)?.add(fn);
        return add.call(this, type, fn, options);
    };
    document.removeEventListener = function (type, fn, options) {
        left.get(type)?.delete(fn);
        return remove.call(this, type, fn, options);
    };

    return {
        left: () => Object.fromEntries([...left].map(([type, fns]) => [type, fns.size])),
        restore() {
            document.addEventListener = add;
            document.removeEventListener = remove;
        },
    };
}

/**
 * When `el`'s data-state becomes each of `states` in turn, in ms from `start`, looked at every
 * 5 ms. A late look only makes a time longer, so a time is a floor however loaded the machine:
 * what these hold the components to (the views' delay and reset) cannot fail on a slow run.
 */
export async function stateTimes(el, states, pause, start, limit = 10000) {
    const times = [];
    for (const want of states) {
        while (el.dataset.state !== want) {
            if (performance.now() - start > limit) throw new Error(`no ${want} after ${limit} ms`);
            await pause(5);
        }
        times.push(performance.now() - start);
    }
    return times;
}
