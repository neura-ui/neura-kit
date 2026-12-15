import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from './utils';

/**
 * resources/views/neura/spinner/index.blade.php in React. Every class is written out in
 * full, so Tailwind finds it in this package's dist.
 */

export type SpinnerSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl';
export type SpinnerVariant = 'default' | 'ring' | 'dual-ring' | 'dots' | 'pulse' | 'bars' | 'square';

export interface SpinnerProps extends Omit<HTMLAttributes<HTMLElement>, 'color'> {
    size?: SpinnerSize | string;
    variant?: SpinnerVariant | string;
    /** primary, secondary, success, danger, warning, info, white, black or current. */
    color?: string;
    label?: ReactNode;
    labelPosition?: 'top' | 'bottom' | 'left' | 'right';
    speed?: 'slow' | 'normal' | 'fast';
}

const sizes: Record<string, string> = { xs: 'size-3', sm: 'size-4', md: 'size-6', lg: 'size-8', xl: 'size-10', '2xl': 'size-12', '3xl': 'size-16' };
const labelSizes: Record<string, string> = { xs: 'text-xs', sm: 'text-sm', md: 'text-sm', lg: 'text-base', xl: 'text-lg', '2xl': 'text-xl', '3xl': 'text-2xl' };
const colors: Record<string, string> = {
    primary: 'text-primary-500',
    secondary: 'text-neutral-500',
    success: 'text-green-500',
    danger: 'text-red-500',
    warning: 'text-yellow-500',
    info: 'text-blue-500',
    white: 'text-white',
    black: 'text-black dark:text-white',
    current: 'text-current',
};
const speeds: Record<string, string> = { slow: 'animate-[spin_1.5s_linear_infinite]', normal: 'animate-spin', fast: 'animate-[spin_0.5s_linear_infinite]' };
const containers: Record<string, string> = {
    top: 'inline-flex flex-col items-center gap-2',
    bottom: 'inline-flex flex-col-reverse items-center gap-2',
    left: 'inline-flex flex-row-reverse items-center gap-2',
    right: 'inline-flex flex-row items-center gap-2',
};
const dotSizes: Record<string, string> = { xs: 'size-1', sm: 'size-1.5', md: 'size-2', lg: 'size-2.5', xl: 'size-3', '2xl': 'size-3.5', '3xl': 'size-4' };
const barWidths: Record<string, string> = { xs: 'w-0.5', sm: 'w-1', md: 'w-1.5', lg: 'w-2', xl: 'w-2.5', '2xl': 'w-3', '3xl': 'w-4' };
const barHeights: Record<string, string> = { xs: 'h-3', sm: 'h-4', md: 'h-6', lg: 'h-8', xl: 'h-10', '2xl': 'h-12', '3xl': 'h-16' };

const own = (table: Record<string, string>, key: string, otherwise: string) =>
    Object.prototype.hasOwnProperty.call(table, key) ? table[key] : otherwise;

export function Spinner({
    size = 'md',
    variant = 'ring',
    color = 'primary',
    label = null,
    labelPosition = 'right',
    speed = 'normal',
    className,
    ...rest
}: SpinnerProps) {
    const sizeClass = own(sizes, size, 'size-6');
    const colorClass = own(colors, color, 'text-primary-500');
    const speedClass = own(speeds, speed, 'animate-spin');
    // With a label, the caller's attributes go on the wrapper, as in the Blade view.
    const outer = label !== null && label !== undefined && label !== false;
    const mine = outer ? {} : { ...rest, className };
    const join = (classes: string) => cx(classes, !outer && className);

    let body: ReactNode;

    switch (variant) {
        case 'dots': {
            const dot = own(dotSizes, size, 'size-2');
            body = (
                <div {...mine} className={join(`inline-flex items-center gap-1 ${colorClass} align-middle`)}>
                    <span className={`${dot} rounded-full bg-current animate-[bounce_1s_ease-in-out_infinite]`} />
                    <span className={`${dot} rounded-full bg-current animate-[bounce_1s_ease-in-out_0.2s_infinite]`} />
                    <span className={`${dot} rounded-full bg-current animate-[bounce_1s_ease-in-out_0.4s_infinite]`} />
                </div>
            );
            break;
        }
        case 'pulse':
            body = (
                <div {...mine} className={join(`inline-flex ${sizeClass} ${colorClass} relative shrink-0 align-middle`)}>
                    <span className="absolute inset-0 rounded-full bg-current opacity-75 animate-ping" />
                    <span className={`relative block rounded-full bg-current ${sizeClass}`} />
                </div>
            );
            break;
        case 'bars': {
            const bar = `${own(barWidths, size, 'w-1.5')} ${own(barHeights, size, 'h-6')} bg-current rounded-sm animate-[scaleY_1s_ease-in-out_infinite] origin-bottom`;
            body = (
                <div {...mine} className={join(`inline-flex items-end gap-0.5 ${colorClass} align-middle`)}>
                    {['0s', '0.1s', '0.2s', '0.3s'].map((delay) => (
                        <span key={delay} className={bar} style={{ animationDelay: delay }} />
                    ))}
                </div>
            );
            break;
        }
        case 'ring':
            body = <div {...mine} className={join(`inline-block ${sizeClass} ${colorClass} ${speedClass} shrink-0 align-middle rounded-full border-2 border-current border-t-transparent`)} />;
            break;
        case 'dual-ring':
            body = (
                <div {...mine} className={join(`inline-block ${sizeClass} relative shrink-0 align-middle`)}>
                    <div className={`absolute inset-0 rounded-full border-2 border-current border-t-transparent ${colorClass} ${speedClass}`} />
                    <div className={`absolute inset-1 rounded-full border-2 border-current border-b-transparent ${colorClass} animate-[spin_0.8s_linear_infinite_reverse]`} />
                </div>
            );
            break;
        case 'square':
            body = <div {...mine} className={join(`inline-block ${sizeClass} ${colorClass} shrink-0 align-middle bg-current animate-[spin_1.2s_ease-in-out_infinite] rounded-sm`)} />;
            break;
        default:
            body = (
                <svg
                    {...(mine as object)}
                    className={join(`inline-block ${sizeClass} ${colorClass} ${speedClass} shrink-0 align-middle`)}
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                >
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                </svg>
            );
    }

    if (!outer) return body;

    return (
        <div {...rest} className={cx(own(containers, labelPosition, 'inline-flex flex-row items-center gap-2'), className)}>
            {body}
            <span className={`${own(labelSizes, size, 'text-sm')} ${colorClass}`}>{label}</span>
        </div>
    );
}
