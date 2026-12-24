import { Fragment } from 'react';
import { h } from './dom.mjs';

/** An element of the package from `slots`, as Vue names them: `default` its children, the others its props. */
export const make = (component, { class: className, ...props } = {}, { default: children, ...named } = {}) => {
    const list = (nodes) => (Array.isArray(nodes) ? h(Fragment, null, ...nodes) : nodes);
    const given = Object.fromEntries(Object.entries(named).map(([name, nodes]) => [name, list(nodes)]));

    return h(component, { ...props, ...given, ...(className === undefined ? {} : { className }) }, ...(Array.isArray(children) ? children : children === undefined ? [] : [children]));
};
