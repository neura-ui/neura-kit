/**
 * @neura-kit/core
 *
 * The source of truth stays in `packages/laravel/resources/js`: Composer installs ship that tree
 * as raw TypeScript, and the Alpine runtime imports it by relative path. This
 * package only re-exports the modules that hold no DOM, Alpine or Livewire
 * code, so React and Vue adapters can reuse the exact same logic.
 *
 * Rule: `packages/laravel/resources/js` never imports `@neura-kit/*`. Shared code flows from
 * `packages/laravel/resources/js` into the packages, never the other way round.
 *
 * Each module is exposed as a namespace because several of them share
 * function names (`normalize`, `parse`, `format`…).
 */

export * as slider from './slider';
export * as timeGrid from '../../laravel/resources/js/features/forms/time-grid/model';
export * as recurrence from '../../laravel/resources/js/features/forms/recurrence/model';
export * as recurrenceLanguage from '../../laravel/resources/js/features/forms/recurrence/language';
export * as naturalDate from '../../laravel/resources/js/features/forms/natural-date/parse';
export * as breadcrumbs from '../../laravel/resources/js/features/overlays/breadcrumbs/model';
export * as toast from './toast';
export * as i18n from '../../laravel/resources/js/features/system/translator';
