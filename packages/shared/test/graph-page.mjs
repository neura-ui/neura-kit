/**
 * The page the chart and the map are drawn on, the same under Alpine and under React and Vue:
 * boxes with a size (happy-dom lays nothing out), frames run by hand on a clock performance.now()
 * reads too, a ResizeObserver told by hand, and a 2D context that writes down what it is asked.
 * No imports but node's: the root tests run before the packages are built.
 */
import { createHash } from 'node:crypto';

const digest = (text) => createHash('sha1').update(text).digest('hex').slice(0, 12);
/** A number as a pixel sees it: three decimals, no -0. */
const num = (value) => (typeof value === 'number' ? String(Number(value.toFixed(3)) || (Number.isNaN(value) ? 'NaN' : 0)) : String(value));

/**
 * Every 2D context call and property, one line each, by paint: a paint starts where the canvas is
 * given its width (which empties it and its context's state, as in a browser), or at a clearRect.
 */
export function stubContext2d(window) {
    const width = Object.getOwnPropertyDescriptor(window.HTMLCanvasElement.prototype, 'width');
    Object.defineProperty(window.HTMLCanvasElement.prototype, 'width', {
        ...width,
        set(value) {
            width.set.call(this, value);
            this.__nkReset?.();
        },
    });
    const TEXT = (context, text) => String(text).length * (Number(/(\d+(?:\.\d+)?)px/.exec(context.font)?.[1] ?? 10) * 0.55);
    const paths = new WeakMap();
    window.Path2D = globalThis.Path2D = class {
        constructor() {
            paths.set(this, []);
        }
    };
    for (const name of ['moveTo', 'lineTo', 'bezierCurveTo', 'closePath']) {
        window.Path2D.prototype[name] = function (...args) {
            paths.get(this).push(`${name}(${args.map(num).join(',')})`);
        };
    }
    const shown = (value) => (paths.has(value) ? `path[${paths.get(value).join(' ')}]` : value?.stops ? `gradient[${value.at}|${value.stops.join('|')}]` : num(value));
    const CALLS = ['setTransform', 'save', 'restore', 'beginPath', 'closePath', 'moveTo', 'lineTo', 'arc', 'arcTo', 'fill', 'stroke', 'fillText', 'translate', 'scale'];
    const SETS = ['fillStyle', 'strokeStyle', 'lineWidth', 'lineJoin', 'lineCap', 'font', 'textAlign', 'textBaseline', 'globalAlpha', 'shadowColor', 'shadowBlur', 'shadowOffsetY'];

    window.HTMLCanvasElement.prototype.getContext = function (kind) {
        if (kind !== '2d' || window.NEURA_KIT_NO_CANVAS) return null;
        if (this.__nkContext) return this.__nkContext;
        const paints = (this.__nkPaints = []);
        let state = {};
        const stack = [];
        const write = (line) => {
            if (!paints.length) paints.push([]);
            paints.at(-1).push(line);
        };
        this.__nkReset = () => {
            state = {};
            stack.length = 0;
            paints.push([]);
        };
        const context = {
            clearRect: (...args) => {
                if (paints.at(-1)?.some((line) => line.startsWith('clearRect'))) paints.push([]);
                write(`clearRect(${args.map(num).join(',')})`);
            },
            measureText: (text) => ({ width: TEXT(context, text) }),
            createLinearGradient: (...at) => {
                const gradient = { at: at.map(num).join(','), stops: [], addColorStop: (offset, color) => gradient.stops.push(`${num(offset)} ${color}`) };
                return gradient;
            },
        };
        for (const name of CALLS) context[name] = (...args) => {
            if (name === 'save') stack.push({ ...state });
            if (name === 'restore') state = stack.pop() ?? {};
            write(`${name}(${args.map(shown).join(',')})`);
        };
        for (const name of SETS) Object.defineProperty(context, name, {
            get: () => state[name] ?? (name === 'globalAlpha' ? 1 : name === 'font' ? '10px sans-serif' : ''),
            set: (value) => {
                state[name] = value;
                write(`${name}=${shown(value)}`);
            },
        });
        this.__nkContext = context;
        return context;
    };
}

/** What a canvas painted: how many times, each paint digested, and the last one in full. */
export function canvasFilm(canvas) {
    const paints = (canvas.__nkPaints ?? []).map((lines) => lines.join('\n'));
    return { size: `${canvas.width}x${canvas.height}`, style: canvas.getAttribute('style'), paints: paints.map(digest), last: canvas.__nkPaints?.at(-1) ?? [] };
}
export const forgetFilm = (canvas) => {
    if (canvas?.__nkPaints) canvas.__nkPaints.length = 0;
};

/** Frames by hand on one clock: none runs until tick(n), 16ms apart. */
export function stubFrames(window) {
    const queue = new Map();
    const frames = { clock: 1000, id: 0 };
    const real = { now: window.performance.now, raf: window.requestAnimationFrame, caf: window.cancelAnimationFrame };
    const set = (name, value) => Object.defineProperty(window.performance, name, { configurable: true, writable: true, value });
    const checkpoint = async () => {
        for (let i = 0; i < 20; i++) await null;
    };

    return {
        on() {
            frames.clock = 1000;
            queue.clear();
            set('now', () => frames.clock);
            globalThis.requestAnimationFrame = window.requestAnimationFrame = (fn) => {
                queue.set(++frames.id, fn);
                return frames.id;
            };
            globalThis.cancelAnimationFrame = window.cancelAnimationFrame = (id) => queue.delete(id);
        },
        off() {
            queue.clear();
            set('now', real.now);
            globalThis.requestAnimationFrame = window.requestAnimationFrame = real.raf;
            globalThis.cancelAnimationFrame = window.cancelAnimationFrame = real.caf;
        },
        /** `n` frames; whether one is still asked for. */
        async tick(n = 1) {
            for (let i = 0; i < n; i++) {
                frames.clock += 16;
                const now = [...queue.values()];
                queue.clear();
                for (const fn of now) fn(frames.clock);
                await checkpoint();
            }
            return queue.size > 0;
        },
        asked: () => queue.size,
        pass: (ms) => (frames.clock += ms),
    };
}

/** ResizeObservers that report when told, as after a layout; `left` counts the boxes still watched. */
export function stubResize(window) {
    const all = new Set();
    window.ResizeObserver = globalThis.ResizeObserver = class {
        constructor(callback) {
            this.callback = callback;
            this.boxes = new Set();
            all.add(this);
        }
        observe(el) {
            this.boxes.add(el);
        }
        unobserve(el) {
            this.boxes.delete(el);
        }
        disconnect() {
            this.boxes.clear();
            all.delete(this);
        }
    };

    return { report: () => [...all].forEach((observer) => observer.boxes.size && observer.callback([], observer)), left: () => [...all].filter((observer) => observer.boxes.size).length, forget: () => all.clear() };
}

/** MutationObservers at work on the document's own element (the page's theme). */
export function countThemeWatchers(window) {
    const Real = window.MutationObserver;
    const watching = new Set();
    window.MutationObserver = globalThis.MutationObserver = class extends Real {
        observe(target, options) {
            if (target === window.document.documentElement) watching.add(this);
            return super.observe(target, options);
        }
        disconnect() {
            watching.delete(this);
            return super.disconnect();
        }
    };

    return () => watching.size;
}

/**
 * The sizes: a frame as wide as `page.width` and as high as its style says, less 16px a side of
 * padding for `p-4` (the only one of the frame's classes that takes room), a canvas as its style
 * says. The kit's colours, light and dark, as the theme's sheet gives them.
 */
export function stubFrame(window) {
    const page = { width: 640 };
    const px = (text) => (/rem$/.test(text) ? parseFloat(text) * 16 : parseFloat(text) || 0);
    const size = (el, axis) => {
        if (el.tagName === 'CANVAS') return px(el.style[axis]);
        if (!el.hasAttribute('data-nk-chart')) return 0;
        return axis === 'width' ? page.width : px(el.style.height);
    };
    for (const [name, axis] of [['clientWidth', 'width'], ['clientHeight', 'height']]) {
        Object.defineProperty(window.HTMLElement.prototype, name, { configurable: true, get() { return size(this, axis); } });
    }
    const box = window.Element.prototype.getBoundingClientRect;
    window.Element.prototype.getBoundingClientRect = function () {
        if (this.tagName !== 'CANVAS') return box.call(this);
        const [width, height] = [size(this, 'width'), size(this, 'height')];
        return { x: 10, y: 20, left: 10, top: 20, width, height, right: 10 + width, bottom: 20 + height, toJSON() {} };
    };
    const computed = window.getComputedStyle;
    const tokens = () => (window.document.documentElement.classList.contains('dark') ? { '--nk-fg': '#fafafa', '--nk-edge': '#333', '--nk-surface-raised': '#1c1c1f' } : { '--nk-fg': '#18181b', '--nk-edge': '#e4e4e7', '--nk-surface-raised': '#fff' });
    window.getComputedStyle = globalThis.getComputedStyle = (el, pseudo) => {
        const style = computed.call(window, el, pseudo);
        const pad = el.classList?.contains('p-4') ? '16px' : '0px';
        return new Proxy(style, {
            get(target, name) {
                if (/^padding(Left|Right|Top|Bottom)$/.test(String(name))) return pad;
                if (name === 'fontFamily') return 'Instrument Sans';
                if (name === 'getPropertyValue') return (key) => (key.startsWith('--nk-') && !page.bare ? (tokens()[key] ?? '') : target.getPropertyValue(key));
                const value = Reflect.get(target, name, target);
                return typeof value === 'function' ? value.bind(target) : value;
            },
        });
    };

    return page;
}

/**
 * The network, for the map: every address it may ask for answered from `files`, by path (the
 * page's own origin left out), and nothing else on it. A number is an HTTP error; what is not in
 * `files` is an empty collection. `hold` keeps the answers until `release()`.
 */
export function stubGeo(window) {
    const geo = { files: {}, asked: [], hold: false };
    let waiting = [];
    const EMPTY = { type: 'FeatureCollection', features: [] };
    window.fetch = globalThis.fetch = async (url) => {
        const path = String(url).replace(/^http:\/\/localhost(?::\d+)?(?=\/)/, '');
        geo.asked.push(path);
        if (geo.hold) await new Promise((resolve) => waiting.push(resolve));
        const file = path in geo.files ? geo.files[path] : EMPTY;

        return typeof file === 'number' ? { ok: false, status: file, json: async () => ({}) } : { ok: true, status: 200, json: async () => structuredClone(file) };
    };
    geo.release = () => {
        geo.hold = false;
        for (const go of waiting.splice(0)) go();
    };
    geo.reset = () => {
        geo.release();
        geo.files = {};
        geo.asked.length = 0;
    };

    return geo;
}

/**
 * The map's sizes: a viewport as wide as `page.width` and as high as the root's style says, a
 * tooltip as wide as its text; and the pointer capture happy-dom does not have.
 */
export function stubMapFrame(window) {
    const page = { width: 640 };
    const px = (text) => (/rem$/.test(text) ? parseFloat(text) * 16 : parseFloat(text) || 0);
    const box = window.Element.prototype.getBoundingClientRect;
    window.Element.prototype.getBoundingClientRect = function () {
        if (!this.classList?.contains('nk-map-viewport')) return box.call(this);
        const [width, height] = [page.width, page.width ? px(this.parentElement?.style.height ?? '') : 0];
        return { x: 10, y: 20, left: 10, top: 20, width, height, right: 10 + width, bottom: 20 + height, toJSON() {} };
    };
    const tip = (size) => ({ configurable: true, get() { return this.classList.contains('nk-map-tooltip') ? size(this) : 0; } });
    Object.defineProperty(window.HTMLElement.prototype, 'offsetWidth', tip((el) => Math.max(...[el, ...el.children].map((part) => (part === el && el.children.length ? 0 : part.textContent.length * 6))) + 16));
    Object.defineProperty(window.HTMLElement.prototype, 'offsetHeight', tip((el) => 8 + 16 * Math.max(1, el.children.length)));
    window.Element.prototype.setPointerCapture = () => {};
    window.Element.prototype.releasePointerCapture = () => {};

    return page;
}
