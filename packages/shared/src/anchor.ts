import { autoUpdate, computePosition, flip, offset, shift, type Placement } from '@floating-ui/dom';
import { growFrom } from '../../laravel/resources/js/features/overlays/menu-morph';

/**
 * x-anchor (@alpinejs/anchor), step for step, for the component packages: Floating UI places
 * the panel next to its reference with flip(), shift({ padding: 5 }) and offset(n), in that
 * order, and writes left, top and position on it; autoUpdate places it again whenever the
 * page scrolls or either box changes size. Like the directive, it runs from the start, open or
 * not. Returns the cleanup.
 *
 * A panel drawn in the body (or elsewhere than beside its reference) is told what it grows out of,
 * as Alpine's teleport remembers it on a Blade page.
 */
export interface AnchorOptions {
    placement: Placement;
    offset?: number;
    /** `.noflip`. */
    flip?: boolean;
}

export type { Placement };

export function anchor(reference: Element, floating: HTMLElement, options: AnchorOptions): () => void {
    const compute = () => {
        void computePosition(reference, floating, {
            placement: options.placement,
            strategy: 'absolute',
            middleware: [options.flip !== false && flip(), shift({ padding: 5 }), offset(options.offset ?? 0)],
        }).then(({ x, y }) => {
            Object.assign(floating.style, { left: `${x}px`, top: `${y}px`, position: 'absolute' });
        });
    };

    const home = floating.parentElement;
    if (home === floating.ownerDocument.body || !home?.contains(reference)) growFrom(floating, reference);

    return autoUpdate(reference, floating, compute);
}

const PLACEMENTS = ['top', 'top-start', 'top-end', 'right', 'right-start', 'right-end', 'bottom', 'bottom-start', 'bottom-end', 'left', 'left-start', 'left-end'];

/** The placement x-anchor reads from its modifiers: one of the twelve, or Floating UI's own default. */
export function anchorPlacement(position: unknown): Placement {
    const value = String(position ?? '').toLowerCase();

    return (PLACEMENTS.includes(value) ? value : 'bottom') as Placement;
}
