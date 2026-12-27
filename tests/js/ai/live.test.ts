import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { likeABrowser, stubLines, stubMedia } from '../../../packages/shared/test/live.mjs';

/**
 * The AI widgets under a server that renders them again, as Livewire does: the views keep
 * `x-data` the same from one render to the next and carry what changed in the root's
 * `data-live`, which Livewire rewrites. The widget is then the same component, given only
 * what changed: what the user opened or closed stays so, the done event is sent once and
 * names the query shown, new to-do items keep the current given with them. (Livewire's own
 * morph is checked in a browser, under Livewire 3.7, 3.8 and 4.)
 */

const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;

stubMedia(window).reset({ reduced: false });
likeABrowser(window);
stubLines(window);
await import('../../../packages/laravel/resources/js/features/ai/thinking-state.ts');
await import('../../../packages/laravel/resources/js/features/ai/web-search.ts');
await import('../../../packages/laravel/resources/js/features/ai/todo-list.ts');
start();
after(teardown);

const events: Array<{ name: string; detail: any }> = [];
for (const name of ['web-search-done', 'todo-list-done']) document.addEventListener(name, (event) => events.push({ name, detail: (event as CustomEvent).detail }));

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A new render of the view: its props, with `changes` over them, in data-live. */
async function render(root: HTMLElement, changes: Record<string, unknown>): Promise<void> {
    const live = JSON.parse(root.getAttribute('data-live') ?? '{}');
    root.setAttribute('data-live', JSON.stringify({ ...live, ...changes }));
    await settle();
}

/** The component's own data (Alpine.$data gives a new proxy each time). */
const own = (root: HTMLElement) => (root as any)._x_dataStack[0];

const sites = (root: HTMLElement) => [...root.querySelectorAll('.nk-ws-site')].map((li) => `${li.querySelector('.nk-ws-site-title')?.textContent}:${li.getAttribute('data-state')}`);

test('web search: a new render reaches the widget, which stays shut, and is done once, with the query shown', async () => {
    events.length = 0;
    const root = await mount(blade('web search: a query, sources in each state'));
    const component = own(root);
    root.querySelector<HTMLElement>('.nk-ws-chevron')!.click();
    await settle();
    assert.equal(root.querySelector('.nk-ws-chevron')!.getAttribute('aria-expanded'), 'false');

    const done = [
        { title: 'Neura', url: 'neura.dev', state: 'done' },
        { title: 'Docs', url: 'docs.neura.dev', state: 'done' },
        { title: 'Late', url: 'late.dev', state: 'done' },
    ];
    await render(root, { sources: done, query: 'neura ui', done: true });
    assert.equal(own(root), component, 'the same component, not one made again');
    assert.deepEqual(sites(root), ['Neura:done', 'Docs:done', 'Late:done']);
    assert.equal(root.getAttribute('data-state'), 'done');
    assert.equal(root.querySelector('.nk-ws-chevron')!.getAttribute('aria-expanded'), 'false', 'still shut');

    await render(root, { sources: done, query: 'neura ui', done: true });
    await render(root, { sources: [...done], query: 'neura ui', done: true, open: false });
    assert.deepEqual(events.map((event) => [event.name, event.detail.query]), [['web-search-done', 'neura ui']], 'one event, the query shown');
    await cleanup();
});

test('web search: the app that calls sync() itself may give the query', async () => {
    events.length = 0;
    const root = await mount(blade('web search: a query, sources in each state'));
    (root as any)._x_dataStack[0].sync({ query: 'by hand', done: true });
    await settle();
    assert.deepEqual(events.map((event) => [event.name, event.detail.query]), [['web-search-done', 'by hand']]);
    await cleanup();
});

test('web search: a new query alone leaves the play as it runs', async () => {
    // Its second source comes done, which the play draws pending until its turn.
    const root = await mount(blade('web search: playing, its own pace'));
    await wait(700);
    await settle();
    const running = sites(root);
    assert.deepEqual(running, ['One:loading', 'Two:pending']);
    await render(root, { query: 'tailwind css' });
    assert.deepEqual(sites(root), running, 'not started again');
    await cleanup();
});

test('to-do list: new items keep the current given with them, and the list stays folded', async () => {
    events.length = 0;
    const root = await mount(blade('todo list: labels, one current'));
    root.querySelector<HTMLElement>('.nk-todo-head')!.click();
    await settle();
    assert.ok(root.classList.contains('nk-todo-collapsed-card'));

    await render(root, { items: [{ label: 'Parse the request' }, { label: 'Draft the view' }, { label: 'Wire it up' }, { label: 'Ship it' }], current: 1 });
    assert.equal(root.querySelector('.nk-roll-count')!.textContent, '1/4');
    assert.ok(root.classList.contains('nk-todo-collapsed-card'), 'still folded');

    await render(root, { current: 4 });
    await render(root, { current: 4, done: true });
    assert.equal(root.querySelector('.nk-roll-count')!.textContent, '4/4');
    assert.deepEqual(events.map((event) => event.name), ['todo-list-done']);
    await cleanup();
});

test('thinking state: new steps, then done, as the server renders them', async () => {
    const root = await mount(blade('thinking state: reasoning, two shown'));
    const component = own(root);
    const steps = ['Reading the question', 'Looking at the views', 'Writing the answer', 'Checking it twice'];
    await render(root, { steps, revealed: 4 });
    await wait(40);
    await settle();
    assert.equal(root.querySelectorAll('.nk-tr-sentence').length, 4);
    assert.match(root.querySelector('.nk-tr-header')!.textContent!, /Thinking/);

    await render(root, { steps, done: true, duration: 6 });
    assert.equal(own(root), component, 'the same component, not one made again');
    assert.match(root.querySelector('.nk-tr-header')!.textContent!.replace(/\s+/g, ' '), /Thought for 6s/);
    assert.equal(root.querySelector('.nk-tr-header')!.getAttribute('aria-expanded'), 'false');
    await cleanup();
    assert.deepEqual(errors, []);
});
