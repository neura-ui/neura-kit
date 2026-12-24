import {
    Children,
    forwardRef,
    type AnchorHTMLAttributes,
    type ButtonHTMLAttributes,
    type ReactNode,
} from 'react';
import { buttonClasses } from '@neura-kit/tokens';
import { useNeuraKit } from './provider';
import { withIcon } from './icon';
import { buttonOrbSettings } from '../../shared/src/orb';
import { Orb } from './orb';
import { Spinner } from './spinner';
import { cx } from './utils';

/**
 * <neura::button> in React. The classes come from buttonClasses() in @neura-kit/tokens,
 * the twin of packages/laravel/src/Support/Styles/ButtonStyles.php, so both render the same button for the
 * same props (packages/react/test/button.test.mjs checks the Blade fixture).
 *
 * `icon` and `iconAfter` take an element from any icon set: the button gives it the
 * size classes Blade gives <neura::icon>.
 */
export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLElement>, 'color'> {
    /** "danger-outline", a colour ("red"), a style ("ghost") or nothing for the default. */
    variant?: string;
    color?: string;
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | string;
    rounded?: string;
    shadow?: string;
    icon?: ReactNode;
    iconAfter?: ReactNode;
    /** Extra classes for the icons. */
    iconClasses?: string;
    /** Shows the spinner over the label and marks the button busy. */
    loading?: boolean;
    /** What shows while loading: the spinner (the default) or a CSS orb (`orb`). */
    loadingIndicator?: 'spinner' | 'orb' | (string & {});
    /** The loading orb: its variant (S3), size (the button's icon size) and colour (current). */
    orbVariant?: string;
    orbSize?: number;
    orbColor?: string;
    /** The element: a button by default, a link with `href`. */
    as?: 'button' | 'a' | 'div';
    href?: string;
    target?: AnchorHTMLAttributes<HTMLAnchorElement>['target'];
    rel?: string;
}

const isEmpty = (children: ReactNode) =>
    Children.toArray(children).every((child) => typeof child === 'string' && child.trim() === '');

export const Button = forwardRef<HTMLElement, ButtonProps>(function Button(
    {
        variant,
        color,
        size,
        rounded,
        shadow,
        icon,
        iconAfter,
        iconClasses,
        loading = false,
        loadingIndicator,
        orbVariant,
        orbSize,
        orbColor,
        as,
        href,
        type,
        className,
        children,
        disabled,
        ...rest
    },
    ref,
) {
    const { button: defaults, config } = useNeuraKit();
    const loader = buttonOrbSettings({ loadingIndicator, orbVariant, orbColor }, config);
    const squared = isEmpty(children);
    const styles = buttonClasses(
        {
            variant: variant ?? null,
            color: color ?? null,
            size: size ?? null,
            rounded: rounded ?? null,
            shadow: shadow ?? null,
            // The resolver only needs to know whether there is an icon.
            icon: icon ? 'icon' : null,
            iconAfter: iconAfter ? 'icon' : null,
            iconClasses: iconClasses ?? null,
            orbSize: orbSize ?? null,
            squared,
        },
        defaults,
    );

    const element = as === 'div' && !href ? 'div' : as === 'a' || href ? 'a' : 'button';
    const shared = {
        ...rest,
        ref: ref as never,
        className: cx(styles.class, className),
        'aria-busy': loading ? ('true' as const) : ('false' as const),
        'aria-disabled': disabled ? ('true' as const) : ('false' as const),
        'data-slot': 'button',
    };

    const content = (
        <>
            <div className="absolute inset-0 hidden items-center justify-center" data-loading={loading ? 'true' : undefined}>
                {loader.orb ? (
                    <Orb variant={String(loader.variant)} size={styles.orbSize as number} color={String(loader.color)} data-slot="loading-indicator" />
                ) : (
                    <Spinner variant="ring" size="sm" color="current" data-slot="loading-indicator" />
                )}
            </div>
            {withIcon(icon, styles.iconClass, 'left-icon')}
            {squared ? null : <span className="inline-flex items-center">{children}</span>}
            {withIcon(iconAfter, styles.iconClass, 'right-icon')}
        </>
    );

    if (element === 'a') {
        return (
            <a {...shared} href={href} role={href ? rest.role : (rest.role ?? 'button')}>
                {content}
            </a>
        );
    }

    if (element === 'div') {
        return <div {...shared}>{content}</div>;
    }

    return (
        <button {...shared} type={type ?? 'button'} disabled={disabled}>
            {content}
        </button>
    );
});
