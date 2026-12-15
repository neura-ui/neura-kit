import { useEffect, useLayoutEffect } from 'react';
import { canUseDOM } from '../../shared/src/utils';

export { canUseDOM, cx, own, prefersReducedMotion, trimChars } from '../../shared/src/utils';

/** useLayoutEffect in the browser, useEffect on the server (no warning, no DOM). */
export const useIsomorphicLayoutEffect = canUseDOM ? useLayoutEffect : useEffect;
