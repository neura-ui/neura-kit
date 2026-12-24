/**
 * A happy-dom page for the component packages' tests, with what a browser does that
 * happy-dom does not. Import it before the framework, as a page loads its globals first.
 * node:test runs each file in its own process: each file gets a fresh document.
 */
import { GlobalRegistrator } from '@happy-dom/global-registrator';
import { likeABrowser } from './live.mjs';

GlobalRegistrator.register({ url: 'http://localhost/' });
// Attributes and styles read and written as a browser does (live.mjs says where happy-dom does not).
likeABrowser(window);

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

/**
 * What the page threw and what the framework reported (console.error and console.warn),
 * for tests to assert there is nothing. `ignore` drops messages that are the test's own
 * timing rather than a fault. It holds the first ones only: node's comparison of a list of
 * hundreds with an empty one, for its message, takes all the memory there is.
 */
export const errors = [];
const MOST = 50;
const ignored = [];
export function ignore(pattern) {
    ignored.push(pattern);
}

window.addEventListener('error', (event) => errors.push(event.error ?? event.message));
const original = { error: console.error, warn: console.warn };
for (const level of ['error', 'warn']) {
    console[level] = (...args) => {
        const text = args.map(String).join(' ');
        if (ignored.some((pattern) => pattern.test(text))) return;
        if (errors.length < MOST) errors.push(`${level}: ${text}`);
        original[level](...args);
    };
}

/** Runs `fn` with console.error and console.warn silenced, for an error a test expects. */
export async function quietly(fn) {
    const saved = { error: console.error, warn: console.warn };
    console.error = () => {};
    console.warn = () => {};
    try {
        return await fn();
    } finally {
        console.error = saved.error;
        console.warn = saved.warn;
    }
}

export function pendingFrames() {
    return frames.size;
}

export async function closePage() {
    for (const timer of frames.values()) clearTimeout(timer);
    frames.clear();
    console.error = original.error;
    console.warn = original.warn;
    await GlobalRegistrator.unregister();
}

/** Set an input's value past a framework's value tracker. */
export function setValue(input, value) {
    const kind = input.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement : window.HTMLInputElement;
    Object.getOwnPropertyDescriptor(kind.prototype, 'value').set.call(input, String(value));
}
