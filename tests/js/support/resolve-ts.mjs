/**
 * Lets node:test import resources/js modules as Vite does: their relative imports
 * leave out the extension (`./model`, `../../../runtime/alpine`), which Node's own
 * resolver refuses. A missing extension is retried as `.ts`, then `/index.ts`.
 *
 * Loaded by the `test` script with `--import`.
 */
import { registerHooks } from 'node:module';

registerHooks({
    resolve(specifier, context, nextResolve) {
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
