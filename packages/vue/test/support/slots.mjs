import { h } from './dom.mjs';

/** An element of the package from `slots`: each a list of vnodes or a text. */
export const make = (component, props = {}, slots = {}) => h(component, props, Object.fromEntries(Object.entries(slots).map(([name, nodes]) => [name, () => nodes])));
