import { useReducer, useRef } from 'react';
import type { AlpineHostPage } from '../../shared/src/files-host';
import { useIsomorphicLayoutEffect } from './utils';

/**
 * What an engine on shared/src/files-host.ts needs of React: a drawing asked for by each
 * change, and what waits for it (Alpine's $nextTick: drawn, then a task later). Nothing is
 * asked of a component that is not in the page.
 */
export function useDrawing(): Omit<AlpineHostPage, 'dispatch'> {
    const redraw = useReducer((n: number) => n + 1, 0)[1];
    const live = useRef(false);
    const waiting = useRef<Array<() => void>>([]);
    const page = useRef<Omit<AlpineHostPage, 'dispatch'> | null>(null);
    page.current ??= {
        changed: () => live.current && redraw(),
        nextTick(fn) {
            waiting.current.push(fn);
            redraw();
        },
    };

    useIsomorphicLayoutEffect(() => {
        for (const fn of waiting.current.splice(0)) setTimeout(fn);
    });
    useIsomorphicLayoutEffect(() => {
        live.current = true;
        return () => {
            live.current = false;
            waiting.current = [];
        };
    }, []);

    return page.current;
}
