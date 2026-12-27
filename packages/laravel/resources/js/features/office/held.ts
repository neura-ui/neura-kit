/** What a component drawn by its script is to the page that has it, whatever the page is made with. */

export interface Held {
  /** Another value, from the app. */
  load(value: unknown): void;
  save(): unknown;
  /** Tell now what would be told in a moment. */
  flush(): void;
  destroy(): void;
}

/**
 * The same text for the same value, whatever the order of its keys: a server puts
 * those it did not have at the end, and gives an empty list for an empty object.
 */
export function steady(value: unknown): string {
  return JSON.stringify(value ?? null, (_, one) => {
    if (!one || typeof one !== 'object' || Array.isArray(one)) return one;
    const keys = Object.keys(one).filter((key) => one[key] !== undefined && one[key] !== null).sort();
    return keys.length ? Object.fromEntries(keys.map((key) => [key, one[key]])) : [];
  });
}
