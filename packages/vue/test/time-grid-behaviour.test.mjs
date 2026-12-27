import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Vue, cleanup, errors, h, kit, render, settle, teardown } from './support/dom.mjs';
import fr from '@neura-kit/core/lang/fr';
import { FRAME, gesture, layGrid } from '../../shared/test/time-grids.mjs';
import { CHECKS, LOOK, checkFrench, checkLook, painted } from '../../shared/test/time-grid-behaviour.mjs';

/** What the time grid does beside the Blade states: shared/test/time-grid-behaviour.mjs. */

layGrid(window);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

afterEach(cleanup);
after(teardown);

const player = (root) => async (...steps) => {
    for (const step of steps) {
        gesture(root(), step);
        await settle();
        await pause(FRAME);
        await settle();
    }
};
/** The checks' props, as Vue takes them: the slots as v-model. */
const vue = ({ value, readOnly, ...rest }) => ({ ...rest, ...(value !== undefined ? { modelValue: value } : {}), ...(readOnly ? { readonly: true } : {}) });
const drive = {
    async mount(props) {
        const given = Vue.shallowRef(props);
        const { host, app } = await render(() => h(kit.TimeGrid, vue(given.value)));
        const current = () => host.firstElementChild;
        return {
            current,
            update: async (next) => {
                given.value = next;
                await settle();
                await pause(FRAME);
                await settle();
            },
            answer: (next) => (given.value = next),
            play: player(current),
            unmount: async () => app.unmount(),
        };
    },
    pause,
};

for (const [name, check] of Object.entries(CHECKS)) test(`time grid: ${name}`, () => check(drive, window));

test("time grid: in the app's language", async () => {
    const { host } = await render(() => h(kit.NeuraKitProvider, { locale: 'fr', messages: fr }, () => [h(kit.TimeGrid, { locale: 'fr', levels: { a: 'A', b: 'B' } }), h(kit.TimeGrid, { 'data-top': 300 })]));
    const [french, plain] = host.querySelectorAll('[data-slot=time-grid]');
    await checkFrench(french, player(() => french), plain);
});

test("time grid: in the app's look", async () => {
    const { host } = await render(() => h(kit.NeuraKitProvider, { config: LOOK }, () => h(kit.TimeGrid)));
    checkLook(host.firstElementChild);
});

test('time grid: a slot pushed to the list of v-model is painted, and in the form', async () => {
    const slots = Vue.ref([]);
    const told = [];
    const props = { name: 'slots', days: ['mon', 'tue'], start: 8, end: 11 };
    const { host } = await render(() => h(kit.TimeGrid, { ...props, modelValue: slots.value, 'onUpdate:modelValue': (value) => (slots.value = value), onChange: (value) => told.push(value) }));
    const root = () => host.firstElementChild;
    await player(root)({ down: [0, 0] }, { up: true });
    assert.equal(painted(root()), 'f·· ···');
    slots.value.push({ day: 'tue', start: '10:00', end: '11:00' });
    await settle();
    await pause(FRAME);
    assert.equal(painted(root()), 'f·· ··f');
    assert.equal(root().querySelectorAll('input[type=hidden]').length, 6);
    slots.value[0].end = '11:00';
    await settle();
    await pause(FRAME);
    assert.equal(painted(root()), 'fff ··f');
    assert.equal(root().querySelector('[name="slots[0][end]"]').value, '11:00');
    assert.equal(told.length, 1, 'the app is not told of its own');
});

test('no errors or Vue warnings', () => assert.deepEqual(errors, []));
