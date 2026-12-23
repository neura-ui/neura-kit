import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanup, errors, h, kit, render, teardown } from './support/dom.mjs';
import { likeABrowser, play, stubMedia, stubMotion } from '../../shared/test/live.mjs';
import * as behaviour from '../../shared/test/morph-behaviour.mjs';

/**
 * The kit's popup motion as the package starts it (shared/test/morph-behaviour.mjs): a menu
 * grows out of its trigger and shrinks back, a tooltip does not, nor anything with motion
 * reduced, and it is started once on a page.
 */

const media = stubMedia(window);
const motion = stubMotion(window);
likeABrowser(window);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

afterEach(async () => {
    document.activeElement?.blur?.();
    await cleanup();
    media.reset();
});
after(teardown);

const dropdown = () =>
    h(kit.Dropdown, null, {
        button: () => h('button', { type: 'button' }, 'Options'),
        default: () => [h(kit.DropdownItem, null, () => 'Rename'), h(kit.DropdownItem, null, () => 'Share')],
    });
const KINDS = {
    dropdown,
    'two dropdowns': () => h('div', null, [dropdown(), dropdown()]),
    tooltip: () => h(kit.Tooltip, { content: 'Copy the link', delay: 0 }, { default: () => h('button', { type: 'button' }, 'Share') }),
};

const drive = {
    motion,
    media,
    pause,
    async mount(kind) {
        const { host } = await render(() => KINDS[kind]());
        await pause(20);
        return host;
    },
    play: (el, steps) => play(el, steps, { wait: pause }),
};

test('a menu grows out of its trigger as it opens, and shrinks back into it as it shuts', () => behaviour.checkMorphGrowsAndShrinks(drive));
test('a tooltip does not grow', () => behaviour.checkMorphLeavesTooltips(drive));
test('nothing grows with motion reduced', () => behaviour.checkMorphStillWhenReduced(drive));
test('the motion is started once on a page', () => behaviour.checkMorphOncePerPage(drive));

test('no errors or Vue warnings', () => {
    assert.deepEqual(errors, []);
});
