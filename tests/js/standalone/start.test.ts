import { after, test } from 'node:test';
import assert from 'node:assert/strict';

/**
 * Without Livewire, the app starts Alpine after the kit's module, as resources/js/app.js
 * does once the Vite plugin has put standalone.ts first in it. The kit's factories are
 * registered on `alpine:init`, so the app's start finds them, the app's own components
 * work, Alpine starts once, and the kit says nothing.
 */

const warnings: unknown[][] = [];
const errors: unknown[][] = [];
const { warn, error } = console;
console.warn = (...args: unknown[]) => { warnings.push(args); };
console.error = (...args: unknown[]) => { errors.push(args); };

const dom = await import('../support/alpine-dom.ts');
const { expectAlpine, warnIfStartedAhead } = await import('../../../packages/laravel/resources/js/runtime/start.ts');
const { hasAlpineStarted } = await import('../../../packages/laravel/resources/js/runtime/alpine.ts');

// An eager feature of the kit: it registers neuraToast on alpine:init.
await import('../../../packages/laravel/resources/js/features/system/toast.ts');

expectAlpine(20);

after(async () => {
    console.warn = warn;
    console.error = error;
    await dom.teardown();
});

test('the app starts Alpine after the kit, and both find their components', async () => {
    const Alpine = (window as any).Alpine;
    let starts = 0;
    document.addEventListener('alpine:init', () => { starts++; });

    document.body.innerHTML = `
        <div id="toasts" x-data="neuraToast({ position: 'bottom-end' })"></div>
        <div id="counter" x-data="appCounter"><span x-text="count"></span></div>`;

    assert.equal(hasAlpineStarted(), false);
    warnIfStartedAhead(); // what kit.ts does: Alpine has not walked the page yet

    // What app.js does after the kit's module: its own component, then start.
    Alpine.data('appCounter', () => ({ count: 41 }));
    dom.start();
    await dom.settle();

    assert.equal(hasAlpineStarted(), true);
    assert.equal(starts, 1);
    assert.deepEqual(dom.data(document.getElementById('toasts')!).toasts, [], 'the kit factory ran');
    assert.equal(document.querySelector('#counter span')!.textContent, '41', "the app's component ran");

    await new Promise((resolve) => setTimeout(resolve, 60));
    assert.deepEqual(warnings, [], 'no warning once Alpine started');
    assert.deepEqual(errors, [], 'nothing waits for Livewire');
});
