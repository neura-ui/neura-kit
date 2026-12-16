/**
 * Runtime entry for apps without Livewire. The Vite plugin imports it into the
 * app's resources/js/app.js when vendor/livewire/livewire does not exist.
 *
 * The app starts Alpine, in resources/js/app.js (alpine.ts gives it Alpine with
 * the plugins the kit's views use). This module comes first in that file and
 * awaits the features, so the app's code runs after their factories are
 * registered, and Alpine's first walk finds them. Nothing waits for Livewire,
 * but a Livewire that the build missed and the page has is handed the start.
 */

import { featuresReady } from './kit';
import { startWithoutLivewireBuild } from './runtime/start';

// A Livewire already on the page still starts Alpine (see runtime/start).
const livewire = startWithoutLivewireBuild(featuresReady);

await featuresReady;

livewire?.start();
