/**
 * The kit's popup motion: every menu panel (`nk-menu-motion`) grows out of what opened it and
 * folds back into it as it closes. This is the kit's own script
 * (packages/laravel/resources/js/features/overlays/menu-morph.ts), not a copy: it follows the panel's classes,
 * which the packages draw as Alpine's x-transition does (presence.ts), so it needs no port.
 * The packages' presence hooks start it once a page, on the client.
 */
export { installMenuMorph } from '../../laravel/resources/js/features/overlays/menu-morph';
