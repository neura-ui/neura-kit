import { filledValue, phpFloat, phpInt, phpTruthy } from './utils';
import type { PullCordOptions } from './pullcord';

/**
 * The theme switcher's markup (packages/laravel/resources/views/neura/theme-switcher): the classes its variants
 * write, and the cord's settings as the view reads them. What each control does is the page's
 * theme (theme.ts); the cord's motion is pullcord.ts.
 */

export type ThemeSwitcherVariant = 'dropdown' | 'stacked' | 'inline' | 'pullcord';

/** The box around the dropdown, the buttons or the toggle; it names the transition. */
export const THEME_SWITCHER = 'flex items-center';
/** The inline toggle's box, one button shown at a time. */
export const THEME_INLINE = 'flex items-center transition-all duration-fast ease-standard size-10 overflow-hidden';
export const THEME_INLINE_BUTTON = 'hover:opacity-80 transition';
/** The stacked buttons' group, and each button; the chosen one is `bg-active!`. */
export const THEME_STACKED = 'border rounded-box border-edge';
export const THEME_STACKED_BUTTON = 'hover:bg-hover transition-colors';
export const THEME_STACKED_ACTIVE = 'bg-active!';
/** The dropdown's button and its two icons: the dark one in light mode, the light one in dark. */
export const THEME_TRIGGER = 'cursor-pointer hover:opacity-80 transition';
export const THEME_TRIGGER_DARK = 'dark:hidden inline-flex';
export const THEME_TRIGGER_LIGHT = 'hidden dark:inline-flex dark:text-white text-black';
/** The chosen item of the dropdown. */
export const THEME_ITEM_CHOSEN = 'dark:bg-white/5 bg-black/5';

/** The variant drawn: dropdown when none is given; another name (null too) draws the box with nothing in it, as the view does. */
export function themeSwitcherVariant(variant: unknown): ThemeSwitcherVariant | null {
    if (variant === undefined) return 'dropdown';

    return variant === 'dropdown' || variant === 'stacked' || variant === 'inline' || variant === 'pullcord' ? variant : null;
}

/** The attribute that names the transition, as {{ $animation }} prints it. */
export function themeAnimationAttribute(animation: unknown): string {
    if (animation === undefined) return 'circle';
    if (animation === null || animation === false) return '';
    return animation === true ? '1' : String(animation);
}

export interface PullCordProps {
    ariaLabel?: unknown;
    noEntrance?: unknown;
    gravity?: unknown;
    damping?: unknown;
    iterations?: unknown;
    stretchMax?: unknown;
}

/** The cord's settings, as variants/pullcord.blade.php reads them: what is not filled is left to the defaults. */
export function pullCordSettings(props: PullCordProps, word: (text: string) => string = String): Required<Pick<PullCordOptions, 'ariaLabel' | 'noEntrance'>> & PullCordOptions {
    const settings: Required<Pick<PullCordOptions, 'ariaLabel' | 'noEntrance'>> & PullCordOptions = {
        ariaLabel: phpTruthy(props.ariaLabel) ? String(props.ariaLabel) : word('Pull the cord'),
        noEntrance: phpTruthy(props.noEntrance),
    };
    if (filledValue(props.gravity)) settings.gravity = phpFloat(props.gravity);
    if (filledValue(props.damping)) settings.damping = phpFloat(props.damping);
    if (filledValue(props.iterations)) settings.iterations = phpInt(props.iterations);
    if (filledValue(props.stretchMax)) settings.stretchMax = phpFloat(props.stretchMax);

    return settings;
}

export const PULLCORD = 'nk-pullcord';
export const PULLCORD_EMBEDDED = 'nk-pullcord--embedded';
export const PULLCORD_INNER = 'nk-pullcord-inner';
export const PULLCORD_DROP = 'nk-pullcord-inner--drop';
/** The rope at rest, before the script draws it. */
export const PULLCORD_REST_PATH = 'M 32 0 L 32 176';
export const PULLCORD_INK = 'var(--nk-pullcord-ink, var(--pullcord-ink, rgba(127, 127, 127, 0.45)))';
