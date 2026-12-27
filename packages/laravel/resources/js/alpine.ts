/**
 * Alpine with the plugins Neura Kit's views use, for apps without Livewire.
 * Livewire brings its own Alpine with these plugins: a Livewire app does not
 * import this file.
 *
 * The app installs the packages and starts Alpine in resources/js/app.js:
 *
 *     npm install alpinejs @alpinejs/anchor @alpinejs/collapse @alpinejs/focus @alpinejs/intersect @alpinejs/persist
 *
 *     import Alpine from '../../vendor/neura-ui/neura-kit/packages/laravel/resources/js/alpine.ts';
 *
 *     Alpine.start();
 *
 * Register the app's own components, stores and plugins before `Alpine.start()`.
 * The kit's Vite plugin puts the kit's module first in app.js, so by then the
 * kit's factories are registered.
 *
 * The views use: x-anchor (dropdown, select, tooltip, date picker…), x-collapse
 * (accordion, navlist), x-trap and $focus (popup, dropdown, select, OTP), x-intersect
 * (textarea) and $persist (sidebar layouts). tests/js/standalone/plugins.test.ts
 * fails when a view uses a plugin this file does not register.
 */

import Alpine from 'alpinejs';
import anchor from '@alpinejs/anchor';
import collapse from '@alpinejs/collapse';
import focus from '@alpinejs/focus';
import intersect from '@alpinejs/intersect';
import persist from '@alpinejs/persist';

Alpine.plugin([anchor, collapse, focus, intersect, persist]);

window.Alpine = Alpine;

export default Alpine;
