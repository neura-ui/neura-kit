import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { likeABrowser, stubLines, stubMedia } from '../../../packages/shared/test/live.mjs';

/**
 * The web search's sources, as Alpine draws them: a done source with an address is a link to
 * its page (a tab stop, which Enter presses), https:// before an address without a scheme, so an
 * address like `javascript:…` stays a harmless one; a source not done, or with no address, has
 * no href, so no tab stop. The link gains its href once its source is done. Pressing the link
 * opens the page once (the row's click opens it; the link holds its own back).
 */

const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = markup.find((entry: any) => entry.name === 'web search: a query, sources in each state').html as string;

stubMedia(window).reset({ reduced: false });
likeABrowser(window);
stubLines(window);
await import('../../../packages/laravel/resources/js/features/ai/web-search.ts');
start();
after(teardown);

const opened: string[] = [];
(window as any).open = (...args: unknown[]) => {
    opened.push(args.join(' | '));
    return null;
};

const attribute = (text: string) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

/** The view's markup, given these sources. */
const withSources = (sources: unknown[]) =>
    blade.replace(/data-live="[^"]*"/, `data-live="${attribute(JSON.stringify({ sources, query: 'neura', open: true, done: false }))}"`);

const sources = [
    { title: 'Neura', url: 'neura.dev', state: 'done' },
    { title: 'Docs', url: 'https://docs.neura.dev', state: 'loading' },
    { title: 'Odd', url: 'javascript:alert(1)', state: 'done' },
    { title: 'Bare', url: '', state: 'done' },
    { title: 'Number', url: 42, state: 'done' },
];

test('a done source with an address is a link to its page; the others have no href', async () => {
    const root = await mount(withSources(sources));
    const links = [...root.querySelectorAll<HTMLAnchorElement>('.nk-ws-site > a.nk-ws-link')];
    assert.deepEqual(links.map((a) => a.getAttribute('href')), ['https://neura.dev', null, 'https://javascript:alert(1)', null, 'https://42']);
    for (const a of links) {
        assert.equal(a.getAttribute('target'), '_blank');
        assert.equal(a.getAttribute('rel'), 'noopener noreferrer');
    }
    assert.equal(root.querySelector('.nk-ws-sep')!.getAttribute('aria-hidden'), 'true', 'the dot is not read out');

    root.setAttribute('data-live', JSON.stringify({ sources: sources.map((site) => ({ ...site, state: 'done' })), query: 'neura', open: true, done: false }));
    await settle();
    assert.deepEqual(links.map((a) => a.getAttribute('href')), ['https://neura.dev', 'https://docs.neura.dev', 'https://javascript:alert(1)', null, 'https://42'], 'the loading one gained its href once done');
    await cleanup();
});

test('the link pressed opens the page once, the row pressed too; a source not done opens nothing', async () => {
    opened.length = 0;
    const root = await mount(withSources(sources));
    const [neura, docs] = root.querySelectorAll<HTMLAnchorElement>('.nk-ws-link');
    const click = new window.MouseEvent('click', { bubbles: true, cancelable: true });
    neura.dispatchEvent(click);
    assert.equal(click.defaultPrevented, true, 'the link holds its own back');
    (root.querySelector('.nk-ws-site') as HTMLElement).click();
    docs.click();
    await settle();
    assert.deepEqual(opened, ['https://neura.dev | _blank | noopener,noreferrer', 'https://neura.dev | _blank | noopener,noreferrer']);
    await cleanup();
    assert.deepEqual(errors, []);
});
