import { size as sliderSizes } from '../generated/slider';
import { rounded as roundedPack, shadow as shadowPack } from '../generated/shared';
import { componentDefault, globalStyle, type NeuraKitStyleConfig } from './config';
import { lookup, truthy, type Value } from './php';

/**
 * The PackResolver and CssColor helpers the views call for corners, shadows, colours and
 * sizes, step for step. tests/fixtures/shared-styles.json holds the PHP answers
 * (tests/Feature/SharedStylesParityTest.php); packages/tokens/test/shared.test.mjs holds
 * these to the same file.
 */

/** PackResolver::rounded(): a radius name ("xl") as its class, the global radius when empty. */
export function roundedClass(value: Value, config: NeuraKitStyleConfig = {}): string {
    const name = truthy(value) ? value : globalStyle('rounded', config);

    return lookup(roundedPack as Record<string, string>, name) ?? 'rounded-lg';
}

/** PackResolver::shadow(). */
export function shadowClass(value: Value, config: NeuraKitStyleConfig = {}): string {
    const name = truthy(value) ? value : globalStyle('shadow', config);

    return lookup(shadowPack as Record<string, string>, name) ?? 'shadow-sm';
}

/** PackResolver::roundedToken(): "xl" from "xl", "rounded-xl" or "global". */
export function roundedToken(value: Value, config: NeuraKitStyleConfig = {}): string {
    let name = truthy(value) ? String(value) : globalStyle('rounded', config);

    if (name === 'global') {
        name = globalStyle('rounded', config);
    }

    if (name.startsWith('rounded-')) {
        const token = name.slice('rounded-'.length);

        return truthy(token) ? token : 'lg';
    }

    return lookup(roundedPack as Record<string, string>, name) ? name : 'lg';
}

/** PackResolver::radiusValue(): the CSS length behind a radius, for custom properties. */
export function radiusValue(value: Value, config: NeuraKitStyleConfig = {}): string {
    const token = roundedToken(value, config);

    if (token === 'none') return '0px';
    if (token === 'full') return 'calc(infinity * 1px)';

    return `var(--radius-${token})`;
}

/**
 * CssColor::resolve(): a design-system colour name as the CSS variable that paints it.
 * `primary` is the theme's own shade, `warning-600` one shade of a palette; anything else
 * (a hex, `transparent`, a `var()`) is kept as given.
 */
export function cssColor(color: string): string {
    const text = String(color).trim();
    const match = /^([a-z]+)(?:-(\d{2,3}))?$/.exec(text);

    if (!match || ['transparent', 'currentcolor', 'inherit', 'none'].includes(match[1])) {
        return text;
    }

    return match[2] !== undefined
        ? `var(--color-${match[1]}-${match[2]})`
        : `var(--color-${match[1]}-500, var(--color-${match[1]}))`;
}

export type SliderSize = (typeof sliderSizes)[keyof typeof sliderSizes];

/** PackResolver::sliderSize(): track and thumb lengths, text and field classes. */
export function sliderSize(size: Value, config: NeuraKitStyleConfig = {}): SliderSize {
    const fallback = componentDefault('slider', 'size', config);
    const name = truthy(size) ? size : truthy(fallback) ? fallback : 'md';
    const sizes = sliderSizes as unknown as Record<string, SliderSize>;

    return lookup(sizes, name) ?? sizes.md;
}
