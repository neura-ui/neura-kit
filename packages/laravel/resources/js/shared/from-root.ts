/**
 * Alpine gives a method the magics ($el, $root, $refs, $dispatch, $wire) of the element that calls
 * it. Called from a button its own state then takes away, it finds nothing and tells nobody.
 * `fromRoot` runs every method of an x-data object from the component's element, as `init()` is.
 */
export function fromRoot<T extends object>(component: T): T {
  const members = component as Record<string, unknown>;
  let scope: unknown = null;

  for (const [name, { value: method }] of Object.entries(Object.getOwnPropertyDescriptors(component))) {
    if (typeof method !== 'function') continue;

    members[name] = function (this: unknown, ...args: unknown[]) {
      if (name === 'init') scope = this;

      return method.apply(scope ?? this, args);
    };
  }

  return component;
}
