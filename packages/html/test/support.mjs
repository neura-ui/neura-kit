/**
 * A page for the built bundle: happy-dom, the markup of some snippets, a fetch that
 * records every call, and helpers to wait on what Alpine draws.
 */
import { GlobalRegistrator } from '@happy-dom/global-registrator';
import { readFileSync } from 'node:fs';

const ROOT = new URL('../', import.meta.url);

export function snippet(name) {
    return readFileSync(new URL(`snippets/${name}.html`, ROOT), 'utf8').replace(/^<!--[\s\S]*?-->\n/, '');
}

export const requests = [];
export const warnings = [];
export const errors = [];

export function page({ lang = 'en', snippets = [] } = {}) {
    GlobalRegistrator.register({ url: 'http://localhost/' });
    document.documentElement.lang = lang;
    // As in a browser: cancelling an animation nobody waits for is no error.
    const { cancel } = Animation.prototype;
    Animation.prototype.cancel = function () {
        this.finished.catch(() => {});
        cancel.call(this);
    };
    document.body.innerHTML = snippets.map(snippet).join('\n');

    globalThis.fetch = window.fetch = (...args) => {
        requests.push(String(args[0]));
        return Promise.reject(new Error('no network in this test'));
    };
    const { warn, error } = console;
    console.warn = (...args) => { warnings.push(String(args[0])); };
    console.error = (...args) => { errors.push(String(args[0])); };
    window.addEventListener('error', (event) => errors.push(String(event.error ?? event.message)));

    let starts = 0;
    document.addEventListener('alpine:init', () => { starts++; });

    return {
        starts: () => starts,
        async close() {
            console.warn = warn;
            console.error = error;
            await GlobalRegistrator.unregister();
        },
    };
}

export async function until(check, ms = 3000) {
    const deadline = Date.now() + ms;
    while (Date.now() < deadline) {
        if (check()) return;
        await new Promise((resolve) => setTimeout(resolve, 20));
    }
    throw new Error(`timed out waiting for ${check}`);
}

export function bundle(name) {
    return readFileSync(new URL(`dist/${name}`, ROOT), 'utf8');
}
