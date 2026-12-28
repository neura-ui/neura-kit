import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import '../support/transform-ts.mjs';
import { Alpine, cleanup, data, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { stubLayout, stubRoom } from '../../../packages/shared/test/live.mjs';

/**
 * A page left without a full load (wire:navigate), or a component a morph takes away: what a
 * component listens to on the window, the document or the screen's width must go with it. Left
 * there, it holds the whole page it was on, and answers for one that is no longer there.
 */

const KIT = new URL('../../../packages/laravel/resources/', import.meta.url);
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;

/** What listens beyond the components, `once` aside: those go by themselves. */
const live: Array<{ target: unknown; type: string; fn: unknown; capture: boolean }> = [];
const capture = (options: any) => !!(typeof options === 'object' ? options?.capture : options);
function watch(target: any): any {
    const add = target.addEventListener?.bind(target);
    const remove = target.removeEventListener?.bind(target);
    target.addEventListener = (type: string, fn: unknown, options?: any) => {
        if (!options?.once) {
            const entry = { target, type, fn, capture: capture(options) };
            live.push(entry);
            options?.signal?.addEventListener('abort', () => live.includes(entry) && live.splice(live.indexOf(entry), 1));
        }
        add?.(type, fn, options);
    };
    target.removeEventListener = (type: string, fn: unknown, options?: any) => {
        const at = live.findIndex((entry) => entry.target === target && entry.type === type && entry.fn === fn && entry.capture === capture(options));
        if (at >= 0) live.splice(at, 1);
        remove?.(type, fn, options);
    };
    return target;
}

stubLayout(window);
stubRoom(window);
(window as any).t = (key: string) => key;
(window as any).matchMedia = (query: string) => watch({ media: query, matches: false });
const themed: Array<() => void> = [];
(window as any).Livewire = {
    // As Livewire's own: gives what stops it.
    on: (_event: string, fn: () => void) => {
        themed.push(fn);
        return () => void themed.splice(themed.indexOf(fn), 1);
    },
};

await import('../../../packages/laravel/resources/js/features/forms/color-picker.ts');
await import('../../../packages/laravel/resources/js/features/forms/emoji-picker.ts');
await import('../../../packages/laravel/resources/js/features/forms/date-reel.ts');
await import('../../../packages/laravel/resources/js/features/overlays/spotlight.ts');
for (const name of ['anchor', 'focus', 'collapse', 'intersect']) {
    const plugin: any = await import(`@alpinejs/${name}`);
    Alpine.plugin(typeof plugin.default === 'function' ? plugin.default : plugin.default.default);
}
Alpine.magic('persist', () => (value: unknown) => ({ as: () => value }));
start();
await settle();

// What Alpine and the kit listen to once for all is there from here on.
watch(window);
watch(document);

after(teardown);
afterEach(async () => {
    await cleanup();
    assert.deepEqual(errors.splice(0), []);
});

/** Two of each in a page's own component: what they share by mistake is on that one. */
const page = (inside: string) => `<main x-data="{ page: true }">${inside}</main>`;
const listening = () => live.map((entry) => entry.type).sort();

for (const [name, slots] of [
    ['select: default', ['click', 'resize']],
    ['autocomplete: default', []],
    ['color picker: default', ['click', 'reset']],
    ['emoji picker: default', ['click']],
    ['layout: collapsable', ['change', 'change']],
] as const) {
    test(`${name}: two on a page, each takes its listeners with it`, async () => {
        const root = await mount(page(blade(name) + blade(name)));
        const own = listening().filter((type) => (slots as readonly string[]).includes(type));
        assert.ok(own.length >= slots.length * 2, `${name} listens to ${listening()}`);
        assert.deepEqual(Object.keys(data(root)).filter((key) => key !== 'page'), [], 'nothing of theirs is written on the page');

        await cleanup();
        assert.deepEqual(listening(), []);
    });
}

test('select: one taken away, the other still closes when the page is pressed', async () => {
    const root = await mount(page(blade('select: default') + blade('select: default')));
    const [first, last] = [...root.children] as HTMLElement[];
    const kept = data(last);
    first.remove();
    await settle();
    kept.open = true;
    await settle();
    root.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await settle();
    assert.equal(kept.open, false);
});

test('spotlight: the theme command is heard by the page in place only', async () => {
    const drawn = '<div x-data="neuraSpotlight({ results: [] })"></div>';
    await mount(drawn);
    assert.equal(themed.length, 1);
    await cleanup();
    await mount(drawn);
    assert.equal(themed.length, 1);
    await cleanup();
    assert.equal(themed.length, 0);
});

test('date reel: a page brought back as it was drawn has its reels once', async () => {
    const html = blade('date reel: default');
    const stage = (root: HTMLElement) => root.querySelector('.nk-reel-stage')!;
    const { innerHTML, children } = stage(await mount(html));
    const drawn = children.length;
    assert.ok(drawn > 1, 'the reels are drawn');
    await cleanup();

    const back = html.replace(/(<div class="nk-reel-stage"[^>]*>)/, (tag) => tag + innerHTML);
    assert.notEqual(back, html);
    assert.equal(stage(await mount(back)).children.length, drawn);
});

/**
 * Alpine puts a value written to a name no component has on the outermost one of the page,
 * where every component of it writes in turn: a cleanup kept there is the last one's only.
 */
test('what a component keeps for itself is named in it', () => {
    // Named by the component around them, which they are made for.
    const theirs: Record<string, string[]> = {
        'views/neura/accordion/item.blade.php': ['active'],
        'js/features/forms/natural-date/index.ts': ['naturalPreview'],
    };
    const files = ['js', 'views'].flatMap((folder) =>
        readdirSync(new URL(`${folder}/`, KIT), { recursive: true, encoding: 'utf8' }).map((file) => `${folder}/${file.replaceAll('\\', '/')}`));
    let read = 0;

    for (const file of files) {
        if (!/\.(ts|blade\.php)$/.test(file) || file.endsWith('.d.ts')) continue;
        const source = readFileSync(new URL(file, KIT), 'utf8');
        const written = new Set([...source.matchAll(/\bthis(?: as any\))?\.([\w$]+)\s*(?:=(?![=>])|\?\?=|\|\|=)/g)].map((match) => match[1]));
        if (!written.size) continue;
        read++;
        // Without what is read or written through `this`, a name that is left is where it is declared.
        const rest = source.replace(/\bthis(?: as any\))?\.[\w$]+/g, '');
        const unnamed = [...written].filter((name) => !new RegExp(`(?<![\\w.$])${name.replaceAll('$', '\\$')}\\s*[!?]?\\s*(?::|\\(|,|;|=(?!=))`).test(rest));
        assert.deepEqual(unnamed, theirs[file] ?? [], `${file} writes names it does not declare`);
    }
    assert.ok(read > 60, `${read} files read`);
});
