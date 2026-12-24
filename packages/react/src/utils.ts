import { useEffect, useLayoutEffect, type ReactNode } from 'react';
import { canUseDOM } from '../../shared/src/utils';

export { canUseDOM, cx, own, prefersReducedMotion, trimChars } from '../../shared/src/utils';

/** useLayoutEffect in the browser, useEffect on the server (no warning, no DOM). */
export const useIsomorphicLayoutEffect = canUseDOM ? useLayoutEffect : useEffect;

/** Blade's filled() for a prop or a slot: something other than nothing or blank text. */
export const filled = (value: ReactNode) => value !== undefined && value !== null && value !== false && !(typeof value === 'string' && value.trim() === '');

/** One ref callback for several refs: the component's own and the caller's. */
export function mergeRefs<T>(...refs: Array<import('react').Ref<T> | undefined>): (node: T | null) => void {
    return (node) => {
        for (const ref of refs) {
            if (typeof ref === 'function') ref(node);
            else if (ref) (ref as { current: T | null }).current = node;
        }
    };
}
