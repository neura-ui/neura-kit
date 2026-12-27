/**
 * @neura-kit/tokens
 *
 * The class lists and defaults of Neura Kit components, generated from the PHP packs
 * (scripts/export-tokens.php), plus resolvers that turn props into the same classes
 * the Blade views render. Pure data and functions: it runs in any JavaScript app,
 * with or without Laravel.
 *
 * Tailwind only generates the classes it finds: `@import "@neura-kit/theme";` adds this
 * package's dist as a source, along with the theme the classes rely on (`primary-*`
 * colours, `duration-fast`…).
 */

export * from './generated/index';

export { buttonClasses, buttonColorAndStyle, buttonDefaults, buttonIcon, isButtonStyle } from './resolvers/button';
export type { ButtonClasses, ButtonDefaults, ButtonProps } from './resolvers/button';

export { linkClasses, linkVariant } from './resolvers/link';

export { alertColor, avatarAutoColor, avatarColor, avatarSize, calloutColor, crc32, iconStackColor, iconStackSize, navbarItem, tabsIndicator, tabsVariant } from './resolvers/packs';

export { badgeClasses, badgeColorClass, badgeSizeClass } from './resolvers/badge';
export type { BadgeClasses, BadgeProps } from './resolvers/badge';

export { breadcrumbsSize, cssColor, hoverCardSize, navlistColor, navlistSize, navlistVariant, otpGroupRounded, otpInputRounded, radiusValue, ratingSize, roundedClass, roundedToken, selectionClasses, shadowClass, sliderSize, timePickerSize, type BreadcrumbsSize, type HoverCardSize, type NavlistSize, type RatingSize, recurrenceSize, type RecurrenceSize, eventCalendarSize, type EventCalendarSize, timeGridSize, type TimeGridSize } from './resolvers/shared';
export type { SliderSize, TimePickerSize } from './resolvers/shared';
export { dropzoneSize, dropzoneVariant, fileManagerSize } from './resolvers/shared';
export type { DropzoneSize, DropzoneVariant, FileManagerSize } from './resolvers/shared';

export { flowShape, flowShapes, flowTheme, flowThemes, flowVariant, flowVariants } from './resolvers/flow';
export type { FlowSize, FlowThemeLook } from './resolvers/flow';
export { wizardColor, type WizardColor } from './resolvers/shared';
export { filtersSize, filtersVariant, roundedSidesLogical, type FiltersSize, type FiltersVariant } from './resolvers/shared';

export { componentDefault, globalStyle } from './resolvers/config';
export type { NeuraKitStyleConfig } from './resolvers/config';

export { mapCredit, mapDataset, mapDivisionLevels, mapStyleName, mapStyles } from './resolvers/map';
export type { MapConfig, MapDivisionLevel, MapLevel, MapLook } from './resolvers/map';

export { tableStyles } from './resolvers/table';
export type { TableLook, TableStyles } from './resolvers/table';
