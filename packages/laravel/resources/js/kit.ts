/**
 * The kit's runtime, shared by both entries: app.ts (with Livewire) and
 * standalone.ts (without). The Vite plugin imports one of them into the app's
 * resources/js/app.js.
 *
 * The imports below are the parts of the kit any page can reach without
 * rendering a component — `window.NeuraKit.toast()`, `$clipboard`, `$theme`,
 * `t()` — plus the icon and preloader scanners. They are small, and they stay
 * eager.
 *
 * Overlay managers ship on every page via `@neuraKit`, so they stay eager too.
 * The orb is eager as well: the global `<neura::preloader />` renders it on
 * first paint, so a lazy chunk would leave a blank canvas until it arrived.
 *
 * Everything else is a component: it leaves a mark in the markup, so the
 * loader can find it and fetch only what the page renders. The same scan runs
 * on every Livewire response before it is morphed in, and a guard holds any
 * component Alpine reaches before its chunk has landed (see runtime/loader).
 */

import './features/system/translations';
import './features/system/theme';
import './features/system/pullcord';
import './features/system/toast';
import './features/system/tooltip';
import './features/system/neura-kit';
import './features/system/clipboard';
import './features/system/icons';
import './features/system/preloader';
import './features/forms/field-labels';
import './features/media/orb';

import { installMenuMorph } from './features/overlays/menu-morph';
import './features/overlays/hold-page';
import './features/overlays/dropdown';
import './features/overlays/modal';
import './features/overlays/sideover';
import './features/overlays/floating-window/manager';
import './features/overlays/spotlight';

// Rule builder is used on docs / app pages that Alpine walks on first paint.
// Register eagerly so `x-data="neuraRuleBuilder(…)"` never races the lazy chunk.
import './features/data/rule-builder';

import { boot, guard, watchNavigation } from './runtime/loader';
import { warnIfStartedAhead } from './runtime/start';

// The popups' motion: every menu panel grows out of what opened it.
installMenuMorph();
warnIfStartedAhead();
guard();
watchNavigation();

/** Settles once the features the page renders are registered, or the boot budget ran out. */
export const featuresReady = boot();
