import { createContext, forwardRef, useContext, useId, type AnchorHTMLAttributes, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react';
import {
    CALLOUT_HEADING_ICON,
    CALLOUT_HEADING_ICON_DEFAULT,
    CALLOUT_LINK,
    CALLOUT_LINK_DEFAULT,
    ERROR_CLASS,
    alertStyles,
    calloutStyles,
    emptyStateStyles,
    errorMessages,
    progressStyles,
    skeletonStyles,
} from '../../shared/src/classes';
import { own, phpNumber } from '../../shared/src/utils';
import { withIcon } from './icon';
import { OutlineIcon } from './icons';
import { useNeuraKit } from './provider';
import { cx, filled } from './utils';

/**
 * <neura::alerts>, <neura::callout> (and its heading, text and link), <neura::error>,
 * <neura::empty-state>, <neura::skeleton> and <neura::progress> in React, with the views'
 * classes (packages/shared/src/classes.ts) and their config defaults from the provider.
 *
 * Icons: Blade takes a Heroicon name; here `icon` takes an element from any set, which gets
 * the classes and data-slot Blade gives the icon. The alert and the error draw their own.
 */

const present = (value: ReactNode) => value !== undefined && value !== null;

export interface AlertProps extends Omit<HTMLAttributes<HTMLDivElement>, 'color' | 'content'> {
    /** info, success, warning, danger or error. */
    type?: string;
    /** The same as `type`, and wins over it. */
    color?: string;
    rounded?: string;
    shadow?: string;
    /** In place of the type's icon (Blade's `icon-name`). False: none. */
    icon?: ReactNode;
    iconClass?: string;
    /** The first line; the children when not given. */
    heading?: ReactNode;
    content?: ReactNode;
    actions?: ReactNode;
}

export const Alert = forwardRef<HTMLDivElement, AlertProps>(function Alert(
    { type, color, rounded, shadow, icon, iconClass, heading, content, actions, className, children, ...rest },
    ref,
) {
    const { config } = useNeuraKit();
    const styles = alertStyles({ type, color, rounded, shadow }, config);
    const iconClasses = cx(styles.iconColor, iconClass);

    return (
        <div {...rest} ref={ref} className={cx(styles.class, className)}>
            <div className="flex items-center gap-x-1" data-slot="alert-heading">
                {icon === false ? null : (
                    <div className="shrink-0 size-7 grid place-items-center">
                        {present(icon) ? withIcon(icon, iconClasses, 'icon') : <OutlineIcon name={styles.iconName} className={iconClasses} data-slot="icon" />}
                    </div>
                )}
                <div className="flex-1 text-start">{present(heading) ? heading : children}</div>
            </div>
            {filled(content) ? (
                <div className="text-start" data-slot="alert-content">
                    {content}
                </div>
            ) : null}
            {filled(actions) ? <div data-slot="alert-actions">{actions}</div> : null}
        </div>
    );
});

/** The variant a callout was given, for its heading and links (Blade's @aware). */
const CalloutVariant = createContext<string | undefined>(undefined);

export interface CalloutProps extends HTMLAttributes<HTMLDivElement> {
    /** primary, secondary, success, warning, danger or info. */
    variant?: string;
    icon?: ReactNode;
    /** On one line, the actions at the end. */
    inline?: boolean;
    actions?: ReactNode;
    /** At the far end, a close button for instance. */
    controls?: ReactNode;
}

export const Callout = forwardRef<HTMLDivElement, CalloutProps>(function Callout({ variant, icon, inline = false, actions, controls, className, children, ...rest }, ref) {
    const { config } = useNeuraKit();
    const styles = calloutStyles(variant, inline, config);
    const hasIcon = filled(icon);
    const drawn = hasIcon ? withIcon(icon, styles.iconClass, 'icon') : null;
    const controlsBox = present(controls) ? <div className="shrink-0">{controls}</div> : null;

    return (
        <CalloutVariant.Provider value={variant}>
            <div {...rest} ref={ref} className={cx(styles.class, className)}>
                {hasIcon && !inline ? (
                    <div className="flex gap-3">
                        <div className="shrink-0">{drawn}</div>
                        <div className="flex-1 space-y-2">
                            {children}
                            {present(actions) ? <div className="flex gap-2 flex-wrap mt-3">{actions}</div> : null}
                        </div>
                        {controlsBox}
                    </div>
                ) : (
                    <>
                        <div className="flex gap-3 items-start flex-1">
                            {hasIcon ? <div className="shrink-0">{drawn}</div> : null}
                            <div className={cx('flex-1', inline ? 'flex items-center gap-3 flex-wrap' : 'space-y-2')}>{children}</div>
                            {present(actions) && inline ? <div className="flex gap-2 shrink-0 flex-wrap">{actions}</div> : null}
                            {controlsBox}
                        </div>
                        {present(actions) && !inline ? <div className="flex gap-2 flex-wrap mt-3">{actions}</div> : null}
                    </>
                )}
            </div>
        </CalloutVariant.Provider>
    );
});

export interface CalloutHeadingProps extends HTMLAttributes<HTMLDivElement> {
    icon?: ReactNode;
}

export const CalloutHeading = forwardRef<HTMLDivElement, CalloutHeadingProps>(function CalloutHeading({ icon, className, children, ...rest }, ref) {
    const variant = useContext(CalloutVariant);

    return (
        <div {...rest} ref={ref} className={cx('flex items-center gap-2', className)}>
            {filled(icon) ? withIcon(icon, cx('size-5 shrink-0', own(CALLOUT_HEADING_ICON, variant, CALLOUT_HEADING_ICON_DEFAULT)), 'icon') : null}
            <h3 className="text-sm font-heading font-semibold text-neutral-900 dark:text-neutral-100">{children}</h3>
        </div>
    );
});

export const CalloutText = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(function CalloutText({ className, ...rest }, ref) {
    return <div {...rest} ref={ref} className={cx('text-sm text-fg-secondary', className)} />;
});

export const CalloutLink = forwardRef<HTMLAnchorElement, AnchorHTMLAttributes<HTMLAnchorElement>>(function CalloutLink({ href = '#', className, ...rest }, ref) {
    const variant = useContext(CalloutVariant);

    return <a {...rest} ref={ref} href={href} className={cx('hover:underline font-medium', own(CALLOUT_LINK, variant, CALLOUT_LINK_DEFAULT), className)} />;
});

export interface ErrorMessageProps extends HTMLAttributes<HTMLDivElement> {
    /** One message or several, shown in place of the children. */
    messages?: string | readonly string[];
}

/**
 * <neura::error>. Blade also reads a field's messages from Laravel's error bag (`name`);
 * here the app passes them. Renders nothing when there is none.
 */
export const ErrorMessage = forwardRef<HTMLDivElement, ErrorMessageProps>(function ErrorMessage({ messages, className, children, ...rest }, ref) {
    const list = errorMessages(messages);
    if (list.length === 0 && !filled(children)) return null;

    return (
        <div {...rest} ref={ref} aria-live="polite" role="alert" className={cx(ERROR_CLASS, className)} data-slot="error">
            <OutlineIcon name="exclamation-circle" className="w-4 h-4 mt-0.5" data-slot="icon" />
            <div className="flex-1">
                {list.length === 0 ? (
                    children
                ) : list.length === 1 ? (
                    <span>{list[0]}</span>
                ) : (
                    <ul className="list-disc list-inside space-y-1">
                        {list.map((message) => (
                            <li key={message}>{message}</li>
                        ))}
                    </ul>
                )}
            </div>
        </div>
    );
});

export interface EmptyStateProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
    icon?: ReactNode;
    /** An image's address, in place of the icon. */
    image?: string;
    /** In place of the icon and the image. */
    illustration?: ReactNode;
    title?: ReactNode;
    description?: ReactNode;
    size?: 'sm' | 'md' | 'lg';
    variant?: 'default' | 'bordered' | 'card' | 'ghost';
    /** Without the maximum width. */
    compact?: boolean;
    actions?: ReactNode;
    footer?: ReactNode;
}

export const EmptyState = forwardRef<HTMLDivElement, EmptyStateProps>(function EmptyState(
    { icon, image, illustration, title, description, size, variant, compact = false, actions, footer, className, children, ...rest },
    ref,
) {
    const { config } = useNeuraKit();
    const { sizes, class: root } = emptyStateStyles(size, variant, compact, config);
    let picture: ReactNode = null;
    if (image) {
        picture = (
            <div className="shrink-0">
                <img src={image} alt="" className="max-w-[120px] max-h-[120px] object-contain" />
            </div>
        );
    } else if (filled(icon)) {
        picture = <div className={cx('shrink-0 flex items-center justify-center rounded-full', sizes.iconWrapper, 'bg-surface-inset')}>{withIcon(icon, cx(sizes.icon, 'text-fg-disabled'), 'icon')}</div>;
    } else if (present(illustration)) {
        picture = <div className="shrink-0">{illustration}</div>;
    }

    return (
        <div {...rest} ref={ref} className={cx(root, className)}>
            {picture}
            <div className="space-y-2">
                {filled(title) ? <h3 className={cx('font-heading font-semibold text-fg', sizes.title)}>{title}</h3> : null}
                {filled(description) ? <p className={cx('text-fg-muted max-w-sm mx-auto', sizes.description)}>{description}</p> : null}
                {filled(children) ? <div className="text-fg-muted">{children}</div> : null}
            </div>
            {present(actions) ? <div className="flex flex-wrap items-center justify-center gap-3 mt-2">{actions}</div> : null}
            {present(footer) ? <div className={cx('text-fg-disabled', sizes.description)}>{footer}</div> : null}
        </div>
    );
});

export interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
    /** text, heading, title, paragraph, avatar, circle, button, card, image or badge. */
    variant?: string;
    /** full, 3/4, 1/2, 1/3, 1/4, xs to xl, or a CSS length. */
    width?: string;
    /** xs to 2xl, or a CSS length. */
    height?: string;
    rounded?: string;
    animate?: boolean;
}

export const Skeleton = forwardRef<HTMLDivElement, SkeletonProps>(function Skeleton({ variant, width, height, rounded, animate = true, className, style, ...rest }, ref) {
    const { config } = useNeuraKit();
    const styles = skeletonStyles({ variant, width, height, rounded, animate }, config);

    return <div {...rest} ref={ref} className={cx(styles.class, className)} style={{ ...(styles.style as CSSProperties), ...style }} />;
});

export interface ProgressProps extends Omit<HTMLAttributes<HTMLDivElement>, 'color'> {
    value?: number;
    max?: number;
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
    variant?: 'default' | 'soft' | 'bordered';
    /** primary, secondary, success, danger, warning, info, or gradient (and gradient-success…). */
    color?: string;
    /** Shows the percentage. */
    showValue?: boolean;
    valuePosition?: 'right' | 'top' | 'bottom';
    label?: ReactNode;
    rounded?: 'none' | 'sm' | 'md' | 'lg' | 'full';
    animated?: boolean;
    striped?: boolean;
    indeterminate?: boolean;
}

export const Progress = forwardRef<HTMLDivElement, ProgressProps>(function Progress(
    { value, max, size, variant, color, showValue = false, valuePosition = 'right', label, rounded, animated = false, striped = false, indeterminate = false, className, 'aria-label': ariaLabel, 'aria-labelledby': labelledBy, ...rest },
    ref,
) {
    const { config } = useNeuraKit();
    const styles = progressStyles({ value, max, size, variant, color, rounded, animated, striped, indeterminate }, config);
    const shown = (extra?: string) => <span className={cx(styles.valueClass, extra)}>{styles.shown}</span>;
    const top = showValue && valuePosition === 'top';
    // Its name for screen readers is the bar's, which has the role; the label it shows names it otherwise.
    const id = useId();
    const labelId = filled(label) && !ariaLabel && !labelledBy ? `progress-${id}-label` : undefined;

    return (
        <div {...rest} ref={ref} className={cx('w-full', className)}>
            {filled(label) || top ? (
                <div className="flex justify-between items-center mb-1.5">
                    {filled(label) ? <span id={labelId} className={styles.label}>{label}</span> : null}
                    {top ? shown() : null}
                </div>
            ) : null}
            <div className="flex items-center gap-3">
                <div className={styles.track} role="progressbar" aria-label={ariaLabel || undefined} aria-labelledby={labelledBy || labelId} aria-valuenow={phpNumber(styles.value) as unknown as number} aria-valuemin={0} aria-valuemax={phpNumber(styles.max) as unknown as number}>
                    {indeterminate ? <div className={styles.bar} /> : <div className={styles.bar} style={{ width: styles.width }} />}
                </div>
                {showValue && valuePosition === 'right' ? shown('min-w-[3ch] text-right') : null}
            </div>
            {showValue && valuePosition === 'bottom' ? <div className="flex justify-end mt-1">{shown()}</div> : null}
        </div>
    );
});
