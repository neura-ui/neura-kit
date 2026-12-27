import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

/** What an app takes of the kit: the components it imports, and not the others. */

const here = createRequire(import.meta.url);
// The bundler tsup builds the package with.
const { build } = createRequire(here.resolve('tsup'))('esbuild');

async function bundled(names) {
    const { outputFiles } = await build({
        stdin: { contents: `import { ${names} } from '@neura-kit/react'; globalThis.used = [${names}];`, resolveDir: fileURLToPath(new URL('.', import.meta.url)) },
        bundle: true,
        minify: true,
        splitting: true,
        format: 'esm',
        outdir: 'out',
        write: false,
        logLevel: 'error',
        define: { 'process.env.NODE_ENV': '"production"' },
        external: ['react', 'react-dom', 'react/jsx-runtime'],
    });
    const { text } = outputFiles.find(({ path }) => /stdin/.test(path));

    return { text, weight: gzipSync(text).length / 1024 };
}

// A class each of these writes, and no other component.
const OTHERS = { Editor: 'nk-native-canvas', FileManager: 'data-fm-list', Map: 'nk-map-status', Table: 'nk-table-sort', Flow: 'nk-flow', FloatButton: 'nk-fab-face', Sheets: 'nk-office' };

test('one component brings the kit neither in weight nor in parts', async () => {
    const { text, weight } = await bundled('Button');
    assert.ok(weight < 80, `Button alone: ${Math.round(weight)} KB gzipped (63 when this was written, 473 with the whole kit)`);
    for (const [name, mark] of Object.entries(OTHERS)) assert.ok(!text.includes(mark), `${name} came along`);
});

test('the marks above are those of the components', async () => {
    const { text } = await bundled(Object.keys(OTHERS).join(', '));
    for (const [name, mark] of Object.entries(OTHERS)) assert.ok(text.includes(mark), name);
});

test('no component is made, nor named, by a line a bundler has to keep', () => {
    const lines = readFileSync(new URL('../dist/index.js', import.meta.url), 'utf8').split('\n');
    assert.deepEqual(lines.filter((line) => /^(var|const|let) \w+ = (forwardRef|createContext|memo)\d*\(|^\w+\.\w+ = /.test(line)), []);
});
