import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { DIVIDER_ORIENTATIONS, SPACER_SIZES, cardClass, containerClass, sectionClass, separatorLineClass } from '../../shared/src/classes';
import { own } from '../../shared/src/utils';
import { useNeuraKit } from './provider';
import { cx, filled } from './utils';

/**
 * The layout components: <neura::divider>, <neura::separator>, <neura::spacer>,
 * <neura::container>, <neura::section> and <neura::card> in React, with the views' classes
 * (packages/shared/src/classes.ts).
 */


export interface DividerProps extends HTMLAttributes<HTMLDivElement> {
    orientation?: 'horizontal' | 'vertical';
    /** Text in the middle of the line. */
    label?: ReactNode;
}

export const Divider = forwardRef<HTMLDivElement, DividerProps>(function Divider({ orientation = 'horizontal', label, className, ...rest }, ref) {
    if (label) {
        return (
            <div {...rest} ref={ref} className={cx('relative flex items-center', className)}>
                <div className="flex-1 border-t border-edge" />
                <span className="px-3 text-xs font-medium text-fg-secondary bg-surface">{label}</span>
                <div className="flex-1 border-t border-edge" />
            </div>
        );
    }

    return <div {...rest} ref={ref} className={cx(own(DIVIDER_ORIENTATIONS, orientation, DIVIDER_ORIENTATIONS.horizontal), className)} data-slot="divider" role="separator" />;
});

export interface SeparatorProps extends HTMLAttributes<HTMLDivElement> {
    vertical?: boolean;
    /** Text between two lines. */
    label?: ReactNode;
}

/**
 * The caller's class goes on the root and, as in Blade, on each line inside
 * (`$attributes->only('class')`): a colour given to the separator colours its lines.
 */
export const Separator = forwardRef<HTMLDivElement, SeparatorProps>(function Separator({ vertical = false, label, className, ...rest }, ref) {
    const orientation = vertical ? 'vertical' : 'horizontal';
    const labelled = filled(label);
    const line = cx(separatorLineClass(vertical, labelled), className);
    const shared = { ...rest, ref, role: 'separator', 'aria-orientation': orientation, 'data-slot': 'separator' } as const;

    if (!labelled) {
        if (vertical) return <div {...shared} data-orientation={orientation} className={line} />;

        return (
            <div {...shared} data-orientation={orientation} className={cx('w-full', className)}>
                <div className={line} />
            </div>
        );
    }

    const text = typeof label === 'string' ? label : undefined;

    if (vertical) {
        return (
            <div {...shared} aria-label={text} className={cx('flex flex-col justify-center items-center self-stretch mx-1', className)}>
                <div className={line} aria-hidden="true" />
                <div className="text-sm leading-none text-neutral-500 dark:text-neutral-300 pb-[0.22rem] whitespace-nowrap">{label}</div>
                <div className={line} aria-hidden="true" />
            </div>
        );
    }

    return (
        <div {...shared} data-orientation={orientation} aria-label={text} className={cx('flex items-center w-full my-4', className)}>
            <div className={line} aria-hidden="true" />
            <span className="shrink-0 mx-6 font-medium text-sm text-neutral-500 dark:text-neutral-300 whitespace-nowrap">{label}</span>
            <div className={line} aria-hidden="true" />
        </div>
    );
});

export interface SpacerProps extends HTMLAttributes<HTMLDivElement> {
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
}

export const Spacer = forwardRef<HTMLDivElement, SpacerProps>(function Spacer({ size, className, ...rest }, ref) {
    return <div {...rest} ref={ref} className={cx(own(SPACER_SIZES, size, 'h-6'), className)} data-slot="spacer" />;
});

export interface ContainerProps extends HTMLAttributes<HTMLDivElement> {
    /** xs to 9xl, or full; the default is max-w-5xl. */
    size?: string;
    centered?: boolean;
    direction?: 'none' | 'horizontal' | 'vertical';
}

export const Container = forwardRef<HTMLDivElement, ContainerProps>(function Container({ size, centered = true, direction, className, ...rest }, ref) {
    return <div {...rest} ref={ref} className={cx(containerClass(size, centered, direction), className)} data-slot="container" />;
});

export interface SectionProps extends HTMLAttributes<HTMLElement> {
    spacing?: 'none' | 'sm' | 'md' | 'lg' | 'xl';
    variant?: 'default' | 'muted' | 'bordered';
}

export const Section = forwardRef<HTMLElement, SectionProps>(function Section({ spacing, variant, className, ...rest }, ref) {
    // Blade writes class="" when neither prop adds one.
    return <section {...rest} ref={ref} className={cx(sectionClass(spacing, variant), className)} data-slot="section" />;
});

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
    /** The maximum width, xs to 7xl or full. */
    size?: string;
    variant?: 'default' | 'outline' | 'soft' | 'elevated' | 'flat' | 'ghost';
    color?: 'primary' | 'secondary' | 'success' | 'danger' | 'warning' | 'info';
    padding?: 'none' | 'xs' | 'sm' | 'normal' | 'md' | 'lg' | 'xl';
    shadow?: string;
    rounded?: string;
}

export const Card = forwardRef<HTMLDivElement, CardProps>(function Card({ size, variant, color, padding, shadow, rounded, className, ...rest }, ref) {
    const { config } = useNeuraKit();

    return <div {...rest} ref={ref} className={cx(cardClass({ size, variant, color, padding, shadow, rounded }, config), className)} />;
});
