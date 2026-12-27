import {
    createContext,
    forwardRef,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
    type CSSProperties,
    type HTMLAttributes,
    type ReactNode,
} from 'react';
import {
    LAYOUT_AT_REST,
    LAYOUT_BAR_CLASS,
    LAYOUT_BAR_TOGGLE_CLASS,
    LAYOUT_HEADER_ACTIONS_CLASS,
    LAYOUT_HEADER_BRAND_CLASS,
    LAYOUT_HEADER_FOLD_CLASS,
    LAYOUT_HEADER_TOGGLE_CLASS,
    LAYOUT_MAIN_CLASS,
    LAYOUT_OVERLAY_CLASSES,
    LAYOUT_OVERLAY_FADE,
    SIDEBAR_BRAND_TOGGLE_CLASS,
    SIDEBAR_CLASS,
    SIDEBAR_HEADER_CLASS,
    SIDEBAR_SPACER_CLASS,
    SIDEBAR_TOGGLE_CLASS,
    SIDEBAR_TOGGLE_MOBILE_CLASS,
    SidebarEdge,
    applyLayoutAttributes,
    coarsePointer,
    createLayoutModel,
    dismissOnEscape,
    layoutAccentStyle,
    layoutClass,
    layoutHeaderBodyClass,
    layoutHeaderClass,
    layoutHeaderContainerClass,
    layoutRuntimeScript,
    layoutVariant,
    scrollToActiveWhenMarked,
    sidebarBrandClass,
    sidebarClick,
    sidebarContentClass,
    sidebarEdge,
    sidebarExpanded,
    sidebarFold,
    sidebarWidthScript,
    type LayoutAccent,
    type LayoutModel,
    type LayoutState,
    type LayoutTheme,
    type LayoutVariantName,
    type SidebarEdgeOptions,
} from '../../shared/src/layout';
import { BARS_3_MICRO_PATH } from '../../shared/src/icons';
import { OutlineIcon } from './icons';
import { transitionClasses, usePresence } from './presence';
import { useNeuraKit } from './provider';
import { cx, filled, mergeRefs, useIsomorphicLayoutEffect } from './utils';

/**
 * The app shell (packages/laravel/resources/views/neura/layout, packages/laravel/resources/views/neura/sidebar): a grid with a
 * sidebar that folds to a rail on a desktop, is folded on a tablet and is a drawer on a
 * phone, a header and the main pane. The folded sidebar is remembered under the key Blade's
 * pages use, and the script Blade writes after the layout is written too, so a page served
 * from the server shows the remembered sidebar from its first paint.
 */

interface Shell {
    model: LayoutModel;
    state: LayoutState;
    /** `collapsable` as the layout was given it: the sidebar's default when given (Blade's @aware). */
    collapsable: boolean | undefined;
}

const ShellContext = createContext<Shell | null>(null);

const still = () => () => {};
/**
 * On the server, and while hydrating what it sent: true; on a page React draws itself,
 * false. The runtime script is for a page read from the server, before React runs: React
 * never runs a script it draws, and React 19 warns of one.
 */
const useServerPass = () => useSyncExternalStore(still, () => false, () => true);

/** The layout's state and its two actions, for an app's own controls; null outside a layout. */
export function useLayout(): (LayoutState & { toggle: () => void; closeSidebar: () => void }) | null {
    const shell = useContext(ShellContext);
    if (!shell) return null;

    return { ...shell.state, toggle: () => shell.model.toggle(), closeSidebar: () => shell.model.closeSidebar() };
}

export interface LayoutProps extends HTMLAttributes<HTMLDivElement> {
    /** `with-sidebar-only` (also `sidebar`, and any unknown name), `with-sidebar-header` (also `full`), `without-sidebar`. */
    variant?: LayoutVariantName | (string & {});
    /** The sidebar folds to a rail (`data-collapsed`). */
    collapsable?: boolean;
    theme?: LayoutTheme | (string & {});
    /** The surface the `accent` theme tints. */
    accentColor?: LayoutAccent | (string & {}) | null;
}

export const Layout = forwardRef<HTMLDivElement, LayoutProps>(function Layout({ variant, collapsable, theme, accentColor, className, style, children, ...rest }, ref) {
    const kind = layoutVariant(variant);
    const drawer = kind !== 'without-sidebar';
    const folds = drawer && !!collapsable;
    const root = useRef<HTMLDivElement | null>(null);
    const [model] = useState(() => createLayoutModel({ folds }));
    const [state, setState] = useState<LayoutState>(LAYOUT_AT_REST);

    useIsomorphicLayoutEffect(() => model.setFolds(folds), [model, folds]);
    // The page read before the first paint: what the server's script already showed.
    useIsomorphicLayoutEffect(() => {
        if (!drawer) return;
        const off = model.subscribe(setState);
        const stop = model.start();
        const deaf = root.current ? dismissOnEscape(root.current, model) : null;
        setState(model.state);

        return () => {
            off();
            stop();
            deaf?.();
        };
    }, [drawer, model]);
    // The state's attributes are the shell's to write, not React's: the server's script may
    // have written them before React hydrates, and a phone may unwrite what it wrote.
    useIsomorphicLayoutEffect(() => {
        if (root.current) applyLayoutAttributes(root.current, drawer ? state : null, folds);
    }, [state, drawer, folds]);

    const shell = useMemo<Shell>(() => ({ model, state, collapsable }), [model, state, collapsable]);
    const overlay = useRef<HTMLDivElement | null>(null);
    const open = drawer && state.isMobile && state.sidebarOpen;
    const presence = usePresence(open, overlay);
    const merged: CSSProperties = { ...(layoutAccentStyle(accentColor) as CSSProperties), ...style };
    const served = useServerPass();

    return (
        <ShellContext.Provider value={shell}>
            <div {...rest} ref={mergeRefs(root, ref)} className={layoutClass(kind, theme, className)} style={merged} data-collapsable={folds ? 'true' : undefined} data-slot="layout" suppressHydrationWarning>
                {kind === 'with-sidebar-only' ? (
                    <div className={LAYOUT_BAR_CLASS} data-slot="layout-bar">
                        <div className={LAYOUT_BAR_TOGGLE_CLASS}>
                            <SidebarToggle mobile />
                        </div>
                    </div>
                ) : null}
                {children}
                {drawer ? (
                    <div
                        ref={overlay}
                        style={presence.mounted ? undefined : { display: 'none' }}
                        className={cx(transitionClasses(presence.stage, LAYOUT_OVERLAY_FADE), LAYOUT_OVERLAY_CLASSES[kind])}
                        onClick={() => model.closeSidebar()}
                    />
                ) : null}
            </div>
            {served ? <script dangerouslySetInnerHTML={{ __html: layoutRuntimeScript(!!collapsable) }} /> : null}
        </ShellContext.Provider>
    );
});

export interface LayoutHeaderProps extends HTMLAttributes<HTMLDivElement> {
    sticky?: boolean;
    brand?: ReactNode;
    brandProps?: HTMLAttributes<HTMLDivElement>;
    actions?: ReactNode;
    actionsProps?: HTMLAttributes<HTMLDivElement>;
    /** The sidebar's toggle: the drawer's on a phone, the fold's elsewhere when the sidebar has no brand row. */
    withSidebarToggle?: boolean;
    /** The row's width: xs … 9xl, or full. */
    size?: string;
    centered?: boolean;
    direction?: 'horizontal' | 'vertical' | (string & {});
}

export const LayoutHeader = forwardRef<HTMLDivElement, LayoutHeaderProps>(function LayoutHeader(
    { sticky = true, brand, brandProps, actions, actionsProps, withSidebarToggle = true, size = 'full', centered = true, direction = 'horizontal', className, children, ...rest },
    ref,
) {
    return (
        <div {...rest} ref={ref} className={cx(layoutHeaderClass(sticky), className)} data-slot="header">
            <div className={layoutHeaderContainerClass(size, centered)}>
                {withSidebarToggle ? (
                    <>
                        <div className={LAYOUT_HEADER_TOGGLE_CLASS}>
                            <SidebarToggle mobile />
                        </div>
                        <div className={LAYOUT_HEADER_FOLD_CLASS}>
                            <SidebarToggle />
                        </div>
                    </>
                ) : null}
                {filled(brand) ? (
                    <div data-slot="header-brand" {...brandProps} className={cx(LAYOUT_HEADER_BRAND_CLASS, brandProps?.className)}>
                        {brand}
                    </div>
                ) : null}
                <div className={layoutHeaderBodyClass(direction)}>{children}</div>
                {filled(actions) ? (
                    <div data-slot="header-actions" {...actionsProps} className={cx(LAYOUT_HEADER_ACTIONS_CLASS, actionsProps?.className)}>
                        {actions}
                    </div>
                ) : null}
            </div>
        </div>
    );
});

export type LayoutMainProps = HTMLAttributes<HTMLDivElement>;

export const LayoutMain = forwardRef<HTMLDivElement, LayoutMainProps>(function LayoutMain({ className, ...rest }, ref) {
    return <div {...rest} ref={ref} className={cx(LAYOUT_MAIN_CLASS, className)} data-slot="main" />;
});

export interface SidebarProps extends HTMLAttributes<HTMLDivElement> {
    /** The brand row stays in place; off, it scrolls away with the menu. */
    stickyHeader?: boolean;
    scrollable?: boolean;
    /** Folds with the layout; by default as the layout was given it, else yes. */
    collapsable?: boolean;
    brand?: ReactNode;
    /** Brings the active link into view once it is there. */
    scrollToActive?: boolean;
    /** Its edge is dragged, or moved with the arrows; the visitor's width is remembered. */
    resizable?: boolean;
    /** With `resizable`, in pixels: the width it starts at (256), and the least (200) and most (420) it can have. */
    width?: number;
    minWidth?: number;
    maxWidth?: number;
}

/** The edge of a `resizable` sidebar (sidebar/resizer.blade.php): a double click brings its first width back. */
function SidebarResizer({ width, min, max }: SidebarEdgeOptions) {
    const { t } = useNeuraKit();
    const model = useContext(ShellContext)?.model ?? null;
    const served = useServerPass();
    const handle = useRef<HTMLDivElement | null>(null);
    const layout = useRef(model);
    layout.current = model;
    const [size, setSize] = useState(width);
    const [edge] = useState(() => new SidebarEdge({ handle: () => handle.current!, layout: () => sidebarFold(layout.current), sized: setSize }, { width, min, max }));

    useIsomorphicLayoutEffect(() => {
        edge.options = { width, min, max };
        edge.start();

        return () => edge.stop();
    }, [edge, width, min, max]);

    return (
        <>
            <div
                ref={handle}
                className="nk-sidebar-resizer"
                data-slot="sidebar-resizer"
                role="separator"
                tabIndex={0}
                aria-orientation="vertical"
                aria-label={t('resizeSidebar')}
                aria-valuemin={min}
                aria-valuemax={max}
                aria-valuenow={size}
                onPointerDown={(event) => edge.grab(event.nativeEvent)}
                onDoubleClick={() => edge.reset()}
                onKeyDown={(event) => edge.key(event.nativeEvent)}
            />
            {served ? <script dangerouslySetInnerHTML={{ __html: sidebarWidthScript({ width, min, max }) }} /> : null}
        </>
    );
}

export const Sidebar = forwardRef<HTMLDivElement, SidebarProps>(function Sidebar(
    { stickyHeader = true, scrollable = true, collapsable, brand, scrollToActive = false, resizable = false, width, minWidth, maxWidth, className, children, ...rest },
    ref,
) {
    const shell = useContext(ShellContext);
    const folds = collapsable ?? shell?.collapsable ?? true;
    const root = useRef<HTMLDivElement | null>(null);
    const model = shell?.model ?? null;

    // The view's listeners, on the element itself: a click in a portal is not the sidebar's.
    useEffect(() => {
        const el = root.current;
        if (!el) return;
        const click = (event: MouseEvent) => sidebarClick(event.target, model, { collapsable: folds, coarse: coarsePointer() });
        el.addEventListener('click', click);

        return () => el.removeEventListener('click', click);
    }, [model, folds]);
    useEffect(() => {
        if (scrollToActive && root.current) return scrollToActiveWhenMarked(root.current);
    }, [scrollToActive]);

    const hasBrand = filled(brand);
    const row = hasBrand ? <SidebarBrand collapsable={folds}>{brand}</SidebarBrand> : null;

    return (
        <div {...rest} ref={mergeRefs(root, ref)} className={cx(SIDEBAR_CLASS, className)} data-slot="sidebar">
            {stickyHeader ? row : null}
            <div className={sidebarContentClass(scrollable)} data-slot="sidebar-content">
                {stickyHeader ? null : row}
                {children}
            </div>
            {resizable ? <SidebarResizer {...sidebarEdge(width, minWidth, maxWidth)} /> : null}
        </div>
    );
});

export interface SidebarBrandProps extends HTMLAttributes<HTMLDivElement> {
    /** The toggle in the row, which takes the mark's place in the rail on hover. */
    collapsable?: boolean;
}

export const SidebarBrand = forwardRef<HTMLDivElement, SidebarBrandProps>(function SidebarBrand({ collapsable = true, className, children, ...rest }, ref) {
    return (
        <div {...rest} ref={ref} className={cx(SIDEBAR_HEADER_CLASS, className)} data-slot="sidebar-header">
            <div className={sidebarBrandClass(collapsable)} data-slot="sidebar-brand">
                {children}
            </div>
            {collapsable ? <SidebarToggle className={SIDEBAR_BRAND_TOGGLE_CLASS} /> : null}
        </div>
    );
});

export interface SidebarToggleProps extends HTMLAttributes<HTMLButtonElement> {
    /** The phone's drawer button: three bars. */
    mobile?: boolean;
    /** Taken and unused, as in the view. */
    tooltip?: ReactNode;
}

export const SidebarToggle = forwardRef<HTMLButtonElement, SidebarToggleProps>(function SidebarToggle({ mobile = false, tooltip: _tooltip, className, onClick, ...rest }, ref) {
    const shell = useContext(ShellContext);
    const { t } = useNeuraKit();

    return (
        <button
            type="button"
            aria-label={t('toggleSidebar', undefined, 'Toggle sidebar')}
            aria-expanded={sidebarExpanded(shell?.state)}
            {...rest}
            ref={ref}
            className={cx(mobile ? SIDEBAR_TOGGLE_MOBILE_CLASS : SIDEBAR_TOGGLE_CLASS, className)}
            data-slot="sidebar-toggle"
            onClick={(event) => {
                shell?.model.toggle();
                onClick?.(event);
            }}
        >
            {mobile ? (
                <svg data-slot="icon" className="size-4" fill="currentColor" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">
                    <path fillRule="evenodd" clipRule="evenodd" d={BARS_3_MICRO_PATH} />
                </svg>
            ) : (
                <OutlineIcon name="code-bracket-square" data-slot="icon" aria-hidden={undefined} className="size-6" />
            )}
        </button>
    );
});

export type SidebarPushProps = HTMLAttributes<HTMLDivElement>;

/** Room that pushes what follows to the sidebar's foot. */
export const SidebarPush = forwardRef<HTMLDivElement, SidebarPushProps>(function SidebarPush({ className, ...rest }, ref) {
    return <div {...rest} ref={ref} className={cx(SIDEBAR_SPACER_CLASS, className)} data-slot="sidebar-spacer" />;
});
