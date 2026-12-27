import { componentDefault, input as inputPack, roundedClass, shadowClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { cx, own } from './utils';
import { transitionClasses, type Stage } from './presence';

/**
 * <neura::checkbox>, <neura::radio.group> and <neura::switch>: their classes and their state,
 * for the component packages. Every class is written out in full, so Tailwind finds it in
 * each package's dist. The order is the views' (Arr::toCssClasses, keys in place).
 */

const colors = inputPack.color;

// packages/laravel/resources/views/neura/checkbox/indicator.blade.php
const CHECKBOX_SIZES: Record<string, string> = { xs: 'size-4', sm: 'size-[18px]', md: 'size-5', lg: 'size-6', xl: 'size-7' };
const CHECKBOX_ICON_SIZES: Record<string, string> = { xs: 'size-2.5', sm: 'size-3', md: 'size-3.5', lg: 'size-4', xl: 'size-5' };

export interface CheckboxLook {
    size?: string;
    invalid?: boolean;
    disabled?: boolean;
}

/** The box the check draws in (data-slot="checkbox-indicator"). */
export function checkboxIndicatorClass({ size, invalid, disabled }: CheckboxLook, config: NeuraKitStyleConfig): string {
    const palette = colors.checkbox;

    return cx(
        'flex items-center justify-center border overflow-hidden appearance-none',
        'bg-transparent',
        'disabled:cursor-not-allowed disabled:opacity-50',
        'transition-all duration-fast ease-standard',
        'shadow-none disabled:shadow-none',
        'focus:ring-offset-0 focus:outline-none',
        own(CHECKBOX_SIZES, size, 'size-5'),
        roundedClass(componentDefault('checkbox', 'rounded', config), config),
        !invalid && palette.border,
        !invalid && palette.focus,
        invalid && palette.invalid,
        !disabled && !invalid && 'hover:border-neutral-400 dark:hover:border-white/30',
        palette.checked,
        palette.indeterminate,
    );
}

/** The check and the dash: micro icons up to md, mini ones from lg. */
export const checkboxIconClass = (size: string | undefined) => cx(own(CHECKBOX_ICON_SIZES, size, 'size-3.5'), 'text-white', 'transition-all duration-fast ease-standard');
export const checkboxIconMini = (size: string | undefined) => size === 'lg' || size === 'xl';

// Heroicons micro (16×16) and mini (20×20), as <neura::icon> draws them.
export const CHECK_MICRO_PATH =
    'M12.416 3.37592C12.7607 3.60568 12.8538 4.07134 12.624 4.41598L7.62404 11.916C7.4994 12.1029 7.2975 12.2242 7.0739 12.2463C6.8503 12.2684 6.62855 12.1892 6.46967 12.0303L3.46967 9.03029C3.17678 8.73739 3.17678 8.26252 3.46967 7.96963C3.76256 7.67673 4.23744 7.67673 4.53033 7.96963L6.88343 10.3227L11.376 3.58393C11.6057 3.23929 12.0714 3.14616 12.416 3.37592Z';
export const MINUS_MICRO_PATH = 'M3.75 7.25C3.33579 7.25 3 7.58579 3 8C3 8.41421 3.33579 8.75 3.75 8.75L12.25 8.75C12.6642 8.75 13 8.41421 13 8C13 7.58579 12.6642 7.25 12.25 7.25H3.75Z';
export const CHECK_MINI_PATH =
    'M16.7045 4.15347C17.034 4.4045 17.0976 4.87509 16.8466 5.20457L8.84657 15.7046C8.71541 15.8767 8.51627 15.9838 8.30033 15.9983C8.08439 16.0129 7.87271 15.9334 7.71967 15.7804L3.21967 11.2804C2.92678 10.9875 2.92678 10.5126 3.21967 10.2197C3.51256 9.92682 3.98744 9.92682 4.28033 10.2197L8.17351 14.1129L15.6534 4.29551C15.9045 3.96603 16.3751 3.90243 16.7045 4.15347Z';
export const MINUS_MINI_PATH = 'M4 10C4 9.58579 4.33579 9.25 4.75 9.25L15.25 9.25C15.6642 9.25 16 9.58579 16 10C16 10.4142 15.6642 10.75 15.25 10.75L4.75 10.75C4.33579 10.75 4 10.4142 4 10Z';
/** The tick the pills draw inline (24×24, stroked). */
export const PILL_CHECK_PATH = 'M5 13l4 4L19 7';

/** The check's x-transition:enter; it has no leave classes, so it waits out its own transition. */
export const CHECK_MOTION = {
    enter: 'transition-all duration-fast ease-standard',
    enterFrom: 'opacity-0 scale-50',
    enterTo: 'opacity-100 scale-100',
    leave: '',
    leaveFrom: '',
    leaveTo: '',
};

/**
 * The class of an element with an x-transition at a stage: Alpine adds only the classes it
 * lacks, and takes those off again.
 */
export function stagedClass(base: string, stage: Stage, motion: typeof CHECK_MOTION = CHECK_MOTION): string {
    return [...new Set(`${base} ${transitionClasses(stage, motion)}`.split(/\s+/).filter(Boolean))].join(' ');
}

// packages/laravel/resources/views/neura/checkbox/label.blade.php
const CHECKBOX_LABEL_SIZES: Record<string, string> = { xs: 'text-xs', sm: 'text-sm', md: 'text-sm', lg: 'text-base', xl: 'text-lg' };
export const checkboxLabelClass = (size: string | undefined) =>
    cx('text-sm select-none', '[:where(&)]:text-fg', '[:where(&)]:text-start', 'whitespace-nowrap', own(CHECKBOX_LABEL_SIZES, size, 'text-sm'));

// packages/laravel/resources/views/neura/checkbox/variant/default.blade.php
export const CHECKBOX_DEFAULT_CLASS = 'grid text-start grid-cols-[auto_1fr] gap-x-3 gap-y-1';
export const CHECKBOX_ROW_CLASS = 'grid grid-cols-subgrid col-span-2 items-center  ';
export const CHECKBOX_DESCRIPTION_CLASS = 'text-sm text-fg-muted col-start-2';

// packages/laravel/resources/views/neura/checkbox/variant/pill.blade.php
const PILL_SIZES: Record<string, string> = {
    xs: 'px-2 py-0.5 text-xs gap-1',
    sm: 'px-2.5 py-1 text-xs gap-1.5',
    md: 'px-3 py-1.5 text-sm gap-1.5',
    lg: 'px-4 py-2 text-sm gap-2',
    xl: 'px-5 py-2.5 text-base gap-2',
};
const PILL_ICON_SIZES: Record<string, string> = { xs: 'size-3', sm: 'size-3', lg: 'size-4', xl: 'size-4' };

export const checkboxPillClass = ({ size, disabled, invalid }: CheckboxLook) =>
    cx(
        'inline-flex items-center justify-center font-medium transition-all duration-fast ease-standard select-none cursor-pointer',
        'rounded-full border',
        'bg-transparent border-neutral-200 dark:border-white/[0.12] text-fg-secondary',
        'hover:bg-neutral-50 dark:hover:bg-white/[0.04] hover:border-neutral-300 dark:hover:border-white/[0.18]',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/25 focus-visible:ring-offset-1 dark:focus-visible:ring-offset-neutral-950',
        own(PILL_SIZES, size, 'px-3 py-1.5 text-sm gap-1.5'),
        'data-[checked]:bg-primary-50 dark:data-[checked]:bg-primary-500/[0.12] data-[checked]:text-primary-700 dark:data-[checked]:text-primary-300 data-[checked]:border-primary-200 dark:data-[checked]:border-primary-500/25',
        disabled && 'opacity-50 cursor-not-allowed pointer-events-none',
        invalid && !disabled && colors.checkbox.invalid,
    );
export const checkboxPillIconClass = (size: string | undefined) => `${own(PILL_ICON_SIZES, size, 'size-3.5')} shrink-0`;

// packages/laravel/resources/views/neura/checkbox/variant/card.blade.php
const CARD_PADDING: Record<string, string> = {
    xs: 'px-3 py-2 gap-3',
    sm: 'px-3.5 py-2.5 gap-3',
    md: 'px-4 py-3 gap-4',
    lg: 'px-5 py-4 gap-4',
    xl: 'px-6 py-5 gap-5',
};

export const checkboxCardClass = ({ size, disabled, invalid }: CheckboxLook) =>
    cx(
        'isolate grid grid-cols-[auto_1fr_auto] items-center transition-all duration-fast ease-standard cursor-pointer select-none',
        'rounded-xl border',
        'bg-transparent',
        'border-neutral-200 dark:border-white/[0.10]',
        'hover:bg-neutral-50/60 dark:hover:bg-white/[0.03] hover:border-neutral-300 dark:hover:border-white/[0.15]',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/25 focus-visible:ring-offset-1 dark:focus-visible:ring-offset-neutral-950',
        own(CARD_PADDING, size, 'px-4 py-3 gap-4'),
        'data-[checked]:bg-primary-50/40 dark:data-[checked]:bg-primary-500/[0.05] data-[checked]:border-primary-200 dark:data-[checked]:border-white/[0.10]',
        disabled && 'opacity-50 cursor-not-allowed pointer-events-none',
        invalid && !disabled && colors.checkbox.invalid,
    );
export const CHECKBOX_CARD_ICON_BOX =
    'flex items-center justify-center size-9 rounded-lg bg-neutral-100 dark:bg-white/[0.06] text-fg-secondary shrink-0 transition-colors duration-fast ease-standard';
export const CHECKBOX_CARD_ICON_BOX_ON = '!bg-primary-100 dark:!bg-primary-500/10 !text-primary-600 dark:!text-primary-400';
export const CHECKBOX_CARD_TEXT = 'flex flex-col gap-0.5 min-w-0';
export const CHECKBOX_CARD_LABEL = 'font-medium text-fg text-sm leading-tight';
export const CHECKBOX_CARD_DESCRIPTION = 'text-xs text-fg-muted leading-relaxed';

// packages/laravel/resources/views/neura/checkbox/group.blade.php
const GROUP_CLASSES: Record<string, string> = { pills: 'flex gap-2 flex-wrap', cards: 'flex flex-col gap-2' };
export const checkboxGroupClass = (variant: string | undefined) =>
    own(
        GROUP_CLASSES,
        variant,
        '[&>[data-slot=checkbox-wrapper]:not(:first-child)]:mt-3 [&>[data-slot=checkbox-wrapper]:has([data-slot=checkbox-description])+[data-slot=checkbox-wrapper]]:mt-4',
    );

/** A group's values once a box is ticked or unticked: added at the end, or taken out. */
export function toggledValues(values: readonly string[], value: string, checked: boolean): string[] {
    if (checked) return values.includes(value) ? [...values] : [...values, value];

    return values.filter((each) => each !== value);
}

/** What the checkbox's control says: aria-checked and the data-* the classes read. */
export function checkboxState(checked: boolean, mixed: boolean) {
    return {
        'aria-checked': mixed ? 'mixed' : checked ? 'true' : 'false',
        ...(checked && !mixed ? { 'data-checked': 'true' } : {}),
        ...(mixed ? { 'data-indeterminate': 'true' } : {}),
    } as const;
}

// packages/laravel/resources/views/neura/radio/indicator.blade.php
export const radioIndicatorClass = () =>
    cx(
        'relative shrink-0 size-[18px] rounded-full border transition-all duration-fast ease-standard',
        'bg-transparent',
        colors.radio.border,
        "after:content-[''] after:absolute after:size-[7px] after:rounded-full after:top-1/2 after:left-1/2 after:-translate-x-1/2 after:-translate-y-1/2 after:opacity-0 after:scale-50 after:transition-all after:duration-fast after:ease-standard",
        colors.radio.dot,
    );

// packages/laravel/resources/views/neura/radio/item.blade.php
const inputRounded = (config: NeuraKitStyleConfig) => roundedClass(componentDefault('input', 'rounded', config), config);

/** From the keyboard alone: on the dot, else on the item itself (a card has its own). */
const RADIO_DOT_FOCUS =
    'peer-focus-visible:[&_[data-slot=radio-item-indicator]]:border-primary-500 peer-focus-visible:[&_[data-slot=radio-item-indicator]]:ring-2 peer-focus-visible:[&_[data-slot=radio-item-indicator]]:ring-primary-500/25 dark:peer-focus-visible:[&_[data-slot=radio-item-indicator]]:border-primary-400 dark:peer-focus-visible:[&_[data-slot=radio-item-indicator]]:ring-primary-400/25';
const RADIO_FOCUS = 'peer-focus-visible:ring-2 peer-focus-visible:ring-primary-500/25 peer-focus-visible:ring-offset-1 dark:peer-focus-visible:ring-offset-neutral-950';

export function radioLabelClass(variant: string | undefined, indicator: boolean, config: NeuraKitStyleConfig): string {
    const plain = variant !== 'segmented' && variant !== 'cards' && variant !== 'pills';

    return cx(
        'flex-1 cursor-pointer text-sm font-medium flex items-center gap-3 transition-all duration-fast ease-standard select-none',
        'text-fg-secondary hover:text-fg',
        'peer-disabled:opacity-50 peer-disabled:cursor-not-allowed',
        'peer-checked:[&_[data-slot=radio-item-indicator]]:bg-primary-500 dark:peer-checked:[&_[data-slot=radio-item-indicator]]:bg-primary-500',
        'peer-checked:[&_[data-slot=radio-item-indicator]]:border-primary-500 dark:peer-checked:[&_[data-slot=radio-item-indicator]]:border-primary-500',
        'peer-checked:[&_[data-slot=radio-item-indicator]]:after:opacity-100 peer-checked:[&_[data-slot=radio-item-indicator]]:after:scale-100',
        'peer-checked:[&_[data-slot=radio-item-indicator]]:shadow-sm',
        variant === 'segmented' && 'text-fg-muted hover:text-fg p-2 peer-checked:bg-white dark:peer-checked:bg-white/[0.08] hover:bg-neutral-50 dark:hover:bg-white/[0.06]',
        variant === 'pills' &&
            'px-3 py-1.5 rounded-full border border-neutral-200 dark:border-white/[0.12] bg-transparent text-fg-secondary hover:bg-neutral-50 dark:hover:bg-white/[0.04] hover:border-neutral-300 dark:hover:border-white/[0.18] peer-checked:bg-primary-50 dark:peer-checked:bg-primary-500/[0.12] peer-checked:text-primary-700 dark:peer-checked:text-primary-300 peer-checked:border-primary-200 dark:peer-checked:border-primary-500/25',
        plain && indicator && RADIO_DOT_FOCUS,
        variant !== 'cards' && !(plain && indicator) && RADIO_FOCUS,
        (variant === 'segmented' || (plain && !indicator)) && inputRounded(config),
    );
}

export function radioItemClass(variant: string | undefined, disabled: boolean, config: NeuraKitStyleConfig): string {
    return cx(
        'relative isolate transition-all duration-fast ease-standard flex items-center w-full',
        variant === 'cards' &&
            `group border ${inputRounded(config)} bg-transparent border-neutral-200 dark:border-white/[0.10] p-4 hover:bg-neutral-50/60 dark:hover:bg-white/[0.03] hover:border-neutral-300 dark:hover:border-white/[0.15] has-[:checked]:bg-primary-50/40 dark:has-[:checked]:bg-primary-500/[0.05] has-[:checked]:border-primary-200 dark:has-[:checked]:border-white/[0.10] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary-500/25 has-[:focus-visible]:ring-offset-1 dark:has-[:focus-visible]:ring-offset-neutral-950`,
        disabled && 'opacity-50 cursor-not-allowed pointer-events-none',
    );
}

export const radioDescriptionClass = (variant: string | undefined) => cx('text-fg-muted w-full text-xs text-start leading-relaxed', variant === 'cards' && 'pl-0 mt-0.5');
export const RADIO_CARD_ICON_BOX =
    'flex items-center justify-center size-9 rounded-lg bg-neutral-100 dark:bg-white/[0.06] text-fg-secondary shrink-0 transition-colors duration-fast ease-standard group-has-[:checked]:bg-primary-100 dark:group-has-[:checked]:bg-primary-500/10 group-has-[:checked]:text-primary-600 dark:group-has-[:checked]:text-primary-400';
export const RADIO_TEXT = 'flex flex-col flex-1 min-w-0';
export const RADIO_TITLE_ROW = 'flex items-center gap-2';
export const RADIO_TITLE = 'font-medium text-sm leading-tight';
export const RADIO_PILL_CHECK = 'size-3.5 shrink-0 -ml-0.5';

/** Which parts an item draws, by the group's variant and indicator and its own icon. */
export function radioParts(variant: string | undefined, indicator: boolean, hasIcon: boolean, hasDescription: boolean) {
    const cards = variant === 'cards';
    const pills = variant === 'pills';
    const iconShown = (variant === 'segmented' || cards) && hasIcon;

    return {
        leadingIndicator: indicator && !pills && !cards,
        cardIcon: cards && iconShown,
        inlineIcon: iconShown && !cards,
        description: hasDescription && !pills,
        trailingIndicator: cards && indicator,
        pillCheck: pills,
        slot: cards,
    };
}

/**
 * The item's ids, as the view writes them: "{value}-{name}" and "{value}-{name}-desc". A group
 * with no name puts its own id there (`scope`): another may hold the same values.
 */
export const radioItemId = (value: string, scope: string) => `${value}-${scope}`;

/**
 * The arrow keys choose, as between native radios. The browser does it by their name, which a
 * group may not have, and which two groups on the page may share.
 */
export function radioArrow(event: KeyboardEvent, list: HTMLElement): void {
    const from = event.target as HTMLInputElement;
    if (!/^Arrow/.test(event.key) || event.ctrlKey || event.metaKey || event.altKey) return;

    const own = (radio: Element) => radio.closest('[role=radiogroup]') === list;
    if (!from.matches('[data-slot=radio-item-control]') || !own(from)) return;

    event.preventDefault();
    const radios = [...list.querySelectorAll<HTMLInputElement>('[data-slot=radio-item-control]')].filter((radio) => own(radio) && !radio.disabled);
    const next = event.key === 'ArrowDown' || event.key === (getComputedStyle(list).direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight');
    const radio = radios.at((radios.indexOf(from) + (next ? 1 : -1)) % radios.length);
    if (!radio || radio === from) return;

    radio.focus();
    radio.click();
}

// packages/laravel/resources/views/neura/radio/group.blade.php
export const RADIO_GROUP_CLASS = 'w-full text-start';
export const radioGroupLabelClass = (labelClass: string | undefined) => cx('text-fg font-semibold mb-4 inline-block', labelClass);
export const RADIO_ERROR_CLASS = 'text-sm text-danger-500 mt-2 font-medium';

export function radioListClass({ direction = 'vertical', variant, wrapperClass = '' }: { direction?: string; variant?: string; wrapperClass?: string }, config: NeuraKitStyleConfig): string {
    return cx(
        direction === 'vertical' && !wrapperClass.includes('grid') && 'space-y-2',
        direction === 'horizontal' && 'flex flex-wrap gap-1 items-stretch',
        variant === 'segmented' && 'bg-neutral-100 dark:bg-white/[0.04] w-fit p-1',
        variant === 'segmented' && inputRounded(config),
        wrapperClass,
    );
}

// packages/laravel/resources/views/neura/switch/index.blade.php
const SWITCH_SIZES: Record<string, { track: string; thumb: string; on: string; icon: string }> = {
    sm: { track: 'h-4 w-7', thumb: 'size-3', on: 'translate-x-3', icon: 'size-2.5' },
    lg: { track: 'h-8 w-14', thumb: 'size-7', on: 'translate-x-6', icon: 'size-6' },
    md: { track: 'h-6 w-11', thumb: 'size-5', on: 'translate-x-5', icon: 'size-3' },
};

export interface SwitchLook {
    size?: string;
    align?: string;
    maxWidth?: string;
    switchClass?: string;
    thumbClass?: string;
    onClass?: string;
    offClass?: string;
    thumbOnClass?: string;
    thumbOffClass?: string;
}

/** The switch's classes, on or off. The bound part of each comes after its own, as Alpine adds it. */
export function switchModel(look: SwitchLook, on: boolean, config: NeuraKitStyleConfig) {
    const size = own(SWITCH_SIZES, look.size, SWITCH_SIZES.md);
    const palette = colors.switch;

    return {
        wrapper: cx('w-fit', look.maxWidth ?? 'max-w-md'),
        row: cx('flex items-center gap-x-3', look.align === 'left' ? 'flex-row' : 'flex-row-reverse'),
        track: cx(
            'relative inline-flex flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-fast ease-standard select-none',
            'focus:outline-none focus:ring-2 focus:ring-primary-500/20 dark:focus:ring-primary-400/20',
            'disabled:cursor-not-allowed disabled:opacity-50',
            size.track,
            look.switchClass,
            on ? cx(palette.trackActive, look.onClass) : cx(palette.track, look.offClass),
        ),
        thumb: cx(
            'pointer-events-none inline-flex items-center justify-center transform rounded-full ring-0 transition duration-standard ease-spring',
            shadowClass(componentDefault('toggle', 'shadow', config), config),
            size.thumb,
            look.thumbClass,
            on ? cx(size.on, palette.thumbActive, look.thumbOnClass) : cx('translate-x-[0.05rem]', palette.thumb, look.thumbOffClass),
        ),
        iconOn: `${size.icon} text-white`,
        iconOff: `${size.icon} text-fg-muted`,
    };
}

export const SWITCH_LABEL_CLASS = 'block text-start flex-1 text-sm font-medium text-fg cursor-pointer select-none';
export const SWITCH_DESCRIPTION_CLASS = 'mt-1 text-sm text-fg-muted text-start';
