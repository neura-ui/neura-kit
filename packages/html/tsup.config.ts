import { defineConfig } from 'tsup';

/**
 * Two builds of src/index.ts, for pages without a build step:
 * - dist/neura-kit.js, an ES module that loads the heavier features (editor, file
 *   manager, flow…) from dist/chunks/ when the page's markup uses them;
 * - dist/neura-kit.global.js, one classic script with everything inside, for a page
 *   opened from file:// or a host that serves a single file.
 * `npm run build` empties dist/ first: both builds write there.
 */
const shared = {
    entry: { 'neura-kit': 'src/index.ts' },
    target: 'es2020',
    platform: 'browser' as const,
    outDir: 'dist',
    clean: false,
    minify: true,
    sourcemap: true,
    loader: { '.html': 'text' as const },
};

export default defineConfig([
    {
        ...shared,
        format: ['esm'],
        splitting: true,
        esbuildOptions(options) {
            options.chunkNames = 'chunks/[name]-[hash]';
        },
    },
    { ...shared, format: ['iife'] },
]);
