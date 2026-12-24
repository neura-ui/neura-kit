/**
 * A real Alpine in a happy-dom document, for tests that must see the page re-render.
 *
 * node:test runs each file in its own process, so each file gets a fresh document and
 * a fresh Alpine. Import the features a file needs, then call start() once.
 */
import { GlobalRegistrator } from '@happy-dom/global-registrator';

GlobalRegistrator.register({ url: 'http://localhost/' });

// happy-dom runs animation frames back to back on setImmediate, which turns a frame loop
// (the toast countdown) into a busy loop. Give frames a real cadence instead.
const frames = new Map<number, ReturnType<typeof setTimeout>>();
let frameId = 0;
(globalThis as any).requestAnimationFrame = window.requestAnimationFrame = ((callback: FrameRequestCallback) => {
    const id = ++frameId;
    frames.set(id, setTimeout(() => {
        frames.delete(id);
        callback(performance.now());
    }, 16));
    return id;
}) as typeof requestAnimationFrame;
(globalThis as any).cancelAnimationFrame = window.cancelAnimationFrame = ((id: number) => {
    clearTimeout(frames.get(id));
    frames.delete(id);
}) as typeof cancelAnimationFrame;

/** Errors the page threw (in a handler, a timer, a frame), for tests to assert there are none. */
export const errors: unknown[] = [];
window.addEventListener('error', (event: any) => errors.push(event.error ?? event.message));

// Node loads Alpine's CommonJS build (the package has no `exports`), whose default is the module object.
const loaded: any = await import('alpinejs');
const Alpine = typeof loaded.default?.start === 'function' ? loaded.default : loaded.default?.default ?? loaded.Alpine;
(window as any).Alpine = Alpine;

let started = false;

export function start(): void {
    if (started) return;
    started = true;
    Alpine.start();
}

/** Let Alpine finish its effects (it batches them on microtasks). */
export async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
        await new Promise((resolve) => setTimeout(resolve, 0));
    }
}

const hosts: HTMLElement[] = [];

/**
 * happy-dom drops a prefixed attribute on an svg whose name after the colon is one the svg
 * already has: <svg class="…" x-bind:class="…"> loses x-bind:class, which a browser keeps
 * (the navlist group's chevron turns by it). Parked under another name, set back once parsed.
 */
const SVG_BOUND = 'data-nk-svg-bound-';
function parkSvgBindings(html: string): string {
    return html.replace(/<svg\b[^>]*>/g, (tag) => tag.replace(/\s(?:x-bind)?:([\w-]+)=/g, (_, name) => ` ${SVG_BOUND}${name}=`));
}
function restoreSvgBindings(host: ParentNode): void {
    for (const svg of host.querySelectorAll('svg')) {
        for (const attribute of [...svg.attributes]) {
            if (!attribute.name.startsWith(SVG_BOUND)) continue;
            svg.removeAttribute(attribute.name);
            svg.setAttribute(`x-bind:${attribute.name.slice(SVG_BOUND.length)}`, attribute.value);
        }
    }
    // What a <template> holds (x-if, x-for) is a fragment of its own, out of querySelectorAll's reach.
    for (const template of host.querySelectorAll('template')) restoreSvgBindings(template.content);
}

/**
 * Put markup on the page, let Alpine initialise it, and return its first element.
 * `scripts`: run its inline scripts as the page is read, before Alpine sees it (innerHTML
 * never runs them): the layout's runtime.
 */
export async function mount(html: string, { scripts = false }: { scripts?: boolean } = {}): Promise<HTMLElement> {
    const host = document.createElement('div');
    host.innerHTML = parkSvgBindings(html.trim());
    restoreSvgBindings(host);
    document.body.appendChild(host);
    hosts.push(host);
    // Alpine picks the markup up on a microtask: a script run here runs first, as in a page.
    if (scripts) for (const script of host.querySelectorAll('script')) new Function(script.textContent ?? '')();
    await settle();

    return host.firstElementChild as HTMLElement;
}

/** Take everything mounted off the page, so Alpine runs each component's destroy(). */
export async function cleanup(): Promise<void> {
    for (const host of hosts.splice(0)) host.remove();
    await settle();
}

/** Stop happy-dom's timers and frames, so the test process can exit. */
export async function teardown(): Promise<void> {
    await cleanup();
    for (const timer of frames.values()) clearTimeout(timer);
    frames.clear();
    await GlobalRegistrator.unregister();
}

export function data<T = any>(el: HTMLElement): T {
    return Alpine.$data(el) as T;
}

export { Alpine };
