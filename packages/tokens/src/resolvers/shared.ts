import { size as breadcrumbsSizes } from '../generated/breadcrumbs';
import { size as hoverCardSizes } from '../generated/hover-card';
import { color as navlistColors, size as navlistSizes, variant as navlistVariants } from '../generated/navlist';
import { size as ratingSizes } from '../generated/rating';
import { size as recurrenceSizes } from '../generated/recurrence';
import { size as sliderSizes } from '../generated/slider';
import { size as timePickerSizes } from '../generated/time-picker';
import { size as dropzoneSizes, variant as dropzoneVariants } from '../generated/dropzone';
import { size as fileManagerSizes } from '../generated/file-manager';
import { size as eventCalendarSizes } from '../generated/event-calendar';
import { size as timeGridSizes } from '../generated/time-grid';
import { size as filtersSizes, variant as filtersVariants } from '../generated/filters';
import { colorAll as buttonColors } from '../generated/button';
import { colorAll as wizardColors } from '../generated/wizard';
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

export type BreadcrumbsSize = (typeof breadcrumbsSizes)[keyof typeof breadcrumbsSizes];

/** PackResolver::breadcrumbsSize(): the trail's text class, gap, icon and chip sizes. */
export function breadcrumbsSize(size: Value, config: NeuraKitStyleConfig = {}): BreadcrumbsSize {
    const fallback = componentDefault('breadcrumbs', 'size', config);
    const name = truthy(size) ? size : truthy(fallback) ? fallback : 'md';
    const sizes = breadcrumbsSizes as unknown as Record<string, BreadcrumbsSize>;

    return lookup(sizes, name) ?? sizes.md;
}

export type HoverCardSize = (typeof hoverCardSizes)[keyof typeof hoverCardSizes];

/** PackResolver::hoverCardSize(): the card's width, padding and gap classes. */
export function hoverCardSize(size: Value, config: NeuraKitStyleConfig = {}): HoverCardSize {
    const fallback = componentDefault('hover-card', 'size', config);
    const name = truthy(size) ? size : truthy(fallback) ? fallback : 'md';
    const sizes = hoverCardSizes as unknown as Record<string, HoverCardSize>;

    return lookup(sizes, name) ?? sizes.md;
}

export type NavlistSize = (typeof navlistSizes)[keyof typeof navlistSizes];

/** PackResolver::navlistSize(): an item's text and icon classes. */
export function navlistSize(size: Value, config: NeuraKitStyleConfig = {}): NavlistSize {
    const fallback = componentDefault('navlist', 'size', config);
    const name = truthy(size) ? size : truthy(fallback) ? fallback : 'md';
    const sizes = navlistSizes as unknown as Record<string, NavlistSize>;

    return lookup(sizes, name) ?? sizes.md;
}

/** PackResolver::navlistColor(): a coloured item's classes; none for neutral. */
export function navlistColor(color: Value, config: NeuraKitStyleConfig = {}): string[] {
    const fallback = componentDefault('navlist', 'color', config);
    const name = truthy(color) ? color : truthy(fallback) ? fallback : 'neutral';
    const colors = navlistColors as unknown as Record<string, readonly string[]>;

    return [...(lookup(colors, name) ?? colors.neutral ?? [])];
}

/** PackResolver::navlistVariant(): a neutral item's classes (default, ghost, soft, rail). */
export function navlistVariant(variant: Value, config: NeuraKitStyleConfig = {}): string[] {
    const fallback = componentDefault('navlist', 'variant', config);
    const name = truthy(variant) ? variant : truthy(fallback) ? fallback : 'default';
    const variants = navlistVariants as unknown as Record<string, readonly string[]>;

    return [...(lookup(variants, name) ?? variants.default)];
}

export type RatingSize = (typeof ratingSizes)[keyof typeof ratingSizes];

/** PackResolver::ratingSize(): the star's length, the gap between stars and the text class. */
export function ratingSize(size: Value, config: NeuraKitStyleConfig = {}): RatingSize {
    const fallback = componentDefault('rating', 'size', config);
    const name = truthy(size) ? size : truthy(fallback) ? fallback : 'md';
    const sizes = ratingSizes as unknown as Record<string, RatingSize>;

    return lookup(sizes, name) ?? sizes.md;
}

export type TimePickerSize = (typeof timePickerSizes)[keyof typeof timePickerSizes];

/** PackResolver::timePickerSize(): the field's size, the option's height and text, the column's width, the list's height. */
export function timePickerSize(size: Value, config: NeuraKitStyleConfig = {}): TimePickerSize {
    const fallback = componentDefault('time-picker', 'size', config);
    const name = truthy(size) ? size : truthy(fallback) ? fallback : 'md';
    const sizes = timePickerSizes as unknown as Record<string, TimePickerSize>;

    return lookup(sizes, name) ?? sizes.md;
}

export type RecurrenceSize = (typeof recurrenceSizes)[keyof typeof recurrenceSizes];

/** PackResolver::recurrenceSize(): the editor's text, its controls' and weekdays' classes, its pickers' size. */
export function recurrenceSize(size: Value, config: NeuraKitStyleConfig = {}): RecurrenceSize {
    const fallback = componentDefault('recurrence', 'size', config);
    const name = truthy(size) ? size : truthy(fallback) ? fallback : 'md';
    const sizes = recurrenceSizes as unknown as Record<string, RecurrenceSize>;

    return lookup(sizes, name) ?? sizes.md;
}

export type EventCalendarSize = (typeof eventCalendarSizes)[keyof typeof eventCalendarSizes];

/** PackResolver::eventCalendarSize(): an hour's height, and the classes of each part of the calendar. */
export function eventCalendarSize(size: Value, config: NeuraKitStyleConfig = {}): EventCalendarSize {
    const fallback = componentDefault('event-calendar', 'size', config);
    const name = truthy(size) ? size : truthy(fallback) ? fallback : 'md';
    const sizes = eventCalendarSizes as unknown as Record<string, EventCalendarSize>;

    return lookup(sizes, name) ?? sizes.md;
}

export type TimeGridSize = (typeof timeGridSizes)[keyof typeof timeGridSizes];

/** PackResolver::timeGridSize(): the labels' text, a cell's height and the gap between cells. */
export function timeGridSize(size: Value, config: NeuraKitStyleConfig = {}): TimeGridSize {
    const fallback = componentDefault('time-grid', 'size', config);
    const name = truthy(size) ? size : truthy(fallback) ? fallback : 'md';
    const sizes = timeGridSizes as unknown as Record<string, TimeGridSize>;

    return lookup(sizes, name) ?? sizes.md;
}

export type WizardColor = (typeof wizardColors)[keyof typeof wizardColors];

/** PackResolver::wizardColor(): the marker, the active tab and pill, the connector and the labels. */
export function wizardColor(color: Value, config: NeuraKitStyleConfig = {}): WizardColor {
    const fallback = componentDefault('wizard', 'color', config);
    const name = truthy(color) ? color : truthy(fallback) ? fallback : 'neutral';
    const colors = wizardColors as unknown as Record<string, WizardColor>;

    return lookup(colors, name) ?? colors.neutral;
}

/**
 * PackResolver::selectionClasses(): a selected day or time, the primary colour's dark button
 * without its shadow, as its background classes and its text classes.
 */
export function selectionClasses(): [string, string] {
    const colors = buttonColors as unknown as Record<string, Record<string, { base?: string }>>;
    const base = (colors.primary?.dark?.base ?? 'bg-primary-900 text-white dark:bg-primary-100 dark:text-primary-900').replace(' shadow-sm', '').trim();
    const parts = base.split(/\s+/);
    const background = parts.filter((part) => part.includes('bg-'));
    const text = parts.filter((part) => !part.includes('bg-') && part.includes('text-'));

    return [background.join(' ') || 'bg-primary-900 dark:bg-primary-100', text.join(' ') || 'text-white dark:text-primary-900'];
}

/** PackResolver::otpInputRounded()'s classes, written out whole for Tailwind. */
const OTP_INPUT_CORNERS: Record<string, readonly [string, string]> = {
    none: ['[&:where(&:first-child)]:rounded-l-none', '[&:where(&:last-child)]:rounded-r-none'],
    sm: ['[&:where(&:first-child)]:rounded-l-sm', '[&:where(&:last-child)]:rounded-r-sm'],
    md: ['[&:where(&:first-child)]:rounded-l-md', '[&:where(&:last-child)]:rounded-r-md'],
    lg: ['[&:where(&:first-child)]:rounded-l-lg', '[&:where(&:last-child)]:rounded-r-lg'],
    xl: ['[&:where(&:first-child)]:rounded-l-xl', '[&:where(&:last-child)]:rounded-r-xl'],
    '2xl': ['[&:where(&:first-child)]:rounded-l-2xl', '[&:where(&:last-child)]:rounded-r-2xl'],
    '3xl': ['[&:where(&:first-child)]:rounded-l-3xl', '[&:where(&:last-child)]:rounded-r-3xl'],
    full: ['[&:where(&:first-child)]:rounded-l-full', '[&:where(&:last-child)]:rounded-r-full'],
};

/** PackResolver::otpGroupRounded()'s classes: the corners on each side of a separator. */
const OTP_GROUP_CORNERS: Record<string, readonly [string, string]> = {
    none: ['[&:where(&>[data-slot=otp-input]:has(+[data-slot=separator]))]:rounded-r-none', '[&:where(&>[data-slot=separator]+[data-slot=otp-input])]:rounded-l-none'],
    sm: ['[&:where(&>[data-slot=otp-input]:has(+[data-slot=separator]))]:rounded-r-sm', '[&:where(&>[data-slot=separator]+[data-slot=otp-input])]:rounded-l-sm'],
    md: ['[&:where(&>[data-slot=otp-input]:has(+[data-slot=separator]))]:rounded-r-md', '[&:where(&>[data-slot=separator]+[data-slot=otp-input])]:rounded-l-md'],
    lg: ['[&:where(&>[data-slot=otp-input]:has(+[data-slot=separator]))]:rounded-r-lg', '[&:where(&>[data-slot=separator]+[data-slot=otp-input])]:rounded-l-lg'],
    xl: ['[&:where(&>[data-slot=otp-input]:has(+[data-slot=separator]))]:rounded-r-xl', '[&:where(&>[data-slot=separator]+[data-slot=otp-input])]:rounded-l-xl'],
    '2xl': ['[&:where(&>[data-slot=otp-input]:has(+[data-slot=separator]))]:rounded-r-2xl', '[&:where(&>[data-slot=separator]+[data-slot=otp-input])]:rounded-l-2xl'],
    '3xl': ['[&:where(&>[data-slot=otp-input]:has(+[data-slot=separator]))]:rounded-r-3xl', '[&:where(&>[data-slot=separator]+[data-slot=otp-input])]:rounded-l-3xl'],
    full: ['[&:where(&>[data-slot=otp-input]:has(+[data-slot=separator]))]:rounded-r-full', '[&:where(&>[data-slot=separator]+[data-slot=otp-input])]:rounded-l-full'],
};

/** PackResolver::otpInputRounded(): a digit box's outer corners, the first's left and the last's right. */
export function otpInputRounded(value: Value, config: NeuraKitStyleConfig = {}): [string, string] {
    const corners = lookup(OTP_INPUT_CORNERS, roundedToken(value, config)) ?? OTP_INPUT_CORNERS.lg;

    return [corners[0], corners[1]];
}

/** PackResolver::otpGroupRounded(): the row's corners on either side of a separator. */
export function otpGroupRounded(value: Value, config: NeuraKitStyleConfig = {}): [string, string] {
    const corners = lookup(OTP_GROUP_CORNERS, roundedToken(value, config)) ?? OTP_GROUP_CORNERS.lg;

    return [corners[0], corners[1]];
}

export type DropzoneSize = (typeof dropzoneSizes)[keyof typeof dropzoneSizes];

/** PackResolver::dropzoneSize(): the area's room, its tile, and the classes of each part of a file's row. */
export function dropzoneSize(size: Value, config: NeuraKitStyleConfig = {}): DropzoneSize {
    const fallback = componentDefault('dropzone', 'size', config);
    const name = truthy(size) ? size : truthy(fallback) ? fallback : 'md';
    const sizes = dropzoneSizes as unknown as Record<string, DropzoneSize>;

    return lookup(sizes, name) ?? sizes.md;
}

export type DropzoneVariant = (typeof dropzoneVariants)[keyof typeof dropzoneVariants];

/** PackResolver::dropzoneVariant(): the area's look, its shape and what it shows. */
export function dropzoneVariant(variant: Value, config: NeuraKitStyleConfig = {}): DropzoneVariant {
    const fallback = componentDefault('dropzone', 'variant', config);
    const name = truthy(variant) ? variant : truthy(fallback) ? fallback : 'default';
    const variants = dropzoneVariants as unknown as Record<string, DropzoneVariant>;

    return lookup(variants, name) ?? variants.default;
}

export type FileManagerSize = (typeof fileManagerSizes)[keyof typeof fileManagerSizes];

/** PackResolver::fileManagerSize(): the toolbar, the rows, the panels and the badges. */
export function fileManagerSize(size: Value, config: NeuraKitStyleConfig = {}): FileManagerSize {
    const fallback = componentDefault('file-manager', 'size', config);
    const name = truthy(size) ? size : truthy(fallback) ? fallback : 'md';
    const sizes = fileManagerSizes as unknown as Record<string, FileManagerSize>;

    return lookup(sizes, name) ?? sizes.md;
}

/** PackResolver::roundedSidesLogical()'s classes, written out whole for Tailwind. */
const LOGICAL_SIDES: Record<string, readonly [string, string]> = {
    none: ['rounded-s-none', 'rounded-e-none'],
    sm: ['rounded-s-sm', 'rounded-e-sm'],
    md: ['rounded-s-md', 'rounded-e-md'],
    lg: ['rounded-s-lg', 'rounded-e-lg'],
    xl: ['rounded-s-xl', 'rounded-e-xl'],
    '2xl': ['rounded-s-2xl', 'rounded-e-2xl'],
    '3xl': ['rounded-s-3xl', 'rounded-e-3xl'],
    full: ['rounded-s-full', 'rounded-e-full'],
};

/** PackResolver::roundedSidesLogical(): the corners at the start and at the end of a row, whichever way it reads. */
export function roundedSidesLogical(value: Value, config: NeuraKitStyleConfig = {}): [string, string] {
    const sides = lookup(LOGICAL_SIDES, roundedToken(value, config)) ?? LOGICAL_SIDES.lg;

    return [sides[0], sides[1]];
}

export type FiltersSize = (typeof filtersSizes)[keyof typeof filtersSizes];

/** PackResolver::filtersSize(): a chip's height and text, its segments, gaps, icons and field. */
export function filtersSize(size: Value): FiltersSize {
    const sizes = filtersSizes as unknown as Record<string, FiltersSize>;

    return lookup(sizes, truthy(size) ? size : 'sm') ?? sizes.sm;
}

export type FiltersVariant = (typeof filtersVariants)[keyof typeof filtersVariants];

/** PackResolver::filtersVariant(): the chips' surface, their menus' and a shadow of their own. */
export function filtersVariant(variant: Value, config: NeuraKitStyleConfig = {}): FiltersVariant {
    const fallback = componentDefault('filters', 'variant', config);
    const name = truthy(variant) ? variant : truthy(fallback) ? fallback : 'default';
    const variants = filtersVariants as unknown as Record<string, FiltersVariant>;

    return lookup(variants, name) ?? variants.default;
}
