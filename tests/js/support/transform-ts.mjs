/**
 * For a script whose TypeScript is more than types (the dropzone's UploadError takes its
 * fields in its constructor, the spotlight has an enum), which Node alone does not run: compiled
 * as Vite compiles it.
 * Import it before the script.
 */
import { registerHooks, stripTypeScriptTypes } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const MORE_THAN_TYPES = ['/resources/js/features/forms/dropzone.ts', '/resources/js/features/overlays/spotlight.ts'];

registerHooks({
    load(url, context, nextLoad) {
        if (!MORE_THAN_TYPES.some((file) => url.endsWith(file))) return nextLoad(url, context);

        return { format: 'module', shortCircuit: true, source: stripTypeScriptTypes(readFileSync(fileURLToPath(url), 'utf8'), { mode: 'transform' }) };
    },
});
