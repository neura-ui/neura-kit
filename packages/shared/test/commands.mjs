import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bladeRoot, byName, compare } from './markup.mjs';
import { freeze } from './live.mjs';

/**
 * The command palette's cases and live states (tests/fixtures/command-states.json, from
 * tests/js/parity/command-states.test.ts), and what a package's markup is held to.
 */

export const COMMAND_ROOT = '.fixed';
export const COMMAND_BACKDROP = '.fixed > .absolute';
export const COMMAND_FIELD = 'input[data-slot=control]';
export const COMMAND_LIST = '.max-h-96';
export const commandRow = (n) => `${COMMAND_LIST} > button:nth-of-type(${n})`;

/** Before the page runs, the rows are the view's template's, and the field's words Alpine's. */
export const COMMAND_OPTIONS = { xFor: 'button', restOnly: ['value'] };

/** A case PHP describes, as a package takes it: the icons are its own. */
export function commandCase(entry, icon) {
    const { commands = [], ...props } = entry.props;
    return {
        props: { ...props, commands: commands.map(({ icon: name, ...command }) => (name ? { ...command, icon: icon(name) } : command)) },
        options: COMMAND_OPTIONS,
    };
}

const key = (name, more = {}) => ({ key: name, on: COMMAND_FIELD, ...more });
const type = (text) => ({ type: text, on: COMMAND_FIELD });
/** A key pressed in the page, not in the palette. */
const page = (name, more = {}) => ({ key: name, on: COMMAND_ROOT, ctrl: true, ...more });
const SETTLED = { wait: 250 };
const OPEN = [page('k'), SETTLED];
const down = (times) => Array.from({ length: times }, () => key('ArrowDown'));
/** The pointer moved over a row: play() has no such step, the drivers' sync() does it. */
const over = (n) => ({ sync: { over: n } });

/** Where the pointer is, for a driver's sync(). */
export function commandOver(root, { over: n }) {
    const window = root.ownerDocument.defaultView;
    root.querySelector(commandRow(n)).dispatchEvent(new window.MouseEvent('mousemove', { bubbles: true, cancelable: true }));
}

/** [name, case, steps]. */
export const COMMANDS = [
    ['at rest', 'command: default', []],
    ['opened with Ctrl and its key', 'command: default', OPEN],
    ['opened, Shift held too', 'command: default', [page('K', { shift: true }), SETTLED]],
    ['its key without Ctrl', 'command: default', [page('k', { ctrl: false }), SETTLED]],
    ['another key', 'command: default', [page('j'), SETTLED]],
    ['opened, icons and shortcuts', 'command: icons and shortcuts', OPEN],
    ['opened with one of its keys', 'command: its own words and keys', [page('p'), SETTLED]],
    ['opened, k not among its keys', 'command: its own words and keys', [page('k'), SETTLED]],
    ['opened by an event', 'command: default', [{ emit: 'toggle-command' }, SETTLED]],
    ['opened, no command', 'command: no commands', OPEN],
    ['opened, one command', 'command: one, with a name only', OPEN],
    ['opened, nothing before typing', 'command: nothing before typing', OPEN],
    ['opened, nothing before typing, typed', 'command: nothing before typing', [...OPEN, type('pro'), SETTLED]],

    ['the arrows down', 'command: default', [...OPEN, ...down(2)]],
    ['the arrows down past the last', 'command: default', [...OPEN, ...down(5)]],
    ['the arrow up from the first', 'command: default', [...OPEN, key('ArrowUp')]],
    ['the arrows up', 'command: default', [...OPEN, ...down(3), key('ArrowUp')]],
    ['the pointer over one', 'command: default', [...OPEN, over(3)]],
    ['the pointer over one, then the arrow', 'command: default', [...OPEN, over(3), key('ArrowDown')]],

    ['searched by name', 'command: default', [...OPEN, type('PRO'), SETTLED]],
    ['searched by description', 'command: default', [...OPEN, type('application'), SETTLED]],
    ['searched across the two', 'command: default', [...OPEN, type('settings open'), SETTLED]],
    ['searched, spaces around', 'command: default', [...OPEN, type('  doc '), SETTLED]],
    ['searched, only spaces', 'command: default', [...OPEN, type('   '), SETTLED]],
    ['searched, nothing', 'command: default', [...OPEN, type('zz'), SETTLED]],
    ['searched, nothing, the arrows and Enter', 'command: default', [...OPEN, type('zz'), SETTLED, ...down(2), key('Enter'), SETTLED]],
    ['searched, nothing, then emptied', 'command: default', [...OPEN, type('zz'), SETTLED, type(''), SETTLED]],
    ['the arrows, then searched', 'command: default', [...OPEN, ...down(2), type('o'), SETTLED]],
    ['searched, the arrows', 'command: default', [...OPEN, type('open'), SETTLED, ...down(1)]],
    ['searched, the arrows past the last', 'command: default', [...OPEN, type('open'), SETTLED, ...down(2)]],

    ['shut by Enter', 'command: default', [...OPEN, key('Enter'), SETTLED]],
    ['shut by a click', 'command: default', [...OPEN, { click: commandRow(3) }, SETTLED]],
    ['shut by Escape', 'command: default', [...OPEN, key('Escape'), SETTLED]],
    ['shut by its key', 'command: default', [...OPEN, key('k', { ctrl: true }), SETTLED]],
    ['shut by a click outside', 'command: default', [...OPEN, { click: COMMAND_BACKDROP }, SETTLED]],
    ['shut by an event', 'command: default', [...OPEN, { emit: 'command-close-all' }, SETTLED]],
    ['shut by a shortcut', 'command: icons and shortcuts', [...OPEN, key('h', { ctrl: true }), SETTLED]],
    ['a shortcut while shut', 'command: icons and shortcuts', [page('h'), SETTLED]],
    ['a shortcut, Shift missing', 'command: icons and shortcuts', [...OPEN, key('s', { ctrl: true }), SETTLED]],
    ['searched, then shut', 'command: default', [...OPEN, type('zz'), SETTLED, key('Escape'), SETTLED]],
    ['searched, shut, opened again', 'command: default', [...OPEN, type('set'), SETTLED, key('Escape'), SETTLED, ...OPEN]],
    ['the arrows, shut, opened again', 'command: default', [...OPEN, ...down(2), key('Escape'), SETTLED, ...OPEN]],
].map(([name, kase, steps]) => ({ name: `command: ${name}`, case: kase, steps }));

/** The states as recorded; a case's props are its own. */
export const commandStates = () => JSON.parse(readFileSync(new URL('../../../tests/fixtures/command-states.json', import.meta.url), 'utf8'));
export const commandEntry = (name) => byName[name];

/** Where the focus is: the field, a row (its name), or outside the palette. */
export function commandFocus(root) {
    const active = root.ownerDocument.activeElement;
    if (!active || !root.contains(active)) return null;
    return active.matches(COMMAND_FIELD) ? 'field' : `row ${active.querySelector('[data-slot=text]').textContent.trim()}`;
}

/** One state of a component, against Blade's: the markup in live mode, the focus. */
export function checkCommandState(state, mine, caught) {
    const blade = bladeRoot(state.html);
    compare(blade, freeze(mine), { live: true });
    // Blade never gives the field the focus (a fault, pinned in command-states.test.ts).
    assert.equal(state.bladeFocus, null);
    assert.equal(caught.focus, blade.style.display === 'none' ? null : 'field', 'the focus');
}
