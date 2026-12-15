import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

/**
 * With Livewire, Livewire starts Alpine and the kit only holds that start until its
 * features are ready (app.ts). The kit never starts Alpine itself, and still says so when
 * Livewire never shows up.
 */

GlobalRegistrator.register({ url: 'http://localhost/' });

const errors: string[] = [];
const { error } = console;
console.error = (...args: unknown[]) => { errors.push(String(args[0])); };

const { deferStart, whenLivewire } = await import('../../../resources/js/runtime/start.ts');

after(async () => {
    console.error = error;
    delete (window as any).Livewire;
    await GlobalRegistrator.unregister();
});

function fakeLivewire() {
    const livewire = { starts: 0, start() { this.starts++; } };
    return livewire;
}

test("Livewire's start waits for the features, and runs once", async () => {
    const livewire = fakeLivewire();
    let release!: () => void;
    const ready = new Promise<void>((resolve) => { release = resolve; });

    deferStart(livewire as any, ready);
    livewire.start();
    livewire.start();
    await Promise.resolve();
    assert.equal(livewire.starts, 0, 'held until the features are ready');

    release();
    await ready;
    await Promise.resolve();
    assert.equal(livewire.starts, 1);

    deferStart(livewire as any, ready);
    livewire.start();
    await Promise.resolve();
    assert.equal(livewire.starts, 1, 'wrapped once, started once');
});

test('the kit finds Livewire on window and hands it over', () => {
    const livewire = fakeLivewire();
    (window as any).Livewire = livewire;

    let found: unknown = null;
    whenLivewire((lw) => { found = lw; }, 50);

    assert.equal(found, livewire);
    assert.deepEqual(errors, []);
});

test('the kit reports a Livewire that never loads', async () => {
    delete (window as any).Livewire;

    let found = false;
    whenLivewire(() => { found = true; }, 30);
    await new Promise((resolve) => setTimeout(resolve, 120));

    assert.equal(found, false);
    assert.deepEqual(errors, ['[neura-kit] Livewire failed to load before start']);
});
