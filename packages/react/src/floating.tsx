import { createContext, forwardRef, useContext, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { anchor, anchorPlacement, type Placement } from '../../shared/src/anchor';
import { clickAway, hoverCardController, hoverCardListeners, hoverCardModel, overlayModel, popoverController, popupModel, trapFocus, type HoverCardOptions } from '../../shared/src/floating';
import { menuClass } from '../../shared/src/presence';
import { POPOVER_TRIGGERS } from '../../shared/src/layout';
import { followSide, tooltipWarmth } from '../../shared/src/tooltip';
import { phpInt, phpTruthy } from '../../shared/src/utils';
import { Avatar } from './avatar';
import { useMenuPresence } from './presence';
import { useNeuraKit } from './provider';
import { cx, mergeRefs } from './utils';

/**
 * The floating panels in React: <neura::hover-card> (with its header, stats and footer),
 * <neura::popup> and <neura::popover> (with its trigger and overlay). Each is placed as
 * x-anchor places it (shared/src/anchor.ts) and moves as x-transition moves it.
 */

/* ------------------------------------------------------------------ hover card */

export interface HoverCardProps extends HTMLAttributes<HTMLSpanElement>, HoverCardOptions {
    /** What the card is about: a link, a name. */
    trigger?: ReactNode;
    /** top, bottom, left or right, with -start or -end (bottom-start). */
    position?: string;
    size?: 'sm' | 'md' | 'lg' | (string & {});
    disabled?: boolean;
}

/**
 * A card that opens over its trigger on hover, and on keyboard focus, after `delay`; it stays
 * open while the pointer is on the trigger or the card. The card goes to the body, as Blade
 * teleports it, so it can sit inside a paragraph or a table cell.
 */
export const HoverCard = forwardRef<HTMLSpanElement, HoverCardProps>(function HoverCard(
    { trigger, position, offset, delay, closeDelay, size, rounded, shadow, disabled, className, children, ...rest },
    ref,
) {
    const { config } = useNeuraKit();
    const model = hoverCardModel({ position, offset, delay, closeDelay, size, rounded, shadow, disabled }, config);
    const root = useRef<HTMLSpanElement | null>(null);
    const anchorEl = useRef<HTMLSpanElement | null>(null);
    const card = useRef<HTMLDivElement | null>(null);
    const [open, setOpen] = useState(false);
    const [side, setSide] = useState(model.side);
    const [body, setBody] = useState<HTMLElement | null>(null);
    const { mounted, stage } = useMenuPresence(open, card);
    const openRef = useRef(open);
    openRef.current = open;

    const control = useMemo(
        () => hoverCardController(model, { isOpen: () => openRef.current, set: setOpen, root: () => root.current, card: () => card.current, trigger: () => anchorEl.current }),
        [model.delay, model.closeDelay, model.disabled],
    );
    useEffect(() => control.destroy, [control]);
    useEffect(() => setBody(document.body), []);
    useEffect(() => setSide(model.side), [model.side]);
    useEffect(() => {
        if (!anchorEl.current || !card.current) return;
        const release = anchor(anchorEl.current, card.current, { placement: model.position as Placement, offset: model.offset });
        const observer = followSide(card.current, () => anchorEl.current, setSide, model.side);
        return () => {
            release();
            observer.disconnect();
        };
    }, [body, model.position, model.offset]);

    useEffect(() => {
        if (!root.current || !card.current) return;
        return hoverCardListeners(root.current, card.current, control);
    }, [control, body]);

    return (
        <span ref={mergeRefs(root, ref)} {...rest} className={cx('nk-hover-card-trigger', className)} data-slot="hover-card">
            {/* The spaces the view leaves around its trigger: in a sentence, Blade's card reads "Ada ." */}{' '}
            <span ref={anchorEl} className="nk-hover-card-anchor">
                {trigger}
            </span>{' '}
            {body
                ? createPortal(
                      <div
                          ref={card}
                          data-side={side}
                          data-align={model.align}
                          data-slot="hover-card-content"
                          className={menuClass(model.cardClass, stage)}
                          style={{ display: mounted ? undefined : 'none' }}
                      >
                          {children}
                      </div>,
                      body,
                  )
                : null}
        </span>
    );
});

export interface HoverCardHeaderProps extends HTMLAttributes<HTMLDivElement> {
    title?: string;
    subtitle?: string;
    initials?: string;
    src?: string;
    /** The avatar's colour. */
    color?: string;
    circle?: boolean;
    /** Beside the titles: a status badge. */
    aside?: ReactNode;
}

/** An avatar, a title and a line under it, with an optional aside. */
export const HoverCardHeader = forwardRef<HTMLDivElement, HoverCardHeaderProps>(function HoverCardHeader(
    { title, subtitle, initials, src, color, circle, aside, className, children, ...rest },
    ref,
) {
    const avatar = phpTruthy(initials) || phpTruthy(src) || phpTruthy(title);

    return (
        <div ref={ref} {...rest} className={cx('nk-hover-card-header', className)}>
            {avatar ? <Avatar initials={initials} src={src} name={phpTruthy(initials) || phpTruthy(src) ? undefined : title} color={color} circle={circle} size="md" /> : null}
            <div className="nk-hover-card-titles">
                {phpTruthy(title) ? <span className="nk-hover-card-title">{title}</span> : null}
                {phpTruthy(title) && (phpTruthy(subtitle) || children != null) ? ' ' : null}
                {phpTruthy(subtitle) ? <span className="nk-hover-card-subtitle">{subtitle}</span> : null}
                {phpTruthy(subtitle) && children != null ? ' ' : null}
                {children}
            </div>
            {phpTruthy(aside) ? <div className="nk-hover-card-aside">{aside}</div> : null}
        </div>
    );
});

export interface HoverCardStatsProps extends HTMLAttributes<HTMLDivElement> {
    /** How many figures across (3). */
    columns?: number | string;
}

/** A row of figures, `columns` across. */
export const HoverCardStats = forwardRef<HTMLDivElement, HoverCardStatsProps>(function HoverCardStats({ columns = 3, className, style, ...rest }, ref) {
    return <div ref={ref} {...rest} className={cx('nk-hover-card-stats', className)} style={{ '--nk-hover-card-columns': String(Math.max(1, phpInt(columns))), ...style } as CSSProperties} />;
});

export interface HoverCardStatProps extends HTMLAttributes<HTMLDivElement> {
    label?: ReactNode;
    /** The figure; the children when not given. */
    value?: ReactNode;
}

export const HoverCardStat = forwardRef<HTMLDivElement, HoverCardStatProps>(function HoverCardStat({ label, value, className, children, ...rest }, ref) {
    return (
        <div ref={ref} {...rest} className={cx('nk-hover-card-stat', className)}>
            <span className="nk-hover-card-stat-label">{label}</span>
            <span className="nk-hover-card-stat-value">{value ?? children}</span>
        </div>
    );
});

/** Actions at the foot of the card, sharing its width. */
export const HoverCardFooter = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(function HoverCardFooter({ className, ...rest }, ref) {
    return <div ref={ref} {...rest} className={cx('nk-hover-card-footer', className)} />;
});

/* ------------------------------------------------------------------ popup */

export interface PopupProps extends HTMLAttributes<HTMLDivElement> {
    /** Shown (Blade's popup waits for the x-show of what holds it). */
    open?: boolean;
    /** Takes the focus while shown, and keeps it inside (x-trap). */
    autofocus?: boolean;
    variant?: 'default' | 'menu' | 'compact' | 'tooltip' | (string & {});
    size?: 'xs' | 'sm' | 'md' | 'lg' | (string & {});
    align?: 'left' | 'right' | 'start' | 'end' | 'center' | (string & {});
    side?: 'top' | 'bottom' | 'left' | 'right' | (string & {});
    /** A tooltip opened within the skip window: it only fades. */
    instant?: boolean;
}

/** The kit's floating panel: a surface that fades and rises in, as the menus do. */
export const Popup = forwardRef<HTMLDivElement, PopupProps>(function Popup(
    { open = false, autofocus = false, variant, size, align, side, instant = false, className, style, children, ...rest },
    ref,
) {
    const { config } = useNeuraKit();
    const model = popupModel({ variant, size, align, side }, config);
    const panel = useRef<HTMLDivElement | null>(null);
    const { mounted, stage } = useMenuPresence(open, panel);
    const shown = mounted && open;

    useEffect(() => {
        if (!autofocus || !shown || !panel.current) return;
        return trapFocus(panel.current);
    }, [autofocus, shown]);

    return (
        <div
            ref={mergeRefs(panel, ref)}
            {...rest}
            className={menuClass(cx(model.className, className), stage)}
            data-side={model.side}
            data-align={model.align}
            role={model.tooltip ? 'tooltip' : rest.role}
            data-instant={model.tooltip && instant ? '' : undefined}
            style={{ ...style, display: mounted ? style?.display : 'none' }}
        >
            {children}
        </div>
    );
});

/* ------------------------------------------------------------------ popover */

interface PopoverState {
    open: boolean;
    instant: boolean;
    id: string;
    onHover: boolean;
    variant: string;
    position?: string;
    offset?: number | string;
    size: string;
    trigger: React.MutableRefObject<HTMLDivElement | null>;
    popup: React.MutableRefObject<HTMLDivElement | null>;
    control: ReturnType<typeof popoverController>;
}

const PopoverContext = createContext<PopoverState | null>(null);

function usePopover(name: string): PopoverState {
    const state = useContext(PopoverContext);
    if (!state) throw new Error(`<${name}> goes inside a <Popover>.`);
    return state;
}

export interface PopoverProps extends HTMLAttributes<HTMLDivElement> {
    /** Opens on hover too, not only on a click. */
    onHover?: boolean;
    /** Where the overlay goes (bottom; top for a tooltip). */
    position?: string;
    offset?: number | string;
    /** default, menu, compact, or tooltip: a tooltip's timing, focus and role. */
    variant?: string;
    size?: string;
}

/** A trigger and the panel it opens. A click outside or Escape closes it. */
export const Popover = forwardRef<HTMLDivElement, PopoverProps>(function Popover(
    { onHover = false, position, offset, variant = 'default', size = 'md', className, children, onKeyDown, ...rest },
    ref,
) {
    const root = useRef<HTMLDivElement | null>(null);
    const trigger = useRef<HTMLDivElement | null>(null);
    const popup = useRef<HTMLDivElement | null>(null);
    const [open, setOpen] = useState(false);
    const [instant, setInstant] = useState(false);
    const openRef = useRef(open);
    openRef.current = open;
    const id = 'nk-tooltip-' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
    const tooltip = variant === 'tooltip';
    const control = useMemo(
        () =>
            popoverController(tooltip, {
                isOpen: () => openRef.current,
                set: (now, quick) => {
                    if (quick !== undefined) setInstant(quick);
                    openRef.current = now;
                    setOpen(now);
                },
            }),
        [tooltip],
    );
    useEffect(() => control.destroy, [control]);

    // A tooltip counts in the kit's skip window.
    const was = useRef(false);
    useEffect(() => {
        if (!tooltip || was.current === open) return;
        was.current = open;
        if (open) tooltipWarmth()?.opened();
        else tooltipWarmth()?.closed();
    }, [open, tooltip]);
    useEffect(
        () => () => {
            if (was.current) tooltipWarmth()?.closed();
        },
        [],
    );

    // x-on:click.away, on the popover and on its panel.
    useEffect(() => clickAway(() => root.current, () => popup.current, () => control.hide()), [control]);

    const state: PopoverState = { open, instant, id, onHover, variant, position, offset, size, trigger, popup, control };

    return (
        <PopoverContext.Provider value={state}>
            <div
                ref={mergeRefs(root, ref)}
                {...rest}
                className={cx('relative inline-flex', className)}
                onKeyDown={(event) => {
                    if (event.key === 'Escape') control.hide();
                    onKeyDown?.(event);
                }}
            >
                {children}
            </div>
        </PopoverContext.Provider>
    );
});

export interface PopoverTriggerProps extends HTMLAttributes<HTMLDivElement> {
    onHover?: boolean;
    variant?: string;
}

/** What opens the popover: a click, and with `onHover` the pointer. */
/** A popover's trigger, whose links leave a phone's drawer open (Blade's x-ref="popoverTrigger"). */
const markTrigger = (node: HTMLDivElement | null) => {
    if (node) POPOVER_TRIGGERS.add(node);
};

export const PopoverTrigger = forwardRef<HTMLDivElement, PopoverTriggerProps>(function PopoverTrigger(
    { onHover, variant, className, onClick, onMouseEnter, onMouseLeave, onFocus, onBlur, ...rest },
    ref,
) {
    const state = usePopover('PopoverTrigger');
    const hover = onHover ?? state.onHover;
    const tooltip = (variant ?? state.variant) === 'tooltip';
    const { control } = state;

    return (
        <div
            ref={mergeRefs(state.trigger, ref, markTrigger)}
            {...rest}
            className={cx('inline-flex cursor-pointer', className)}
            aria-describedby={tooltip && state.open ? state.id : undefined}
            onMouseEnter={(event) => {
                if (hover) control.hoverShow();
                onMouseEnter?.(event);
            }}
            onMouseLeave={(event) => {
                if (hover) control.hoverHide();
                onMouseLeave?.(event);
            }}
            onFocus={(event) => {
                if (tooltip) control.focusShow();
                onFocus?.(event);
            }}
            onBlur={(event) => {
                if (tooltip) control.hide();
                onBlur?.(event);
            }}
            onClick={(event) => {
                control.toggle();
                onClick?.(event);
            }}
        />
    );
});

export interface PopoverOverlayProps extends Omit<PopupProps, 'open' | 'side' | 'align' | 'instant'> {
    position?: string;
    offset?: number | string;
    /** At least as wide as the trigger. */
    matchWidth?: boolean;
}

/** The popover's panel, placed next to its trigger. */
export const PopoverOverlay = forwardRef<HTMLDivElement, PopoverOverlayProps>(function PopoverOverlay(
    { position, offset, variant, size, matchWidth = false, style, onMouseEnter, onMouseLeave, onKeyDown, ...rest },
    ref,
) {
    const state = usePopover('PopoverOverlay');
    const chosen = variant ?? state.variant;
    const model = overlayModel({ position: position ?? state.position, offset: offset ?? state.offset, variant: chosen });
    const { control } = state;
    const [width, setWidth] = useState<number | null>(null);

    useEffect(() => {
        if (!state.trigger.current || !state.popup.current) return;
        return anchor(state.trigger.current, state.popup.current, { placement: anchorPlacement(model.position), offset: model.offset });
    }, [model.position, model.offset]);
    useEffect(() => {
        if (matchWidth && state.open) setWidth(state.trigger.current?.offsetWidth ?? 0);
    }, [matchWidth, state.open]);

    return (
        <Popup
            ref={mergeRefs(state.popup, ref)}
            {...rest}
            open={state.open}
            instant={state.instant}
            variant={chosen}
            size={size ?? state.size}
            side={model.side}
            align={model.align}
            id={chosen === 'tooltip' ? state.id : rest.id}
            style={matchWidth && width !== null ? { ...style, minWidth: `${width}px` } : style}
            onMouseEnter={(event) => {
                if (state.onHover) control.hoverShow();
                onMouseEnter?.(event);
            }}
            onMouseLeave={(event) => {
                if (state.onHover) control.hoverHide();
                onMouseLeave?.(event);
            }}
            onKeyDown={(event) => {
                if (event.key === 'Escape') control.hide();
                onKeyDown?.(event);
            }}
        />
    );
});
