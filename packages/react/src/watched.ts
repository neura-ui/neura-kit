/**
 * A state told of its writes, as Alpine.reactive and Vue's reactive() are: the same object, and
 * every plain object and array reached through it, behind a proxy that calls `changed` when a
 * value is written that was not there. What the kit's own Alpine script mutates in place (a
 * node's position, a list filled with push()) is drawn again without a line of it changed.
 * Elements, observers, functions and frozen objects pass as they are.
 */
export function watched<T extends object>(state: T, changed: () => void): T {
    const proxies = new WeakMap<object, object>();
    const sources = new WeakMap<object, object>();
    const source = (value: unknown) => (typeof value === 'object' && value !== null ? (sources.get(value) ?? value) : value);
    const watch = (value: unknown): unknown => {
        if (typeof value !== 'object' || value === null || sources.has(value) || !Object.isExtensible(value)) return value;
        const proto = Object.getPrototypeOf(value);
        if (!Array.isArray(value) && proto !== Object.prototype && proto !== null) return value;
        let proxy = proxies.get(value);
        if (!proxy) {
            proxy = new Proxy(value, {
                get: (target, key, receiver) => watch(Reflect.get(target, key, receiver)),
                set(target, key, next, receiver) {
                    const plain = source(next);
                    const known = Object.prototype.hasOwnProperty.call(target, key);
                    const before = known ? source(Reflect.get(target, key, receiver)) : undefined;
                    const done = Reflect.set(target, key, plain, receiver);
                    if (!known || !Object.is(before, plain)) changed();

                    return done;
                },
                deleteProperty(target, key) {
                    const known = Object.prototype.hasOwnProperty.call(target, key);
                    const done = Reflect.deleteProperty(target, key);
                    if (known && done) changed();

                    return done;
                },
            });
            proxies.set(value, proxy);
            sources.set(proxy, value);
        }

        return proxy;
    };

    return watch(state) as T;
}
