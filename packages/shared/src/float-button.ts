import { badgeColorClass, buttonColorAndStyle, buttonIcon, componentDefault, isButtonStyle, radiusValue, shadowClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { phpIsNumeric } from './utils';

/**
 * <neura::float-button>, its menu and its group for the component packages: where they sit and how
 * they look (src/Support/FloatButton.php). What the menu and the way back to the top do is the
 * Blade page's own file (packages/laravel/resources/js/features/actions/float-menu.ts).
 */
export { BackToTop, FloatMenu } from '../../laravel/resources/js/features/actions/float-menu';

export const FLOAT_POSITIONS = ['bottom-right', 'bottom-left', 'top-right', 'top-left'] as const;
export const FLOAT_DIRECTIONS = ['up', 'down', 'left', 'right'] as const;
export type FloatPosition = (typeof FLOAT_POSITIONS)[number];
export type FloatDirection = (typeof FLOAT_DIRECTIONS)[number];

/** From how many a count is written "99+". */
const MANY = 99;

export interface FloatPlaceProps {
    /** The corner: the config's (`bottom-right`) by default. */
    position?: FloatPosition | (string & {}) | null;
    /** How far from the edges: pixels, or a CSS length. The config's (24) by default. */
    offset?: number | string | null;
    offsetX?: number | string | null;
    offsetY?: number | string | null;
}

export interface FloatLookProps {
    variant?: string | null;
    color?: string | null;
    size?: string | null;
    rounded?: string | null;
    shadow?: string | null;
}

const read = (name: string, config: NeuraKitStyleConfig) => componentDefault('float-button', name, config) as string | number | null;

/** A number is in pixels; a CSS length stays as it is. */
function length(value: unknown): string {
    const text = String(value ?? '').trim();
    if (phpIsNumeric(text)) return `${text}px`;

    return /^[\w.%+\-*/ ()]+$/.test(text) ? text : '24px';
}

/** FloatButton::position(). */
export function floatPosition(position: string | null | undefined, config: NeuraKitStyleConfig): FloatPosition {
    return ([position, read('position', config)] as unknown[]).find((corner): corner is FloatPosition => FLOAT_POSITIONS.includes(corner as FloatPosition)) ?? FLOAT_POSITIONS[0];
}

/** FloatButton::place(): the corner, the distances to its edges, and the side its hints open on, the one with room. */
export function floatPlace(props: FloatPlaceProps, config: NeuraKitStyleConfig): { position: FloatPosition; side: 'left' | 'right'; style: Record<string, string> } {
    const position = floatPosition(props.position, config);
    const offset = props.offset ?? read('offset', config) ?? 24;

    return {
        position,
        side: position.endsWith('right') ? 'left' : 'right',
        style: { '--nk-fab-x': length(props.offsetX ?? offset), '--nk-fab-y': length(props.offsetY ?? offset) },
    };
}

/** FloatButton::direction(): where a menu opens, away from the edge its corner is on unless told. */
export function floatDirection(direction: string | null | undefined, position: FloatPosition): FloatDirection {
    if (FLOAT_DIRECTIONS.includes(direction as FloatDirection)) return direction as FloatDirection;

    return position.startsWith('top') ? 'down' : 'up';
}

export const isUpright = (direction: FloatDirection): boolean => direction === 'up' || direction === 'down';
/** The side an action's hint opens on, when it is only an icon. */
export const actionSide = (position: FloatPosition): 'top' | 'bottom' => (position.startsWith('top') ? 'bottom' : 'top');

/** FloatButton::look(): what the button is given, and what is drawn under it. */
export function floatLook(props: FloatLookProps, config: NeuraKitStyleConfig) {
    const or = (name: keyof FloatLookProps) => props[name] ?? (read(name, config) as string | null);
    const variant = or('variant') ?? 'dark';
    const rounded = or('rounded') ?? 'full';
    // A variant that names its colour keeps it: `danger`, `danger-soft`.
    const color = props.color ?? (isButtonStyle(variant) ? (read('color', config) as string | null) : null);
    const size = or('size') ?? 'lg';

    return {
        variant,
        color: color ?? undefined,
        size,
        rounded,
        shadow: shadowClass(or('shadow') ?? 'lg', config),
        look: buttonColorAndStyle(variant, color, null)[1],
        radius: radiusValue(rounded, config),
        ...buttonIcon(size),
    };
}

export type FloatLook = ReturnType<typeof floatLook>;

/** A number, a word, or `true` for a dot. */
export type FloatBadge = number | string | boolean | null;

/** FloatButton::count(): a count as it is written; '' for a dot; null for none. */
export function floatCount(badge: FloatBadge | undefined): string | null {
    if (badge === true || badge === 'dot') return '';
    if (badge === null || badge === undefined || badge === false || badge === '') return null;
    if (phpIsNumeric(badge)) return Number(badge) <= 0 ? null : Number(badge) > MANY ? `${MANY}+` : String(badge);

    return String(badge);
}

/** A button's name, its count said with it: the count is drawn beside the button. */
export const withCount = (name: string, count: string | null): string => (count ? `${name}, ${count}` : name);

export const floatCountClass = (color: string | null | undefined): string => `nk-fab-count ${badgeColorClass(color ?? 'danger', 'solid')}`;

/** An action's colour, as the style reads it; null for none. */
export function floatTone(color: string | null | undefined): Record<string, string> | null {
    const tone = String(color ?? '').toLowerCase();
    if (!/^[a-z0-9-]+$/.test(tone) || tone === 'neutral') return null;

    return { '--nk-fab-tone': `var(--color-${tone}-600)`, '--nk-fab-tone-dark': `var(--color-${tone}-400)` };
}

/** The way back to the top's coming and going (themes/float-button.css). */
export const BACK_TO_TOP_MOTION = { enter: 'nk-fab-moving', enterFrom: 'nk-fab-away', enterTo: 'nk-fab-here', leave: 'nk-fab-moving', leaveFrom: 'nk-fab-here', leaveTo: 'nk-fab-away' };
