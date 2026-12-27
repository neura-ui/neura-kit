/**
 * What Alpine gives an x-data object, for an engine written as the kit's script writes it
 * (`this` holding the state, getters for what follows from it): each change of the state asks
 * for a drawing, however deep; `$watch`, `$refs`, `$root`, `$el`, `$nextTick` and `$dispatch`;
 * `init()` and `destroy()` run with the component. The dropzone and the file manager run on it,
 * so their engines keep the script's members, one for one (tests/js/parity/file-engines.test.ts).
 */

export interface AlpineHostPage {
    /** Something the drawing reads has changed. */
    changed(): void;
    /** Any change at all, asked for a drawing or not: what is worked out from the state is out of date. */
    touched?(): void;
    /** Alpine's $nextTick: `fn` once what was asked last is drawn. */
    nextTick(fn: () => void): void;
    /** Alpine's $dispatch: `detail` holds the app's own values, none of them wrapped. */
    dispatch(name: string, detail: any): void;
}

/** Members whose changes draw nothing (the drag's frame, a queue): no drawing is asked for them. */
export type Quiet = readonly string[];

const isPlain = (value: unknown): value is object => {
    if (value === null || typeof value !== 'object') return false;
    if (Array.isArray(value)) return true;
    const proto = Object.getPrototypeOf(value);
    return proto === Object.prototype || proto === null;
};

/** A copy of plain objects and lists, however deep; anything else (a File, a Date) as it is. */
export function copyPlain<T>(value: T): T {
    if (!isPlain(value)) return value;
    if (Array.isArray(value)) return value.map(copyPlain) as T;
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, copyPlain(item)])) as T;
}

export function alpineHost<T extends object>(component: T, page: AlpineHostPage, quiet: Quiet = []) {
    const refs: Record<string, Element | null> = {};
    const proxies = new WeakMap<object, object>();
    const raws = new WeakMap<object, object>();
    const watchers = new Map<string, Array<(value: unknown) => void>>();
    let root: HTMLElement | null = null;
    let live = false;

    const wrap = (value: any): any => {
        if (!isPlain(value) || raws.has(value)) return value;
        const known = proxies.get(value);
        if (known) return known;
        const proxy = new Proxy(value, {
            get(target, key, receiver) {
                const held = Reflect.get(target, key, receiver);
                const inner = wrap(held);
                if (inner === held) return held;
                // What the app froze is given as it is (a proxy may not answer otherwise).
                const own = Reflect.getOwnPropertyDescriptor(target, key);
                return own && !own.configurable && !own.writable ? held : inner;
            },
            set(target, key, next) {
                const raw = raws.get(next) ?? next;
                const before = Reflect.get(target, key);
                const added = !Object.prototype.hasOwnProperty.call(target, key);
                Reflect.set(target, key, raw);
                if (added || !Object.is(before, raw)) touched(target, key);
                return true;
            },
            deleteProperty(target, key) {
                const had = Object.prototype.hasOwnProperty.call(target, key);
                Reflect.deleteProperty(target, key);
                if (had) touched(target, key);
                return true;
            },
        });
        proxies.set(value, proxy);
        raws.set(proxy, value);
        return proxy;
    };

    const waiting = new Set<string>();
    const touched = (target: object, key: PropertyKey) => {
        page.touched?.();
        if (!live) return;
        if (target === component) {
            if (quiet.includes(String(key))) return;
            // $watch: told once per turn, of the value it ends on.
            const list = watchers.get(String(key));
            if (list && !waiting.has(String(key))) {
                waiting.add(String(key));
                queueMicrotask(() => {
                    waiting.delete(String(key));
                    if (live) for (const watcher of list) watcher((state as any)[key]);
                });
            }
        }
        page.changed();
    };

    Object.defineProperties(component, {
        $refs: { get: () => refs },
        $root: { get: () => root },
        $el: { get: () => root },
        $watch: { value: (key: string, watcher: (value: unknown) => void) => void watchers.set(key, [...(watchers.get(key) ?? []), watcher]) },
        $nextTick: { value: (fn: () => void) => page.nextTick(() => live && fn()) },
        $dispatch: { value: (name: string, detail?: unknown) => void (live && page.dispatch(name, copyPlain(detail))) },
    });

    const state = wrap(component) as T;

    return {
        /** The component, as an Alpine expression reads and writes it. */
        state,
        /** x-ref. */
        ref: (name: string, el: Element | null) => void (refs[name] = el),
        refs,
        /** The component is in the page: init(). */
        start(el: HTMLElement | null) {
            root = el;
            live = true;
            (state as any).init?.();
        },
        /** It leaves it: destroy(), and nothing is drawn or watched after. */
        stop() {
            (state as any).destroy?.();
            live = false;
            watchers.clear();
        },
        live: () => live,
    };
}

export type AlpineHost<T extends object> = ReturnType<typeof alpineHost<T>>;
