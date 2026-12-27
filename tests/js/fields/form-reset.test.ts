import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanup, data, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { likeABrowser, stubMedia, stubMotion } from '../../../packages/shared/test/live.mjs';

/**
 * A form set back (its reset button): the fields that show a text and post a hidden one show
 * again what they post, the value they began with, or the app's (x-model).
 */

const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html.trim() as string;

stubMedia(window);
stubMotion(window);
likeABrowser(window);
const FORMS = '../../../packages/laravel/resources/js/features/forms/';
for (const name of ['number-field', 'color-picker', 'phone-input', 'mention-input']) await import(`${FORMS}${name}.ts`);
start();
after(teardown);
afterEach(cleanup);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const posted = (form: Element) => [...form.querySelectorAll<HTMLInputElement>('[name]')].map((field) => field.value).join(' & ');
const FIELD = '.nk-num-input, textarea, input[data-slot=control], input[type=tel]';

async function typed(html: string, text: string) {
    const root = await mount(html);
    await wait(20);
    await settle();
    const form = (root.matches('form') ? root : root.querySelector('form')) as HTMLFormElement;
    const field = form.querySelector(FIELD) as HTMLInputElement;
    const seen = () => [field.value, posted(form)];
    const first = seen();
    field.value = text;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.dispatchEvent(new Event('blur'));
    await wait(20);
    await settle();
    const then = seen();
    form.reset();
    await wait(30);
    await settle();
    return { root, first, then, last: seen() };
}

for (const [name, text, sent] of [
    ['number field: guests', '4', '4'],
    ['color picker: a token, a name', '#00ff00', '#00ff00'],
    ['phone input: a name, France', '612345678', '+33612345678'],
    ['mention input: a value with mentions', 'Bye', 'Bye & Bye'],
]) {
    test(`${name}: back to what it began with, shown and posted`, async () => {
        const { first, then, last } = await typed(`<form>${blade(name)}</form>`, text);
        assert.equal(then[1], sent);
        assert.notDeepEqual(first, then);
        assert.deepEqual(last, first);
        assert.deepEqual(errors, []);
    });
}

test("the app's own value stays, shown and posted", async () => {
    for (const [name, value, text, sent] of [
        ['phone input: x-model', '+447911123456', '7911000000', '+447911000000'],
        ['color picker: x-model', '#ff0000', '#00ff00', '#00ff00'],
    ]) {
        const html = blade(name);
        const model = /x-model="(\w+)"/.exec(html)![1];
        const { root, first, then, last } = await typed(`<div x-data="{ ${model}: '${value}' }"><form>${html}</form></div>`, text);
        assert.notDeepEqual(first, then, name);
        assert.deepEqual(last, then, name);
        assert.equal(data(root)[model], sent, name);
        await cleanup();
    }
    assert.deepEqual(errors, []);
});
