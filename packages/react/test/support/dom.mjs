/**
 * React 19 in a happy-dom document, against the built package, the way an app imports it.
 * node:test runs each file in its own process: each file gets a fresh document.
 *
 * The page globals go in before React DOM and the package load, as in a browser.
 */
import { GlobalRegistrator } from '@happy-dom/global-registrator';

GlobalRegistrator.register({ url: 'http://localhost/' });

// happy-dom runs animation frames back to back, which turns the toast's frame loop into a
// busy loop. Give frames a real cadence.
const frames = new Map();
let frameId = 0;
globalThis.requestAnimationFrame = window.requestAnimationFrame = (callback) => {
    const id = ++frameId;
    frames.set(id, setTimeout(() => {
        frames.delete(id);
        callback(performance.now());
    }, 16));
    return id;
};
globalThis.cancelAnimationFrame = window.cancelAnimationFrame = (id) => {
    clearTimeout(frames.get(id));
    frames.delete(id);
};

// The Web Animations spec marks an animation's `finished` promise as handled, so cancelling
// one is not an error; happy-dom rejects it unhandled. Do as browsers do.
const animate = window.Element.prototype.animate;
window.Element.prototype.animate = function (...args) {
    const animation = animate.apply(this, args);
    animation.finished?.catch(() => {});
    return animation;
};

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

/** Errors the page threw, and what React reported, for tests to assert there are none. */
export const errors = [];
window.addEventListener('error', (event) => errors.push(event.error ?? event.message));
const consoleError = console.error;
console.error = (...args) => {
    const text = args.map(String).join(' ');
    // The overlays move through their transition on frames and timers, which can fire between
    // two test steps, outside act(). That is the test's timing, not a fault of the component.
    if (/not wrapped in act\(/.test(text)) return;
    errors.push(text);
    consoleError(...args);
};

export const React = await import('react');
export const { createRoot } = await import('react-dom/client');
export const kit = await import('../../dist/index.js');
export const h = React.createElement;
export const act = React.act;

const mounted = [];

/** Renders under <StrictMode> (effects run, clean up and run again) unless told not to. */
export async function render(element, { strict = true } = {}) {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => {
        root.render(strict ? h(React.StrictMode, null, element) : element);
    });
    mounted.push({ root, host });

    return { host, root, rerender: (next) => act(async () => root.render(strict ? h(React.StrictMode, null, next) : next)) };
}

/** Lets time pass inside act(), so timers, frames and their renders run. */
export async function wait(ms) {
    await act(() => new Promise((resolve) => setTimeout(resolve, ms)));
}

export async function cleanup() {
    for (const { root, host } of mounted.splice(0)) {
        await act(async () => root.unmount());
        host.remove();
    }
}

export async function teardown() {
    await cleanup();
    for (const timer of frames.values()) clearTimeout(timer);
    frames.clear();
    console.error = consoleError;
    await GlobalRegistrator.unregister();
}

/**
 * Lets frames pass, inside act(), until `check()` holds; false after `ms`. Updates a frame
 * or a timer schedules render when act() ends, so fixed waits stop half way through a
 * transition: wait for the state instead.
 */
export async function until(check, ms = 1000) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
        if (check()) return true;
        await wait(16);
    }
    return check();
}

export function pendingFrames() {
    return frames.size;
}

/** Fire a DOM event the way a browser would, inside act(). */
export async function fire(target, event) {
    await act(async () => {
        target.dispatchEvent(event);
    });
}

/** Set an input's value past React's value tracker, then send `type` (input or change). */
export async function type(input, value, ...events) {
    await act(async () => {
        Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(input, String(value));
        for (const name of events.length ? events : ['input']) {
            input.dispatchEvent(new window.Event(name, { bubbles: true }));
        }
    });
}

export async function key(target, name, init = {}) {
    await fire(target, new window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }));
}

export async function click(target) {
    await fire(target, new window.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
}
