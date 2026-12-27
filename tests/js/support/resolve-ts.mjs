/**
 * Lets node:test import packages/laravel/resources/js modules as Vite does: their relative imports
 * leave out the extension (`./model`, `../../../runtime/alpine`), which Node's own
 * resolver refuses. A missing extension is retried as `.ts`, then `/index.ts`.
 * The packages' shared code imports @neura-kit/tokens and @neura-kit/core: their
 * sources here, so these tests need no build (CI runs them before it builds).
 * Their strings are a JSON file, imported as Vite takes it: without saying that it is one.
 *
 * Loaded by the `test` script with `--import`.
 */
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

const SOURCES = {
    '@neura-kit/tokens': new URL('../../../packages/tokens/src/index.ts', import.meta.url).href,
    '@neura-kit/core': new URL('../../../packages/core/src/index.ts', import.meta.url).href,
    '@neura-kit/core/lang/en': new URL('../../../packages/core/src/lang/en.ts', import.meta.url).href,
    '@neura-kit/core/lang/fr': new URL('../../../packages/core/src/lang/fr.ts', import.meta.url).href,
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
    load(url, context, nextLoad) {
        if (url.endsWith('.json') && !context.importAttributes?.type) {
            return { format: 'module', shortCircuit: true, source: `export default ${readFileSync(new URL(url), 'utf8')};` };
        }

        return nextLoad(url, context);
    },
});
