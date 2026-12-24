import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bladeRoot, compare } from './markup.mjs';

/**
 * The wizard's states: tests/fixtures/wizard-states.json, from
 * tests/js/parity/wizard-states.test.ts (its cases in tests/fixtures/markup.json, run by
 * Alpine with a stand-in server), played and checked here by
 * packages/{react,vue}/test/wizard.test.mjs.
 */

export const wizardStates = () => JSON.parse(readFileSync(new URL('../../../tests/fixtures/wizard-states.json', import.meta.url), 'utf8'));

/**
 * What the components part with, by name:
 * - `ids`: a wizard given no id has one of its own, where the views write neura-wizard for all;
 * - `xFor`: the words told to a screen reader are an x-if's: left to the live states;
 * - `restOnly`: at rest, "Processing..." is hidden by its own style, where Livewire's
 *   stylesheet hides Blade's (the styles of the live states are compared whole);
 * - `bladeOnly`: a link has no type="button", which the button's view writes on every element.
 */
export const WIZARD_OPTIONS = { ids: /neura-wizard(?:-[\w-]+?)?-(?=(?:tab|panel)-)/g, xFor: '[data-slot=wizard-navigation] > .sr-only > span', restOnly: ['style'], bladeOnly: { any: ['type'] } };

/** Blade's props as the packages take them: a step's icon by name is the icon itself. */
export function wizardProps(props, icon) {
    if (!Array.isArray(props.steps)) return props;

    return { ...props, steps: props.steps.map((step) => (step && typeof step === 'object' && typeof step.icon === 'string' ? { ...step, icon: icon(step.icon) } : step)) };
}

/* ------------------------------------------------------------------- a wizard */

export const wizardTabs = (root) => [...root.querySelectorAll('[data-wizard-tab]')];
export const wizardPanels = (root) => [...root.querySelectorAll('[data-slot=wizard-step]')];
export const hidden = (el) => el.style.display === 'none';
/** happy-dom focuses anything: a browser, nothing that is hidden or disabled. */
export function focusLikeABrowser(window) {
    const { focus } = window.HTMLElement.prototype;
    window.HTMLElement.prototype.focus = function (...given) {
        for (let el = this; el; el = el.parentElement) if (el.style?.display === 'none') return;
        if (!this.disabled) focus.apply(this, given);
    };
}
/** The panels shown, by their number in the page. */
export const shownPanels = (root) => wizardPanels(root).flatMap((panel, index) => (hidden(panel) ? [] : [index + 1]));

/** A button of the navigation, by what it draws (Blade's and the components' are the same). */
export function wizardButton(root, move) {
    const buttons = [...root.querySelectorAll('[data-slot=wizard-navigation] [data-slot=button]')];
    if (move === 'previous') return buttons.find((button) => button.querySelector('[data-slot=left-icon]'));
    if (move === 'next') return buttons.find((button) => button.querySelector('[data-slot=right-icon]'));
    const finish = buttons.find((button) => button.querySelector(':scope > span > span'));

    return move === 'complete' ? finish : buttons[buttons.indexOf(finish) + 1];
}

/**
 * Steps played as a browser plays them: `tab`, a click on a step of the header; `key`, a key
 * on it, focused; `press`, a button of the navigation (`answer`: 'pass', 'refuse' or 'hold',
 * what the server does with it); `release`, the answer held; `app`, the step set by the app.
 */
export async function playWizard(root, steps, { wrap = async (fn) => fn(), wait, server }) {
    for (const step of steps) {
        if (step.tab) {
            const tab = wizardTabs(root)[step.tab - 1];
            await wrap(() => {
                tab.focus();
                tab.click();
            });
        } else if (step.key) {
            const tab = wizardTabs(root)[step.key[0] - 1];
            await wrap(() => {
                tab.focus();
                tab.dispatchEvent(new window.KeyboardEvent('keydown', { key: step.key[1], bubbles: true, cancelable: true }));
            });
        } else if (step.press) {
            server.answer = step.answer ?? 'pass';
            const button = wizardButton(root, step.press);
            await wrap(() => {
                button.focus();
                button.click();
            });
        } else if (step.release) {
            await wrap(() => server.release());
        } else if (step.app !== undefined) {
            await wrap(() => server.set(step.app));
        }
        await wait(step.settle ?? 60);
    }
}

/** What a server does with a call: at once a little later, never, or when told. */
export function wizardServer() {
    const held = [];
    const server = {
        answer: 'pass',
        calls: [],
        ask(move, step) {
            server.calls.push([move, step]);
            const { answer } = server;
            return new Promise((resolve) => {
                const done = () => resolve(answer !== 'refuse');
                if (answer === 'hold') held.push(done);
                else setTimeout(done, 10);
            });
        },
        release() {
            for (const done of held.splice(0)) done();
        },
        reset() {
            Object.assign(server, { answer: 'pass', calls: [] });
            held.length = 0;
        },
        set() {},
    };
    return server;
}

/* ----------------------------------------------------------------- the states */

const TABS = 'wizard: tabs';
const RICH = 'wizard: tabs, icons and descriptions, primary';
const MARKERS = 'wizard: markers';
const LARGE = 'wizard: markers, icons and descriptions, large, success';
const WORD = 'wizard: a last word, links';
const ANY = 'wizard: any step';
const times = (count, move) => Array.from({ length: count }, () => ({ press: move }));

/** [name, case, steps, extra]: `start`, the server's step as the page loads. */
export const WIZARDS = [
    ['at rest', TABS, []],
    ['at rest, icons and descriptions', RICH, []],
    ['pills', 'wizard: pills', []],
    ['pills, on the third', 'wizard: pills', [], { start: 3 }],
    ['markers', MARKERS, []],
    ['markers, on the second', MARKERS, [], { start: 2 }],
    ['markers, icons, on the second', LARGE, [], { start: 2 }],
    ['markers, icons, on the last', LARGE, [], { start: 4 }],
    ['markers, a colour it does not know', 'wizard: markers, small, a colour it does not know', [], { start: 2 }],
    ['vertical markers', 'wizard: vertical markers, a heading', [], { start: 3 }],
    ['vertical tabs', 'wizard: vertical tabs', [], { start: 2 }],
    ['vertical pills', 'wizard: vertical pills', [], { start: 2 }],
    ['other looks, on the last', 'wizard: buttons of other looks', [], { start: 2 }],
    ['no Next', 'wizard: no Next, a Cancel that goes nowhere', []],
    ['its attributes', 'wizard: its attributes', []],
    ['nothing given', 'wizard: nothing given', []],
    ['a step that is none', TABS, [], { start: 0 }],
    ['a step far past the end', TABS, [], { start: 9 }],
    ['finished as it loads', TABS, [], { start: 4 }],
    ['Next', TABS, times(1, 'next')],
    ['Next, Next', RICH, times(2, 'next')],
    ['Next, then Back', RICH, [{ press: 'next' }, { press: 'previous' }]],
    ['Back leaves the steps reached open', MARKERS, [...times(2, 'next'), ...times(2, 'previous')]],
    ['Next held', TABS, [{ press: 'next', answer: 'hold' }]],
    ['Next held, then passed', TABS, [{ press: 'next', answer: 'hold' }, { release: true }]],
    ['Next refused', TABS, [{ press: 'next', answer: 'refuse' }]],
    ['Back held', MARKERS, [{ press: 'previous', answer: 'hold' }], { start: 2 }],
    ['Finish held', TABS, [{ press: 'complete', answer: 'hold' }], { start: 3 }],
    ['Finish refused', TABS, [{ press: 'complete', answer: 'refuse' }], { start: 3 }],
    ['Finish', LARGE, times(1, 'complete'), { start: 4 }],
    ['Finish, a last word', WORD, times(1, 'complete'), { start: 3 }],
    ['Start Over held', TABS, [{ press: 'complete' }, { press: 'restart', answer: 'hold' }], { start: 3 }],
    ['Start Over', MARKERS, [{ press: 'complete' }, { press: 'restart' }], { start: 3 }],
    ['a step not reached', TABS, [{ tab: 3 }]],
    ['a step reached', MARKERS, [...times(2, 'next'), { tab: 1 }]],
    ['a step reached, then another', MARKERS, [...times(2, 'next'), { tab: 1 }, { tab: 3 }]],
    ['the step it is on', TABS, [{ tab: 1 }]],
    ['any step', ANY, [{ tab: 3 }]],
    ['a last word is no step to go to', WORD, [{ tab: 4 }]],
    ['back from the last word', WORD, [{ press: 'complete' }, { tab: 2 }], { start: 3 }],
    ['the arrows', TABS, [{ key: [1, 'ArrowRight'] }], { focused: 2 }],
    ['the arrows, at the ends', TABS, [{ key: [1, 'ArrowLeft'] }], { focused: 1 }],
    ['the arrows, at the last', TABS, [{ key: [3, 'ArrowRight'] }], { focused: 3 }],
    ['Home', TABS, [{ key: [3, 'Home'] }], { focused: 1 }],
    ['End', TABS, [{ key: [1, 'End'] }], { focused: 3 }],
    ['End, a last word', WORD, [{ key: [1, 'End'] }], { focused: 3 }],
    ['arrows down, vertical', 'wizard: vertical tabs', [{ key: [2, 'ArrowDown'] }], { focused: 3 }],
    ['arrows up, vertical', 'wizard: vertical tabs', [{ key: [2, 'ArrowUp'] }], { focused: 1 }],
    ['arrows across, vertical', 'wizard: vertical tabs', [{ key: [2, 'ArrowRight'] }], { focused: 2 }],
    ['the app goes to a step', RICH, [{ app: 3 }]],
    ['the app goes back', MARKERS, [{ app: 1 }], { start: 3 }],
    ['the app starts over', MARKERS, [{ app: 1 }], { start: 4 }],
].map(([name, kase, steps, extra = {}]) => ({ name: `wizard: ${name}`, case: kase, start: 1, steps, ...extra }));

/**
 * One state against Blade's: the markup in live mode, the calls the server had, the steps it
 * went through, the tab with the focus.
 * A link has no type here, where the button's view writes type="button" on every element.
 * What the components write on purpose where the views write another (`bladeFix`): a button
 * whose answer is awaited says so (aria-busy, and aria-disabled on the one disabled), and past
 * the last step the last tab stays in the reach of Tab.
 */
export function checkWizardState(state, mine, { calls, steps }) {
    const blade = bladeRoot(state.html);
    blade.querySelectorAll('a[data-slot=button][type=button]').forEach((link) => link.removeAttribute('type'));
    const past = !blade.querySelector('[data-wizard-tab][data-state=active]');
    const last = wizardTabs(mine).at(-1);
    const bladeFix = (name, value, el) => {
        if (name === 'aria-busy' && el.querySelector(':scope > [data-loading=true]')) return 'true';
        if (name === 'aria-disabled' && el.matches('[data-slot=button][disabled]')) return 'true';
        if (name === 'tabindex' && past && el === last) return '0';
        return value;
    };
    compare(blade, mine, { live: true, ids: WIZARD_OPTIONS.ids, bladeFix });
    assert.deepEqual(calls, state.calls, 'what the server was asked');
    assert.deepEqual(steps, state.went, 'the steps gone through');
    if (state.focused) assert.equal(wizardTabs(mine).indexOf(document.activeElement) + 1, state.focused, 'the tab with the focus');
}
