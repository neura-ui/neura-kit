/**
 * The few PHP rules the resolvers must copy to give the same answer as the Blade views.
 */

export type Value = string | number | boolean | null | undefined;

/** PHP truthiness, as `?:` and `if ($x)` read it: '', '0', 0, false and null are false. */
export function truthy(value: unknown): boolean {
    return value !== null && value !== undefined && value !== false && value !== 0 && value !== '' && value !== '0';
}

/** `$array[$key]` on a PHP array: own keys only, so "constructor" or "__proto__" find nothing. */
export function lookup<T>(table: Record<string, T>, key: unknown): T | undefined {
    const name = key === null || key === undefined ? '' : String(key);

    return Object.prototype.hasOwnProperty.call(table, name) ? table[name] : undefined;
}
