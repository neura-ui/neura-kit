/**
 * Who starts Alpine, and when.
 *
 * With Livewire, Livewire starts Alpine. Its classic `<script>` runs during
 * HTML parse (end of `<body>`), before the kit's deferred module, so setting
 * `livewireScriptConfig` there is too late to disable auto-start. The kit wraps
 * `Livewire.start` instead, so Alpine only walks the DOM after the feature
 * factories are registered.
 *
 * Without Livewire, the app starts Alpine in `resources/js/app.js`. The kit's
 * module comes first in that file and awaits its features, so the app's own
 * code, and its `Alpine.start()`, run after them. The kit only says so when
 * nobody starts Alpine on a page that needs it.
 */

import { alpineWalked, hasAlpineStarted } from './alpine';
import { watchLivewire } from './loader';

type LivewireGlobal = NonNullable<Window['Livewire']>;

/**
 * Run `ready` once Livewire is on `window`.
 *
 * Livewire is usually already there when this module evaluates (its blocking
 * script sat further down the document). We still poll briefly for the Vite /
 * ESM setups that load it later.
 */
export function whenLivewire(ready: (livewire: LivewireGlobal) => void, timeoutMs = 15_000): void {
    const started = Date.now();

    const poll = (): void => {
        const livewire = window.Livewire;

        if (livewire?.start) {
            ready(livewire);
            return;
        }

        if (Date.now() - started > timeoutMs) {
            console.error('[neura-kit] Livewire failed to load before start');
            return;
        }

        requestAnimationFrame(poll);
    };

    poll();
}

/** Delay Alpine boot until feature chunks have registered their factories. */
export function deferStart(livewire: LivewireGlobal, ready: Promise<unknown>): void {
    const lw = livewire as LivewireGlobal & {
        __neuraWrapped?: boolean;
        __neuraStarted?: boolean;
    };

    if (lw.__neuraWrapped) return;

    lw.__neuraWrapped = true;
    const originalStart = lw.start.bind(lw);

    lw.start = () => {
        void ready.then(() => {
            if (lw.__neuraStarted) return;
            lw.__neuraStarted = true;

            if (window.Alpine) {
                (window.Alpine as { __fromLivewire?: boolean }).__fromLivewire = true;
            }

            originalStart();
        });
    };
}

export const ALPINE_NOT_STARTED =
    '[neura-kit] Alpine has not started, so the components on this page do nothing. ' +
    'Without Livewire, the app starts it: in resources/js/app.js, ' +
    "import Alpine from '../../vendor/neura-ui/neura-kit/packages/laravel/resources/js/alpine.ts' and call Alpine.start().";

/**
 * Warn once if nobody has started Alpine shortly after the page loaded.
 *
 * A page with no `x-data` needs no Alpine, so it stays quiet.
 */
export function expectAlpine(graceMs = 2_000): void {
    if (typeof window === 'undefined') return;

    const check = (): void => {
        if (hasAlpineStarted() || !document.querySelector('[x-data]')) return;

        console.warn(ALPINE_NOT_STARTED);
    };

    const later = (): void => {
        window.setTimeout(check, graceMs);
    };

    if (document.readyState === 'complete') {
        later();
    } else {
        window.addEventListener('load', later, { once: true });
    }
}

/**
 * standalone.ts: the build found no vendor/livewire/livewire. A Livewire that is
 * on the page anyway (a build that could not see vendor/, such as a Docker stage
 * that copies part of it) still starts Alpine, held as app.ts holds it.
 * Otherwise the app starts Alpine, and the kit says so if nobody does.
 *
 * Returns the Livewire it handed over to, for the entry to start once ready.
 */
export function startWithoutLivewireBuild(ready: Promise<unknown>, graceMs?: number): LivewireGlobal | undefined {
    const livewire = typeof window === 'undefined' ? undefined : window.Livewire;

    if (livewire?.start) {
        watchLivewire(livewire);
        deferStart(livewire, ready);
        return livewire;
    }

    expectAlpine(graceMs);
    return undefined;
}

export const ALPINE_STARTED_AHEAD =
    "[neura-kit] Alpine started before the kit's script, so the components already on this page started without it. " +
    'Start Alpine in resources/js/app.js, which runs after the kit, not in bootstrap.js or a <script> tag.';

/**
 * Say so when Alpine walked the page before the kit's features registered:
 * something started it ahead of the kit (bootstrap.js, a `<script>` above
 * `@vite`), and its components started without their factories. kit.ts calls
 * this once its eager features are imported.
 */
export function warnIfStartedAhead(): void {
    if (alpineWalked()) console.warn(ALPINE_STARTED_AHEAD);
}
