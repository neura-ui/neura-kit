import { cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { cx } from './utils';

/**
 * An icon from any set, marked as Blade marks <neura::icon> inside a component: its classes
 * (the size Blade gives it) and its data-slot. An element gets them itself; anything else
 * is wrapped in a <span>. `natural` is for the places where those classes hold no size: the
 * width and height of an icon that says nothing of its own (naturalIconSize).
 */
export function withIcon(icon: ReactNode, className: string, slot: string, natural?: number): ReactNode {
    if (icon === null || icon === undefined || icon === false) return null;
    if (isValidElement(icon)) {
        const element = (natural === undefined ? icon : sizedIcon(icon, natural)) as ReactElement<{ className?: string; 'data-slot'?: string }>;

        return cloneElement(element, {
            className: cx(className, element.props.className),
            'data-slot': slot,
        });
    }

    return (
        <span className={className} data-slot={slot}>
            {icon}
        </span>
    );
}

/** An icon element with this width and height, unless it says its own. */
export function sizedIcon(icon: ReactNode, natural: number): ReactNode {
    if (!isValidElement(icon) || (typeof icon.type === 'string' && icon.type !== 'svg')) return icon;
    const { width, height, size } = icon.props as { width?: unknown; height?: unknown; size?: unknown };

    return (width ?? height ?? size) === undefined ? cloneElement(icon as ReactElement<{ width?: number; height?: number }>, { width: natural, height: natural }) : icon;
}

/** An icon of the app's, marked as <neura::icon> marks one: its data-slot, no class of its own. */
export function slottedIcon(icon: ReactNode): ReactNode {
    if (icon === null || icon === undefined || icon === false) return null;
    if (isValidElement(icon)) return cloneElement(icon as ReactElement<{ 'data-slot'?: string }>, { 'data-slot': 'icon' });

    return <span data-slot="icon">{icon}</span>;
}
