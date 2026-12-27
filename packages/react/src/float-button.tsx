import {
    Children,
    createContext,
    forwardRef,
    useContext,
    useEffect,
    useId,
    useMemo,
    useReducer,
    useRef,
    useState,
    type AnchorHTMLAttributes,
    type ButtonHTMLAttributes,
    type CSSProperties,
    type HTMLAttributes,
    type ReactNode,
    type Ref,
} from 'react';
import {
    actionSide,
    BACK_TO_TOP_MOTION,
    BackToTop,
    floatCount,
    floatCountClass,
    floatDirection,
    floatLook,
    FloatMenu,
    floatPlace,
    floatPosition,
    floatTone,
    isUpright,
    withCount,
    type FloatBadge,
    type FloatDirection,
    type FloatLook,
    type FloatLookProps,
    type FloatPlaceProps,
    type FloatPosition,
} from '../../shared/src/float-button';
import { ARROW_UP_MINI_PATH, PLUS_MINI_PATH, X_MARK_PATH } from '../../shared/src/icons';
import { Button, type ButtonProps } from './button';
import { withIcon } from './icon';
import { EllipsisMiniIcon } from './icons';
import { transitionClasses, usePresence, type Stage } from './presence';
import { useNeuraKit } from './provider';
import { slotText } from './select';
import { Tooltip } from './tooltip';
import { cx, filled, mergeRefs, useIsomorphicLayoutEffect } from './utils';

/**
 * <neura::float-button> in React: a button that stays in a corner of the screen while the page
 * scrolls, alone, in a column (FloatButtonGroup), opening on actions (FloatButtonMenu) or taking the
 * page back to its top (FloatButtonBackToTop).
 */

const DRAWINGS = {
    plus: { mini: PLUS_MINI_PATH, outline: 'M12 4.5V19.5M19.5 12L4.5 12' },
    'x-mark': { mini: X_MARK_PATH, outline: 'M6 18L18 6M6 6L18 18' },
    'arrow-up': { mini: ARROW_UP_MINI_PATH, outline: 'M4.5 10.5L12 3M12 3L19.5 10.5M12 3V21' },
};

/** The kit's own icons, in the drawing a button of this size has. */
function Drawn({ name, variant, ...rest }: { name: keyof typeof DRAWINGS; variant: string; className?: string }) {
    return variant === 'outline' ? (
        <svg {...rest} stroke="currentColor" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d={DRAWINGS[name].outline} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    ) : (
        <svg {...rest} fill="currentColor" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
            <path fillRule="evenodd" clipRule="evenodd" d={DRAWINGS[name].mini} />
        </svg>
    );
}

interface FaceProps {
    look: FloatLook;
    count: string | null;
    badgeColor?: string;
    hint?: ReactNode;
    kbd?: string | string[];
    side: string;
    /** The way back to the top: how far down the page is, from 0 to 1. */
    ring?: number | null;
    button: ButtonProps & { ref?: Ref<HTMLElement> };
}

/** What is pressed, over its shadow and under its count, with its tooltip. */
function Face({ look, count, badgeColor, hint, kbd, side, ring = null, button }: FaceProps) {
    const pressed = (
        <span className={cx('nk-fab-face', look.shadow)} style={{ '--nk-fab-radius': look.radius } as CSSProperties} data-look={look.look}>
            <Button {...button} variant={look.variant} color={look.color} size={look.size} rounded={look.rounded} shadow="none" />
            {ring !== null ? <span className="nk-fab-ring" style={{ '--nk-fab-progress': ring } as CSSProperties} aria-hidden="true" /> : null}
            {count !== null ? (
                <span className={floatCountClass(badgeColor)} data-dot={count === '' ? '' : undefined} aria-hidden="true">
                    {count}
                </span>
            ) : null}
        </span>
    );

    return filled(hint) || (kbd && kbd.length) ? (
        <Tooltip content={hint} kbd={kbd} position={side} offset={10}>
            {pressed}
        </Tooltip>
    ) : (
        pressed
    );
}

const GroupContext = createContext<{ position: FloatPosition } | null>(null);

export interface FloatButtonProps extends FloatPlaceProps, Omit<ButtonProps, 'iconAfter' | 'children' | 'title' | keyof FloatLookProps>, FloatLookProps {
    /** Names a button that is only an icon, and is its tooltip. */
    label?: string;
    /** Another tooltip than the label; false: none. */
    tooltip?: ReactNode | false;
    /** The keys that do the same, in the tooltip: "⌘ K". */
    kbd?: string | string[];
    /** In the closest box that is positioned, not the screen. */
    contained?: boolean;
    /** A count ("99+" above 99), a word, or `true` for a dot. */
    badge?: FloatBadge;
    badgeColor?: string;
    /** The words beside the icon. */
    children?: ReactNode;
}

interface CornerProps extends FloatButtonProps {
    corner?: Ref<HTMLDivElement>;
    /** Shown and hidden: where its transition is, and its classes. */
    stage?: Stage;
    ring?: number | null;
}

const isEmpty = (children: ReactNode) => Children.toArray(children).every((child) => typeof child === 'string' && child.trim() === '');

const Corner = forwardRef<HTMLElement, CornerProps>(function Corner(
    { corner, stage, ring, icon, label, tooltip, kbd, position, offset, offsetX, offsetY, contained = false, badge, badgeColor, variant, color, size, rounded, shadow, className, style, children, ...rest },
    ref,
) {
    const { config } = useNeuraKit();
    const group = useContext(GroupContext);
    const place = floatPlace({ position: position ?? group?.position, offset, offsetX, offsetY }, config);
    const look = floatLook({ variant, color, size, rounded, shadow }, config);
    const count = floatCount(badge);
    const extended = !isEmpty(children);
    const name = label ?? (extended ? null : 'Button');
    // The count is drawn beside the button: its name says it.
    const said = count ? withCount(name ?? slotText(children), count) : name;

    return (
        <div
            ref={corner}
            className={cx('nk-fab', className, stage && transitionClasses(stage, BACK_TO_TOP_MOTION))}
            style={{ ...place.style, ...style, ...(stage === 'hidden' ? { display: 'none' } : null) } as CSSProperties}
            data-slot="float-button"
            data-position={place.position}
            data-contained={contained ? '' : undefined}
        >
            <Face
                look={look}
                count={count}
                badgeColor={badgeColor}
                hint={tooltip === false ? null : (tooltip ?? (extended ? null : label))}
                kbd={kbd}
                side={place.side}
                ring={ring}
                button={{ 'aria-label': said || undefined, ...rest, icon, children: extended ? children : undefined, ref }}
            />
        </div>
    );
});

/**
 * A button in a corner of the screen. It is a <Button>: same variants, colours, sizes and loading.
 * `className` and `style` go on the element in the corner, the rest (onClick, href, disabled) and the
 * ref on the button.
 */
export const FloatButton = forwardRef<HTMLElement, FloatButtonProps>(function FloatButton(props, ref) {
    return <Corner {...props} ref={ref} />;
});

export interface FloatButtonBackToTopProps extends FloatButtonProps {
    /** How far the page has gone, in pixels, before the button comes: 400 by default. */
    after?: number;
    /** What scrolls, by a CSS selector: by default the box that scrolls around the button, or the page. */
    target?: string;
    /** A line around the button says how far down the page is. */
    progress?: boolean;
}

/** A float button that comes once the page has scrolled, and takes it back to its top. */
export const FloatButtonBackToTop = forwardRef<HTMLElement, FloatButtonBackToTopProps>(function FloatButtonBackToTop({ after = 400, target, progress = false, icon, label, size, onClick, ...rest }, ref) {
    const { t, config } = useNeuraKit();
    const corner = useRef<HTMLDivElement | null>(null);
    const [shown, setShown] = useState(false);
    const [down, setDown] = useState(0);
    const { stage } = usePresence(shown, corner);
    const [way] = useState(() => new BackToTop({
        root: () => corner.current,
        turn: (now, to) => {
            setShown(now);
            setDown(to);
        },
    }));
    way.options = { after, target };
    useEffect(() => {
        way.start();

        return () => way.stop();
    }, [way, after, target]);

    return (
        <Corner
            {...rest}
            ref={ref}
            corner={corner}
            stage={stage}
            ring={progress ? down : null}
            size={size}
            icon={icon ?? <Drawn name="arrow-up" variant={floatLook({ size }, config).iconVariant} />}
            label={label ?? t('backToTop')}
            onClick={(event) => {
                onClick?.(event);
                if (!event.defaultPrevented) way.top(event.nativeEvent);
            }}
        />
    );
});

export interface FloatButtonGroupProps extends FloatPlaceProps, HTMLAttributes<HTMLDivElement> {
    contained?: boolean;
    /** What these buttons are, for screen readers. */
    label?: string;
}

/** Several float buttons in one corner, one above the other. */
export const FloatButtonGroup = forwardRef<HTMLDivElement, FloatButtonGroupProps>(function FloatButtonGroup({ position, offset, offsetX, offsetY, contained = false, label, className, style, children, ...rest }, ref) {
    const { config } = useNeuraKit();
    const place = floatPlace({ position, offset, offsetX, offsetY }, config);
    const shared = useMemo(() => ({ position: place.position }), [place.position]);

    return (
        <GroupContext.Provider value={shared}>
            <div
                {...rest}
                ref={ref}
                className={cx('nk-fab-group', className)}
                style={{ ...place.style, ...style } as CSSProperties}
                data-slot="float-button-group"
                data-position={place.position}
                data-contained={contained ? '' : undefined}
                {...(label ? { role: 'group', 'aria-label': label } : null)}
            >
                {children}
            </div>
        </GroupContext.Provider>
    );
});

/* ------------------------------------------------------------------------------- the menu ---- */

const MenuContext = createContext<{ position: FloatPosition; direction: FloatDirection } | null>(null);

interface ActionProps {
    label?: string;
    icon?: ReactNode;
    /** A colour's name: `danger`. */
    color?: string;
    badge?: FloatBadge;
    disabled?: boolean;
    href?: string;
    target?: AnchorHTMLAttributes<HTMLAnchorElement>['target'];
}

/** An action of a menu given as data. */
export interface FloatButtonMenuItem extends ActionProps {
    label: string;
    onSelect?: () => void;
}

export interface FloatButtonItemProps extends ActionProps, Omit<ButtonHTMLAttributes<HTMLElement>, 'color' | 'disabled'> {
    rel?: string;
}

/** An action of a float button's menu, with what it does: `onClick` or `href`. */
export const FloatButtonItem = forwardRef<HTMLElement, FloatButtonItemProps>(function FloatButtonItem({ label, icon, color, badge, disabled = false, href, target, rel, className, style, children, ...rest }, ref) {
    const { config } = useNeuraKit();
    const menu = useContext(MenuContext);
    const position = menu?.position ?? floatPosition(null, config);
    const upright = isUpright(menu?.direction ?? floatDirection(null, position));
    const tone = floatTone(color);
    const count = floatCount(badge);
    const name = label ?? slotText(children);
    const shared = {
        role: 'menuitem',
        tabIndex: -1,
        'data-tone': tone ? '' : undefined,
        'aria-label': upright ? undefined : withCount(name, count),
        ...rest,
        ref: ref as never,
        className: cx('nk-fab-action', className),
        style: tone || style ? ({ ...tone, ...style } as CSSProperties) : undefined,
        'data-square': upright ? undefined : 'data-square',
    };
    const inside = upright ? (
        <>
            {withIcon(icon, 'size-4 shrink-0', 'icon')}
            <span className="nk-fab-name">{label ?? children}</span>
            {count ? <span className="nk-fab-tally">{count}</span> : count === '' ? <span className="nk-fab-tally" data-dot="" aria-hidden="true" /> : null}
        </>
    ) : (
        withIcon(icon ?? <EllipsisMiniIcon />, 'size-4 shrink-0', 'icon')
    );
    const action =
        href && !disabled ? (
            <a {...shared} href={href} target={target} rel={rel}>
                {inside}
            </a>
        ) : (
            <button type="button" {...shared} disabled={disabled} aria-disabled={disabled ? 'true' : undefined}>
                {inside}
            </button>
        );

    return upright ? (
        action
    ) : (
        <Tooltip content={name} position={actionSide(position)} offset={8}>
            {action}
        </Tooltip>
    );
});

export interface FloatButtonMenuProps extends FloatPlaceProps, FloatLookProps, Omit<HTMLAttributes<HTMLDivElement>, 'color'> {
    /** What the menu is for: the button's name, and its words with `extended`. */
    label?: string;
    /** The actions as data; or written inside, as <FloatButtonItem>. */
    items?: FloatButtonMenuItem[];
    /** The button's icon, closed (a plus) and open (a cross). */
    icon?: ReactNode;
    openIcon?: ReactNode;
    /** The label is written beside the icon. */
    extended?: boolean;
    tooltip?: string;
    /** `hover`: a mouse over the button opens it too. */
    trigger?: 'click' | 'hover';
    /** Where the actions go: away from the edge of the screen by default. */
    direction?: FloatDirection | (string & {});
    contained?: boolean;
    badge?: FloatBadge;
    badgeColor?: string;
    open?: boolean;
    defaultOpen?: boolean;
    onOpenChange?: (open: boolean) => void;
}

/** A float button that opens on several actions. */
export const FloatButtonMenu = forwardRef<HTMLDivElement, FloatButtonMenuProps>(function FloatButtonMenu(
    {
        label, items = [], icon, openIcon, extended = false, tooltip, trigger = 'click', direction: wanted, position, offset, offsetX, offsetY, contained = false, badge, badgeColor, variant, color, size, rounded, shadow,
        open, defaultOpen = false, onOpenChange, className, style, children, onPointerEnter, onPointerLeave, onPointerDown, onKeyDown, ...rest
    },
    ref,
) {
    const { t, config } = useNeuraKit();
    const group = useContext(GroupContext);
    const place = floatPlace({ position: position ?? group?.position, offset, offsetX, offsetY }, config);
    const direction = floatDirection(wanted, place.position);
    const upright = isUpright(direction);
    const look = floatLook({ variant, color, size, rounded, shadow }, config);
    const count = floatCount(badge);
    const name = label ?? t('floatMenu');
    const id = 'nk-fab-menu-' + useId().replace(/[^a-zA-Z0-9_-]/g, '');

    const [own, setOwn] = useState(defaultOpen);
    const [, redraw] = useReducer((count: number) => count + 1, 0);
    const shown = open ?? own;
    const root = useRef<HTMLDivElement | null>(null);
    const button = useRef<HTMLElement | null>(null);
    const list = useRef<HTMLDivElement | null>(null);
    const live = useRef({ shown, told: onOpenChange });
    const waiting = useRef<Array<() => void>>([]);
    const [menu] = useState(() => new FloatMenu({
        root: () => root.current,
        trigger: () => button.current,
        list: () => list.current,
        isOpen: () => live.current.shown,
        turn: (next) => {
            live.current.shown = next;
            setOwn(next);
            // Drawn again even when the page keeps it as it was: what it says is then what counts.
            redraw();
            live.current.told?.(next);
        },
        next: (run) => {
            waiting.current.push(run);
            redraw();
        },
    }));
    menu.options = { hover: trigger === 'hover', upright };
    useIsomorphicLayoutEffect(() => {
        live.current = { shown, told: onOpenChange };
        for (const run of waiting.current.splice(0)) run();
    });
    useEffect(() => {
        menu.start();

        return () => menu.stop();
    }, [menu]);

    const glyph = (given: ReactNode, drawn: 'plus' | 'x-mark') => withIcon(given ?? <Drawn name={drawn} variant={look.iconVariant} />, look.iconClass, 'icon');
    const shared = useMemo(() => ({ position: place.position, direction }), [place.position, direction]);

    return (
        <div
            {...rest}
            ref={mergeRefs(root, ref)}
            className={cx('nk-fab nk-fab-menu', className)}
            style={{ ...place.style, ...style } as CSSProperties}
            data-open={shown ? '' : undefined}
            data-slot="float-button-menu"
            data-position={place.position}
            data-direction={direction}
            data-size={look.size}
            data-contained={contained ? '' : undefined}
            onPointerEnter={(event) => {
                onPointerEnter?.(event);
                menu.enter(event.nativeEvent);
            }}
            onPointerLeave={(event) => {
                onPointerLeave?.(event);
                menu.leave(event.nativeEvent);
            }}
            onPointerDown={(event) => {
                onPointerDown?.(event);
                menu.down(event.nativeEvent);
            }}
            onKeyDown={(event) => {
                onKeyDown?.(event);
                const before = event.defaultPrevented;
                menu.key(event.nativeEvent);
                // Escape was for the menu: what it is in, drawn by React too, does not hear of it.
                if (event.key === 'Escape' && !before && event.nativeEvent.defaultPrevented) event.stopPropagation();
            }}
        >
            <Face
                look={look}
                count={count}
                badgeColor={badgeColor}
                hint={tooltip}
                side={place.side}
                button={{
                    ref: button,
                    onClick: (event) => menu.press(event.nativeEvent),
                    'aria-expanded': shown,
                    'aria-controls': id,
                    'aria-haspopup': 'menu',
                    'aria-label': withCount(name, count),
                    ...(extended ? null : { 'data-square': '' }),
                    children: (
                        <>
                            <span className="nk-fab-glyphs" aria-hidden="true">
                                {glyph(icon, 'plus')}
                                {glyph(openIcon, 'x-mark')}
                            </span>
                            {extended ? <span>{name}</span> : null}
                        </>
                    ),
                }}
            />
            <div
                ref={list}
                id={id}
                className="nk-fab-list"
                role="menu"
                aria-label={name}
                aria-orientation={upright ? 'vertical' : 'horizontal'}
                style={{ '--nk-fab-radius': look.radius } as CSSProperties}
                onClick={(event) => menu.picked(event.nativeEvent)}
            >
                <MenuContext.Provider value={shared}>
                    {items.map(({ onSelect, ...item }, index) => (
                        <FloatButtonItem key={index} {...item} onClick={onSelect ? () => onSelect() : undefined} />
                    ))}
                    {children}
                </MenuContext.Provider>
            </div>
        </div>
    );
});
