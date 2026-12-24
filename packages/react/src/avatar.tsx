import { cloneElement, forwardRef, isValidElement, useEffect, useRef, useState, type HTMLAttributes, type ReactElement, type ReactNode } from 'react';
import { AVATAR_GROUP_CLASS, ICON_STACK_BADGE_CLASS, avatarInitials, avatarStyles, brokenAlready, iconStackStyles } from '../../shared/src/classes';
import { ICON_STACK_LAYERS, ICON_STACK_PANEL_PATHS } from '../../shared/src/icons';
import { withIcon } from './icon';
import { OutlineIcon } from './icons';
import { useNeuraKit } from './provider';
import { cx, filled } from './utils';

/**
 * <neura::avatar>, <neura::avatar.group> and <neura::icon-stack> in React, with the views'
 * classes (packages/shared/src/classes.ts) and their config defaults from the provider.
 */

export interface AvatarProps extends Omit<HTMLAttributes<HTMLElement>, 'color'> {
    /** Gives the initials, the image's alt text and the `auto` colour. */
    name?: string;
    initials?: string;
    /** One initial from the name, not two (Blade's `initials:single`). */
    initialsSingle?: boolean;
    src?: string;
    alt?: string;
    /** An element from any icon set; a user icon when there is nothing else to show. */
    icon?: ReactNode;
    /** A colour of the avatar pack, or `auto`: one picked from the name, as Blade picks it. */
    color?: string;
    /** What `auto` picks the colour from, when not the name (Blade's `color:seed`). */
    colorSeed?: string;
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
    rounded?: string;
    shadow?: string;
    circle?: boolean;
    href?: string;
    as?: 'div' | 'a' | 'button' | 'form';
    iconClass?: string;
    /** Classes of the initials (Blade's `slot:class`). */
    slotClass?: string;
    /** A dot (`true`) or a count in the corner. */
    badge?: ReactNode;
    badgeColor?: string;
    badgeVariant?: 'solid' | 'outline' | 'soft';
    badgePosition?: 'top left' | 'top right' | 'bottom left' | 'bottom right';
    badgeClass?: string;
}

/** What `color="auto"` hashes when no colorSeed is given: the view's `$name ?? $icon ?? $initials ?? $slot`. */
function autoSeed(name: string | undefined, icon: string | undefined, initials: string | undefined, children: ReactNode): string {
    if (name !== undefined) return name;
    if (icon !== undefined) return icon;
    if (initials !== undefined) return initials;

    return typeof children === 'string' || typeof children === 'number' ? String(children) : '';
}

export const Avatar = forwardRef<HTMLElement, AvatarProps>(function Avatar(
    {
        name,
        initials: given,
        initialsSingle = false,
        src,
        alt,
        icon,
        color,
        colorSeed,
        size,
        rounded,
        shadow,
        circle = false,
        href,
        as = 'div',
        iconClass,
        slotClass,
        badge,
        badgeColor,
        badgeVariant,
        badgePosition,
        badgeClass,
        className,
        children,
        ...rest
    },
    ref,
) {
    const { config } = useNeuraKit();
    // The image hides itself when it fails to load, as Blade's onerror="this.remove()" does.
    const [failed, setFailed] = useState<string>();
    const image = useRef<HTMLImageElement>(null);
    useEffect(() => brokenAlready(image.current, () => setFailed(src)), [src]);
    const initials = given || (name ? avatarInitials(name, initialsSingle) : given);
    const hasImage = filled(src);
    const fallbackIcon = !hasImage && !filled(icon) && !filled(initials) && !filled(children);
    const iconName = fallbackIcon ? 'user' : typeof icon === 'string' ? icon : undefined;
    const styles = avatarStyles(
        { size, color, colorSeed, rounded, shadow, circle, href, className, iconClass, slotClass, badgeColor, badgeVariant, badgePosition, badgeClass },
        autoSeed(name, iconName, given, children),
        config,
    );
    const hidden = hasImage ? 'true' : undefined;

    let fallback: ReactNode = null;
    if (fallbackIcon) fallback = <OutlineIcon name="user" className={styles.icon} data-slot="icon" />;
    else if (filled(icon)) {
        fallback = withIcon(icon, styles.icon, 'icon');
        // Behind an image, the icon is hidden from screen readers, as the rest of the fallback.
        if (hasImage && isValidElement(fallback)) fallback = cloneElement(fallback as ReactElement<{ 'aria-hidden'?: string }>, { 'aria-hidden': 'true' });
    }
    else if (filled(children))
        fallback = (
            <div className={styles.icon} aria-hidden={hidden}>
                {children}
            </div>
        );
    else if (filled(initials))
        fallback = (
            <span className={styles.initials} aria-hidden={hidden}>
                {initials}
            </span>
        );

    const content = (
        <>
            {fallback}
            {hasImage && failed !== src ? (
                <img ref={image} src={src} alt={alt ?? name ?? ''} className="absolute inset-0 size-full object-cover" loading="lazy" decoding="async" onError={() => setFailed(src)} />
            ) : null}
        </>
    );
    const shared = { ...rest, ref: ref as never, className: styles.container };

    // The element <neura::button.abstract> picks.
    let element: ReactNode;
    if (as === 'form') element = <form {...shared}>{content}</form>;
    else if (as === 'div' && !href) element = <div {...shared}>{content}</div>;
    else if (as === 'a' || href)
        element = (
            <a {...shared} href={href}>
                {content}
            </a>
        );
    else
        element = (
            <button {...shared} type="button">
                {content}
            </button>
        );

    return (
        <div className={styles.root} data-slot="avatar" data-size={styles.size ?? ''}>
            {element}
            {badge === true || filled(badge) ? (
                <div className={styles.badge} aria-hidden="true">
                    {badge === true ? null : badge}
                </div>
            ) : null}
        </div>
    );
});

export const AvatarGroup = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(function AvatarGroup({ className, ...rest }, ref) {
    return <div {...rest} ref={ref} className={cx(AVATAR_GROUP_CLASS, className)} />;
});

export interface IconStackProps extends Omit<HTMLAttributes<HTMLDivElement>, 'color'> {
    /** An element from any icon set, on the front panel; or the children. */
    icon?: ReactNode;
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
    color?: string;
    iconClass?: string;
    /** Pinned to the front panel, a badge for instance. */
    badge?: ReactNode;
}

export const IconStack = forwardRef<HTMLDivElement, IconStackProps>(function IconStack({ icon, size, color, iconClass, badge, className, children, ...rest }, ref) {
    const { config } = useNeuraKit();
    const styles = iconStackStyles({ size, color, className, iconClass }, config);
    const hasContent = filled(icon) || filled(children);

    return (
        <div {...rest} ref={ref} className={styles.container} data-slot="icon-stack" data-size={styles.size ?? ''}>
            <svg aria-hidden="true" viewBox="0 0 72 81" fill="none" className="h-full w-full overflow-visible">
                <ellipse cx="36" cy="76" rx="30" ry="7" fill="currentColor" fillOpacity="0.055" className="blur-[4px]" />
                {ICON_STACK_LAYERS.map((layer) => (
                    <g key={layer.transform} opacity={layer.opacity} transform={layer.transform}>
                        {ICON_STACK_PANEL_PATHS.map((d) => (
                            <path
                                key={d}
                                data-slot="icon-stack-layer"
                                className="fill-surface"
                                d={d}
                                stroke="currentColor"
                                strokeOpacity={layer.stroke}
                                strokeWidth="0.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            />
                        ))}
                    </g>
                ))}
            </svg>
            {hasContent ? (
                <div data-slot="icon-stack-content" className={styles.content}>
                    {filled(icon) ? withIcon(icon, styles.icon, 'icon') : <div className={styles.icon}>{children}</div>}
                </div>
            ) : null}
            {filled(badge) ? (
                <div data-slot="icon-stack-badge" className={ICON_STACK_BADGE_CLASS}>
                    {badge}
                </div>
            ) : null}
        </div>
    );
});
