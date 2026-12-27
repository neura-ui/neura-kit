import type { SVGProps } from 'react';
import { ARROWS_MINI_PATHS, CHEVRON_DOWN_MICRO_PATH, CHEVRON_MINI_PATHS, ELLIPSIS_MINI_PATHS, FUNNEL_PATHS, OUTLINE_PATHS, PLUS_MINI_PATH, THEME_ICON_PATHS, THEME_ICON_SIZES, X_MARK_PATH, type OutlineIconName, type ThemeIconName, type ThemeIconVariant, SPARKLES_SOLID_PATHS, PENCIL_SQUARE_MICRO_PATHS, X_MARK_MICRO_PATH } from '../../shared/src/icons';
import { CHECK_MICRO_PATH } from '../../shared/src/choice';

/** The icons the components draw (shared/src/icons.ts); apps pass their own to `icon`. */

type IconProps = SVGProps<SVGSVGElement>;

/** A Heroicons outline icon, by name. */
export function OutlineIcon({ name, ...props }: IconProps & { name: OutlineIconName }) {
    return (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true" {...props}>
            {([] as string[]).concat(OUTLINE_PATHS[name]).map((d) => (
                <path key={d} d={d} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            ))}
        </svg>
    );
}

/** Heroicons mini x-mark: what <neura::button icon="x-mark" size="sm"> draws. */
export function XMarkIcon(props: IconProps) {
    return (
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" {...props}>
            <path d={X_MARK_PATH} />
        </svg>
    );
}

/** Heroicons mini plus: what <neura::button icon="plus" size="sm"> draws. */
export function PlusMiniIcon(props: IconProps) {
    return (
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" {...props}>
            <path d={PLUS_MINI_PATH} />
        </svg>
    );
}

/** Heroicons mini chevrons: what <neura::button icon="chevron-left" size="sm"> draws. */
export function ChevronMiniIcon({ to, ...props }: IconProps & { to: 'left' | 'right' }) {
    return (
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" {...props}>
            <path fillRule="evenodd" clipRule="evenodd" d={CHEVRON_MINI_PATHS[to]} />
        </svg>
    );
}

/** Heroicons mini arrows: what <neura::button icon="arrows-pointing-out" size="sm"> draws. */
export function ArrowsMiniIcon({ to, ...props }: IconProps & { to: 'in' | 'out' }) {
    return (
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" {...props}>
            {ARROWS_MINI_PATHS[to].map((d) => (
                <path key={d} d={d} />
            ))}
        </svg>
    );
}

/** Heroicons micro chevron down: what <neura::icon name="chevron-down" variant="micro"> draws. */
export function ChevronDownMicroIcon(props: IconProps) {
    return (
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" {...props}>
            <path fillRule="evenodd" clipRule="evenodd" d={CHEVRON_DOWN_MICRO_PATH} />
        </svg>
    );
}

/** The theme switcher's moon, sun and screen, in the Heroicons variant it is given. */
export function ThemeIcon({ name, variant, ...props }: IconProps & { name: ThemeIconName; variant: ThemeIconVariant }) {
    const size = THEME_ICON_SIZES[variant];
    const outline = variant === 'outline';
    const look = outline ? { fill: 'none', stroke: 'currentColor' } : { fill: 'currentColor' };

    return (
        <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox={`0 0 ${size} ${size}`} {...look} aria-hidden="true" {...props}>
            {THEME_ICON_PATHS[variant][name].map((path, index) =>
                typeof path !== 'string' ? (
                    <path key={index} d={path.d} fillRule="evenodd" clipRule="evenodd" />
                ) : outline ? (
                    <path key={index} d={path} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                ) : (
                    <path key={index} d={path} />
                ),
            )}
        </svg>
    );
}

/** Heroicons mini ellipsis: what <neura::icon name="ellipsis-horizontal" variant="mini"> draws. */
export function EllipsisMiniIcon(props: IconProps) {
    return (
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" {...props}>
            {ELLIPSIS_MINI_PATHS.map((d) => (
                <path key={d} d={d} />
            ))}
        </svg>
    );
}

/** Heroicons solid sparkles: what <neura::icon name="sparkles" variant="solid"> draws. */
export function SparklesSolidIcon(props: IconProps) {
    return (
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
            {SPARKLES_SOLID_PATHS.map((d) => (
                <path key={d} fillRule="evenodd" clipRule="evenodd" d={d} />
            ))}
        </svg>
    );
}

/** Heroicons micro check, cross and pencil: what the table's views draw with <neura::icon variant="micro">. */
export function MicroIcon({ name, ...props }: { name: 'check' | 'x-mark' | 'pencil-square' } & SVGProps<SVGSVGElement>) {
    return (
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" {...props}>
            {name === 'check' ? <path fillRule="evenodd" clipRule="evenodd" d={CHECK_MICRO_PATH} /> : (name === 'x-mark' ? [X_MARK_MICRO_PATH] : PENCIL_SQUARE_MICRO_PATHS).map((d) => <path key={d} d={d} />)}
        </svg>
    );
}

/** The funnel of a button, in the Heroicons variant its size draws (micro, mini or outline). */
export function FunnelIcon({ variant, ...props }: IconProps & { variant: keyof typeof FUNNEL_PATHS }) {
    const size = { micro: 16, mini: 20, outline: 24 }[variant];
    const outline = variant === 'outline';

    return (
        <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox={`0 0 ${size} ${size}`} {...(outline ? { fill: 'none', stroke: 'currentColor' } : { fill: 'currentColor' })} aria-hidden="true" {...props}>
            {outline ? (
                <path d={FUNNEL_PATHS.outline} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            ) : (
                <path d={FUNNEL_PATHS[variant]} fillRule={variant === 'mini' ? 'evenodd' : undefined} clipRule={variant === 'mini' ? 'evenodd' : undefined} />
            )}
        </svg>
    );
}
