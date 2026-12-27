import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Vue, errors, cleanup, h, kit, render, settle, teardown } from './dom.mjs';
import { likeABrowser, noTransforms, play, stubMotion, widePage } from '../../../shared/test/live.mjs';
import { byName } from '../../../shared/test/markup.mjs';
import { adapt } from '../../../shared/test/described.mjs';
import { calendarEvents, freezeDay, layDays, reduceMotion } from '../../../shared/test/calendars.mjs';

/**
 * The page the date picker's and the recurrence editor's states are replayed on, as their
 * recorder makes it (tests/js/support/date-states.ts). An x-model or wire:model case is an app
 * holding the v-model, which takes each change back.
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

/** A case's props as Vue takes them, or `strings`' for one written as a tag. */
export const propsOf = (name, strings) => (byName[name].component ? adapt(byName[name], () => null).props : strings[name]);

/** Each state, one test: drawn from its case, played, then `check`ed. */
export function replay(component, states, { strings = {}, focus, check, listen = calendarEvents }) {
    for (const state of states) {
        test(state.name, async () => {
            motion.reset();
            const sets = [];
            const props = propsOf(state.case, strings);
            const model = Vue.shallowRef(state.model);
            const draw = () => h(component, { ...props, modelValue: model.value, 'onUpdate:modelValue': (next) => (sets.push(plain(next)), (model.value = next)) });
            const events = listen(document.body);
            const { host } = await render('model' in state ? draw : () => h(component, { ...props, 'onUpdate:modelValue': (next) => sets.push(plain(next)) }));
            const root = host.firstElementChild;
            await pause(40);
            for (const step of state.steps) {
                await play(root, [step], {
                    wait: pause,
                    sync: async (next) => {
                        model.value = next.value;
                        await settle();
                    },
                });
                await pause(5);
            }
            await pause(40);
            check(state, root, { focus: focus(root), events: plain(events), sets, value: plain(model.value) });
        });
    }

    test('no errors or Vue warnings', () => assert.deepEqual(errors, []));
}

/** The behaviour checks' props, as Vue takes them: the value as v-model, className as class. */
const vue = ({ value, onChange, className, ...rest }) => ({
    ...rest,
    ...(value === undefined ? {} : { modelValue: value }),
    ...(onChange ? { 'onUpdate:modelValue': onChange } : {}),
    ...(className ? { class: className } : {}),
});
/** The behaviour checks' drive: a component by its name, in an app holding its props. */
export const drive = {
    async mount(name, props) {
        const given = Vue.shallowRef(props);
        const { host, app } = await render(() => h(kit[name], vue(given.value)));
        await pause(20);

        return {
            current: () => host.firstElementChild,
            update: async (next) => {
                given.value = next;
                await settle();
                await pause(10);
            },
            unmount: async () => app.unmount(),
        };
    },
    async play(el, steps) {
        for (const step of steps) {
            await play(el, [step], { wait: pause });
            await pause(5);
        }
    },
    pause,
};

export { Vue, h, kit, render, settle, errors };
