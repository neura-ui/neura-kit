/**
 * Lets node:test import packages/laravel/resources/js modules as Vite does: their relative imports
 * leave out the extension (`./model`, `../../../runtime/alpine`), which Node's own
 * resolver refuses. A missing extension is retried as `.ts`, then `/index.ts`.
 * The packages' shared code imports @neura-kit/tokens and @neura-kit/core: their
 * sources here, so these tests need no build (CI runs them before it builds).
 *
 * Loaded by the `test` script with `--import`.
 */
import { registerHooks } from 'node:module';

const SOURCES = {
    '@neura-kit/tokens': new URL('../../../packages/tokens/src/index.ts', import.meta.url).href,
    '@neura-kit/core': new URL('../../../packages/core/src/index.ts', import.meta.url).href,
};

registerHooks({
    resolve(specifier, context, nextResolve) {
        if (SOURCES[specifier]) return nextResolve(SOURCES[specifier], context);
        const relative = specifier.startsWith('./') || specifier.startsWith('../');
        if (!relative || /\.[cm]?[jt]s$|\.json$/.test(specifier)) {
            return nextResolve(specifier, context);
        }

        for (const candidate of [`${specifier}.ts`, `${specifier}/index.ts`]) {
            try {
                return nextResolve(candidate, context);
            } catch {
                // try the next one
            }
        }

        return nextResolve(specifier, context);
    },
});
