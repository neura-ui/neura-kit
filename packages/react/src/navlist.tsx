import {
    cloneElement,
    createContext,
    forwardRef,
    isValidElement,
    useContext,
    useEffect,
    useId,
    useRef,
    useState,
    type AnchorHTMLAttributes,
    type CSSProperties,
    type HTMLAttributes,
    type ReactElement,
    type ReactNode,
} from 'react';
import {
    NAVLIST_BADGE_CLASS,
    NAVLIST_CLASS,
    NAVLIST_GROUP_CARD_CLASS,
    NAVLIST_GROUP_LABEL_BOX_CLASS,
    NAVLIST_LIST_CLASS,
    NAVLIST_SEPARATOR_CLASS,
    NAVLIST_TEXT_CLASS,
    NAVLIST_TIP_BOX_CLASS,
    createNavlistTip,
    navlistActive,
    unfoldNavlistList,
    navlistGroupClass,
    navlistGroupLabel,
    navlistGroupListClass,
    navlistItemClass,
    navlistItemLabel,
    navlistLabelClass,
    navlistSeparatedLabelClass,
} from '../../shared/src/navlist';
import { createCollapse, type Collapse } from '../../shared/src/disclosure';
import { phpTruthy } from '../../shared/src/utils';
import { Badge } from './badge';
import { withIcon } from './icon';
import { OutlineIcon } from './icons';
import { useNeuraKit } from './provider';
import { cx, filled, useIsomorphicLayoutEffect } from './utils';

/**
 * <neura::navlist> and its parts in React: the same markup and classes as
 * packages/laravel/resources/views/neura/navlist. An item marks the current page with `active`; without it,
 * once mounted, it compares its `href` (and `activePattern`) with `currentUrl`, else the
 * page's address, as the view compares them with the request's. A group with `collapsable`
 * folds its items as x-collapse folds them. In a collapsed sidebar (`data-collapsed` on an
 * ancestor), an item's icon shows its label in a tooltip.
 */

interface NavlistScope {
    size?: string;
    variant?: string;
    collapsible?: boolean;
    currentUrl?: string;
}

/** What an item takes from around it, as Blade's @aware does (a group's look excepted). */
const NavlistContext = createContext<NavlistScope>({});

export interface NavlistProps extends HTMLAttributes<HTMLElement> {
    /** The items' size (md). */
    size?: string;
    /** The items' look: default, ghost, soft or rail. */
    variant?: string;
    /** The list's accessible name (Navigation). */
    label?: string;
    /** The icons show their label in a tooltip once the sidebar collapses (true). */
    collapsible?: boolean;
    /** The page's address, for the items' current-page test: on the server, or from a router. */
    currentUrl?: string;
}

export const Navlist = forwardRef<HTMLElement, NavlistProps>(function Navlist({ size, variant, label, collapsible, currentUrl, className, children, ...rest }, ref) {
    const outer = useContext(NavlistContext);
    const scope = { size: size ?? outer.size, variant: variant ?? outer.variant, collapsible: collapsible ?? outer.collapsible, currentUrl: currentUrl ?? outer.currentUrl };

    return (
        <nav {...rest} ref={ref} className={cx(NAVLIST_CLASS, className)} data-slot="navlist" aria-label={label ?? 'Navigation'}>
            <ul role="list" className={NAVLIST_LIST_CLASS}>
                <NavlistContext.Provider value={scope}>{children}</NavlistContext.Provider>
            </ul>
        </nav>
    );
});

/** has-tooltip: the box around an item's icon. */
function TipBox({ label, children }: { label: string; children: ReactNode }) {
    const box = useRef<HTMLDivElement | null>(null);
    const tip = useRef<ReturnType<typeof createNavlistTip> | null>(null);
    const text = useRef(label);
    text.current = label;

    useEffect(() => {
        if (!box.current) return;
        const made = createNavlistTip(box.current, () => text.current);
        tip.current = made;
        return () => {
            made.destroy();
            tip.current = null;
        };
    }, []);

    return (
        <div ref={box} className={NAVLIST_TIP_BOX_CLASS} onMouseEnter={() => tip.current?.show()} onMouseLeave={() => tip.current?.hide()}>
            {children}
        </div>
    );
}

export interface NavlistItemProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'children'> {
    /** The text, and the item's accessible name. */
    label?: string;
    /** An element from any icon set. */
    icon?: ReactNode;
    /** A count after the text (a badge, size sm), also read in the accessible name. */
    badge?: string | number | null;
    /** Marks the current page; without it, the item compares its address with the page's once mounted. */
    active?: boolean | null;
    /** Also current for any page under this one ("/orders/*"). */
    activePattern?: string;
    /** Its own size, else the list's or its group's, else the config's. */
    size?: string;
    /** Its own look, else the list's, else the config's. */
    variant?: string;
    /** primary, success, warning or danger: a coloured item, in place of the look. */
    color?: string;
    collapsible?: boolean;
    /** The page's address, for the current-page test; the list's by default. */
    currentUrl?: string;
}

/** The icon, sized for the item and hidden from assistive technology (the label names it). */
function itemIcon(icon: ReactNode, className: string): ReactNode {
    const sized = withIcon(icon, className, 'icon');
    return isValidElement(sized) ? cloneElement(sized as ReactElement<{ 'aria-hidden'?: string }>, { 'aria-hidden': 'true' }) : sized;
}

export const NavlistItem = forwardRef<HTMLAnchorElement, NavlistItemProps>(function NavlistItem(
    { label, icon, badge, active, activePattern, size, variant, color, collapsible, currentUrl, href = '#', className, ...rest },
    ref,
) {
    const { config } = useNeuraKit();
    const scope = useContext(NavlistContext);
    const look = navlistItemClass({ size: size ?? scope.size, variant: variant ?? scope.variant, color }, config);
    const page = currentUrl ?? scope.currentUrl;
    // Without `active`: the given page at once, else the page's address once mounted.
    const [here, setHere] = useState(() => (page === undefined ? false : navlistActive(href, activePattern, page)));
    useEffect(() => {
        if (page !== undefined) setHere(navlistActive(href, activePattern, page));
        else if (typeof location !== 'undefined' && /^https?:$/.test(location.protocol)) setHere(navlistActive(href, activePattern, location.href));
    }, [href, activePattern, page]);
    const current = active === undefined || active === null ? here : active;
    const tipped = collapsible ?? scope.collapsible ?? true;

    return (
        <li>
            <a
                href={href}
                data-slot="navlist-item"
                aria-label={navlistItemLabel(label, badge)}
                data-active-link={current ? '' : undefined}
                aria-current={current ? 'page' : undefined}
                {...rest}
                ref={ref}
                className={cx(look.className, className)}
            >
                {filled(icon) ? tipped ? <TipBox label={label ?? ''}>{itemIcon(icon, look.icon)}</TipBox> : itemIcon(icon, look.icon) : null}
                <span aria-hidden="true" className={cx(look.text, NAVLIST_TEXT_CLASS)}>
                    {label}
                </span>
                {phpTruthy(badge) ? (
                    <span aria-hidden="true">
                        <Badge size="sm" tabIndex={-1} className={NAVLIST_BADGE_CLASS}>
                            {badge}
                        </Badge>
                    </span>
                ) : null}
            </a>
        </li>
    );
});

export interface NavlistGroupProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
    /** A label button folds and unfolds the items. */
    collapsable?: boolean;
    /** default, compact, separated or card. */
    variant?: string;
    /** The label's size, and the items' when given. */
    size?: string;
    label?: ReactNode;
    /** An element from any icon set, before the label. */
    icon?: ReactNode;
}

const SHOWN: CSSProperties | undefined = undefined;

export const NavlistGroup = forwardRef<HTMLDivElement, NavlistGroupProps>(function NavlistGroup(
    { collapsable = false, variant = 'default', size, label, icon, className, children, ...rest },
    ref,
) {
    const outer = useContext(NavlistContext);
    const id = `navlist-group-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
    const own = size ?? 'md';
    const labelled = filled(label);
    const [expanded, setExpanded] = useState(true);
    const list = useRef<HTMLUListElement | null>(null);
    const collapse = useRef<Collapse | null>(null);
    const classes = navlistGroupLabel(variant, own);

    useIsomorphicLayoutEffect(() => {
        const el = list.current;
        if (!collapsable || !el) return;
        collapse.current = createCollapse(el, expanded);
        return () => {
            collapse.current?.destroy();
            collapse.current = null;
            // No longer foldable (or gone): the items show again.
            unfoldNavlistList(el);
            setExpanded(true);
        };
    }, [collapsable]);
    useIsomorphicLayoutEffect(() => {
        collapse.current?.set(expanded);
    }, [expanded]);

    const heading = labelled ? (
        <div className={NAVLIST_GROUP_LABEL_BOX_CLASS} data-slot="navlist-group-label">
            {collapsable ? (
                <button type="button" id={id} aria-expanded={expanded} className={classes.button} onClick={() => setExpanded((open) => !open)}>
                    <span className={classes.inner}>
                        {filled(icon) ? withIcon(icon, classes.icon, 'icon') : null}
                        {label}
                    </span>
                    <OutlineIcon name="chevron-right" data-slot="icon" aria-hidden={undefined} className={cx(classes.chevron, expanded ? 'rotate-90' : 'rotate-0')} />
                </button>
            ) : (
                <span id={id} className={classes.span}>
                    {filled(icon) ? withIcon(icon, classes.icon, 'icon') : null}
                    {label}
                </span>
            )}
        </div>
    ) : null;
    const items = (
        <ul ref={list} role="list" style={SHOWN} className={navlistGroupListClass(variant, own)}>
            <NavlistContext.Provider value={{ ...outer, size: size ?? outer.size }}>{children}</NavlistContext.Provider>
        </ul>
    );

    return (
        <div {...rest} ref={ref} className={cx(navlistGroupClass(variant), className)} data-slot="navlist-group" data-variant={variant} role="group" aria-labelledby={labelled ? id : undefined}>
            {variant === 'card' ? (
                <div data-slot="navlist-group-card" className={NAVLIST_GROUP_CARD_CLASS}>
                    {heading}
                    {items}
                </div>
            ) : variant === 'separated' ? (
                <>
                    <div className={navlistSeparatedLabelClass(labelled)}>{heading}</div>
                    {items}
                </>
            ) : (
                <>
                    {heading}
                    {items}
                </>
            )}
        </div>
    );
});

export interface NavlistLabelProps extends HTMLAttributes<HTMLLIElement> {
    size?: string;
}

/** <neura::navlist.label>: a heading among the items. */
export const NavlistLabel = forwardRef<HTMLLIElement, NavlistLabelProps>(function NavlistLabel({ size = 'md', className, ...rest }, ref) {
    return <li {...rest} ref={ref} className={cx(navlistLabelClass(size), className)} />;
});

/** <neura::navlist.separator>: a line between items. */
export const NavlistSeparator = forwardRef<HTMLLIElement, HTMLAttributes<HTMLLIElement>>(function NavlistSeparator({ className, ...rest }, ref) {
    return (
        <li role="separator" {...rest} ref={ref} className={cx(NAVLIST_SEPARATOR_CLASS, className)}>
            <hr className="border-separator" />
        </li>
    );
});
