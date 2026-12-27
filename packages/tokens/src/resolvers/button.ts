import * as button from '../generated/button';
import { rounded as roundedPack, shadow as shadowPack } from '../generated/shared';
import { componentDefault, globalStyle, type NeuraKitStyleConfig } from './config';
import { lookup, truthy, type Value } from './php';

/**
 * The classes of a Neura Kit button, step for step as packages/laravel/src/Support/Styles/ButtonStyles.php
 * resolves them for `<neura::button>`. tests/fixtures/button-styles.json holds both to the
 * same output; change one, change the other and rewrite the fixture.
 */

export interface ButtonProps {
    /** "danger-outline", a colour ("red"), a style ("ghost") or nothing for the default. */
    variant?: string | null;
    color?: string | null;
    size?: string | null;
    rounded?: string | null;
    shadow?: string | null;
    icon?: string | null;
    iconAfter?: string | null;
    iconVariant?: string | null;
    iconClasses?: string | null;
    orbSize?: number | null;
    /** True when the button has no label: it is drawn square around its icon. */
    squared?: boolean;
}

export interface ButtonDefaults {
    size: Value;
    rounded: Value;
    shadow: Value;
    variant: Value;
    color: Value;
    global: { rounded: string; shadow: string; color: string };
}

export interface ButtonClasses {
    /** For the button element, in the order Blade renders them. */
    class: string;
    /** For the icons inside it. */
    iconClass: string;
    iconVariant: Value;
    orbSize: Value;
    color: Value;
    style: string;
}

type ColorEntry = { base?: string; hover?: string };
type SizeEntry = (typeof button.size)[keyof typeof button.size];

const colors = button.colorAll as unknown as Record<string, Record<string, ColorEntry>>;
const sizes = button.size as unknown as Record<string, SizeEntry>;
const styles = button.styles;

/** ButtonStyles::defaults(): the props' fallbacks, from the kit defaults and `config`. */
export function buttonDefaults(config: NeuraKitStyleConfig = {}): ButtonDefaults {
    return {
        size: componentDefault('button', 'size', config) ?? 'sm',
        rounded: componentDefault('button', 'rounded', config),
        shadow: componentDefault('button', 'shadow', config),
        variant: componentDefault('button', 'variant', config) ?? 'primary',
        color: componentDefault('button', 'color', config) ?? 'primary',
        global: {
            rounded: globalStyle('rounded', config),
            shadow: globalStyle('shadow', config),
            color: globalStyle('color', config),
        },
    };
}

/** Whether a variant is a style (`outline`), which takes a colour, and not a colour itself (`danger`). */
export const isButtonStyle = (variant: Value): boolean => (styles.styles as readonly Value[]).includes(variant);

/** ButtonStyles::colorAndStyle(). */
export function buttonColorAndStyle(variant: Value, color: Value, defaultColor: Value): [Value, string] {
    const text = variant === null || variant === undefined ? '' : String(variant);

    if (text.includes('-')) {
        const at = text.indexOf('-');

        return [color ?? text.slice(0, at), text.slice(at + 1)];
    }

    if (([...styles.semanticColors, ...styles.tailwindColors] as readonly Value[]).includes(variant)) {
        const resolved = color ?? variant;

        return [resolved, lookup(styles.defaultStyle as Record<string, string>, resolved) ?? 'solid'];
    }

    if ((styles.styles as readonly Value[]).includes(variant)) {
        return [color ?? defaultColor, text];
    }

    const resolved = color ?? 'primary';

    return [resolved, lookup(styles.defaultStyle as Record<string, string>, resolved) ?? 'solid'];
}

/** ButtonStyles::stripShadow(). */
function stripShadow(classes: string | null | undefined): string {
    return (classes ?? '').replace(/\s*shadow-[^\s]+/g, '').trim();
}

/** Packs\Button\IconSize: how large a button of this size draws its icon, and in which drawing. */
export function buttonIcon(size: Value): { iconClass: string; iconVariant: string } {
    return {
        iconClass: lookup(button.iconSize as Record<string, string>, size) ?? 'size-5',
        iconVariant: lookup(button.iconSizeVariant as Record<string, string>, size) ?? 'mini',
    };
}

/** ButtonStyles::resolve(). */
export function buttonClasses(props: ButtonProps = {}, defaults: ButtonDefaults = buttonDefaults()): ButtonClasses {
    const size = props.size ?? defaults.size;
    const rounded = props.rounded ?? defaults.rounded;
    const shadow = props.shadow ?? defaults.shadow;
    const variant = props.variant ?? defaults.variant;
    const squared = !!props.squared;

    const [color, style] = buttonColorAndStyle(variant, props.color ?? null, defaults.color);

    const sizeConfig = lookup(sizes, truthy(size) ? size : 'sm') ?? sizes.sm;
    const padding = truthy(props.icon)
        ? sizeConfig.paddingWithIcon
        : truthy(props.iconAfter) ? sizeConfig.paddingWithIconAfter : sizeConfig.padding;
    const sizeClasses = squared ? `${sizeConfig.paddingSquared} ${sizeConfig.base}` : `${padding} ${sizeConfig.base}`;

    const colorName = truthy(color) ? color : defaults.global.color;
    const colorConfig: ColorEntry = lookup(lookup(colors, colorName) ?? {}, style)
        ?? lookup(colors.primary, style)
        ?? styles.fallbackColor;

    const shadowClass = (styles.flatStyles as readonly string[]).includes(style)
        ? 'shadow-none'
        : (lookup(shadowPack as Record<string, string>, truthy(shadow) ? shadow : defaults.global.shadow) ?? 'shadow-sm');

    const roundedClass = lookup(roundedPack as Record<string, string>, truthy(rounded) ? rounded : defaults.global.rounded)
        ?? 'rounded-lg';

    const classes = [
        ...styles.base,
        roundedClass,
        shadowClass,
        ...styles.slots,
        sizeClasses,
        stripShadow(colorConfig.base),
        colorConfig.hover ?? '',
    ];

    return {
        class: classes.join(' '),
        iconClass: [props.iconClasses, sizeConfig.icon ?? 'size-5'].filter(truthy).join(' '),
        iconVariant: props.iconVariant ?? lookup(button.iconSizeVariant as Record<string, string>, size) ?? 'mini',
        orbSize: props.orbSize ?? lookup(button.iconSizeOrb as Record<string, number>, size) ?? 16,
        color,
        style,
    };
}
