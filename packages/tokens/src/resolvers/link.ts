import * as link from '../generated/link';
import { componentDefault, type NeuraKitStyleConfig } from './config';
import { lookup, truthy, type Value } from './php';

/**
 * PackResolver::linkVariant(): the underline and the colour of `<neura::link>`.
 * tests/fixtures/shared-styles.json holds the PHP answers.
 */
export function linkVariant(variant: Value, primary = true, config: NeuraKitStyleConfig = {}): { decoration: string; color: string } {
    const variants = link.variant as Record<string, Record<string, string>>;
    const configured = componentDefault('link', 'variant', config);
    const name = truthy(variant) ? variant : truthy(configured) ? configured : 'default';
    const entry = lookup(variants, name) ?? (variants.default as Record<string, string>);

    return {
        decoration: lookup(entry, 'decoration') ?? 'underline',
        color: lookup(entry, primary ? 'primary' : 'secondary') ?? lookup(entry, 'primary') ?? '',
    };
}

/**
 * The view's own reading of its props: `primary` through FILTER_VALIDATE_BOOLEAN, the
 * defaults from `neura_config('link', …)`. A prop left undefined takes the default.
 */
export function linkClasses(props: { variant?: Value; primary?: Value } = {}, config: NeuraKitStyleConfig = {}): string {
    const primaryValue = props.primary === undefined || props.primary === null ? componentDefault('link', 'primary', config) : props.primary;
    const primary = primaryValue === true || /^(1|true|on|yes)$/i.test(String(primaryValue ?? '').trim());
    const variant = props.variant === undefined || props.variant === null ? componentDefault('link', 'variant', config) : props.variant;
    const styles = linkVariant(variant, primary, config);

    return [
        'inline w-fit whitespace-nowrap font-medium text-base text-start',
        'underline-offset-[6px] hover:decoration-current',
        styles.decoration,
        styles.color,
    ].join(' ');
}
