import { components, globalStyle as configuredGlobalStyle } from '../generated/defaults';
import type { MapConfig } from './map';
import { lookup, type Value } from './php';

/**
 * The JavaScript counterpart of config/neura-kit.php, for apps without Laravel.
 *
 * `style` matches its `style` entry; `components` matches each component's `default`
 * entry, keyed the same way (`button`, `split-button`…). Anything left out keeps the
 * kit's own default.
 */
export interface NeuraKitStyleConfig {
    style?: Partial<Record<'rounded' | 'shadow' | 'color', string | null>>;
    components?: Record<string, Record<string, Value>>;
    /** The `map` entry: its datasets (to serve them oneself), its credit, the app's own looks. */
    map?: MapConfig;
}

/** What PackResolver::defaultGlobalStyle() falls back to. */
const FALLBACK_GLOBAL: Record<string, string> = { color: 'primary', rounded: 'lg', shadow: 'sm' };

/** PackResolver::globalStyle(): the kit-wide radius, shadow or colour. */
export function globalStyle(property: string, config: NeuraKitStyleConfig = {}): string {
    const style: Record<string, Value> = { ...configuredGlobalStyle, ...config.style };
    const value = lookup(style, property);

    return value === null || value === undefined ? (lookup(FALLBACK_GLOBAL, property) ?? '') : String(value);
}

/** PackResolver::componentDefault() / neura_config(): a component default, "global" resolved. */
export function componentDefault(component: string, property: string, config: NeuraKitStyleConfig = {}): Value {
    const defaults = lookup(components as unknown as Record<string, Record<string, Value>>, component) ?? {};
    const overrides = config.components ? (lookup(config.components, component) ?? {}) : {};
    const value = Object.prototype.hasOwnProperty.call(overrides, property)
        ? overrides[property]
        : lookup(defaults, property);

    return value === 'global' || value === null || value === undefined ? globalStyle(property, config) : value;
}
