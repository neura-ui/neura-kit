/**
 * Vue in a happy-dom page (shared/test/dom.mjs), against the built package, the way an app
 * imports it. The page globals go in before Vue and the package load, as in a browser.
 */
import { closePage, errors, ignore, pendingFrames, quietly, setValue } from '../../../shared/test/dom.mjs';

export { errors, ignore, pendingFrames, quietly };

export const Vue = await import('vue');
export const kit = await import('../../dist/index.js');
export const { h, nextTick } = Vue;

const mounted = [];

/** Mounts a render function (or a component) in its own app; `plugins` go through app.use. */
export async function render(content, { plugins = [] } = {}) {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const app = Vue.createApp(typeof content === 'function' ? { render: content } : content);
    for (const plugin of plugins) app.use(plugin);
    app.mount(host);
    mounted.push({ app, host });
    await settle();

    return { host, app };
}

/** Lets Vue flush its updates, and the ones those schedule. */
export async function settle() {
    for (let i = 0; i < 3; i++) await nextTick();
}

/** Lets time pass, so timers, frames and their renders run. */
export async function wait(ms) {
    await new Promise((resolve) => setTimeout(resolve, ms));
    await settle();
}

/** Lets frames pass until `check()` holds; false after `ms`. */
export async function until(check, ms = 1000) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
        if (check()) return true;
        await wait(16);
    }
    return check();
}

export async function cleanup() {
    for (const { app, host } of mounted.splice(0)) {
        app.unmount();
        host.remove();
    }
    await settle();
}

export async function teardown() {
    await cleanup();
    await closePage();
}

export async function fire(target, event) {
    target.dispatchEvent(event);
    await settle();
}

/** Set an input's value, then send `type` (input or change). */
export async function type(input, value, ...events) {
    setValue(input, value);
    for (const name of events.length ? events : ['input']) input.dispatchEvent(new window.Event(name, { bubbles: true }));
    await settle();
}

export async function key(target, name, init = {}) {
    await fire(target, new window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }));
}

export async function click(target) {
    await fire(target, new window.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
}
