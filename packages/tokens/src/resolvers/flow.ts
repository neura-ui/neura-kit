import { shape as shapePack, theme as themePack, variant as variantPack } from '../generated/flow';
import { componentDefault, type NeuraKitStyleConfig } from './config';
import { lookup, type Value } from './php';

/**
 * The PackResolver helpers <neura::flow> calls (flowTheme(), flowThemes(), flowShape(),
 * flowShapes(), flowVariant(), flowVariants()), step for step: held to the PHP answers in
 * tests/fixtures/shared-styles.json, as those of shared.ts are.
 */

export interface FlowSize {
    width: number;
    height: number;
}

/** A look of the whole flow: its class, the connection drawing and node shape it brings, the sizes it draws otherwise. */
export interface FlowThemeLook {
    class?: string;
    edgeType?: 'bezier' | 'smoothstep';
    shape?: string;
    shapes?: Record<string, FlowSize>;
}

/** The name when the table has it, else the config's default when the table has that, else `otherwise`. */
function named(table: Record<string, unknown>, value: Value, property: string, otherwise: string, config: NeuraKitStyleConfig): string {
    const fallback = componentDefault('flow', property, config);

    if (value !== null && value !== undefined && lookup(table, value) !== undefined) return String(value);

    return typeof fallback === 'string' && lookup(table, fallback) !== undefined ? fallback : otherwise;
}

/** PackResolver::flowThemes(): name => class, connection drawing and shape sizes. */
export const flowThemes = (): Record<string, FlowThemeLook> => themePack as unknown as Record<string, FlowThemeLook>;

/** PackResolver::flowTheme(). */
export const flowTheme = (theme: Value, config: NeuraKitStyleConfig = {}): string => named(flowThemes() as Record<string, unknown>, theme, 'theme', 'classic', config);

/** PackResolver::flowShapes(): name => default size. */
export const flowShapes = (): Record<string, FlowSize> => shapePack;

/** PackResolver::flowShape(). */
export const flowShape = (shape: Value, config: NeuraKitStyleConfig = {}): string => named(flowShapes(), shape, 'shape', 'card', config);

/** PackResolver::flowVariants(): name => class on the node. */
export const flowVariants = (): Record<string, string> => variantPack;

/** PackResolver::flowVariant(). */
export const flowVariant = (variant: Value, config: NeuraKitStyleConfig = {}): string => named(flowVariants(), variant, 'variant', 'elevated', config);
