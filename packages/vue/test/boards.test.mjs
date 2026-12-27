import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Vue, errors, h, kit, settle, teardown } from './support/dom.mjs';
import { boardsPage } from './support/boards.mjs';
import { checkHydratedBoards, checkServerBoards } from '../../shared/test/boards-ssr.mjs';

after(teardown);

test('the kanban and the wizard: what the server draws, hydrated without a mismatch, then used', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/boards.mjs', import.meta.url))], { encoding: 'utf8' });
    checkServerBoards(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const problems = [];
    const heard = [];
    const client = Vue.createSSRApp({ render: boardsPage(kit, h, (step) => heard.push(step)) });
    client.config.warnHandler = (message) => problems.push(message);
    client.config.errorHandler = (error) => problems.push(String(error));
    client.mount(host);
    await settle();
    assert.deepEqual(problems, [], 'no hydration mismatch');
    const wait = async (ms) => {
        await new Promise((resolve) => setTimeout(resolve, ms));
        await settle();
    };
    await checkHydratedBoards(host, {
        heard,
        wait,
        call: async (fn) => {
            fn();
            await settle();
        },
    });
    client.unmount();
    host.remove();
    assert.deepEqual([problems, errors], [[], []]);
});
