import { componentDefault, roundedClass, shadowClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { cx, own } from './utils';

/**
 * The class lists of the Blade views, for the component packages. Every class is written
 * out in full, so Tailwind finds it in each package's dist.
 */

// resources/views/neura/spinner/index.blade.php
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

// resources/views/neura/modal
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
            'relative bg-surface-raised backdrop-blur-xl w-full',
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

// resources/views/neura/dialog
export const dialogPanelClass = (config: NeuraKitStyleConfig) =>
    cx(
        'relative bg-surface-raised backdrop-blur-xl max-w-md w-full p-6 border border-edge',
        roundedClass(componentDefault('dialog', 'rounded', config), config),
        shadowClass(componentDefault('dialog', 'shadow', config), config),
    );

// resources/views/neura/dialog-manager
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
        'relative bg-surface-raised backdrop-blur-xl w-full border border-edge overflow-hidden',
        roundedClass(componentDefault('dialog', 'rounded', config), config),
        shadowClass(componentDefault('dialog', 'shadow', config), config),
        own(DIALOG_SIZES, size ?? 'md', 'max-w-md'),
    );

export const dialogInputClass = (config: NeuraKitStyleConfig) =>
    cx(
        'w-full px-3 py-2 text-sm bg-surface-raised border border-edge-hover text-fg placeholder-neutral-400 dark:placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-primary-500/50 focus:border-transparent',
        roundedClass(componentDefault('input', 'rounded', config), config),
    );

// resources/views/neura/toast/item.blade.php
export const toastCardClass = (config: NeuraKitStyleConfig) =>
    cx(
        'nk-toast-card',
        roundedClass(componentDefault('toast', 'rounded', config), config),
        shadowClass(componentDefault('toast', 'shadow', config), config),
    );
