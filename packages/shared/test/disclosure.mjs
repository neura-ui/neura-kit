/**
 * A tab list laid out, for the package tests (happy-dom lays nothing out): a list at x = 100,
 * 300 by 40, whose triggers sit side by side from x = 110, `layout.width` wide (60) and 32
 * tall. While `fn` runs: the indicator's glides are recorded (`layout.glides`), the page
 * prefers reduced motion while `layout.reduce` is set, and `layout.resize()` runs the
 * ResizeObservers, as a browser does when the list or a trigger changes size;
 * `layout.observers` are the ones still connected.
 */
export async function withTabLayout(fn) {
    const element = window.Element.prototype;
    const html = window.HTMLElement.prototype;
    const saved = {
        rect: element.getBoundingClientRect,
        animate: element.animate,
        offsetWidth: Object.getOwnPropertyDescriptor(html, 'offsetWidth'),
        offsetHeight: Object.getOwnPropertyDescriptor(html, 'offsetHeight'),
        matchMedia: window.matchMedia,
        ResizeObserver: globalThis.ResizeObserver,
    };
    const observers = [];
    const layout = {
        width: 60,
        reduce: false,
        glides: [],
        observers,
        resize: () => observers.forEach((observer) => observer.callback([], observer)),
    };
    const rect = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON() {} });
    const list = (el) => el.matches?.('[data-slot=tab-list]');

    element.getBoundingClientRect = function () {
        if (list(this)) return rect(100, 0, 300, 40);
        if (this.matches?.('[data-tab-trigger]')) {
            const owner = this.closest('[data-slot=tab-list]');
            const index = owner ? [...owner.querySelectorAll('[data-tab-trigger]')].filter((node) => node.closest('[data-slot=tab-list]') === owner).indexOf(this) : 0;
            return rect(110 + index * layout.width, 4, layout.width, 32);
        }
        return saved.rect.call(this);
    };
    for (const [name, size] of [['offsetWidth', 300], ['offsetHeight', 40]]) {
        Object.defineProperty(html, name, {
            configurable: true,
            get() {
                return list(this) ? size : (saved[name]?.get?.call(this) ?? 0);
            },
        });
    }
    element.animate = function (keyframes, options) {
        layout.glides.push({ keyframes, options });
        return { playState: 'finished', cancel() {}, finished: Promise.resolve() };
    };
    window.matchMedia = (query) => ({ matches: layout.reduce && query.includes('reduce'), media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
    globalThis.ResizeObserver = window.ResizeObserver = class {
        constructor(callback) {
            this.callback = callback;
            observers.push(this);
        }
        observe() {}
        unobserve() {}
        disconnect() {
            observers.splice(observers.indexOf(this), 1);
        }
    };

    try {
        await fn(layout);
    } finally {
        element.getBoundingClientRect = saved.rect;
        element.animate = saved.animate;
        for (const name of ['offsetWidth', 'offsetHeight']) {
            if (saved[name]) Object.defineProperty(html, name, saved[name]);
            else delete html[name];
        }
        window.matchMedia = saved.matchMedia;
        globalThis.ResizeObserver = window.ResizeObserver = saved.ResizeObserver;
    }
}
