import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { useState } from 'react';
import { errors, act, cleanup, h, kit, render, teardown } from './dom.mjs';
import { likeABrowser, noTransforms, play, stubMotion, widePage } from '../../../shared/test/live.mjs';
import { byName } from '../../../shared/test/markup.mjs';
import { adapt } from '../../../shared/test/described.mjs';
import { calendarEvents, freezeDay, layDays, reduceMotion } from '../../../shared/test/calendars.mjs';

/**
 * The page the date picker's and the recurrence editor's states are replayed on, as their
 * recorder makes it (tests/js/support/date-states.ts). An x-model or wire:model case is an app
 * holding the value, which takes each change back.
 */

likeABrowser(window);
export const motion = stubMotion(window);
widePage(window);
noTransforms(window);
layDays(window);
freezeDay(globalThis);
reduceMotion(window, false);
// happy-dom does not scroll: where the keys bring an option is the browser's.
window.Element.prototype.scrollIntoView = function () {};
export const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const plain = (value) => JSON.parse(JSON.stringify(value ?? null));

afterEach(async () => {
    document.activeElement?.blur?.();
    await cleanup();
});
after(teardown);

/** A case's props as React takes them (class as className), or `strings`' for one written as a tag. */
export const propsOf = (name, strings) => {
    const entry = byName[name];
    if (!entry.component) return strings[name];
    const { class: className, ...props } = adapt(entry, () => null).props;

    return { ...props, ...(className === undefined ? {} : { className }) };
};

/** Each state, one test: drawn from its case, played, then `check`ed. */
export function replay(component, states, { strings = {}, focus, check, listen = calendarEvents }) {
    for (const state of states) {
        test(state.name, async () => {
            motion.reset();
            const sets = [];
            const props = propsOf(state.case, strings);
            let value = state.model;
            let give = () => {};
            function App() {
                const [held, set] = useState(state.model);
                value = held;
                give = set;
                return h(component, { ...props, value: held, onChange: (next) => (sets.push(plain(next)), set(next)) });
            }
            const events = listen(document.body);
            const { host } = await render('model' in state ? h(App) : h(component, { ...props, onChange: (next) => sets.push(plain(next)) }));
            const root = host.firstElementChild;
            await pause(40);
            for (const step of state.steps) {
                await play(root, [step], { wrap: (fn) => act(fn), wait: pause, sync: async (next) => give(next.value) });
                await pause(5);
            }
            await pause(40);
            check(state, root, { focus: focus(root), events: plain(events), sets, value: plain(value) });
        });
    }

    test('no errors or React warnings', () => assert.deepEqual(errors, []));
}

/** The behaviour checks' drive: a component by its name, in an app holding its props. */
export const drive = {
    async mount(name, props) {
        const { host, root, rerender } = await render(h(kit[name], props));
        await pause(20);

        return {
            current: () => host.firstElementChild,
            update: async (next) => {
                await rerender(h(kit[name], next));
                await pause(10);
            },
            unmount: async () => act(async () => root.unmount()),
        };
    },
    async play(el, steps) {
        for (const step of steps) {
            await play(el, [step], { wrap: (fn) => act(fn), wait: pause });
            await pause(5);
        }
    },
    pause,
};

export { act, h, kit, render, errors };
