import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { teardown } from '../support/alpine-dom.ts';
import { followSide } from '../../../packages/shared/src/tooltip.ts';

after(teardown);

const box = (top: number, height: number) => ({ top, bottom: top + height, left: 0, right: 80, width: 80, height, x: 0, y: top, toJSON() {} });
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * The anchor first lands a tooltip below its trigger, then moves it above in the same frame
 * (the size it had hidden, then its own). React writes data-side on its next render, after
 * both moves: the side asked for last must be the one it lands on.
 */
test('followSide reports the last landing even before data-side is written', async () => {
    const trigger = document.createElement('span');
    const panel = document.createElement('span');
    panel.dataset.side = 'top';
    document.body.append(trigger, panel);
    trigger.getBoundingClientRect = () => box(32, 32) as DOMRect;
    let at = box(66, 28);
    panel.getBoundingClientRect = () => at as DOMRect;

    const asked: string[] = [];
    // Like a framework's state: data-side is not written until later.
    const observer = followSide(panel, () => trigger, (side) => asked.push(side));
    panel.style.top = '30px';
    await flush();
    at = box(-2, 28);
    panel.style.top = '-37px';
    await flush();
    assert.deepEqual(asked, ['bottom', 'top']);

    // A landing on the side already asked for asks nothing.
    panel.style.left = '1px';
    await flush();
    assert.deepEqual(asked, ['bottom', 'top']);
    // Hidden, it is not read.
    at = box(66, 28);
    panel.style.display = 'none';
    await flush();
    assert.deepEqual(asked, ['bottom', 'top']);
    observer.disconnect();
});

/**
 * `position` changes from top to bottom: the framework is about to draw bottom while data-side
 * still says top. The panel finds no room below and lands on top again: that must be said.
 */
test('followSide weighs a landing against the side about to be drawn', async () => {
    const trigger = document.createElement('span');
    const panel = document.createElement('span');
    panel.dataset.side = 'top';
    document.body.append(trigger, panel);
    trigger.getBoundingClientRect = () => box(32, 32) as DOMRect;
    panel.getBoundingClientRect = () => box(-2, 28) as DOMRect;

    const asked: string[] = [];
    const observer = followSide(panel, () => trigger, (side) => asked.push(side), 'bottom');
    panel.style.top = '-37px';
    await flush();
    assert.deepEqual(asked, ['top']);
    observer.disconnect();
});
