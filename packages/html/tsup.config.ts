import { defineConfig } from 'tsup';
import { fileURLToPath } from 'node:url';

/**
 * Two builds for pages without a build step, each in two files: the kit, and the components
 * a page asks for by their classes (src/components), loaded when it has one.
 * - dist/neura-kit.js and neura-kit.components.js, ES modules that load what the page's
 *   markup uses from dist/chunks/;
 * - dist/neura-kit.global.js, one classic script, and neura-kit.components.global.js, every
 *   component in one file, which only a page opened from file:// loads: served over HTTP,
 *   the classic script takes the components from the modules.
 * `npm run build` empties dist/ first: the builds write there.
 *
 * Written in ASCII: a page that does not say its encoding is read as Windows-1252, where an
 * accented range of a regular expression is out of order and the whole script is refused.
 */
const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

const shared = {
    target: 'es2020',
    platform: 'browser' as const,
    outDir: 'dist',
    clean: false,
    minify: true,
    // They weighed four times the scripts themselves.
    sourcemap: false,
    loader: { '.html': 'text' as const },
    define: {
        'process.env.NODE_ENV': '"production"',
        __VUE_OPTIONS_API__: 'false',
        __VUE_PROD_DEVTOOLS__: 'false',
        __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'false',
    },
    noExternal: ['vue', /^@neura-kit\//],
};

/** The packages' sources rather than their builds: the kit's own modules are then in the files once. */
const alias = {
    '@neura-kit/core/lang/en': at('../core/src/lang/en.ts'),
    '@neura-kit/core': at('../core/src/index.ts'),
    '@neura-kit/tokens': at('../tokens/src/index.ts'),
};

export default defineConfig([
    {
        ...shared,
        entry: { 'neura-kit': 'src/index.ts', 'neura-kit.components': 'src/components/index.ts' },
        format: ['esm'],
        splitting: true,
        esbuildOptions(options) {
            options.chunkNames = 'chunks/[name]-[hash]';
            options.charset = 'ascii';
            options.alias = alias;
        },
    },
    {
        ...shared,
        entry: { 'neura-kit': 'src/index.ts' },
        format: ['iife'],
        esbuildOptions(options) {
            options.charset = 'ascii';
            options.alias = alias;
        },
        esbuildPlugins: [
            {
                name: 'classic-loader',
                setup(build) {
                    build.onResolve({ filter: /^\.\/load$/ }, () => ({ path: at('src/components/load.global.ts') }));
                },
            },
        ],
    },
    {
        ...shared,
        entry: { 'neura-kit.components': 'src/components/global.ts' },
        format: ['iife'],
        esbuildOptions(options) {
            options.charset = 'ascii';
            options.alias = alias;
        },
    },
]);
