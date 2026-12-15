/**
 * @neura-kit/tokens
 *
 * The class lists and defaults of Neura Kit components, generated from the PHP packs
 * (scripts/export-tokens.php), plus resolvers that turn props into the same classes
 * the Blade views render. Pure data and functions: it runs in any JavaScript app,
 * with or without Laravel.
 *
 * Tailwind only generates the classes it finds, so an app using this package adds
 * `@source "<path to node_modules>/@neura-kit/tokens/dist";` to its CSS. The classes
 * rely on the kit's theme (`primary-*` colours, `duration-fast`…), which is not on npm yet.
 */

export * from './generated/index';

export { buttonClasses, buttonColorAndStyle, buttonDefaults } from './resolvers/button';
export type { ButtonClasses, ButtonDefaults, ButtonProps } from './resolvers/button';

export { componentDefault, globalStyle } from './resolvers/config';
export type { NeuraKitStyleConfig } from './resolvers/config';
