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

export { buttonClasses, buttonColorAndStyle, buttonDefaults } from './resolvers/button';
export type { ButtonClasses, ButtonDefaults, ButtonProps } from './resolvers/button';

export { cssColor, radiusValue, roundedClass, roundedToken, shadowClass, sliderSize } from './resolvers/shared';
export type { SliderSize } from './resolvers/shared';

export { componentDefault, globalStyle } from './resolvers/config';
export type { NeuraKitStyleConfig } from './resolvers/config';
