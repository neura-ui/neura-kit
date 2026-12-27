import { useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import { onFormReset } from '../../laravel/resources/js/shared/form-reset';
import { canUseDOM } from '../../shared/src/utils';

export { canUseDOM, cx, own, prefersReducedMotion, trimChars } from '../../shared/src/utils';

/** useLayoutEffect in the browser, useEffect on the server (no warning, no DOM). */
export const useIsomorphicLayoutEffect = canUseDOM ? useLayoutEffect : useEffect;

/** Its form set back: `fn` puts in the field what is posted for it. */
export function useFormReset(field: RefObject<Element | null>, fn: () => void): void {
    const now = useRef(fn);
    now.current = fn;
    useEffect(() => onFormReset(() => field.current, () => now.current()), []);
}

/** Blade's filled() for a prop or a slot: something other than nothing or blank text. */
export const filled = (value: ReactNode) => value !== undefined && value !== null && value !== false && !(typeof value === 'string' && value.trim() === '');

/** The tag a layout or a text component draws, and what that tag may need when it is a link. */
export interface ElementProps {
    /** The element to draw: `ul`, `header`, `span`, `a`… A div by default. */
    as?: keyof HTMLElementTagNameMap;
    href?: string;
    target?: string;
    rel?: string;
}

/** One ref callback for several refs: the component's own and the caller's. */
export function mergeRefs<T>(...refs: Array<import('react').Ref<T> | undefined>): (node: T | null) => void {
    return (node) => {
        for (const ref of refs) {
            if (typeof ref === 'function') ref(node);
            else if (ref) (ref as { current: T | null }).current = node;
        }
    };
}

/** A useId() as an id without the characters a selector would need to escape. */
export const safeId = (id: string) => id.replace(/[^a-zA-Z0-9_]/g, '');
