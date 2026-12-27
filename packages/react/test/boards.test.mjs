import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { act, errors, h, kit, teardown } from './support/dom.mjs';
import { boardsPage } from './support/boards.mjs';
import { checkHydratedBoards, checkServerBoards } from '../../shared/test/boards-ssr.mjs';

const { hydrateRoot } = await import('react-dom/client');
after(teardown);

test('the kanban and the wizard: what the server draws, hydrated without a mismatch, then used', async () => {
    const html = execFileSync(process.execPath, [fileURLToPath(new URL('./support/boards.mjs', import.meta.url))], { encoding: 'utf8' });
    checkServerBoards(html);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.appendChild(host);
    const recovered = [];
    const heard = [];
    let root;
    await act(async () => {
        root = hydrateRoot(host, boardsPage(h, kit, (step) => heard.push(step)), { onRecoverableError: (error) => recovered.push(String(error)) });
    });
    assert.deepEqual(recovered, [], 'no hydration mismatch');
    const wait = async (ms) => {
        for (let i = 0; i < 4; i++) await act(() => new Promise((resolve) => setTimeout(resolve, ms / 4)));
    };
    await checkHydratedBoards(host, { call: (fn) => act(async () => fn()), wait, heard });
    await act(async () => root.unmount());
    host.remove();
    assert.deepEqual(errors, []);
});
