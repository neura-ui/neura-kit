import { componentDefault, cssColor, ratingSize, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { own, phpFloat, phpFloatText, phpInt, phpIsNumeric, phpNumberFormat, phpTruthy } from './utils';

/**
 * The rating, for the component packages: what packages/laravel/resources/views/neura/rating/index.blade.php
 * works out in PHP (the look, the note as the server draws it, the words), and the rules
 * its Alpine side runs (packages/laravel/resources/js/features/forms/rating), step for step: the note kept to
 * the step, the preview, the click, the keys.
 */

/** The icons the view draws, a 24px box each. */
export const RATING_PATHS: Record<string, string> = {
    star: 'M10.788 3.21c.448-1.077 1.976-1.077 2.424 0l2.082 5.006 5.404.434c1.164.093 1.636 1.545.749 2.305l-4.117 3.527 1.257 5.273c.271 1.136-.964 2.033-1.96 1.425L12 18.354 7.373 21.18c-.996.608-2.231-.29-1.96-1.425l1.257-5.273-4.117-3.527c-.887-.76-.415-2.212.749-2.305l5.404-.434 2.082-5.005Z',
    heart: 'M11.645 20.91l-.007-.003-.022-.012a15.247 15.247 0 0 1-.383-.218 25.18 25.18 0 0 1-4.244-3.17C4.688 15.36 2.25 12.174 2.25 8.25 2.25 5.322 4.714 3 7.688 3A5.5 5.5 0 0 1 12 5.052 5.5 5.5 0 0 1 16.313 3c2.973 0 5.437 2.322 5.437 5.25 0 3.925-2.438 7.111-4.739 9.256a25.175 25.175 0 0 1-4.244 3.17 15.247 15.247 0 0 1-.383.219l-.022.012-.007.004-.003.001a.752.752 0 0 1-.704 0l-.003-.001Z',
    circle: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z',
};

export interface RatingLookInput {
    size?: string | null;
    color?: string | null;
    icon?: string | null;
}

/** The size classes, the root's custom properties and the icon, as config('neura-kit.rating') gives them. */
export function ratingLook({ size, color, icon }: RatingLookInput, config: NeuraKitStyleConfig = {}) {
    const sizes = ratingSize(size ?? componentDefault('rating', 'size', config), config);
    const colorName = color ?? componentDefault('rating', 'color', config);
    const tone = cssColor(String(phpTruthy(colorName) ? colorName : 'amber'));
    const iconName = icon ?? componentDefault('rating', 'icon', config);
    const path = own(RATING_PATHS, String(phpTruthy(iconName) ? iconName : 'star'), RATING_PATHS.star);

    return { sizes, path, style: `--nk-rating-icon: ${sizes.icon}; --nk-rating-tone: ${tone};` };
}

/** The view's max: a whole number from 1 to 10. */
export const ratingMax = (max: unknown) => Math.max(1, Math.min(10, phpInt(max)));

/** The note the server draws: any number from 0 to max, 4.3 included; 0 for anything else. */
export const serverNote = (value: unknown, max: number) => Math.max(0, Math.min(max, phpIsNumeric(value) ? phpFloat(value) : 0));

/** PHP's round($value, 2) and float-to-text, for the share of a star: "30%", "67.5%". */
const fillText = (part: number) => `${phpFloatText(Number(phpNumberFormat(part * 100, 2).replace(/,/g, '')))}%`;

/** How much of star `index` (from 1) the note `value` fills, as the server writes it. */
export const serverFill = (index: number, value: number) => fillText(Math.max(0, Math.min(1, value - (index - 1))));

/**
 * A number as NumberFormatter writes it in the view (one decimal at most, the locale's
 * marks, a tie rounded to even as ICU rounds it: 4.25 is 4.2), and as the Alpine side shows
 * it, which writes it bare where the locale is unknown. The Alpine notes are kept to halves,
 * so they never meet a tie. A runtime without `roundingMode` rounds a tie up.
 */
export function ratingNumbers(locale: string) {
    let format: Intl.NumberFormat | null = null;
    try {
        format = new Intl.NumberFormat(locale || undefined, { maximumFractionDigits: 1, roundingMode: 'halfEven' } as Intl.NumberFormatOptions);
    } catch {
        format = null;
    }

    return { show: (value: number) => (format ? format.format(value) : String(value)) };
}

/** The words: true gives the built-in five (ratingLabel1 to 5), a list gives your own. */
export function ratingLabels(labels: unknown, t: (key: string) => string): string[] {
    if (labels === true || labels === 'true') return [1, 2, 3, 4, 5].map((n) => t(`ratingLabel${n}`));
    if (Array.isArray(labels)) return labels.map((label) => String(label));
    if (labels && typeof labels === 'object') return Object.values(labels).map((label) => String(label));

    return [];
}

/** "{count} reviews", the count written whole in the locale; null without a count. */
export function ratingCount(count: unknown, locale: string, t: (key: string, params?: Record<string, string>) => string): string | null {
    if (count === null || count === undefined || count === '') return null;

    return t('ratingReviews', { count: ratingNumbers(locale).show(phpInt(count)) });
}

export interface RatingRulesInput {
    max: number;
    half: boolean;
    clearable: boolean;
    disabled: boolean;
    labels: string[];
    showValue: boolean;
    locale: string;
    /** "{value} out of {max}", in the provider's language. */
    outOf: string;
}

/** What the Alpine rating answers, for a note and a preview (`hover`). */
export function ratingRules(input: RatingRulesInput) {
    const { max, half, clearable, disabled, labels, showValue } = input;
    const unit = half ? 0.5 : 1;
    const { show } = ratingNumbers(input.locale);
    const clean = (value: unknown): number => {
        const n = Number(value);
        return Number.isFinite(n) ? Math.min(max, Math.max(0, Math.round(n / unit) * unit)) : 0;
    };
    const word = (value: number) => (labels.length && value > 0 ? (labels[Math.min(labels.length, Math.ceil(value)) - 1] ?? '') : '');

    return {
        unit,
        clean,
        /** The note drawn: the preview while there is one, else the note. */
        shown: (value: unknown, hover: number | null) => hover ?? clean(value),
        /** Star `index`'s --nk-rating-fill for the note drawn. */
        fill: (index: number, shown: number) => `${Math.min(1, Math.max(0, shown - (index - 1))) * 100}%`,
        caption: (shown: number) => (labels.length ? word(shown) : showValue && shown > 0 ? show(shown) : ''),
        valueText(value: unknown) {
            const v = clean(value);
            const text = input.outOf.replace('{value}', show(v)).replace('{max}', String(max));
            const said = word(v);
            return said ? `${text}, ${said}` : text;
        },
        /** The note under the pointer on star `index`: its left half is half a point less, with `half`. */
        at(index: number, star: Element, clientX: number) {
            if (!half) return index;
            const rect = star.getBoundingClientRect();
            const rtl = getComputedStyle(star).direction === 'rtl';
            const left = rtl ? rect.right - clientX : clientX - rect.left;
            return left < rect.width / 2 ? index - 0.5 : index;
        },
        /** The note a click on the note there sets: none, where it clears. */
        picked: (at: number, value: unknown) => (clearable && at === clean(value) ? 0 : at),
        /** The note a key sets, or undefined for a key the rating leaves alone. */
        key(key: string, value: unknown): number | undefined {
            if (disabled) return undefined;
            const current = clean(value);
            const keys: Record<string, number> = { ArrowRight: current + unit, ArrowUp: current + unit, ArrowLeft: current - unit, ArrowDown: current - unit, Home: 0, End: max };
            const next = own(keys, key);
            if (next !== undefined) return next;
            return /^[0-9]$/.test(key) && Number(key) <= max ? Number(key) : undefined;
        },
    };
}

export type RatingRules = ReturnType<typeof ratingRules>;

/** The server's words for the note `value`: "4.3 out of 5", the number in the locale. */
export const ratingOutOf = (value: number, max: number, locale: string, t: (key: string, params?: Record<string, string>) => string) =>
    t('ratingOutOf', { value: ratingNumbers(locale).show(value), max: String(max) });
