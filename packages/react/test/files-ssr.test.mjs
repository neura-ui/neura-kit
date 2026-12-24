import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { act, errors, h, kit, teardown } from './support/dom.mjs';
import { PAGES } from './support/files-page.mjs';
import { likeABrowser, stubMotion, widePage } from '../../shared/test/live.mjs';
import { namedObjects, playFiles, stubObjectUrls } from '../../shared/test/file-gestures.mjs';
import * as checks from '../../shared/test/files-ssr.mjs';

/** The dropzone and the file manager drawn by a server, then hydrated without a mismatch (shared/test/files-ssr.mjs). */

likeABrowser(window);
const motion = stubMotion(window);
widePage(window);
namedObjects(window);
stubObjectUrls(window);
const { hydrateRoot } = await import('react-dom/client');
const wait = (ms) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));
after(teardown);

for (const [name, page] of Object.entries(PAGES)) {
    const Name = name[0].toUpperCase() + name.slice(1);
    test(`${name}: drawn by a server, then hydrated`, async () => {
        motion.reset();
        const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/files-page.mjs', import.meta.url)), name], { encoding: 'utf8' });
        checks[`checkServer${Name}`](html);
        const host = document.createElement('div');
        host.innerHTML = html;
        document.body.appendChild(host);
        const recovered = [];
        const heard = [];
        let root;
        await act(async () => {
            root = hydrateRoot(host, page(h, kit, (value) => heard.push(value)), { onRecoverableError: (error) => recovered.push(String(error)) });
        });
        await wait(60);
        assert.deepEqual(recovered, [], 'no hydration mismatch');
        await checks[`checkHydrated${Name}`](host, { play: (el, steps) => playFiles(el, steps, { wrap: (fn) => act(fn), wait }), wait, heard, run: (fn) => act(async () => fn()) });
        await act(async () => root.unmount());
        host.remove();
    });
}

test('no errors or React warnings', () => assert.deepEqual(errors, []));
