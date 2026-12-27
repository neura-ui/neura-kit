import type { HTMLAttributes, ReactNode } from 'react';
import { SPINNER_PATH, spinnerClasses } from '../../shared/src/classes';
import { cx } from './utils';

/** packages/laravel/resources/views/neura/spinner/index.blade.php in React; the classes are in shared/src/classes.ts. */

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
    const classes = spinnerClasses({ size, color, speed, labelPosition });
    const sizeClass = classes.size;
    const colorClass = classes.color;
    const speedClass = classes.speed;
    // With a label, the caller's attributes go on the wrapper, as in the Blade view.
    const outer = label !== null && label !== undefined && label !== false;
    const mine = outer ? {} : { ...rest, className };
    const join = (classes: string) => cx(classes, !outer && className);

    let body: ReactNode;

    switch (variant) {
        case 'dots': {
            const dot = classes.dot;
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
            const bar = classes.bar;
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
                        d={SPINNER_PATH}
                    />
                </svg>
            );
    }

    if (!outer) return body;

    return (
        <div {...rest} className={cx(classes.container, className)}>
            {body}
            <span className={`${classes.label} ${colorClass}`}>{label}</span>
        </div>
    );
}
