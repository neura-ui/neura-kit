import { after, test } from 'node:test';
import assert from 'node:assert/strict';

/**
 * Alpine started before the kit's features registered (bootstrap.js, or a <script> above
 * @vite). Here the kit's Alpine timing module was evaluated first, as when the build puts
 * it in a chunk of its own: it sees `alpine:init`, but the features come too late for the
 * first walk. kit.ts says so once its eager features are in.
 */

const warnings: string[] = [];
const { warn } = console;
console.warn = (...args: unknown[]) => { warnings.push(String(args[0])); };

const dom = await import('../support/alpine-dom.ts');
const { ALPINE_STARTED_AHEAD, warnIfStartedAhead } = await import('../../../packages/laravel/resources/js/runtime/start.ts');
const { hasAlpineStarted } = await import('../../../packages/laravel/resources/js/runtime/alpine.ts');

after(async () => {
    console.warn = warn;
    await dom.teardown();
});

test('the kit says Alpine started ahead of it', async () => {
    warnIfStartedAhead();
    assert.deepEqual(warnings, [], 'quiet before Alpine starts');

    document.body.innerHTML = '<div x-data="{ ready: true }"></div>';
    dom.start();
    await dom.settle();

    assert.equal(hasAlpineStarted(), true);
    warnIfStartedAhead();
    assert.deepEqual(warnings, [ALPINE_STARTED_AHEAD]);
    assert.match(ALPINE_STARTED_AHEAD, /resources\/js\/app\.js/);
});
