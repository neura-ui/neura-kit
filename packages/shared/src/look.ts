import { componentDefault, roundedClass, roundedToken, shadowClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { phpTruthy } from './utils';

/**
 * The look the form widgets' views work out the same way (<neura::number-field>,
 * <neura::mention-input>): a size and a variant from their lists, a colour split off a
 * `danger-solid` variant, the radius and shadow packs (no shadow for ghost and soft), and the
 * view's $toneStyle, as style properties.
 */

const SIZES = ['xs', 'sm', 'md', 'lg', 'xl'];
const VARIANTS = ['solid', 'dark', 'outline', 'soft', 'ghost'];
const text = (value: unknown): string => (value === null || value === undefined || value === false ? '' : value === true ? '1' : String(value));

export interface ToneLookProps {
    size?: unknown;
    variant?: unknown;
    color?: unknown;
    rounded?: unknown;
    shadow?: unknown;
}

export function toneLook(component: string, props: ToneLookProps, config: NeuraKitStyleConfig = {}) {
    let size = props.size ?? componentDefault(component, 'size', config) ?? 'md';
    let variant = props.variant ?? componentDefault(component, 'variant', config) ?? 'outline';
    let color: unknown = props.color ?? componentDefault(component, 'color', config) ?? 'primary';
    const rounded = props.rounded ?? componentDefault(component, 'rounded', config);
    const shadow = props.shadow ?? componentDefault(component, 'shadow', config);

    if (text(variant).includes('-')) {
        const at = text(variant).indexOf('-');
        const maybeColor = text(variant).slice(0, at);
        const maybeVariant = text(variant).slice(at + 1);
        if (VARIANTS.includes(maybeVariant)) {
            color = phpTruthy(color) ? color : maybeColor;
            variant = maybeVariant;
        }
    }
    size = SIZES.includes(size as string) ? size : 'md';
    variant = VARIANTS.includes(variant as string) ? variant : 'outline';
    let tone = text(color).toLowerCase();
    tone = /^[a-z0-9-]+$/.test(tone) ? tone : 'primary';
    const toneStyle: Record<string, string> | null =
        tone !== '' && tone !== 'neutral' ? { '--nk-tone': `var(--color-${tone}-600)`, '--nk-tone-strong': `var(--color-${tone}-900)`, '--nk-tone-soft': `var(--color-${tone}-100)` } : null;

    return {
        size: size as string,
        variant: variant as string,
        color: tone !== '' ? tone : 'neutral',
        roundedToken: roundedToken(rounded as never, config),
        roundedClass: roundedClass(rounded as never, config),
        shadowClass: variant === 'ghost' || variant === 'soft' ? 'shadow-none' : shadowClass(shadow as never, config),
        toneStyle,
    };
}
