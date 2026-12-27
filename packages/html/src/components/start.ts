/**
 * What the main script knows of the components: whether the page has some, and how to open
 * and find them. The components themselves are another file, loaded when an element has one
 * of their classes, in the page as it is or later on.
 */

import { nameOf, outermost } from './names';
import { load } from './load';
import type { Handle } from './mount';

type Components = typeof import('./index');

let components: Components | null = null;
let loading: Promise<Components> | null = null;

const get = (): Promise<Components> =>
    (loading ??= load().then(
        (module) => (components = module),
        (error) => {
            loading = null;
            throw error;
        },
    ));

const has = (root: ParentNode) => (root instanceof Element && nameOf(root) !== null) || outermost(root).length > 0;

/** Draws the components under a root; resolves once they are on the page. */
export async function mount(root: ParentNode = document): Promise<void> {
    if (has(root)) await (await get()).mount(root);
}

const find = (target: string | Element): Handle | null => components?.find(target) ?? null;

/**
 * `<button data-open="invite">`, `<button data-close>`. Heard on the way down, since a modal
 * keeps its clicks to itself, and done after the page's own listeners: preventDefault() stops it.
 */
function press(event: Event): void {
    const button = components && event.target instanceof Element && event.target.closest('[data-open], [data-close], [data-toggle]');
    if (button) setTimeout(() => event.defaultPrevented || act(button));
}

function act(button: Element): void {
    if (!components) return;

    for (const action of ['open', 'close', 'toggle'] as const) {
        const id = button.getAttribute('data-' + action);
        if (id === null) continue;
        const handle = id ? components.find('#' + id.replace(/^#/, '')) : action === 'close' ? components.above(button) : null;
        if (handle?.canOpen) handle[action]();
    }
}

/** Follows the page: what is added to it is drawn, what is taken away is let go. */
function follow(): void {
    let sweeping = false;

    new MutationObserver((changes) => {
        for (const { addedNodes, removedNodes } of changes) {
            for (const node of addedNodes) {
                if (!(node instanceof Element) || !node.isConnected) continue;
                components?.revive(node);
                if (has(node)) void mount(node).catch(console.error);
            }
            if (removedNodes.length && components && !sweeping) {
                sweeping = true;
                setTimeout(() => {
                    sweeping = false;
                    components?.sweep();
                });
            }
        }
    }).observe(document.body, { childList: true, subtree: true });
}

declare global {
    interface NeuraKitAPI {
        /** Draws the components of an element added by a script; the page's own are drawn by themselves. */
        mount(root?: ParentNode): Promise<void>;
        /** A component by its id, a selector or its element: its value, open(), close(), set(), on(). */
        get(target: string | Element): Handle | null;
        /** Resolves once the page's components are drawn. */
        ready: Promise<void>;
    }
}

export async function start(): Promise<void> {
    document.addEventListener('click', press, true);
    document.addEventListener('reset', (event) => components?.reset(event));
    try {
        await mount();
    } finally {
        follow();
    }
}

export function extend(ready: Promise<void>): void {
    Object.assign(window.NeuraKit!, { mount, get: find, ready });
}
