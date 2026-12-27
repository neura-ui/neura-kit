/**
 * Runtime entry for apps with Livewire. The Vite plugin imports it into the
 * app's resources/js/app.js when vendor/livewire/livewire exists, and
 * standalone.ts otherwise.
 *
 * Livewire starts Alpine. The kit wraps `Livewire.start` so Alpine only walks
 * the DOM after the feature factories are registered (see runtime/start).
 */

import { featuresReady } from './kit';
import { watchLivewire } from './runtime/loader';
import { deferStart, whenLivewire } from './runtime/start';

whenLivewire((livewire) => {
  watchLivewire(livewire);
  deferStart(livewire, featuresReady);
});

await featuresReady;

// Ensure start runs even if DOMContentLoaded already fired before we wrapped,
// or if something else disabled Livewire's auto-start.
window.Livewire?.start();
