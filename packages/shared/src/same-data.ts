/**
 * Plain data (what JSON can carry), compared by what it holds: an app that writes its data inline
 * hands a new object on every render, and nothing has changed. A key left undefined is a key left
 * out. Anything else (a class of the app's) is compared by identity.
 */
export function sameData(a: unknown, b: unknown): boolean {
    if (Object.is(a, b)) return true;
    if (!isPlain(a) || !isPlain(b)) return false;
    if (Array.isArray(a) || Array.isArray(b)) {
        return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((value, index) => sameData(value, b[index]));
    }
    for (const key of Object.keys(a)) if (!sameData(a[key], b[key])) return false;
    for (const key of Object.keys(b)) if (!(key in a) && b[key] !== undefined) return false;

    return true;
}

function isPlain(value: unknown): value is Record<string, unknown> {
    if (typeof value !== 'object' || value === null) return false;
    const proto = Object.getPrototypeOf(value);

    return proto === Object.prototype || proto === null || Array.isArray(value);
}
