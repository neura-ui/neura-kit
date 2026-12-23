import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ignore } from './dom.mjs';

/**
 * <Fonts>: the style sheet Laravel writes for the same settings (tests/fixtures/typography.json),
 * the link to the files, and the word sent to the text drawn by hand once they change.
 */

// The page asks for no file here.
ignore(/Failed to load external stylesheet/);

const { cases, refused } = JSON.parse(readFileSync(new URL('../../../tests/fixtures/typography.json', import.meta.url), 'utf8'));
const sheet = () => document.querySelector('style[data-neura-fonts]')?.textContent ?? '';
const link = () => document.querySelector('link[rel="stylesheet"]')?.getAttribute('href') ?? null;

/** `draw(settings)` renders <Fonts> in place of the last one, once the page has settled. */
export async function everySetting(draw) {
    for (const { settings, css, link: href } of cases) {
        await draw(settings);
        assert.equal(sheet(), css, JSON.stringify(settings));
        assert.equal(link(), href, JSON.stringify(settings));
    }
}

export async function saysItChanged(draw) {
    let heard = 0;
    const hear = () => heard++;
    window.addEventListener('neura:fonts', hear);

    try {
        await draw({ preset: 'geist', nonce: 'n1' });
        assert.equal(document.querySelector('style[data-neura-fonts]').getAttribute('nonce'), 'n1');
        const once = heard;
        assert.ok(once > 0, 'on its first drawing');
        await draw({ preset: 'geist', nonce: 'n1' });
        assert.equal(heard, once, 'the same settings: nothing to say');
        await draw({ preset: 'inter', nonce: 'n1' });
        assert.ok(heard > once);
    } finally {
        window.removeEventListener('neura:fonts', hear);
    }
}

/** On the server: `html(settings)` is the markup of <Fonts>. */
export async function onTheServer(html) {
    const drawn = await html({ preset: 'editorial', load: 'bunny' });
    assert.match(drawn, /<link[^>]+href="https:\/\/fonts\.bunny\.net\/css\?family=inter:/);
    assert.match(drawn, /--font-heading: "Newsreader Variable"/, 'not escaped');
    for (const settings of refused) await assert.rejects(async () => html(settings), /\[neura-kit\] typography\./, JSON.stringify(settings));
}
