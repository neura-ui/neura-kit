import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Vue, errors, cleanup, h, kit, render, settle, teardown } from './support/dom.mjs';
import { likeABrowser, noTransforms, play, stubMotion } from '../../shared/test/live.mjs';
import { freezeDay, layDays } from '../../shared/test/calendars.mjs';
import fr from '@neura-kit/core/lang/fr';
import { CHECKS, FRENCH } from '../../shared/test/calendar-behaviour.mjs';

/** What the calendar does beside the Blade states: shared/test/calendar-behaviour.mjs. */

likeABrowser(window);
stubMotion(window);
noTransforms(window);
layDays(window);
freezeDay(globalThis);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

afterEach(async () => {
    document.activeElement?.blur?.();
    await cleanup();
});
after(teardown);

/** The checks' props, as Vue takes them: the value as v-model, the footer as a slot. */
const vue = ({ value, onChange, footer, ...rest }) => ({
    ...rest,
    ...(value === undefined ? {} : { modelValue: value }),
    ...(onChange ? { 'onUpdate:modelValue': onChange } : {}),
});
const drive = {
    async mount(props) {
        const given = Vue.shallowRef(props);
        const { host, app } = await render(() => h(kit.Calendar, vue(given.value), given.value.footer ? { footer: given.value.footer } : undefined));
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
    click: async (find) => {
        find().click();
        await settle();
    },
    pause,
};

for (const [name, check] of Object.entries(CHECKS)) test(`calendar: ${name}`, () => check(drive, window));

test("calendar: its arrows and menus named in the app's language", async () => {
    const { host } = await render(() => h(kit.NeuraKitProvider, { locale: 'fr', messages: fr }, () => h(kit.Calendar, { captionLayout: 'dropdown' })));
    await pause(20);
    for (const name of FRENCH) assert.ok(host.querySelector(`[aria-label="${name}"]`), name);
});

test('no errors or Vue warnings', () => assert.deepEqual(errors, []));
