import { colVariables } from '../../laravel/resources/js/components/col-variables';
import {
    alertColor,
    avatarAutoColor,
    avatarColor,
    avatarSize,
    badgeColorClass,
    badgeSizeClass,
    calloutColor,
    componentDefault,
    iconStackColor,
    iconStackSize,
    navbarItem,
    roundedClass,
    shadowClass,
    type NeuraKitStyleConfig,
} from '@neura-kit/tokens';
import { cx, mbSubstr, own, phpFixed, phpFloat, phpFloatText, phpInt, phpIsNumeric, phpNumber, phpNumberFormat, phpLower, phpUpper } from './utils';

/**
 * The class lists of the Blade views, for the component packages. Every class is written
 * out in full, so Tailwind finds it in each package's dist.
 */

// packages/laravel/resources/views/neura/spinner/index.blade.php
export const SPINNER_SIZES: Record<string, string> = { xs: 'size-3', sm: 'size-4', md: 'size-6', lg: 'size-8', xl: 'size-10', '2xl': 'size-12', '3xl': 'size-16' };
export const SPINNER_LABEL_SIZES: Record<string, string> = { xs: 'text-xs', sm: 'text-sm', md: 'text-sm', lg: 'text-base', xl: 'text-lg', '2xl': 'text-xl', '3xl': 'text-2xl' };
export const SPINNER_COLORS: Record<string, string> = {
    primary: 'text-primary-500',
    secondary: 'text-neutral-500',
    success: 'text-green-500',
    danger: 'text-red-500',
    warning: 'text-yellow-500',
    info: 'text-blue-500',
    white: 'text-white',
    black: 'text-black dark:text-white',
    current: 'text-current',
};
export const SPINNER_SPEEDS: Record<string, string> = { slow: 'animate-[spin_1.5s_linear_infinite]', normal: 'animate-spin', fast: 'animate-[spin_0.5s_linear_infinite]' };
export const SPINNER_CONTAINERS: Record<string, string> = {
    top: 'inline-flex flex-col items-center gap-2',
    bottom: 'inline-flex flex-col-reverse items-center gap-2',
    left: 'inline-flex flex-row-reverse items-center gap-2',
    right: 'inline-flex flex-row items-center gap-2',
};
export const SPINNER_DOT_SIZES: Record<string, string> = { xs: 'size-1', sm: 'size-1.5', md: 'size-2', lg: 'size-2.5', xl: 'size-3', '2xl': 'size-3.5', '3xl': 'size-4' };
export const SPINNER_BAR_WIDTHS: Record<string, string> = { xs: 'w-0.5', sm: 'w-1', md: 'w-1.5', lg: 'w-2', xl: 'w-2.5', '2xl': 'w-3', '3xl': 'w-4' };
export const SPINNER_BAR_HEIGHTS: Record<string, string> = { xs: 'h-3', sm: 'h-4', md: 'h-6', lg: 'h-8', xl: 'h-10', '2xl': 'h-12', '3xl': 'h-16' };

/** The spinner's classes for its props, falling back as the Blade view does. */
export function spinnerClasses(props: { size: string; color: string; speed: string; labelPosition: string }) {
    return {
        size: own(SPINNER_SIZES, props.size, 'size-6'),
        color: own(SPINNER_COLORS, props.color, 'text-primary-500'),
        speed: own(SPINNER_SPEEDS, props.speed, 'animate-spin'),
        label: own(SPINNER_LABEL_SIZES, props.size, 'text-sm'),
        container: own(SPINNER_CONTAINERS, props.labelPosition, 'inline-flex flex-row items-center gap-2'),
        dot: own(SPINNER_DOT_SIZES, props.size, 'size-2'),
        bar: `${own(SPINNER_BAR_WIDTHS, props.size, 'w-1.5')} ${own(SPINNER_BAR_HEIGHTS, props.size, 'h-6')} bg-current rounded-sm animate-[scaleY_1s_ease-in-out_infinite] origin-bottom`,
    };
}

export const SPINNER_PATH = 'M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z';

// packages/laravel/resources/views/neura/modal
export const MODAL_WIDTHS: Record<string, string> = {
    xs: 'max-w-xs',
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '3xl': 'max-w-3xl',
    '4xl': 'max-w-4xl',
    '5xl': 'max-w-5xl',
    '6xl': 'max-w-6xl',
    '7xl': 'max-w-7xl',
    full: 'max-w-full',
};

export const MODAL_ALIGN: Record<string, string> = { left: 'justify-start', center: 'justify-center', right: 'justify-end', between: 'justify-between' };

/** The modal panel's classes and inline width: a size name, or any CSS length as `maxWidth`. */
export function modalPanel(config: NeuraKitStyleConfig, size: string | undefined, maxWidth: string | undefined) {
    const named = own(MODAL_WIDTHS, maxWidth || undefined);
    const width = maxWidth ? (named ?? '') : own(MODAL_WIDTHS, size, 'max-w-md');

    return {
        class: cx(
            'relative bg-surface-raised backdrop-blur-xl outline-none w-full',
            width,
            'border border-edge',
            roundedClass(componentDefault('modal', 'rounded', config), config),
            shadowClass(componentDefault('modal', 'shadow', config), config),
        ),
        maxWidth: maxWidth && !named ? maxWidth : undefined,
    };
}

export const modalFooterClass = (align: string | undefined) =>
    cx('flex items-center gap-3', own(MODAL_ALIGN, align, 'justify-end'), 'px-6 py-2 border-t border-edge');

// packages/laravel/resources/views/neura/dialog
export const dialogPanelClass = (config: NeuraKitStyleConfig) =>
    cx(
        'relative bg-surface-raised backdrop-blur-xl outline-none max-w-md w-full p-6 border border-edge',
        roundedClass(componentDefault('dialog', 'rounded', config), config),
        shadowClass(componentDefault('dialog', 'shadow', config), config),
    );

// packages/laravel/resources/views/neura/dialog-manager
export type DialogType = 'info' | 'success' | 'warning' | 'danger';
export type DialogIcon = 'information-circle' | 'check-circle' | 'exclamation-triangle' | 'exclamation-circle';

/** Per dialog type: the icon's disc, which icon, and its colour. */
export const DIALOG_TYPES: Record<DialogType, { bg: string; icon: DialogIcon; color: string }> = {
    info: { bg: 'bg-blue-100 dark:bg-blue-900/30', icon: 'information-circle', color: 'size-5 text-blue-500 dark:text-blue-400' },
    success: { bg: 'bg-green-100 dark:bg-green-900/30', icon: 'check-circle', color: 'size-5 text-green-500 dark:text-green-400' },
    warning: { bg: 'bg-amber-100 dark:bg-amber-900/30', icon: 'exclamation-triangle', color: 'size-5 text-amber-500 dark:text-amber-400' },
    danger: { bg: 'bg-red-100 dark:bg-red-900/30', icon: 'exclamation-circle', color: 'size-5 text-red-500 dark:text-red-400' },
};

export const DIALOG_SIZES: Record<string, string> = { xs: 'max-w-xs', sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-lg', xl: 'max-w-xl' };

export const dialogManagerPanelClass = (config: NeuraKitStyleConfig, size: string | undefined) =>
    cx(
        'relative bg-surface-raised backdrop-blur-xl outline-none w-full border border-edge overflow-hidden',
        roundedClass(componentDefault('dialog', 'rounded', config), config),
        shadowClass(componentDefault('dialog', 'shadow', config), config),
        own(DIALOG_SIZES, size ?? 'md', 'max-w-md'),
    );

export const dialogInputClass = (config: NeuraKitStyleConfig) =>
    cx(
        'w-full px-3 py-2 text-sm bg-surface-raised border border-edge-hover text-fg placeholder-neutral-400 dark:placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-primary-500/50 focus:border-transparent',
        roundedClass(componentDefault('input', 'rounded', config), config),
    );

// packages/laravel/resources/views/neura/toast/item.blade.php
export const toastCardClass = (config: NeuraKitStyleConfig) =>
    cx(
        'nk-toast-card',
        roundedClass(componentDefault('toast', 'rounded', config), config),
        shadowClass(componentDefault('toast', 'shadow', config), config),
    );

// packages/laravel/resources/views/neura/heading/index.blade.php
export const HEADING_LEVELS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const;
export const HEADING_SIZES: Record<string, string> = {
    xs: 'text-sm', sm: 'text-base', md: 'text-lg', lg: 'text-xl', xl: 'text-2xl', '2xl': 'text-3xl', '3xl': 'text-4xl',
    '4xl': 'text-5xl', '5xl': 'text-6xl', '6xl': 'text-7xl', '7xl': 'text-8xl', '8xl': 'text-9xl',
};
export const HEADING_ALIGN: Record<string, string> = { left: 'text-left', center: 'text-center', right: 'text-right' };
export const headingTag = (level: string | undefined) => ((HEADING_LEVELS as readonly string[]).includes(level ?? '') ? level : 'h2') as (typeof HEADING_LEVELS)[number];
export const headingClass = (size: string | undefined, align: string | undefined) =>
    cx('font-heading font-semibold text-neutral-900 dark:text-white tracking-heading', own(HEADING_SIZES, size ?? 'sm', 'text-base'), own(HEADING_ALIGN, align));

// packages/laravel/resources/views/neura/text and description: the same sizes and alignments
/** The element a component draws itself with, from its `as`: a tag name, or a div. */
export const elementTag = (as: string | undefined): string => (as !== undefined && /^[a-z][a-z0-9-]*$/.test(as) ? as : 'div');
export const TEXT_SIZES: Record<string, string> = { xs: 'text-xs', sm: 'text-sm', md: 'text-base', lg: 'text-lg', xl: 'text-xl', '2xl': 'text-2xl', '3xl': 'text-3xl', '4xl': 'text-4xl' };
export const TEXT_ALIGN: Record<string, string> = { left: 'text-left', center: 'text-center', right: 'text-right', justify: 'text-justify' };
export const TEXT_COLORS: Record<string, string> = { fg: 'text-fg', secondary: 'text-fg-secondary', muted: 'text-fg-muted', inherit: '' };
export interface TextOptions { as?: string; size?: string; align?: string; color?: string }
/**
 * A paragraph has a size and a colour of its own. Any other element (a span, a dt, a li) is a
 * part of the text around it, and looks like it until told otherwise.
 */
export function textClass(tone: 'text' | 'description', { as, size, align, color }: TextOptions): string {
    const paragraph = ['div', 'p'].includes(elementTag(as));
    const sized = size ?? (paragraph ? 'md' : 'inherit');

    return cx(
        own(TEXT_COLORS, color ?? (paragraph ? 'default' : 'inherit'), tone === 'text' ? 'text-neutral-700 dark:text-neutral-300' : 'text-neutral-500 dark:text-neutral-400'),
        ...(sized === 'inherit' ? [] : ['[:where(&)]:leading-relaxed', own(TEXT_SIZES, sized, 'text-sm')]),
        own(TEXT_ALIGN, align),
    );
}

// packages/laravel/resources/views/neura/kbd/index.blade.php
export const KBD_VARIANTS: Record<string, string> = { default: 'bg-surface-inset border-edge text-fg-muted', primary: 'bg-primary/10 border-primary/20 text-primary' };
export const KBD_SIZES: Record<string, string> = {
    xs: 'px-1 py-0.5 text-micro min-h-[16px]',
    sm: 'px-1.5 py-0.5 text-xs min-h-[20px]',
    md: 'px-2 py-1 text-xs min-h-[24px]',
    lg: 'px-2.5 py-1.5 text-sm min-h-[28px]',
};
export const kbdClass = (variant: string | undefined, size: string | undefined) =>
    `inline-flex items-center justify-center font-sans font-medium rounded border ${own(KBD_VARIANTS, variant ?? 'default', KBD_VARIANTS.default)} ${own(KBD_SIZES, size ?? 'md', KBD_SIZES.md)}`;

// packages/laravel/resources/views/neura/simple-table: the look of the cells is on the table and weighs
// nothing (:where), so any class on a cell, a row or a part wins over it.
export const SIMPLE_TABLE_CLASS = [
    'w-full text-left text-sm',
    '[:where(&>thead)]:text-xs [:where(&>thead)]:text-fg-muted [:where(&>thead>tr)]:border-b [:where(&>thead>tr)]:border-edge',
    '[:where(&>tbody)]:divide-y [:where(&>tbody)]:divide-edge [:where(&>tbody+tbody)]:border-t [:where(&>tbody+tbody)]:border-edge [:where(&>tbody>tr>*)]:text-fg',
    '[:where(&>*>tr>th)]:font-medium [:where(&>*>tr>:not(:first-child))]:pl-4 [:where(&>*>tr>:first-child)]:pl-5 [:where(&>*>tr>:not(:last-child))]:pr-4 [:where(&>*>tr>:last-child)]:pr-5',
].join(' ');
export const SIMPLE_TABLE_DENSITIES: Record<string, string> = {
    compact: '[:where(&>thead>tr>*)]:py-1.5 [:where(&>tbody>tr>*)]:py-1.5',
    normal: '[:where(&>thead>tr>*)]:py-2.5 [:where(&>tbody>tr>*)]:py-2.5',
    comfortable: '[:where(&>thead>tr>*)]:py-2.5 [:where(&>tbody>tr>*)]:py-3',
};
export const SIMPLE_TABLE_HOVER_CLASS = '[:where(&>tbody>tr)]:transition-colors [:where(&>tbody>tr)]:hover:bg-hover';
export const SIMPLE_TABLE_SCROLL_CLASS = 'relative overflow-x-auto';
export const SIMPLE_TABLE_ALIGN: Record<string, string> = { left: 'text-left', center: 'text-center', right: 'text-right' };
export const simpleTableClass = ({ density, hover }: { density?: string; hover?: boolean }) =>
    cx(SIMPLE_TABLE_CLASS, own(SIMPLE_TABLE_DENSITIES, density, SIMPLE_TABLE_DENSITIES.normal), hover && SIMPLE_TABLE_HOVER_CLASS);
export const simpleTableCellClass = ({ align, color }: { align?: string; color?: string }) => cx(own(TEXT_COLORS, color), own(SIMPLE_TABLE_ALIGN, align));

// packages/laravel/resources/views/neura/label, field and fieldset
export const LABEL_CLASS = 'text-sm [:where(&)]:text-start select-none [:where(&)]:text-neutral-900 [:where(&)]:dark:text-white';
/** Added when it has a `for`: a <label> is inline by itself. */
export const LABEL_FOR_CLASS = '[:where(&)]:block';
export const LABEL_REQUIRED_CLASS = 'text-red-600 dark:text-red-500 text-xs px-1 py-1';
export const fieldClass = (disabled: boolean) =>
    cx(
        'min-w-0 w-full',
        '[&>[data-slot=label]]:mb-2 text-start',
        '[&>[data-slot=label]:has(+[data-slot=description])]:mb-1.5',
        '[&>[data-slot=label]+[data-slot=description]]:mt-0',
        '[&>[data-slot=label]+[data-slot=description]]:mb-2',
        '[&>*:not([data-slot=label])+[data-slot=description]]:mt-2',
        '[&>[data-slot=error]]:mt-1.5',
        disabled && '[&>[data-slot=label]]:opacity-50',
        '[&:has([data-slot=control][disabled])>[data-slot=label]]:opacity-50',
    );
export const fieldsetClass = (config: NeuraKitStyleConfig) =>
    cx(
        'border border-edge p-5 text-start',
        roundedClass(componentDefault('fieldset', 'rounded', config), config),
        '[&>[data-slot=field]]:my-0 [&>[data-slot=field]:not(:first-of-type)]:my-2 [&>[data-slot=field]:not(:first-of-type)]:my-2',
    );
export const legendClass = (hidden: boolean) => cx('-ms-2 px-2 text-sm font-medium leading-6 text-neutral-950 dark:text-white', hidden && 'sr-only');

// packages/laravel/resources/views/neura/divider and separator
export const DIVIDER_ORIENTATIONS: Record<string, string> = { vertical: 'h-full w-px bg-edge', horizontal: 'w-full h-px bg-edge' };
export const separatorLineClass = (vertical: boolean, labelled: boolean) =>
    cx(
        'border-0',
        'bg-neutral-300 dark:bg-neutral-300/30',
        vertical ? 'mx-1' : 'my-1',
        vertical ? (labelled ? 'w-px grow' : 'w-px self-stretch shrink-0') : labelled ? 'h-px flex-1' : 'h-px w-full',
    );

// packages/laravel/resources/views/neura/spacer, container and section
export const SPACER_SIZES: Record<string, string> = { xs: 'h-2', sm: 'h-4', md: 'h-6', lg: 'h-8', xl: 'h-12', '2xl': 'h-16' };
export const CONTAINER_SIZES: Record<string, string> = {
    xs: 'max-w-xl', sm: 'max-w-2xl', md: 'max-w-4xl', lg: 'max-w-6xl', xl: 'max-w-7xl', '2xl': 'max-w-8xl', '3xl': 'max-w-9xl',
    '4xl': 'max-w-10xl', '5xl': 'max-w-11xl', '6xl': 'max-w-12xl', '7xl': 'max-w-13xl', '8xl': 'max-w-14xl', '9xl': 'max-w-15xl', full: 'max-w-full',
};
export const CONTAINER_DIRECTIONS: Record<string, string> = { horizontal: 'flex flex-row', vertical: 'flex flex-col', none: '' };
export const containerClass = (size: string | undefined, centered: boolean, direction: string | undefined) =>
    cx(
        size !== 'full' && 'w-full px-4 sm:px-6 lg:px-8',
        centered && 'mx-auto',
        own(CONTAINER_SIZES, size ?? 'default', 'max-w-5xl'),
        own(CONTAINER_DIRECTIONS, direction ?? 'none', ''),
    );
export const SECTION_SPACING: Record<string, string> = { none: '', sm: 'py-8', md: 'py-12', lg: 'py-16', xl: 'py-24' };
export const SECTION_VARIANTS: Record<string, string> = { muted: 'bg-surface-inset', bordered: 'border-y border-edge' };
export const sectionClass = (spacing: string | undefined, variant: string | undefined) => cx(own(SECTION_SPACING, spacing, ''), own(SECTION_VARIANTS, variant, ''));

// packages/laravel/resources/views/neura/card/index.blade.php
export const CARD_SIZES: Record<string, string> = {
    xs: 'max-w-xs', sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-lg', xl: 'max-w-xl', '2xl': 'max-w-2xl', '3xl': 'max-w-3xl',
    '4xl': 'max-w-4xl', '5xl': 'max-w-5xl', '6xl': 'max-w-6xl', '7xl': 'max-w-7xl', full: 'max-w-full',
};
export const CARD_PADDING: Record<string, string> = {
    none: '[:where(&)]:p-0',
    xs: '[:where(&)]:px-2 [:where(&)]:py-1',
    sm: '[:where(&)]:px-3 [:where(&)]:py-2',
    normal: '[:where(&)]:px-4 [:where(&)]:py-3',
    md: '[:where(&)]:px-5 [:where(&)]:py-4',
    lg: '[:where(&)]:px-6 [:where(&)]:py-5',
    xl: '[:where(&)]:px-8 [:where(&)]:py-6',
};
export const CARD_ROUNDED: Record<string, string> = {
    none: '[:where(&)]:rounded-none', sm: '[:where(&)]:rounded-sm', md: '[:where(&)]:rounded-md', lg: '[:where(&)]:rounded-lg',
    xl: '[:where(&)]:rounded-xl', '2xl': '[:where(&)]:rounded-2xl', '3xl': '[:where(&)]:rounded-3xl', full: '[:where(&)]:rounded-full',
};
const CARD_SHADOW_SM = 'shadow-[0_1px_3px_rgb(0_0_0/0.04),0_1px_2px_-1px_rgb(0_0_0/0.03)] dark:shadow-[0_1px_3px_rgb(0_0_0/0.3),0_1px_2px_-1px_rgb(0_0_0/0.2)]';
const CARD_SHADOW_LG = 'shadow-[0_10px_15px_-3px_rgb(0_0_0/0.05),0_4px_6px_-4px_rgb(0_0_0/0.04)] dark:shadow-[0_10px_15px_-3px_rgb(0_0_0/0.4),0_4px_6px_-4px_rgb(0_0_0/0.3)]';
export const CARD_SHADOWS: Record<string, string> = {
    none: '',
    xs: 'shadow-[0_1px_2px_rgb(0_0_0/0.04)] dark:shadow-[0_1px_2px_rgb(0_0_0/0.2)]',
    sm: CARD_SHADOW_SM,
    md: 'shadow-[0_4px_6px_-1px_rgb(0_0_0/0.05),0_2px_4px_-2px_rgb(0_0_0/0.04)] dark:shadow-[0_4px_6px_-1px_rgb(0_0_0/0.35),0_2px_4px_-2px_rgb(0_0_0/0.25)]',
    lg: CARD_SHADOW_LG,
    xl: 'shadow-[0_20px_25px_-5px_rgb(0_0_0/0.06),0_8px_10px_-6px_rgb(0_0_0/0.04)] dark:shadow-[0_20px_25px_-5px_rgb(0_0_0/0.45),0_8px_10px_-6px_rgb(0_0_0/0.3)]',
    '2xl': 'shadow-[0_25px_50px_-12px_rgb(0_0_0/0.15)] dark:shadow-[0_25px_50px_-12px_rgb(0_0_0/0.5)]',
    inner: 'shadow-[inset_0_2px_4px_rgb(0_0_0/0.04)] dark:shadow-[inset_0_2px_4px_rgb(0_0_0/0.2)]',
};
const CARD_DEFAULT = { bg: 'bg-surface', border: 'border border-black/[0.06] dark:border-white/[0.08] ring-1 ring-black/[0.02] dark:ring-white/[0.03]' };
export const CARD_VARIANTS: Record<string, { bg: string; border: string }> = {
    default: CARD_DEFAULT,
    outline: { bg: 'bg-transparent', border: 'border-2 border-black/[0.1] dark:border-white/[0.12]' },
    soft: { bg: 'bg-surface-inset', border: 'border border-black/[0.04] dark:border-white/[0.06]' },
    elevated: { bg: 'bg-surface', border: 'border border-black/[0.04] dark:border-white/[0.06] ring-1 ring-black/[0.02] dark:ring-white/[0.03]' },
    flat: { bg: 'bg-neutral-50 dark:bg-white/[0.03]', border: 'border-0' },
    ghost: { bg: 'bg-transparent', border: 'border-0' },
};
/** Per colour: the soft background, the outline border, the plain border and the text. */
export const CARD_COLORS: Record<string, { soft: string; outline: string; border: string; text: string }> = {
    primary: { soft: 'bg-primary-50 dark:bg-primary-950', outline: 'border-2 border-primary-500 dark:border-primary-400', border: 'border border-primary-200 dark:border-primary-800', text: 'text-primary-900 dark:text-primary-100' },
    secondary: { soft: 'bg-surface-inset', outline: 'border-2 border-neutral-500 dark:border-neutral-400', border: 'border border-edge', text: 'text-fg' },
    success: { soft: 'bg-green-50 dark:bg-green-950', outline: 'border-2 border-green-500 dark:border-green-400', border: 'border border-green-200 dark:border-green-800', text: 'text-green-900 dark:text-green-100' },
    danger: { soft: 'bg-red-50 dark:bg-red-950', outline: 'border-2 border-red-500 dark:border-red-400', border: 'border border-red-200 dark:border-red-800', text: 'text-red-900 dark:text-red-100' },
    warning: { soft: 'bg-yellow-50 dark:bg-yellow-950', outline: 'border-2 border-yellow-500 dark:border-yellow-400', border: 'border border-yellow-200 dark:border-yellow-800', text: 'text-yellow-900 dark:text-yellow-100' },
    info: { soft: 'bg-blue-50 dark:bg-blue-950', outline: 'border-2 border-blue-500 dark:border-blue-400', border: 'border border-blue-200 dark:border-blue-800', text: 'text-blue-900 dark:text-blue-100' },
};

/** The card's classes, in the view's order; rounded and shadow default to `neura_config('card', …)`. */
export function cardClass(props: { size?: string; variant?: string; color?: string; padding?: string; shadow?: string; rounded?: string }, config: NeuraKitStyleConfig) {
    const variant = props.variant ?? 'default';
    const rounded = props.rounded ?? componentDefault('card', 'rounded', config);
    const shadow = props.shadow ?? componentDefault('card', 'shadow', config);
    let { bg, border } = own(CARD_VARIANTS, variant, CARD_DEFAULT);
    const color = props.color ? own(CARD_COLORS, props.color) : undefined;
    if (color) {
        bg = variant === 'soft' ? color.soft : variant === 'ghost' ? 'bg-transparent' : 'bg-surface';
        border = variant === 'outline' || variant === 'bordered' ? color.outline : color.border;
    }
    const shadowClass = variant === 'elevated' && shadow === 'sm' ? CARD_SHADOW_LG : own(CARD_SHADOWS, shadow === null || shadow === undefined ? '' : String(shadow), CARD_SHADOW_SM);

    return cx(
        bg,
        border,
        own(CARD_PADDING, props.padding ?? 'normal', CARD_PADDING.normal),
        own(CARD_ROUNDED, rounded === null || rounded === undefined ? '' : String(rounded), '[:where(&)]:rounded-lg'),
        shadowClass,
        own(CARD_SIZES, props.size ?? 'full', 'max-w-full'),
        color?.text,
    );
}

// packages/laravel/resources/views/neura/alerts/index.blade.php
export const ALERT_CLASS = 'border px-4 py-2 text-neutral-900 dark:text-neutral-100';
export const ALERT_STACKING = '[&:has([data-slot=alert-heading]+[data-slot=alert-content])>[data-slot=alert-heading]]:mb-2 [&:has([data-slot=alert-content]+[data-slot=alert-actions])>[data-slot=alert-content]]:mb-2';
/** The container, the icon colour and the icon a type gives: `color` wins over `type`, as in the view. */
export function alertStyles(props: { type?: string; color?: string; rounded?: string; shadow?: string }, config: NeuraKitStyleConfig) {
    const colors = alertColor(props.color ?? props.type ?? componentDefault('alert', 'type', config) ?? 'info');
    const rounded = props.rounded ?? componentDefault('alert', 'rounded', config);
    const shadow = props.shadow ?? componentDefault('alert', 'shadow', config);

    return {
        class: cx(ALERT_CLASS, roundedClass(rounded ?? 'md', config), shadowClass(shadow ?? 'none', config), colors.container ?? '', ALERT_STACKING),
        iconColor: colors.icon ?? 'text-blue-500',
        iconName: (colors.iconName ?? 'information-circle') as DialogIcon,
    };
}

// packages/laravel/resources/views/neura/callout: the heading and the link colour by the variant the callout
// was given (@aware), primary when none, without the config default the callout applies.
export const CALLOUT_HEADING_ICON: Record<string, string> = {
    secondary: 'text-secondary-600 dark:text-secondary-400',
    success: 'text-success-600 dark:text-success-400',
    warning: 'text-warning-600 dark:text-warning-400',
    danger: 'text-danger-600 dark:text-danger-400',
    info: 'text-info-600 dark:text-info-400',
};
export const CALLOUT_HEADING_ICON_DEFAULT = 'text-primary-600 dark:text-primary-400';
export const CALLOUT_LINK: Record<string, string> = {
    secondary: 'text-secondary-700 hover:text-secondary-900 dark:text-secondary-300 dark:hover:text-secondary-100',
    success: 'text-success-700 hover:text-success-900 dark:text-success-300 dark:hover:text-success-100',
    warning: 'text-warning-700 hover:text-warning-900 dark:text-warning-300 dark:hover:text-warning-100',
    danger: 'text-danger-700 hover:text-danger-900 dark:text-danger-300 dark:hover:text-danger-100',
    info: 'text-info-700 hover:text-info-900 dark:text-info-300 dark:hover:text-info-100',
};
export const CALLOUT_LINK_DEFAULT = 'text-primary-700 hover:text-primary-900 dark:text-primary-300 dark:hover:text-primary-100';
export function calloutStyles(variant: string | undefined, inline: boolean, config: NeuraKitStyleConfig) {
    const colors = calloutColor(variant ?? componentDefault('callout', 'variant', config), config);

    return {
        class: cx(
            'border p-4',
            roundedClass(componentDefault('callout', 'rounded', config), config),
            shadowClass(componentDefault('callout', 'shadow', config), config),
            colors.container ?? '',
            inline ? 'flex items-start gap-3' : 'space-y-3',
        ),
        iconClass: cx('size-5', colors.icon ?? ''),
    };
}

// packages/laravel/resources/views/neura/error/index.blade.php
export const ERROR_CLASS = '[&>[data-slot=icon]]:!text-red-600 [&>[data-slot=icon]]:dark:!text-red-400 mt-2 text-sm text-red-600 dark:text-red-400 flex items-start gap-2';
/** Arr::wrap(), array_unique() and array_filter(): no repeats, no '' or '0'. */
export function errorMessages(messages: string | readonly string[] | null | undefined): string[] {
    const list = messages === null || messages === undefined ? [] : typeof messages === 'string' ? [messages] : [...messages];

    return [...new Set(list.map(String))].filter((message) => message !== '' && message !== '0');
}

// packages/laravel/resources/views/neura/avatar
export const AVATAR_BADGE_POSITIONS: Record<string, string> = {
    'top left': '-top-1 -left-1',
    'top right': '-top-1 -right-1',
    'bottom left': '-bottom-1 -left-1',
    'bottom right': '-bottom-1 -right-1',
};
export const AVATAR_GROUP_CLASS = 'flex isolate *:not-first:-ml-2 **:ring-white **:dark:ring-neutral-900 **:data-[slot=avatar]:dark:bg-surface **:[data-slot=avatar]:ring-4 **:[data-slot=avatar]:[data-size=sm]:ring-2 **:[data-slot=avatar]:[data-size=xs]:ring-2';

/** The initials the view takes from a name: two words give two capitals, one word a capital and a small letter. */
export function avatarInitials(name: string, single: boolean): string {
    const parts = name.replace(/^[ \t\n\r\0\x0B]+|[ \t\n\r\0\x0B]+$/g, '').split(' ');
    if (single) return phpUpper(mbSubstr(parts[0] ?? '', 0, 1));
    const words = parts.filter((part) => part !== '' && part !== '0');
    if (words.length > 1) return phpUpper(mbSubstr(words[0] as string, 0, 1) + mbSubstr(words[1] as string, 0, 1));
    if (words.length === 1) return phpUpper(mbSubstr(words[0] as string, 0, 1)) + phpLower(mbSubstr(words[0] as string, 1, 1));

    return '';
}

export interface AvatarStyleProps {
    size?: string;
    color?: string;
    colorSeed?: string;
    rounded?: string;
    shadow?: string;
    circle?: boolean;
    href?: string;
    className?: string;
    iconClass?: string;
    slotClass?: string;
    badgeColor?: string;
    badgeVariant?: string;
    badgePosition?: string;
    badgeClass?: string;
}

/** The classes of <neura::avatar>; `seed` is what `color="auto"` hashes when no colorSeed is given. */
export function avatarStyles(props: AvatarStyleProps, seed: string, config: NeuraKitStyleConfig) {
    const size = props.size ?? (componentDefault('avatar', 'size', config) as string | undefined);
    const sizes = avatarSize(size ?? 'md');
    let color = props.color ?? (componentDefault('avatar', 'color', config) as string | undefined);
    if (color === 'auto') color = avatarAutoColor(props.colorSeed ?? seed);
    const rounded = props.circle ? 'rounded-full' : roundedClass(props.rounded ?? componentDefault('avatar', 'rounded', config), config);

    return {
        size,
        // Rounded as what it holds. Stacked (a group, or a row with -space-x-*), it is opaque under its colour.
        root: cx('relative inline-flex', rounded, 'dark:[[class*=-space-x-]>&]:bg-surface'),
        container: cx(
            'relative flex items-center justify-center overflow-hidden',
            rounded,
            shadowClass(props.shadow ?? componentDefault('avatar', 'shadow', config), config),
            'transition-all duration-fast ease-standard',
            'ring-1 ring-black/5 dark:ring-white/10',
            props.href && 'hover:shadow-md hover:ring-black/10 dark:hover:ring-white/15',
            sizes.container ?? 'size-10 shrink-0 text-sm',
            avatarColor(color ?? 'neutral'),
            props.className,
        ),
        icon: cx('text-current opacity-90', sizes.icon ?? 'size-6', props.iconClass),
        initials: cx('select-none font-semibold tracking-tight', props.slotClass),
        badge: cx(
            'absolute z-10',
            'ring-2 ring-white dark:ring-neutral-900',
            'transition-transform duration-fast ease-standard',
            'flex items-center justify-center tabular-nums',
            own(AVATAR_BADGE_POSITIONS, props.badgePosition, '-bottom-1 -right-1'),
            badgeColorClass(props.badgeColor ?? 'secondary', props.badgeVariant ?? 'solid', config),
            badgeSizeClass('xs', true),
            'rounded-full',
            props.badgeClass,
        ),
    };
}

// packages/laravel/resources/views/neura/icon-stack/index.blade.php
export function iconStackStyles(props: { size?: string; color?: string; className?: string; iconClass?: string }, config: NeuraKitStyleConfig) {
    const size = props.size ?? (componentDefault('icon-stack', 'size', config) as string | undefined);
    const sizes = iconStackSize(size, config);
    const colors = iconStackColor(props.color ?? componentDefault('icon-stack', 'color', config), config);

    return {
        size,
        container: cx('relative inline-block', sizes.container ?? 'h-20 w-18', colors.frame ?? 'text-fg', props.className),
        content: cx(
            'pointer-events-none absolute top-[58%] left-[71%] flex -translate-x-1/2 -translate-y-1/2 scale-x-90 -skew-y-26 items-center justify-center',
            colors.content ?? 'text-fg-muted',
        ),
        icon: cx(sizes.icon ?? 'size-6', props.iconClass),
    };
}
export const ICON_STACK_BADGE_CLASS = 'absolute top-[38%] left-[84%] z-10 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center';

// packages/laravel/resources/views/neura/empty-state/index.blade.php
export const EMPTY_STATE_SIZES: Record<string, { container: string; icon: string; iconWrapper: string; title: string; description: string; gap: string }> = {
    sm: { container: 'py-6 px-4', icon: 'size-10', iconWrapper: 'size-16', title: 'text-base', description: 'text-sm', gap: 'gap-3' },
    md: { container: 'py-12 px-6', icon: 'size-12', iconWrapper: 'size-20', title: 'text-lg', description: 'text-sm', gap: 'gap-4' },
    lg: { container: 'py-16 px-8', icon: 'size-16', iconWrapper: 'size-28', title: 'text-2xl', description: 'text-base', gap: 'gap-5' },
};
export const EMPTY_STATE_VARIANTS: Record<string, (rounded: string, shadow: string) => string> = {
    bordered: (rounded) => cx('border border-dashed border-edge bg-surface-inset', rounded),
    card: (rounded, shadow) => cx('border border-edge bg-surface', rounded, shadow),
    ghost: () => 'bg-transparent',
};
export function emptyStateStyles(size: string | undefined, variant: string | undefined, compact: boolean, config: NeuraKitStyleConfig) {
    const sizes = own(EMPTY_STATE_SIZES, size, EMPTY_STATE_SIZES.md as (typeof EMPTY_STATE_SIZES)[string]);
    const rounded = roundedClass(componentDefault('empty-state', 'rounded', config), config);
    const shadow = shadowClass(componentDefault('empty-state', 'shadow', config), config);
    const variantClass = own(EMPTY_STATE_VARIANTS, variant)?.(rounded, shadow) ?? '';

    return {
        sizes,
        class: cx('flex flex-col items-center justify-center text-center', sizes.container, sizes.gap, variantClass, !compact && 'max-w-md mx-auto'),
    };
}

// packages/laravel/resources/views/neura/skeleton/index.blade.php
export const SKELETON_VARIANTS: Record<string, string> = {
    text: 'h-4', heading: 'h-6', title: 'h-8', paragraph: 'h-3', avatar: '', circle: '', button: 'h-10', card: '', image: '', badge: 'h-6',
};
export const SKELETON_WIDTHS: Record<string, string> = {
    full: 'w-full', '3/4': 'w-3/4', '1/2': 'w-1/2', '1/3': 'w-1/3', '1/4': 'w-1/4', xs: 'w-16', sm: 'w-24', md: 'w-32', lg: 'w-48', xl: 'w-64',
};
export const SKELETON_HEIGHTS: Record<string, string> = { xs: 'h-4', sm: 'h-6', md: 'h-8', lg: 'h-12', xl: 'h-16', '2xl': 'h-24' };
/** The avatar and circle shapes, by height. */
export const SKELETON_ROUND_SIZES: Record<string, string> = { xs: 'w-8 h-8', sm: 'w-10 h-10', md: 'w-12 h-12', lg: 'w-16 h-16', xl: 'w-20 h-20' };
export function skeletonStyles(props: { variant?: string; width?: string; height?: string; rounded?: string; animate?: boolean }, config: NeuraKitStyleConfig) {
    const variant = props.variant ?? 'text';
    const round = variant === 'avatar' || variant === 'circle';
    const rounded = props.rounded !== undefined && props.rounded.trim() !== ''
        ? roundedClass(props.rounded, config)
        : ['avatar', 'circle', 'badge'].includes(variant)
          ? 'rounded-full'
          : ['button', 'card', 'image'].includes(variant)
            ? roundedClass(componentDefault('skeleton', 'rounded', config), config)
            : undefined;
    const style: Record<string, string> = {};
    if (props.width && own(SKELETON_WIDTHS, props.width) === undefined) style.width = props.width;
    if (props.height && own(SKELETON_HEIGHTS, props.height) === undefined) style.height = props.height;

    return {
        class: cx(
            'bg-surface-inset',
            own(SKELETON_VARIANTS, variant, 'h-4'),
            rounded,
            own(SKELETON_WIDTHS, props.width),
            own(SKELETON_HEIGHTS, props.height),
            round ? own(SKELETON_ROUND_SIZES, props.height, 'w-12 h-12') : undefined,
            props.animate !== false && 'animate-pulse',
        ),
        style,
    };
}

// packages/laravel/resources/views/neura/progress/index.blade.php. `bg-stripes` and the indeterminate
// animation are in the kit CSS (packages/laravel/resources/css/themes/progress.css).
export const PROGRESS_SIZES: Record<string, string> = { xs: 'h-1', sm: 'h-1.5', md: 'h-2.5', lg: 'h-4', xl: 'h-5', '2xl': 'h-6' };
export const PROGRESS_TEXT_SIZES: Record<string, string> = { xs: 'text-xs', sm: 'text-xs', md: 'text-sm', lg: 'text-sm', xl: 'text-base', '2xl': 'text-base' };
export const PROGRESS_ROUNDED: Record<string, string> = { none: 'rounded-none', sm: 'rounded-sm', md: 'rounded-md', lg: 'rounded-lg', full: 'rounded-full' };
export const PROGRESS_TRACKS: Record<string, string> = { default: 'bg-surface-inset dark:bg-white/[0.08]', soft: 'bg-surface-inset dark:bg-white/[0.08]', bordered: 'bg-transparent border border-edge' };
export const PROGRESS_BARS: Record<string, string> = {
    primary: 'bg-primary-500',
    secondary: 'bg-neutral-500',
    success: 'bg-green-500',
    danger: 'bg-red-500',
    warning: 'bg-yellow-500',
    info: 'bg-blue-500',
    gradient: 'bg-gradient-to-r from-primary-500 to-purple-500',
    'gradient-success': 'bg-gradient-to-r from-green-400 to-emerald-500',
    'gradient-danger': 'bg-gradient-to-r from-red-400 to-rose-500',
    'gradient-warning': 'bg-gradient-to-r from-yellow-400 to-orange-500',
    'gradient-info': 'bg-gradient-to-r from-blue-400 to-cyan-500',
};
export const PROGRESS_VALUE_COLORS: Record<string, string> = {
    primary: 'text-primary-600 dark:text-primary-400',
    secondary: 'text-fg-secondary',
    success: 'text-green-600 dark:text-green-400',
    danger: 'text-red-600 dark:text-red-400',
    warning: 'text-yellow-600 dark:text-yellow-400',
    info: 'text-blue-600 dark:text-blue-400',
};
export interface ProgressStyleProps {
    value?: number;
    max?: number;
    size?: string;
    variant?: string;
    color?: string;
    rounded?: string;
    animated?: boolean;
    striped?: boolean;
    indeterminate?: boolean;
}
export function progressStyles(props: ProgressStyleProps, config: NeuraKitStyleConfig) {
    const value = props.value ?? 0;
    const max = props.max ?? 100;
    const percentage = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
    const rounded = own(PROGRESS_ROUNDED, String(props.rounded ?? componentDefault('progress', 'rounded', config) ?? ''), 'rounded-full');
    const text = own(PROGRESS_TEXT_SIZES, props.size ?? 'md', 'text-sm');
    const animation = props.indeterminate ? 'animate-[progress-indeterminate_1.5s_ease-in-out_infinite]' : props.animated ? 'transition-all duration-spring ease-spring' : '';
    const valueClass = cx(text, 'font-medium', own(PROGRESS_VALUE_COLORS, props.color ?? 'primary', 'text-primary-600 dark:text-primary-400'));

    return {
        value,
        max,
        width: `${phpNumber(percentage)}%`,
        shown: `${Math.round(percentage)}%`,
        label: cx(text, 'font-medium text-fg-secondary'),
        valueClass,
        track: cx('flex-1', own(PROGRESS_SIZES, props.size ?? 'md', 'h-2.5'), rounded, own(PROGRESS_TRACKS, props.variant ?? 'default', PROGRESS_TRACKS.default), 'overflow-hidden'),
        bar: cx('h-full', props.indeterminate && 'w-1/3', own(PROGRESS_BARS, props.color ?? 'primary', 'bg-primary-500'), rounded, props.striped && 'bg-stripes', animation),
    };
}

// packages/laravel/resources/views/neura/navbar
export const NAVBAR_CLASS = 'flex items-center gap-x-2 py-1 px-2';
export function navbarItemClass(variant: string | undefined, config: NeuraKitStyleConfig) {
    const styles = navbarItem(variant ?? componentDefault('navbar', 'variant', config), config);

    return cx(styles.base ?? '', styles.active ?? '', styles.hover ?? '', styles.icon ?? '', styles.badge ?? '');
}
/**
 * url($href) === url()->current(): `href` against the page's address, without its query or
 * a trailing slash. False on the server, and for no `href` (Blade's url(null) is no address).
 */
export function isCurrentPage(href: string | undefined, page: { href: string; origin: string; pathname: string; protocol: string } | undefined = typeof location === 'undefined' ? undefined : location): boolean {
    if (href === undefined || page === undefined || !/^https?:$/.test(page.protocol)) return false;
    const strip = (url: string) => url.replace(/\/+$/, '');
    try {
        return strip(new URL(href, page.href).href) === strip(page.origin + page.pathname);
    } catch {
        return false;
    }
}

/**
 * An image that failed before the page's script ran (rendered on the server, then
 * hydrated) fired its error event to no one: it is complete with no size. decode() tells it
 * from an image that has no size of its own (an SVG), which decodes.
 */
export function brokenAlready(image: HTMLImageElement | null, broken: () => void): void {
    if (!image || !image.complete || image.naturalWidth !== 0) return;
    if (typeof image.decode === 'function') image.decode().catch(broken);
    else broken();
}

// packages/laravel/resources/views/neura/box/index.blade.php, packages/laravel/resources/views/neura/stack/index.blade.php.
/** A width, or a position, in the class the caller passes: it wins over the prop. */
const hasWidth = (incoming: string) => /(^|\s)(w|size)-/.test(incoming);
const hasPosition = (incoming: string) => /(^|\s)(relative|absolute|fixed|sticky)(\s|$)/.test(incoming);
export const LAYOUT_POSITIONS: Record<string, string> = { relative: 'relative', absolute: 'absolute', fixed: 'fixed', sticky: 'sticky' };
/** The box's and the stack's `rounded`: 4xl to 9xl as the views write them (the theme has no such radius). */
export const LAYOUT_ROUNDED: Record<string, string> = {
    none: 'rounded-none', sm: 'rounded-sm', md: 'rounded-md', lg: 'rounded-lg', xl: 'rounded-xl', '2xl': 'rounded-2xl', '3xl': 'rounded-3xl', '4xl': 'rounded-4xl',
    '5xl': 'rounded-5xl', '6xl': 'rounded-6xl', '7xl': 'rounded-7xl', '8xl': 'rounded-8xl', '9xl': 'rounded-9xl', full: 'rounded-full',
};
export const BOX_GAPS: Record<string, string> = { none: 'gap-0', xs: 'gap-1', sm: 'gap-2', lg: 'gap-4', xl: 'gap-5' };
export const BOX_PADDING: Record<string, string> = { none: 'p-0', xs: 'p-2', sm: 'p-3', lg: 'p-6', xl: 'p-8' };
export const BOX_VARIANTS: Record<string, string> = {
    bordered: 'border border-edge rounded-lg',
    muted: 'bg-surface-inset rounded-lg',
    card: 'bg-surface border border-edge rounded-lg shadow-sm',
};
export const BOX_WIDTHS: Record<string, string> = { auto: 'w-auto', full: 'w-full', fit: 'w-fit', sm: 'w-64 max-w-full', md: 'w-96 max-w-full', lg: 'w-[32rem] max-w-full', xl: 'w-[40rem] max-w-full' };
export const BOX_DISPLAYS: Record<string, string> = { flex: 'flex', inline: 'inline-block', 'inline-flex': 'inline-flex', grid: 'grid' };
export interface BoxOptions { padding?: string; variant?: string; width?: string; gap?: string; display?: string; direction?: string; position?: string; rounded?: string }
export function boxClass({ padding = 'default', variant = 'default', width = 'auto', gap = 'default', display = 'block', direction = 'vertical', position, rounded }: BoxOptions, incoming = ''): string {
    return cx(
        own(BOX_DISPLAYS, display, 'block'),
        // flex-col or flex-row only for display flex (not inline-flex), as the view has it.
        display === 'flex' ? (direction === 'horizontal' ? 'flex-row' : 'flex-col') : undefined,
        hasPosition(incoming) ? undefined : own(LAYOUT_POSITIONS, position, 'static'),
        hasWidth(incoming) ? undefined : own(BOX_WIDTHS, width),
        own(BOX_PADDING, padding, 'p-4'),
        own(BOX_VARIANTS, variant, ''),
        own(LAYOUT_ROUNDED, rounded),
        own(BOX_GAPS, gap, 'gap-3'),
    );
}

export const STACK_DISPLAYS: Record<string, string> = { 'inline-flex': 'inline-flex', block: 'block', grid: 'grid', contents: 'contents' };
export const STACK_GAPS: Record<string, string> = { none: 'gap-0', xs: 'gap-1', sm: 'gap-2', lg: 'gap-6', xl: 'gap-8' };
export const STACK_PADDING: Record<string, string> = { none: 'p-0', xs: 'p-1', sm: 'p-2', md: 'p-4', lg: 'p-6', xl: 'p-8' };
export const STACK_MARGIN: Record<string, string> = { none: 'm-0', xs: 'm-1', sm: 'm-2', md: 'm-4', lg: 'm-6', xl: 'm-8' };
export const STACK_ALIGN: Record<string, string> = { start: 'items-start', center: 'items-center', end: 'items-end', stretch: 'items-stretch' };
export const STACK_JUSTIFY: Record<string, string> = { start: 'justify-start', center: 'justify-center', end: 'justify-end', between: 'justify-between', around: 'justify-around' };
export interface StackOptions { align?: string; direction?: string; gap?: string; justify?: string; padding?: string; margin?: string; rounded?: string; display?: string; position?: string; width?: string }
/**
 * The stack's classes. As in the view, a class the caller passes wins over the matching
 * prop: a `gap-…` in it drops `gap`, `items-…` drops `align`, and so on. `full` fills its
 * row, and a vertical one does the same with its children; with `auto` and `fit`, the stack
 * and its children keep the width they would have without it.
 */
export function stackClass({ align = 'center', direction = 'vertical', gap = 'md', justify, padding, margin, rounded, display = 'flex', position, width = 'full' }: StackOptions, incoming: string): string {
    const flex = display === 'flex' || display === 'inline-flex';
    const has = {
        gap: incoming.includes('gap-'),
        align: incoming.includes('items-'),
        justify: incoming.includes('justify-'),
        padding: /\bp[trblxy]?-\d+/.test(incoming),
        margin: /\bm[trblxy]?-\d+/.test(incoming),
        rounded: incoming.includes('rounded'),
    };

    return cx(
        own(STACK_DISPLAYS, display, 'flex'),
        hasPosition(incoming) ? undefined : own(LAYOUT_POSITIONS, position, 'static'),
        hasWidth(incoming) || display === 'contents' ? undefined : own({ auto: '', fit: 'w-fit' }, width, 'w-full'),
        flex ? (direction === 'horizontal' ? 'flex-row' : 'flex-col') : undefined,
        has.gap || !(flex || display === 'grid') ? undefined : own(STACK_GAPS, gap, 'gap-4'),
        has.padding || padding == null ? undefined : own(STACK_PADDING, padding),
        has.margin || margin == null ? undefined : own(STACK_MARGIN, margin),
        has.rounded || rounded == null ? undefined : own(LAYOUT_ROUNDED, rounded),
        has.align || !flex ? undefined : own(STACK_ALIGN, align),
        has.justify || !flex || justify == null ? undefined : own(STACK_JUSTIFY, justify),
        direction === 'vertical' && display !== 'contents' && width !== 'auto' && width !== 'fit' ? '[&>*:not([class*="w-"])]:w-full' : undefined,
    );
}

// packages/laravel/resources/views/neura/grid/index.blade.php
export const GRID_GAPS: Record<string, string> = { none: 'gap-0', xs: 'gap-1', sm: 'gap-2', lg: 'gap-6', xl: 'gap-8' };
export const GRID_ALIGN: Record<string, string> = { start: 'items-start', center: 'items-center', end: 'items-end' };
export const GRID_JUSTIFY: Record<string, string> = { start: 'justify-items-start', center: 'justify-items-center', end: 'justify-items-end' };
// Written out in full: Tailwind reads the names in the code, and one put together from a prop
// (`lg:grid-cols-${lg}`) is in no stylesheet.
const GRID_COLUMNS = {
    base: 'grid-cols-1 grid-cols-2 grid-cols-3 grid-cols-4 grid-cols-5 grid-cols-6 grid-cols-7 grid-cols-8 grid-cols-9 grid-cols-10 grid-cols-11 grid-cols-12',
    sm: 'sm:grid-cols-1 sm:grid-cols-2 sm:grid-cols-3 sm:grid-cols-4 sm:grid-cols-5 sm:grid-cols-6 sm:grid-cols-7 sm:grid-cols-8 sm:grid-cols-9 sm:grid-cols-10 sm:grid-cols-11 sm:grid-cols-12',
    md: 'md:grid-cols-1 md:grid-cols-2 md:grid-cols-3 md:grid-cols-4 md:grid-cols-5 md:grid-cols-6 md:grid-cols-7 md:grid-cols-8 md:grid-cols-9 md:grid-cols-10 md:grid-cols-11 md:grid-cols-12',
    lg: 'lg:grid-cols-1 lg:grid-cols-2 lg:grid-cols-3 lg:grid-cols-4 lg:grid-cols-5 lg:grid-cols-6 lg:grid-cols-7 lg:grid-cols-8 lg:grid-cols-9 lg:grid-cols-10 lg:grid-cols-11 lg:grid-cols-12',
    xl: 'xl:grid-cols-1 xl:grid-cols-2 xl:grid-cols-3 xl:grid-cols-4 xl:grid-cols-5 xl:grid-cols-6 xl:grid-cols-7 xl:grid-cols-8 xl:grid-cols-9 xl:grid-cols-10 xl:grid-cols-11 xl:grid-cols-12',
    xxl: '2xl:grid-cols-1 2xl:grid-cols-2 2xl:grid-cols-3 2xl:grid-cols-4 2xl:grid-cols-5 2xl:grid-cols-6 2xl:grid-cols-7 2xl:grid-cols-8 2xl:grid-cols-9 2xl:grid-cols-10 2xl:grid-cols-11 2xl:grid-cols-12',
};
const GRID_STARTS = 'col-start-1 col-start-2 col-start-3 col-start-4 col-start-5 col-start-6 col-start-7 col-start-8 col-start-9 col-start-10 col-start-11 col-start-12 col-start-13';
const GRID_ENDS = 'col-end-1 col-end-2 col-end-3 col-end-4 col-end-5 col-end-6 col-end-7 col-end-8 col-end-9 col-end-10 col-end-11 col-end-12 col-end-13';
const nameAt = (names: string, place: number): string => names.split(' ')[place - 1];
type Breakpoint = number | string | null | undefined;
/** The value as a place among `max`, or null: a number of columns, or a line of the grid. */
const placeIn = (value: Breakpoint, max: number): number | null => {
    const place = value != null && phpIsNumeric(value) ? phpInt(value) : 0;

    return place >= 1 && place <= max ? place : null;
};
/** The columns a list of tracks sets, or a number past the classes: they go in the element's own style. */
export function gridTemplate(cols: number | string = '1', responsive = true): string | undefined {
    if (cols === 'auto-fit' || cols === 'auto-fill' || cols === 'auto') return undefined;
    // As CSS writes it or as Tailwind does: "repeat(3, 1fr)", "[200px_1fr]".
    if (typeof cols === 'string' && /\[|repeat|minmax/.test(cols)) return cols.replace(/^\[([^[\]]*)\]$/, '$1').replaceAll('_', ' ');

    return !responsive && phpIsNumeric(cols) && phpInt(cols) > 12 ? `repeat(${phpInt(cols)}, minmax(0, 1fr))` : undefined;
}
/** The view's columns: one on a phone, then what was asked for, or a step towards it. */
export function gridColumns(cols: number | string, responsive: boolean, breakpoints: { sm?: Breakpoint; md?: Breakpoint; lg?: Breakpoint; xl?: Breakpoint; xxl?: Breakpoint }): string {
    if (cols === 'auto-fit') return 'grid-cols-[repeat(auto-fit,minmax(0,1fr))]';
    if (cols === 'auto-fill') return 'grid-cols-[repeat(auto-fill,minmax(0,1fr))]';
    if (cols === 'auto') return 'grid-cols-[repeat(auto-fit,minmax(min-content,1fr))]';
    if (gridTemplate(cols, responsive)) return '';
    const count = phpIsNumeric(cols) ? phpInt(cols) : 0;
    if (count <= 0) return 'grid-cols-1';
    if (!responsive) return nameAt(GRID_COLUMNS.base, count);

    const sm = placeIn(breakpoints.sm ?? (count >= 2 ? 2 : null), 12);
    const md = placeIn(breakpoints.md ?? (count >= 6 ? 3 : count >= 2 ? 2 : null), 12);
    const lg = placeIn(breakpoints.lg ?? count, 12);
    const xl = placeIn(breakpoints.xl, 12);
    const xxl = placeIn(breakpoints.xxl, 12);

    return cx(
        'grid-cols-1',
        sm !== null && sm !== 1 && nameAt(GRID_COLUMNS.sm, sm),
        md !== null && md !== sm && nameAt(GRID_COLUMNS.md, md),
        lg !== null && nameAt(GRID_COLUMNS.lg, lg),
        xl !== null && nameAt(GRID_COLUMNS.xl, xl),
        xxl !== null && nameAt(GRID_COLUMNS.xxl, xxl),
    );
}
export interface GridOptions { cols?: number | string; gap?: string; responsive?: boolean; align?: string; justify?: string; colStart?: number | string; colEnd?: number | string; sm?: Breakpoint; md?: Breakpoint; lg?: Breakpoint; xl?: Breakpoint; /** From 1536px (Blade's `2xl`). */ xxl?: Breakpoint }
export function gridClass({ cols = '1', gap = 'md', responsive = true, align = 'stretch', justify = 'stretch', colStart, colEnd, sm, md, lg, xl, xxl }: GridOptions, incoming = ''): string {
    const start = placeIn(colStart, 13);
    const end = placeIn(colEnd, 13);

    return cx(
        'grid',
        gridColumns(cols, responsive, { sm, md, lg, xl, xxl }),
        // As in the stack, a gap or an alignment in the class wins over the prop.
        incoming.includes('gap-') ? undefined : own(GRID_GAPS, gap, 'gap-4'),
        /(^|\s)(place-)?items-/.test(incoming) ? undefined : own(GRID_ALIGN, align, 'items-stretch'),
        /(^|\s)(justify|place)-items-/.test(incoming) ? undefined : own(GRID_JUSTIFY, justify, 'justify-items-stretch'),
        start !== null && nameAt(GRID_STARTS, start),
        end !== null && nameAt(GRID_ENDS, end),
    );
}

// packages/laravel/resources/views/neura/col/index.blade.php. The kit CSS (`.col-dynamic`) reads where
// the column sits from the variables in `style`, and its lines from the data attributes.
export interface ColOptions { /** Columns, or "full" for the whole grid. */ span?: number | string; start?: number | string; end?: number | string; /** False: one span at every width, on a phone too. */ responsive?: boolean; sm?: number | string; md?: number | string; lg?: number | string; xl?: number | string; /** From 1536px (Blade's `2xl`). */ xxl?: number | string; rowSpan?: number | string; rowStart?: number | string; rowEnd?: number | string }
export function colAttributes({ span, start, end, responsive = true, sm, md, lg, xl, xxl, rowSpan, rowStart, rowEnd }: ColOptions): { className: string; data: Record<string, string>; style: Record<string, string> } {
    const entries: Array<[string, number | string | undefined]> = [
        ['data-col-span', span], ['data-col-start', start], ['data-col-end', end], ['data-responsive', responsive ? 'true' : 'false'],
        ['data-sm', sm], ['data-md', md], ['data-lg', lg], ['data-xl', xl], ['data-2xl', xxl], ['data-row-span', rowSpan], ['data-row-start', rowStart], ['data-row-end', rowEnd],
    ];
    const data = Object.fromEntries(entries.filter(([, value]) => value != null).map(([name, value]) => [name, String(value)]));
    const dynamic = [span, sm, md, lg, xl, xxl, start, end, rowSpan, rowStart, rowEnd].some((value) => value != null);

    return {
        className: cx(span === 'auto' && 'col-auto', start === 'auto' && 'col-start-auto', end === 'auto' && 'col-end-auto', rowSpan === 'auto' && 'row-auto', dynamic && 'col-dynamic'),
        data,
        style: colVariables({ span, start, end, sm, md, lg, xl, '2xl': xxl, rowSpan, rowStart, rowEnd }),
    };
}

// packages/laravel/resources/views/neura/form/index.blade.php
/** The method the form element takes, and the one Laravel reads from _method (PUT, PATCH, DELETE). */
export function formMethod(method: string): { method: 'GET' | 'POST'; spoofed: boolean } {
    const upper = method.toUpperCase();
    return { method: upper === 'GET' ? 'GET' : 'POST', spoofed: ['PUT', 'PATCH', 'DELETE'].includes(upper) };
}

// packages/laravel/resources/views/neura/brand/index.blade.php
export const BRAND_ALIGN: Record<string, string> = { center: 'justify-center', right: 'justify-end' };
export const brandClass = (align: string) =>
    cx('group', 'flex items-center gap-x-3', 'transition-opacity hover:opacity-80', 'text-fg', own(BRAND_ALIGN, align, 'justify-start'), 'in-[[data-collapsed]_[data-slot=sidebar]]:justify-center');
/** Only the sidebar folds: a brand in the header keeps its name. */
export const BRAND_NAME_CLASS = 'font-medium text-lg tracking-heading whitespace-nowrap transition-opacity in-[[data-collapsed]_[data-slot=sidebar]]:sr-only';
/** Without a logo, the collapsed rail shows the name's first letter. */
export const BRAND_INITIAL_CLASS = 'hidden font-medium text-lg uppercase in-[[data-collapsed]_[data-slot=sidebar]]:block';
export const brandInitial = (name: string): string => [...name.trim()][0] ?? '';
/** Beside a name the image adds nothing to read: it is silent unless it was given an `alt`. */
export const brandLogoAlt = (alt: string | undefined, named: boolean): string => (alt?.trim() ? `${alt} Logo` : named ? '' : 'Logo');

// packages/laravel/resources/views/neura/bars/index.blade.php, packages/laravel/resources/views/neura/sparkline/index.blade.php
export const BARS_GAPS: Record<string, string> = { none: 'gap-0', xs: 'gap-0.5', sm: 'gap-1.5', md: 'gap-2.5', lg: 'gap-4' };
export const BARS_ROUNDED: Record<string, string> = { none: 'rounded-none', sm: 'rounded-t-sm', md: 'rounded-t-md', lg: 'rounded-t-lg', full: 'rounded-t-full' };
export const BARS_SOLID: Record<string, string> = {
    primary: 'bg-primary-500', secondary: 'bg-neutral-500', success: 'bg-green-500', danger: 'bg-red-500', warning: 'bg-yellow-500', info: 'bg-blue-500', fg: 'bg-fg',
};
export const BARS_SOFT: Record<string, string> = {
    primary: 'bg-primary-500/25 dark:bg-primary-400/35', secondary: 'bg-neutral-500/25 dark:bg-neutral-400/35', success: 'bg-green-500/25 dark:bg-green-400/35',
    danger: 'bg-red-500/25 dark:bg-red-400/35', warning: 'bg-yellow-500/25 dark:bg-yellow-400/35', info: 'bg-blue-500/25 dark:bg-blue-400/35', fg: 'bg-fg/25 dark:bg-fg/35',
};
/** A bar as the chart takes it: a number, [value, label], or { value, label, color }. */
export type BarDatum = number | string | readonly unknown[] | { value?: unknown; label?: unknown; color?: unknown; [index: number]: unknown };
export interface BarsOptions { gap?: string; color?: string; rounded?: string; min?: number | string; max?: number | string | null; variant?: string }
export function barsModel(data: readonly BarDatum[] | unknown, { gap = 'sm', color = 'primary', rounded = 'sm', min = 0, max = null, variant = 'solid' }: BarsOptions) {
    const table = variant === 'soft' ? BARS_SOFT : BARS_SOLID;
    const items = (Array.isArray(data) ? data : []).map((item: unknown) => {
        if (item !== null && typeof item === 'object') {
            const row = item as Record<string | number, unknown>;
            return { value: phpFloat(row.value ?? row[0] ?? 0), label: (row.label ?? row[1] ?? null) as string | number | null, color: (row.color ?? null) as string | null };
        }
        return { value: phpIsNumeric(item) ? phpFloat(item) : 0, label: null, color: null };
    });
    const values = items.map((item) => item.value);
    const top = max !== null && max !== undefined ? phpFloat(max) : values.length ? Math.max(Math.max(...values), 1) : 1;
    const bottom = phpFloat(min);
    const range = top - bottom <= 0 ? 1 : top - bottom;

    return {
        className: `flex w-full items-end ${own(BARS_GAPS, gap, 'gap-1.5')}`,
        count: items.length,
        bars: items.map((item) => {
            const share = Math.max(0, Math.min(100, ((item.value - bottom) / range) * 100));
            const value = Number.isInteger(item.value) ? String(Math.trunc(item.value) || 0) : phpNumberFormat(item.value, 1);
            const label = item.label === null || item.label === '' || item.label === 0 || item.label === '0' ? null : String(item.label);
            return {
                height: `${phpFloatText(share)}%`,
                className: cx('block w-full', own(BARS_ROUNDED, rounded, 'rounded-t-sm'), (item.color && own(table, item.color)) || own(table, color, table.primary), 'transition-[height] duration-spring ease-spring'),
                value,
                label,
                title: (label !== null ? `${label}: ` : '') + phpFloatText(item.value),
            };
        }),
    };
}

export const SPARK_STROKES: Record<string, string> = {
    primary: 'stroke-primary-500', secondary: 'stroke-neutral-500', success: 'stroke-green-500', danger: 'stroke-red-500', warning: 'stroke-yellow-500', info: 'stroke-blue-500', fg: 'stroke-fg',
};
export const SPARK_DOTS: Record<string, string> = {
    primary: 'fill-primary-500', secondary: 'fill-neutral-500', success: 'fill-green-500', danger: 'fill-red-500', warning: 'fill-yellow-500', info: 'fill-blue-500', fg: 'fill-fg',
};
export const SPARK_TONES: Record<string, string> = {
    primary: 'text-primary-500', secondary: 'text-neutral-500', success: 'text-green-500', danger: 'text-red-500', warning: 'text-yellow-500', info: 'text-blue-500', fg: 'text-fg',
};
export interface SparklineOptions { width?: number | string; height?: number | string; color?: string; strokeWidth?: number | string; curve?: string; dotRadius?: number | string; min?: number | string | null; max?: number | string | null }
/** The sparkline's geometry, written as the view writes it (sprintf('%.2f') in the paths). */
export function sparklineModel(data: readonly unknown[] | unknown, { width = 120, height = 32, color = 'primary', strokeWidth = 1.75, curve = 'smooth', dotRadius = 2, min = null, max = null }: SparklineOptions) {
    const values = (Array.isArray(data) ? data : []).filter(phpIsNumeric).map(phpFloat);
    const count = values.length;
    const w = Math.max(1, phpFloat(width));
    const h = Math.max(1, phpFloat(height));
    const pad = Math.max(phpFloat(strokeWidth), phpFloat(dotRadius)) + 1;
    const innerW = Math.max(1, w - pad * 2);
    const innerH = Math.max(1, h - pad * 2);
    const low = min !== null && min !== undefined ? phpFloat(min) : count ? Math.min(...values) : 0;
    let high = max !== null && max !== undefined ? phpFloat(max) : count ? Math.max(...values) : 1;
    // `$dataMax === $dataMin`: with no values both are ints (0 and 1), never equal.
    if (count && high === low) high = low + 1;
    const points = values.map((value, i) => [pad + (count === 1 ? innerW / 2 : (i / (count - 1)) * innerW), pad + innerH - ((value - low) / (high - low)) * innerH] as const);
    const f = (value: number) => phpFixed(value, 2);
    let line = '';
    let area = '';
    if (count === 1) {
        const [x, y] = points[0];
        line = `M ${f(x)} ${f(y)}`;
        area = `M ${f(x)} ${f(h - pad)} L ${f(x)} ${f(y)} L ${f(x)} ${f(h - pad)} Z`;
    } else if (count > 1) {
        if (curve === 'smooth') {
            line = `M ${f(points[0][0])} ${f(points[0][1])}`;
            for (let i = 0; i < count - 1; i++) {
                const [x0, y0] = points[i];
                const [x1, y1] = points[i + 1];
                const middle = (x0 + x1) / 2;
                line += ` C ${f(middle)} ${f(y0)}, ${f(middle)} ${f(y1)}, ${f(x1)} ${f(y1)}`;
            }
        } else {
            line = 'M ' + points.map(([x, y]) => `${f(x)} ${f(y)}`).join(' L ');
        }
        area = line + ` L ${f(points[count - 1][0])} ${f(h - pad)} L ${f(points[0][0])} ${f(h - pad)} Z`;
    }

    return {
        count,
        width: phpFloatText(w),
        height: phpFloatText(h),
        low,
        high,
        line,
        area,
        dots: points.map(([x, y]) => [phpFloatText(x), phpFloatText(y)] as const),
        tone: own(SPARK_TONES, color, SPARK_TONES.primary),
        stroke: own(SPARK_STROKES, color, SPARK_STROKES.primary),
        dot: own(SPARK_DOTS, color, SPARK_DOTS.primary),
    };
}
/** A prop the view prints as it came: a float as PHP writes it, a string untouched. */
export const asWritten = (value: number | string) => (typeof value === 'number' ? phpFloatText(value) : value);

// packages/laravel/resources/views/neura/file-diff/index.blade.php
export interface DiffRow { old?: number | string | null; cur?: number | string | null; new?: number | string | null; type?: string | null; text?: unknown }
export const DIFF_ROW_CLASSES: Record<string, string> = { add: 'nk-diff-row-add', del: 'nk-diff-row-del' };
export const DIFF_SIGNS: Record<string, string> = { add: '+', del: '-' };
export function diffModel(rows: readonly DiffRow[] | null | undefined) {
    const lines = (rows ?? [])
        .filter((row) => row && filledText(row.text))
        .map((row) => ({
            old: row.old ?? null,
            cur: row.cur ?? row.new ?? null,
            type: 'type' in row ? (row.type ?? null) : 'ctx',
            text: typeof row.text === 'number' && !Number.isInteger(row.text) ? phpFloatText(row.text) : String(row.text),
        }));

    return {
        lines: lines.map((line) => ({ ...line, className: cx('nk-diff-row', own(DIFF_ROW_CLASSES, line.type ?? undefined, '')), sign: own(DIFF_SIGNS, line.type ?? undefined, '') })),
        added: lines.filter((line) => line.type === 'add').length,
        removed: lines.filter((line) => line.type === 'del').length,
    };
}
const filledText = (value: unknown) => value !== null && value !== undefined && (typeof value !== 'string' || value.trim() !== '') && !(Array.isArray(value) && value.length === 0);
/** The view's file icon (code brackets), inlined there. */
export const DIFF_ICON_PATH = 'M17.25 6.75 22.5 12l-5.25 5.25m-10.5 0L1.5 12l5.25-5.25m7.5-3-4.5 16.5';

// packages/laravel/resources/views/neura/image-generation/index.blade.php
export const IMAGE_BOXES: Record<string, { w: number; h: number; label: string }> = {
    portrait: { w: 200, h: 260, label: '768 × 1024' },
    landscape: { w: 280, h: 180, label: '1024 × 768' },
    square: { w: 220, h: 220, label: '1024 × 1024' },
};
export const imageBox = (aspect: string) => own(IMAGE_BOXES, aspect, IMAGE_BOXES.square);
/** (int) round(0.67 * min(w, h)): the glow's size. */
export const imageGlow = (box: { w: number; h: number }) => Math.round(0.67 * Math.min(box.w, box.h));

// packages/laravel/resources/views/neura/contribution-graph/index.blade.php
export const GRAPH_CELLS: Record<string, string> = { sm: 'size-2', lg: 'size-3.5' };
export const GRAPH_WEEKDAY_ROWS: Record<string, string> = { sm: 'h-2', lg: 'h-3.5' };
export const GRAPH_GAPS: Record<string, string> = { sm: 'gap-0.5', lg: 'gap-1' };
export const GRAPH_LEVELS: Record<string, readonly string[]> = {
    primary: ['bg-neutral-200 dark:bg-white/[0.06]', 'bg-primary-900/35 dark:bg-primary-950', 'bg-primary-700/70 dark:bg-primary-800', 'bg-primary-500', 'bg-primary-400'],
    emerald: ['bg-neutral-200 dark:bg-white/[0.06]', 'bg-emerald-900/40 dark:bg-emerald-950', 'bg-emerald-700/80 dark:bg-emerald-800', 'bg-emerald-500', 'bg-emerald-400'],
    green: ['bg-neutral-200 dark:bg-white/[0.06]', 'bg-green-900/45 dark:bg-green-950', 'bg-green-700/80 dark:bg-green-800', 'bg-green-500', 'bg-green-400'],
};
/** The cell radius from the graph's `rounded` (PackResolver::rounded()), as the view picks it. */
export function graphCellRadius(rounded: string, config: NeuraKitStyleConfig): string {
    const radius = roundedClass(rounded, config) ?? '';
    return radius.includes('rounded-none') ? 'rounded-none' : radius.includes('rounded-full') ? 'rounded-sm' : 'rounded-[2px]';
}
export function graphStyles(props: { color?: string | null; size?: string | null; rounded?: string | null; thresholds?: readonly number[] | null; showLegend?: boolean | null; showMonths?: boolean | null; showWeekdays?: boolean | null; showTotal?: boolean | null }, config: NeuraKitStyleConfig) {
    const configured = (key: string) => componentDefault('contribution-graph', key, config) as unknown;
    const color = props.color || (configured('color') as string) || 'green';
    const size = props.size || (configured('size') as string) || 'md';
    const thresholds = Array.isArray(props.thresholds) && props.thresholds.length ? [...props.thresholds] : ((configured('thresholds') as number[] | null) || [1, 3, 6, 10]);
    const flag = (value: boolean | null | undefined, key: string) => value ?? Boolean(configured(key) ?? true);

    return {
        color,
        thresholds,
        showLegend: flag(props.showLegend, 'showLegend'),
        showMonths: flag(props.showMonths, 'showMonths'),
        showWeekdays: flag(props.showWeekdays, 'showWeekdays'),
        showTotal: flag(props.showTotal, 'showTotal'),
        cell: own(GRAPH_CELLS, size, 'size-2.5'),
        weekdayRow: own(GRAPH_WEEKDAY_ROWS, size, 'h-2.5'),
        gap: own(GRAPH_GAPS, size, 'gap-[3px]'),
        radius: graphCellRadius(props.rounded || (configured('rounded') as string) || 'sm', config),
        levels: own(GRAPH_LEVELS, color, GRAPH_LEVELS.green),
    };
}

/** <neura::popup>'s sizes. */
export const POPUP_SIZES: Record<string, { padding: string; text: string; minWidth: string; maxHeight: string }> = {
    xs: { padding: 'p-1', text: 'text-xs', minWidth: 'min-w-28', maxHeight: 'max-h-64' },
    sm: { padding: 'p-1', text: 'text-sm', minWidth: 'min-w-44', maxHeight: 'max-h-72' },
    md: { padding: 'p-1.5', text: 'text-sm', minWidth: 'min-w-56', maxHeight: 'max-h-80' },
    lg: { padding: 'p-2', text: 'text-sm', minWidth: 'min-w-64', maxHeight: 'max-h-96' },
};
