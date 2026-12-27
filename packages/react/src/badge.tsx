import { forwardRef, type AnchorHTMLAttributes, type HTMLAttributes, type ReactNode } from 'react';
import { badgeClasses } from '@neura-kit/tokens';
import { naturalIconSize } from '../../shared/src/utils';
import { withIcon } from './icon';
import { useNeuraKit } from './provider';
import { cx } from './utils';

/**
 * <neura::badge> in React. The classes come from badgeClasses() in @neura-kit/tokens, the
 * twin of PackResolver::badgeColor() and badgeSize(); the defaults from the provider's
 * config, as Blade reads config/neura-kit.php.
 *
 * `icon` and `iconAfter` take an element from any icon set. `iconVariant="outline"` gives
 * it the size Blade gives an outline icon (size-4); the default, micro, adds none.
 */
export interface BadgeProps extends Omit<HTMLAttributes<HTMLElement>, 'color'> {
    /** solid, outline or soft. */
    variant?: 'solid' | 'outline' | 'soft' | (string & {});
    /** A design-system colour (primary, danger…) or a Tailwind one (teal…). */
    color?: string;
    size?: 'xs' | 'sm' | 'md' | 'lg' | (string & {});
    rounded?: string;
    /** Fully rounded, with more room on the sides. */
    pill?: boolean;
    icon?: ReactNode;
    iconAfter?: ReactNode;
    iconVariant?: string;
    /** The element: a button by default, a link with `href`; a `span` inside a link or a button of yours. */
    as?: 'button' | 'a' | 'div' | 'span' | 'form';
    href?: string;
    target?: AnchorHTMLAttributes<HTMLAnchorElement>['target'];
    rel?: string;
    type?: 'button' | 'submit' | 'reset';
}

export const Badge = forwardRef<HTMLElement, BadgeProps>(function Badge(
    { variant, color, size, rounded, pill = false, icon, iconAfter, iconVariant, as, href, type, className, children, ...rest },
    ref,
) {
    const { config } = useNeuraKit();
    const styles = badgeClasses({ variant, color, size, rounded, pill, iconVariant }, config);
    const shared = { ...rest, ref: ref as never, className: cx(styles.class, className), 'data-slot': 'badge' };
    const natural = naturalIconSize(iconVariant ?? 'micro');
    const content = (
        <>
            {withIcon(icon, styles.iconClass, 'badge-icon', natural)}
            {children}
            {withIcon(iconAfter, styles.iconClass, 'badge-icon:after', natural)}
        </>
    );

    // The element <neura::button.abstract> picks.
    if (as === 'form') return <form {...shared}>{content}</form>;
    if (as === 'div' && !href) return <div {...shared}>{content}</div>;
    if (as === 'span' && !href) return <span {...shared}>{content}</span>;
    if (as === 'a' || href) return <a {...shared} href={href}>{content}</a>;

    return (
        <button {...shared} type={type ?? 'button'}>
            {content}
        </button>
    );
});
