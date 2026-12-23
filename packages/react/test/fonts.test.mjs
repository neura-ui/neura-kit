import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { renderToString } from 'react-dom/server';
import { cleanup, errors, h, kit, render, teardown } from './support/dom.mjs';
import * as behaviour from '../../shared/test/fonts-behaviour.mjs';

/** <Fonts> against what Laravel writes for the same settings (shared/test/fonts-behaviour.mjs). */

afterEach(cleanup);
after(async () => {
    await teardown();
    assert.deepEqual(errors, []);
});

test('the style sheet and the link Laravel writes, for every setting', () =>
    behaviour.everySetting(async (settings) => {
        await cleanup();
        await render(h(kit.Fonts, settings));
    }));

test('the text drawn by hand hears of a change, and only of a change', async () => {
    let page;
    await behaviour.saysItChanged(async (settings) => (page ? page.rerender(h(kit.Fonts, settings)) : (page = await render(h(kit.Fonts, settings)))));
});

test('on the server', () => behaviour.onTheServer((settings) => renderToString(h(kit.Fonts, settings))));
