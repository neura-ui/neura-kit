import * as badge from '../generated/badge';
import { roundedClass } from './shared';
import { componentDefault, globalStyle, type NeuraKitStyleConfig } from './config';
import { lookup, truthy, type Value } from './php';

/**
 * The classes of `<neura::badge>`, step for step as packages/laravel/resources/views/neura/badge/index.blade.php
 * and PackResolver::badgeColor() / badgeSize() resolve them. tests/fixtures/shared-styles.json
 * holds the PHP answers of the two helpers; tests/fixtures/markup.json the rendered badges.
 */

export interface BadgeProps {
    /** solid, outline or soft. */
    variant?: Value;
    color?: Value;
    /** xs, sm, md or lg. */
    size?: Value;
    rounded?: Value;
    /** Fully rounded, with more room on the sides. */
    pill?: boolean;
    /** The icon set's variant: outline icons are drawn at size-4. */
    iconVariant?: Value;
}

export interface BadgeClasses {
    class: string;
    iconClass: string;
}

const colors = badge.colorAll as unknown as Record<string, Record<string, string>>;
const sizes = badge.size as Record<string, string>;
const pillSizes = badge.sizePill as Record<string, string>;

/** PackResolver::badgeColor(). */
export function badgeColorClass(color: Value, variant: Value = 'solid', config: NeuraKitStyleConfig = {}): string {
    const name = truthy(color) ? color : globalStyle('color', config);
    const own = lookup(colors, name);
    const fallback = lookup(colors, 'secondary');

    return (own && lookup(own, variant)) ?? (fallback && lookup(fallback, variant)) ?? 'bg-neutral-200 text-neutral-800';
}

/** PackResolver::badgeSize(). */
export function badgeSizeClass(size: Value, pill = false): string {
    const table = pill ? pillSizes : sizes;

    return lookup(table, truthy(size) ? size : 'sm') ?? (table.sm as string);
}

/**
 * The props' fallbacks are the view's: `neura_config('badge', …)`, then `secondary` and `sm`.
 * A prop left undefined takes the default; null is a value, as in Blade.
 */
export function badgeClasses(props: BadgeProps = {}, config: NeuraKitStyleConfig = {}): BadgeClasses {
    const given = (key: keyof BadgeProps) => (props[key] === undefined ? componentDefault('badge', key, config) : props[key]);
    const color = given('color') ?? 'secondary';
    const variant = given('variant');
    const size = given('size') ?? 'sm';
    const pill = props.pill === true;
    const iconVariant = props.iconVariant === undefined ? 'micro' : props.iconVariant;

    return {
        class: [
            'inline-flex items-center font-semibold whitespace-nowrap gap-x-0.5',
            badgeColorClass(color, variant ?? 'solid', config),
            badgeSizeClass(size, pill),
            pill ? 'rounded-full' : roundedClass(given('rounded'), config),
        ].join(' '),
        iconClass: iconVariant === 'outline' ? 'size-4' : '',
    };
}
