import { forwardRef, useEffect, useState, type HTMLAttributes, type ReactNode } from 'react';
import { NAVBAR_CLASS, isCurrentPage, navbarItemClass } from '../../shared/src/classes';
import { Badge, type BadgeProps } from './badge';
import { withIcon } from './icon';
import { useNeuraKit } from './provider';
import { cx, filled } from './utils';

/** <neura::navbar> and <neura::navbar.item> in React, with the views' classes. */

export const Navbar = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(function Navbar({ className, ...rest }, ref) {
    return <div {...rest} ref={ref} className={cx(NAVBAR_CLASS, className)} data-slot="navbar" />;
});

export interface NavbarItemProps extends HTMLAttributes<HTMLElement> {
    /** The text; the children when not given. */
    label?: ReactNode;
    href?: string;
    /**
     * Marks the current page. Blade compares `href` with the request's address; here it
     * defaults to the same comparison with the page's (`location`), once mounted, so the
     * server's HTML and the first render agree. A client-side router should pass it: nothing
     * here follows its navigation.
     */
    active?: boolean;
    variant?: string;
    /** An element from any icon set. */
    icon?: ReactNode;
    iconClass?: string;
    /** A count after the text, drawn by the badge (size sm). */
    badge?: ReactNode;
    /** The badge's props (Blade's `badge:*` attributes). */
    badgeProps?: BadgeProps;
}

export const NavbarItem = forwardRef<HTMLElement, NavbarItemProps>(function NavbarItem(
    { label, href, active, variant, icon, iconClass, badge, badgeProps, className, children, ...rest },
    ref,
) {
    const { config } = useNeuraKit();
    const [here, setHere] = useState(false);
    useEffect(() => setHere(isCurrentPage(href)), [href]);
    const current = active ?? here;
    const shared = {
        ...rest,
        ref: ref as never,
        className: cx(navbarItemClass(variant, config), className),
        'data-slot': 'navlist-item',
        'data-active-link': current ? 'true' : undefined,
    };
    const content = (
        <>
            {filled(icon) ? withIcon(icon, cx('[:where(&)]:size-5', iconClass), 'icon') : null}
            <span className="text-base">{label ?? children}</span>
            {filled(badge) ? (
                <Badge as="span" size="sm" {...badgeProps} className={cx('ml-auto', badgeProps?.className)}>
                    {badge}
                </Badge>
            ) : null}
        </>
    );

    // <neura::button.abstract>: a link with an address, a button without.
    return href ? (
        <a {...shared} href={href}>
            {content}
        </a>
    ) : (
        <button {...shared} type="button">
            {content}
        </button>
    );
});
