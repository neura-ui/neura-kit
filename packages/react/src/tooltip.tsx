import { forwardRef, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react';
import { anchor, type Placement } from '../../shared/src/anchor';
import { menuClass } from '../../shared/src/presence';
import { followSide, tooltipController, tooltipModel, tooltipWarmth, type TooltipOptions } from '../../shared/src/tooltip';
import { usePresence } from './presence';
import { useNeuraKit } from './provider';
import { cx, filled, mergeRefs } from './utils';

/**
 * <neura::tooltip> in React: a short label for its trigger, shown on hover after a delay and
 * on keyboard focus, placed as x-anchor places it (shared/src/anchor.ts). The first tooltip
 * waits; the next ones open at once within the kit's skip window, shared with Blade's
 * tooltips on the page. The tip is in the page from the start, hidden, as the view writes it.
 */

export interface TooltipProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'content'>, Omit<TooltipOptions, 'kbd'> {
    /** Text or any content. */
    content?: ReactNode;
    /** Keys as a list, or one string split on spaces: "⌘ K" is two keys. */
    kbd?: string | string[];
    /** top, bottom, left or right, with -start or -end. */
    position?: string;
    variant?: 'dark' | 'light' | (string & {});
    /** Only when the trigger's text is cut short (a truncated label). */
    overflow?: boolean;
    disabled?: boolean;
}

export const Tooltip = forwardRef<HTMLSpanElement, TooltipProps>(function Tooltip(
    { content, kbd, position, offset, variant, arrow, delay, rounded, overflow, disabled, className, children, onPointerEnter, onPointerLeave, onFocus, onBlur, onPointerDown, onKeyDown, ...rest },
    ref,
) {
    const { config } = useNeuraKit();
    const model = tooltipModel({ kbd, position, offset, variant, arrow, delay, rounded, overflow, disabled }, config);
    const hasTip = filled(content) || model.keys.length > 0;
    const root = useRef<HTMLSpanElement | null>(null);
    const tip = useRef<HTMLSpanElement | null>(null);
    const [open, setOpen] = useState(false);
    const [instant, setInstant] = useState(false);
    const [side, setSide] = useState(model.side);
    const id = 'nk-tooltip-' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
    const { mounted, stage } = usePresence(open, tip);

    const control = useMemo(
        () => tooltipController(model, {
            root: () => root.current,
            hasTip: () => tip.current !== null,
            set: (now, quick) => {
                if (now) setInstant(!!quick);
                setOpen(now);
            },
        }),
        [model.delay, model.disabled, model.overflow],
    );
    useEffect(() => control.destroy, [control]);
    useEffect(() => setSide(model.side), [model.side]);

    // The skip window counts the tooltips open; one taken off the page open is closed too
    // (Blade's stays counted, and the window never shuts).
    const was = useRef(false);
    useEffect(() => {
        if (was.current === open) return;
        was.current = open;
        const warmth = tooltipWarmth();
        if (open) warmth?.opened();
        else warmth?.closed();
    }, [open]);
    useEffect(
        () => () => {
            if (was.current) tooltipWarmth()?.closed();
        },
        [],
    );

    // Placed from the start, open or not, and the side it lands on read back.
    useEffect(() => {
        if (!root.current || !tip.current) return;
        const release = anchor(root.current, tip.current, { placement: model.position as Placement, offset: model.offset });
        const observer = followSide(tip.current, () => root.current, setSide, model.side);
        return () => {
            release();
            observer.disconnect();
        };
    }, [model.position, model.offset, hasTip]);

    // The trigger, the first element of the slot, is described by the tip.
    useEffect(() => {
        const trigger = Array.from(root.current?.children ?? []).find((el) => el !== tip.current);
        if (!trigger || !tip.current) return;
        const ids = (trigger.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean);
        if (!ids.includes(id)) trigger.setAttribute('aria-describedby', [...ids, id].join(' '));
    }, [id, hasTip]);

    return (
        <span
            ref={mergeRefs(root, ref)}
            {...rest}
            className={cx('nk-tooltip-trigger relative inline-flex', className)}
            data-slot="tooltip"
            onPointerEnter={(event) => {
                control.enter(event.nativeEvent);
                onPointerEnter?.(event);
            }}
            onPointerLeave={(event) => {
                control.leave();
                onPointerLeave?.(event);
            }}
            onFocus={(event) => {
                control.focus(event.nativeEvent);
                onFocus?.(event);
            }}
            onBlur={(event) => {
                control.leave();
                onBlur?.(event);
            }}
            onPointerDown={(event) => {
                control.leave();
                onPointerDown?.(event);
            }}
            onKeyDown={(event) => {
                if (event.key === 'Escape') control.leave();
                onKeyDown?.(event);
            }}
        >
            {children}
            {hasTip ? (
                <span
                    ref={tip}
                    id={id}
                    data-instant={instant ? '' : undefined}
                    role="tooltip"
                    className={menuClass('nk-menu-motion nk-tooltip', stage)}
                    data-side={side}
                    data-align={model.align}
                    data-variant={model.variant}
                    data-keys={model.keys.length ? '' : undefined}
                    style={{ display: mounted ? undefined : 'none', '--nk-tooltip-radius': model.radius } as CSSProperties}
                >
                    {filled(content) ? <span className="nk-tooltip-body">{content}</span> : null}
                    {model.keys.length ? (
                        <span className="nk-tooltip-keys">
                            {model.keys.map((key, index) => (
                                <kbd key={index}>{key}</kbd>
                            ))}
                        </span>
                    ) : null}
                    {model.arrow ? <span className="nk-tooltip-arrow" aria-hidden="true"></span> : null}
                </span>
            ) : null}
        </span>
    );
});
