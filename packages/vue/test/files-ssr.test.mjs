import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Vue, errors, h, kit, settle, teardown } from './support/dom.mjs';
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
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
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
        const problems = [];
        const heard = [];
        const client = Vue.createSSRApp({ render: () => page(h, kit, (value) => heard.push(value)) });
        client.config.warnHandler = (message) => problems.push(message);
        client.config.errorHandler = (error) => problems.push(String(error));
        client.mount(host);
        await settle();
        await wait(60);
        assert.deepEqual(problems, [], 'no hydration mismatch');
        await checks[`checkHydrated${Name}`](host, { play: (el, steps) => playFiles(el, steps, { wait }), wait, heard, run: async (fn) => fn() });
        assert.deepEqual(problems, []);
        client.unmount();
        host.remove();
    });
}

test('no errors or Vue warnings', () => assert.deepEqual(errors.map(String), []));
