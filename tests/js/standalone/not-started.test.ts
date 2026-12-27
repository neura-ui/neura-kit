import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

/**
 * Without Livewire, nothing starts Alpine unless the app does. The kit warns once, with
 * what to add to resources/js/app.js, when a page that needs Alpine is left without it,
 * and stays quiet on a page with no Alpine component.
 */

GlobalRegistrator.register({ url: 'http://localhost/' });

const warnings: string[] = [];
const { warn } = console;
console.warn = (...args: unknown[]) => { warnings.push(String(args[0])); };

const { ALPINE_NOT_STARTED, expectAlpine } = await import('../../../packages/laravel/resources/js/runtime/start.ts');

after(async () => {
    console.warn = warn;
    await GlobalRegistrator.unregister();
});

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

test('a page with no Alpine component needs no Alpine', async () => {
    document.body.innerHTML = '<p>Static</p>';
    expectAlpine(10);
    await wait(40);

    assert.deepEqual(warnings, []);
});

test('a page with Alpine components gets one warning that says how to start Alpine', async () => {
    document.body.innerHTML = '<div x-data="{ open: false }"></div>';
    expectAlpine(10);
    await wait(40);

    assert.deepEqual(warnings, [ALPINE_NOT_STARTED]);
    assert.match(ALPINE_NOT_STARTED, /resources\/js\/app\.js/);
    assert.match(ALPINE_NOT_STARTED, /vendor\/neura-ui\/neura-kit\/packages\/laravel\/resources\/js\/alpine\.ts/);
    assert.match(ALPINE_NOT_STARTED, /Alpine\.start\(\)/);
});
