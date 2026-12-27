/**
 * React in a happy-dom page (shared/test/dom.mjs), against the built package, the way an
 * app imports it. The page globals go in before React DOM and the package load.
 */
import { closePage, errors, ignore, pendingFrames, setValue } from '../../../shared/test/dom.mjs';

export { errors, pendingFrames };

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// The overlays move through their transition on frames and timers, which can fire between
// two test steps, outside act(). That is the test's timing, not a fault of the component.
ignore(/not wrapped in act\(/);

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
    await closePage();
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

/** Fire a DOM event the way a browser would, inside act(). */
export async function fire(target, event) {
    await act(async () => {
        target.dispatchEvent(event);
    });
}

/** Set an input's value past React's value tracker, then send `type` (input or change). */
export async function type(input, value, ...events) {
    await act(async () => {
        setValue(input, value);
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
