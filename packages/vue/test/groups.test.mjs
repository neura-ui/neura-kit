import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanup, errors, h, kit, render, teardown, Vue, wait } from './support/dom.mjs';
import { likeABrowser, play, stubMedia, stubMotion, stubWire } from '../../shared/test/live.mjs';
import { checkGroupState, groupStates } from '../../shared/test/groups.mjs';
import * as behaviour from '../../shared/test/group-behaviour.mjs';
import { groupCases } from './support/groups.mjs';

/**
 * The button groups against the Blade views as Alpine runs them (tests/fixtures/group-states.json,
 * from tests/js/parity/group-states.test.ts): each state drawn from its case, its Livewire
 * methods given as callbacks that answer as $wire did (none: a page with no $wire, where the
 * view waits), motion reduced or not, played, then checked (shared/test/groups.mjs).
 */

const media = stubMedia(window);
likeABrowser(window);
const motion = stubMotion(window);
const wire = stubWire(window);
const CASES = groupCases(kit, h);
const states = groupStates(CASES);
const events = [];
document.addEventListener('action-error', (event) => events.push(`action-error: ${JSON.stringify(event.detail)}`));

afterEach(async () => {
    document.activeElement?.blur?.();
    await cleanup();
    media.reset();
});
after(teardown);

for (const state of states) {
    test(`group: ${state.name}`, async () => {
        media.reset({ reduced: !!state.reduced });
        motion.reset();
        wire.reset(state.wire ?? {});
        events.length = 0;
        const on = (name) => (state.wire === undefined ? undefined : (...args) => wire.call(name, ...args));
        const { host } = await render(CASES[state.case](on));
        // The page laid out and its boxes measured, every report in, before anyone presses: Floating
        // UI observes the menu again a frame after the trigger's first report, and its report
        // places the menu; a press before it would move the trigger under that placing.
        await wait(40);
        for (let i = 0; i < 10 && motion.moving(); i++) await wait(16);
        const mine = host.firstElementChild;
        await play(mine, state.steps, { wait });
        await wait(10);
        checkGroupState(state, mine, host, { record: motion.record(), calls: [...wire.calls], events: [...events] });
    });
}

const icon = () => h('svg', { viewBox: '0 0 24 24' }, [h('path', { d: 'M4 4h16' })]);
const drive = {
    async mount(props, items) {
        const drawn = Vue.shallowRef({ props, items });
        const { host } = await render(() =>
            h(kit.ButtonGroup, drawn.value.props, {
                default: () => drawn.value.items.map((item) => h(kit.ButtonGroupItem, { key: item.id, ...item, icon: item.icon ? icon() : undefined })),
            }),
        );
        // Laid out and measured, every report in, before anyone presses (as the states).
        await wait(40);
        for (let i = 0; i < 10 && motion.moving(); i++) await wait(16);
        const root = host.firstElementChild;
        return {
            host,
            root,
            update: async (next, nextItems) => {
                drawn.value = { props: next, items: nextItems };
                await wait(0);
            },
        };
    },
    async ebg(props) {
        const { host } = await render(() => h(kit.ExpandingButtonGroup, { ...props, items: props.items.map((item) => ({ ...item, icon: item.icon ? icon() : undefined })) }));
        // Laid out and measured, every report in, before anyone presses (as the states).
        await wait(40);
        for (let i = 0; i < 10 && motion.moving(); i++) await wait(16);
        return { host, root: host.firstElementChild };
    },
    play: (root, steps) => play(root, steps, { wait }),
    pause: wait,
    cleanup,
    on: { keydown: 'onKeydown' },
};
const behave = (name, check) =>
    test(name, async () => {
        media.reset();
        motion.reset();
        wire.reset();
        await check(drive);
    });

behave("a counter's content: its value when drawn and when it changes, not on every redraw", behaviour.checkCounterRedraws);
behave("a text's morph, the same; a new text while it settles is lost, as in the view", behaviour.checkMorphRedraws);
behave('the labels fold, asked again as the items and the props change', behaviour.checkFoldingRedraws);
behave("the highlight's radius, read again for a new look only", behaviour.checkRadiusRedraws);
behave("the app's keys first: one it prevents is its own", behaviour.checkAppHandlersFirst);
behave('a pointer over the menu, in the body, is not over the group', behaviour.checkMenuOutsideTheGroup);
behave('Escape is the group\'s only while its menu is open', behaviour.checkEscapeOnlyWhenOpen);
behave('a group taken away leaves no listener, no timer, no menu', behaviour.checkGroupTeardown);
behave('a focus the browser does not show: no highlight, no item opened', behaviour.checkFocusNotShown);

test('no errors or Vue warnings', () => {
    assert.deepEqual(errors, []);
});
