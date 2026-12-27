import { breadcrumbs as fold } from '@neura-kit/core';
import { avatarColor, breadcrumbsSize, componentDefault, cssColor, radiusValue, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { filledValue, phpFloatText, phpInt, phpIsNumeric, phpOn, phpTruthy } from './utils';

/**
 * <neura::breadcrumbs> and <neura::breadcrumbs.item> for the component packages: what the
 * views work out from their props and items. The trail reads its items as Blade reads their
 * tags (label, link, `current`), folds the middle with the core's model, and marks the page
 * you are on.
 */

export const SEPARATORS = ['chevron', 'slash', 'dot', 'arrow', 'pipe'];
export const TRAIL_VARIANTS = ['default', 'ghost', 'pills', 'steps', 'contained', 'underline'];

/** A built-in separator's name, or `custom` (an icon, or anything else). */
export const separatorKey = (separator: unknown) => (typeof separator === 'string' && SEPARATORS.includes(separator) ? separator : 'custom');

/** PHP's (string) for a scalar. */
export function phpString(value: unknown): string {
    if (value === null || value === undefined || value === false) return '';
    if (value === true) return '1';
    if (typeof value === 'number') return Number.isInteger(value) ? String(value) : phpFloatText(value);
    return String(value);
}

export interface TrailItem {
    /** The text Blade writes in data-bc-label: `label`, or the slot's text. */
    label: string;
    href: string | null;
    /** `current` given as true. */
    current: boolean;
}

export interface TrailProps {
    variant?: string | null;
    separator?: unknown;
    size?: string | null;
    color?: string | null;
    tinted?: unknown;
    rounded?: string | null;
    maxItems?: number | string | null;
    itemsBefore?: number | string | null;
    itemsAfter?: number | string | null;
    responsive?: unknown;
    truncate?: unknown;
}

export function trailModel(props: TrailProps, items: TrailItem[], config: NeuraKitStyleConfig = {}) {
    const read = (name: string) => componentDefault('breadcrumbs', name, config) as unknown;
    const chosen = (props.variant ?? read('variant')) as string;
    const variant = TRAIL_VARIANTS.includes(chosen) ? chosen : 'default';
    const separator = props.separator ?? read('separator') ?? 'chevron';
    const sizes = breadcrumbsSize((props.size ?? read('size')) as string | null, config);
    const radius = radiusValue((props.rounded ?? read('rounded')) as string | null, config);
    const color = phpString(props.color ?? (read('color') || 'neutral'));
    const neutral = ['neutral', 'foreground', 'fg'].includes(color);
    const tone = neutral ? 'var(--color-fg)' : cssColor(color);
    const onTone = neutral ? 'var(--color-surface)' : '#fff';
    const responsive = phpTruthy(props.responsive ?? read('responsive'));
    const max = props.maxItems ?? read('maxItems');
    const maxItems = phpIsNumeric(max) && phpInt(max) > 0 ? phpInt(max) : null;
    const truncate = filledValue(props.truncate) && props.truncate !== false ? (props.truncate === true ? '12rem' : phpString(props.truncate)) : null;

    const count = items.length;
    const before = Math.max(0, phpInt(props.itemsBefore ?? read('itemsBefore') ?? 1));
    const after = Math.max(1, phpInt(props.itemsAfter ?? read('itemsAfter') ?? 2));
    const middle = fold.middle(count, before, after);
    const folded = maxItems && count > maxItems ? middle : [];
    let parent: number | null = null;
    for (let i = count - 2; i >= 0; i--) {
        if (items[i].href) {
            parent = i;
            break;
        }
    }
    const scripted = folded.length > 0 || (responsive && (middle.length > 0 || parent !== null));

    const style: Record<string, string> = {
        '--nk-bc-gap': sizes.gap,
        '--nk-bc-icon': sizes.icon,
        '--nk-bc-chip': sizes.chip,
        '--nk-bc-radius': radius,
        '--nk-bc-tone': tone,
        '--nk-bc-on-tone': onTone,
    };
    if (truncate) style['--nk-bc-truncate'] = truncate;

    return {
        variant,
        separator,
        separatorKey: separatorKey(separator),
        textClass: sizes.text,
        tinted: phpOn(props.tinted),
        responsive,
        before,
        after,
        middle,
        folded,
        parent,
        /** The "…" item and its menu: only with the script that fills it. */
        showMore: middle.length > 0 && scripted,
        /** The item marked as the page you are on: the last, unless one says `current`. */
        here: count && !items.some((item) => item.current) ? count - 1 : -1,
        style,
    };
}

export interface TrailOption {
    label: string;
    href?: string | null;
    active: boolean;
    initials?: unknown;
    color?: string | null;
    dot?: unknown;
    icon?: unknown;
    meta?: unknown;
}

const intKey = (key: string) => /^(0|-?[1-9]\d*)$/.test(key);

/** The neighbours an item switches to: names, `{ href: name }`, or full options. */
export function trailOptions(options: unknown, text: string): TrailOption[] {
    if (options === null || typeof options !== 'object') return [];
    const entries: Array<[string | number, unknown]> = Array.isArray(options)
        ? options.map((option, index) => [index, option])
        : Object.entries(options as Record<string, unknown>).map(([key, option]) => [intKey(key) ? Number(key) : key, option]);

    return entries.map(([key, option]) => {
        const given: Record<string, unknown> = option !== null && typeof option === 'object'
            ? { ...(option as Record<string, unknown>) }
            : { label: phpString(option), href: typeof key === 'string' ? key : null };
        const label = phpString(given.label ?? '');

        return { ...given, label, active: phpTruthy(given.active ?? label === text) } as TrailOption;
    });
}

export interface TrailItemProps {
    separator?: unknown;
    href?: string | null;
    initials?: unknown;
    src?: unknown;
    color?: string | null;
    options?: unknown;
    searchable?: unknown;
}

export function trailItemModel(props: TrailItemProps, text: string, trail: { separator?: unknown; truncate?: unknown }, config: NeuraKitStyleConfig = {}) {
    const separator = props.separator ?? trail.separator ?? componentDefault('breadcrumbs', 'separator', config) ?? 'chevron';
    const options = trailOptions(props.options, text);

    return {
        separator,
        separatorKey: separatorKey(separator),
        link: phpTruthy(props.href),
        truncate: filledValue(trail.truncate) && trail.truncate !== false,
        options,
        searchable: phpTruthy(props.searchable ?? options.length > 6),
        avatarClass: phpTruthy(props.initials) || phpTruthy(props.src) ? avatarColor((props.color || 'neutral') as string) : null,
    };
}

/** The colour of a dot: a design-system name, a Tailwind one or any CSS colour. */
export const dotColor = (dot: unknown) => cssColor(phpString(dot));

/** The avatar colour of an option. */
export const optionAvatar = (color: unknown) => avatarColor(((color as string) ?? 'neutral') || 'neutral');

/** Whether an option shows for a search, as the view's x-show reads it. */
export const optionShown = (label: string, query: string) => !query || label.toLowerCase().includes(query.toLowerCase());

export const { hiddenIn, modes, settle } = fold;
export type Mode = 'full' | 'folded' | 'back';
