import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanup, errors, h, kit, quietly, render, settle, teardown, Vue } from './support/dom.mjs';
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
        await render(() => h(kit.Fonts, settings));
    }));

test('the text drawn by hand hears of a change, and only of a change', async () => {
    const settings = Vue.ref(null);
    await render(() => settings.value && h(kit.Fonts, settings.value));
    await behaviour.saysItChanged(async (next) => {
        settings.value = next;
        await settle();
    });
});

test('on the server', async () => {
    const { renderToString } = await import('vue/server-renderer');

    // A refused setting throws, and Vue says so too.
    await quietly(() => behaviour.onTheServer((settings) => renderToString(Vue.createSSRApp({ render: () => h(kit.Fonts, settings) }))));
});
