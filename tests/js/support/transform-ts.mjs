/**
 * For a script whose TypeScript is more than types (the dropzone's UploadError takes its
 * fields in its constructor), which Node alone does not run: compiled as Vite compiles it.
 * Import it before the script.
 */
import { registerHooks, stripTypeScriptTypes } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

registerHooks({
    load(url, context, nextLoad) {
        if (!url.endsWith('/resources/js/features/forms/dropzone.ts')) return nextLoad(url, context);

        return { format: 'module', shortCircuit: true, source: stripTypeScriptTypes(readFileSync(fileURLToPath(url), 'utf8'), { mode: 'transform' }) };
    },
});
