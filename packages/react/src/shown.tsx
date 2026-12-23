import { createElement, useRef, useState, type CSSProperties, type Ref } from 'react';
import { xShow } from '../../shared/src/presence';
import { useIsomorphicLayoutEffect } from './utils';

const HIDDEN: CSSProperties = { display: 'none' };

/** An x-show with no transition: drawn hidden or not, then switched when Alpine would. */
export function useShown<T extends Element>(on: boolean): { ref: Ref<T>; style: CSSProperties | undefined } {
    const ref = useRef<T>(null);
    const [first] = useState(on);
    const last = useRef(on);
    useIsomorphicLayoutEffect(() => {
        if (last.current === on) return;
        last.current = on;
        xShow(ref.current as unknown as HTMLElement | null, on);
    }, [on]);

    return { ref, style: first ? undefined : HIDDEN };
}

/** An element under an x-show. */
export function Shown({ as, when, ...props }: { as: string; when: boolean } & Record<string, unknown>) {
    return createElement(as, { ...props, ...useShown(when) });
}
