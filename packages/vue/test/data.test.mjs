import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanup, errors, h, kit, render, settle, teardown, Vue, wait } from './support/dom.mjs';
import { likeABrowser, play, stubMedia, stubRows } from '../../shared/test/live.mjs';
import { checkDataState, clipboard, dataCase, dataStates } from '../../shared/test/data.mjs';
import * as behaviour from '../../shared/test/data-behaviour.mjs';

/**
 * The data widgets against the Blade views as Alpine runs them (tests/fixtures/data-states.json,
 * from tests/js/parity/data-states.test.ts): each state drawn from its described case, played,
 * then checked (shared/test/data.mjs).
 */

const media = stubMedia(window);
likeABrowser(window);
stubRows(window);
const copied = clipboard(window);
const COMPONENTS = { 'json-viewer': kit.JsonViewer, 'activity-rings': kit.ActivityRings, tree: kit.Tree };
const draw = (entry, props) => h(COMPONENTS[entry.component], props, entry.slot ? { default: () => entry.slot } : undefined);

afterEach(async () => {
    document.activeElement?.blur?.();
    await cleanup();
    media.reset();
});
after(teardown);

for (const state of dataStates()) {
    test(`data: ${state.name}`, async () => {
        media.reset({ reduced: !!state.reduced });
        copied.events.length = 0;
        copied.fail(state.clipboard === 'fail');
        const entry = dataCase(state.case);
        const { host } = await render(() => draw(entry, entry.props));
        await wait(20);
        await play(host.firstElementChild, state.steps, { wait });
        await wait(10);
        checkDataState(state, host.firstElementChild, { events: [...copied.events] });
    });
}

const drive = {
    async mount(name, props) {
        const given = Vue.shallowRef(props);
        const { host, app } = await render(() => h(kit[name], given.value));
        await wait(20);
        return {
            current: () => host.firstElementChild,
            update: async (next) => {
                given.value = next;
                await settle();
                await wait(10);
            },
            unmount: () => app.unmount(),
        };
    },
    click: async (el) => {
        el.click();
        await settle();
    },
    key: async (el, name) => {
        const event = new window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
        el.dispatchEvent(event);
        await settle();
        return event;
    },
    enter: async (el) => {
        el.dispatchEvent(new window.MouseEvent('mouseover', { bubbles: true }));
        el.dispatchEvent(new window.MouseEvent('mouseenter', { bubbles: false }));
        await settle();
    },
    leave: async (el) => {
        el.dispatchEvent(new window.MouseEvent('mouseout', { bubbles: true }));
        el.dispatchEvent(new window.MouseEvent('mouseleave', { bubbles: false }));
        await settle();
    },
    drag: async (el, type, y = 0) => {
        el.getBoundingClientRect = () => ({ x: 0, y: 0, top: 0, left: 0, right: 200, bottom: 32, width: 200, height: 32, toJSON() {} });
        const event = new window.MouseEvent(type, { bubbles: true, cancelable: true, clientY: y, relatedTarget: null });
        el.dispatchEvent(event);
        await settle();
        return event;
    },
    pause: wait,
};
const behave = (name, check) => test(name, () => check(drive));

behave('json: a key with a dot is its own row', behaviour.checkJsonDottedKeys);
behave('json: Enter and Space on a button are the button\'s', behaviour.checkJsonButtonKeys);
behave('json: JSON text decoded, its {} an object', behaviour.checkJsonText);
behave('json: new data keeps what the user opened', behaviour.checkJsonNewData);
behave('rings: a goal pointed at dims the other rings too', behaviour.checkRingsHoverDims);
behave('rings: a day and a goal reach the callbacks', behaviour.checkRingsCallbacks);
behave('rings: new goals and days reach the rings', behaviour.checkRingsNewData);
behave('rings: a colour as given, named or none', behaviour.checkRingsColours);
behave('tree: code and plain files have their icons', behaviour.checkTreeIcons);
behave('tree: a folder is not dropped into its own branch', behaviour.checkTreeOwnBranch);
behave('tree: with only folders, a folder moved keeps its files', behaviour.checkTreeOnlyFolders);
behave("tree: the app's items stay as given, new items keep what is open", behaviour.checkTreeNewItems);

test('json: data the app changes in place reaches the viewer', async () => {
    const data = Vue.reactive({ user: { name: 'Ada' } });
    const { host } = await render(() => h(kit.JsonViewer, { data, defaultExpandDepth: 2 }));
    await wait(20);
    data.user.age = 36;
    await settle();
    await wait(10);
    assert.deepEqual([...host.querySelectorAll('.nk-json-key')].map((k) => k.textContent), ['root', 'user', 'name', 'age']);
});

test('no errors or Vue warnings', () => {
    assert.deepEqual(errors, []);
});
