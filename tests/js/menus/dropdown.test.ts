import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { likeABrowser, stubLayout } from '../../../packages/shared/test/live.mjs';
import { DROPDOWN_CHECKS } from '../../../packages/shared/test/dropdown-behaviour.mjs';
import { followTrigger, menuTrigger } from '../../../packages/laravel/resources/js/shared/menu-trigger.ts';

/** The Blade dropdown with the keyboard (packages/shared/test/dropdown-behaviour.mjs), and what opens a menu. */
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));

stubLayout(window);
likeABrowser(window);
await import('../../../packages/laravel/resources/js/features/overlays/dropdown.ts');
for (const name of ['anchor', 'focus']) {
    const module: any = await import(`@alpinejs/${name}`);
    Alpine.plugin(typeof module.default === 'function' ? module.default : module.default.default);
}
start();
after(teardown);
afterEach(async () => {
    await cleanup();
    assert.deepEqual(errors.splice(0), []);
});

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const drive = {
    async run(fn: () => unknown) {
        await fn();
        await settle();
    },
    async mount(name: string) {
        const root = await mount(markup.find((entry: any) => entry.name === name).html);
        await settle();

        return root;
    },
};

for (const [name, check] of Object.entries(DROPDOWN_CHECKS)) test(name, () => check(drive as any));

test('without a button in it, Livewire’s answer keeps the Tab stop, and the focus on it', async () => {
    // Livewire draws the answer with what Alpine binds, then takes off what the answer lacks.
    const answer = async (name: string) => {
        const root = await drive.mount(name);
        await wait(40);
        const to = document.createElement('div');
        to.innerHTML = markup.find((entry: any) => entry.name === name).html;
        for (const selector of ['[x-data]', '.rounded-field']) (Alpine as any).cloneNode(root.querySelector(selector), to.querySelector(selector));

        return to.querySelector('.rounded-field')!.getAttribute('tabindex');
    };
    assert.equal(await answer('dropdown: position, slot attributes, wrapper class'), '0');
    assert.equal(await answer('dropdown: disabled'), '-1');
    assert.equal(await answer('dropdown: default'), null, 'the button it was given has its own');
});

test('a disabled menu says so on the kit’s button too, which says of itself that it is not', async () => {
    const around = document.createElement('div');
    around.innerHTML = '<button aria-disabled="false">Go</button>';
    const button = around.querySelector('button')!;
    let disabled = false;
    const trigger = followTrigger(around, () => ({ open: false, disabled }));
    assert.equal(button.getAttribute('aria-disabled'), 'false');
    disabled = true;
    trigger.update();
    assert.equal(button.getAttribute('aria-disabled'), 'true');
    // As a Livewire answer writes it.
    button.setAttribute('aria-disabled', 'false');
    await settle();
    assert.equal(button.getAttribute('aria-disabled'), 'true');
    disabled = false;
    trigger.update();
    assert.equal(button.getAttribute('aria-disabled'), null);
    trigger.stop();
    assert.equal(button.outerHTML, '<button>Go</button>', 'nothing left on it');
});

test('what opens a menu: the button that is shown, else the first, else the element around', () => {
    const around = document.createElement('div');
    around.innerHTML = '<button hidden>Phone</button><button>Desktop</button><button tabindex="-1">Not a stop</button>';
    const [phone, desktop] = around.querySelectorAll('button');
    phone.getClientRects = desktop.getClientRects = () => [] as any;
    assert.ok(menuTrigger(around) === phone);
    desktop.getClientRects = () => [{}] as any;
    assert.ok(menuTrigger(around) === desktop);
    around.innerHTML = '<span>Go</span><input type="hidden"><button tabindex="-1">Not a stop</button>';
    assert.ok(menuTrigger(around) === around);
});
