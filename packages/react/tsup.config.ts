import { readFile } from 'node:fs/promises';
import { defineConfig } from 'tsup';

/**
 * Marks each component and context as a call with no effect of its own, so that an app's
 * bundler leaves out the ones it does not import: it cannot know that of React's functions, and
 * would keep the whole kit for one Button. test/weight.test.mjs holds the result.
 */
const pureComponents = {
    name: 'pure-components',
    setup(build: { onLoad(options: { filter: RegExp }, load: (file: { path: string }) => Promise<{ contents: string; loader: 'ts' | 'tsx' }>): void }) {
        build.onLoad({ filter: /packages[\\/](react|shared)[\\/]src[\\/].*\.tsx?$/ }, async ({ path }) => ({
            contents: (await readFile(path, 'utf8')).replace(/= (?=(forwardRef|createContext|memo)[<(])/g, '= /*#__PURE__*/ '),
            loader: path.endsWith('x') ? 'tsx' : 'ts',
        }));
    },
};

export default defineConfig({
    entry: ['src/index.ts'],
    format: ['esm'],
    target: 'es2020',
    dts: true,
    clean: true,
    sourcemap: true,
    esbuildPlugins: [pureComponents],
    // Every component holds state or effects: mark the bundle for React Server Components.
    // esbuild keeps the directive; tsup's rollup tree-shaking pass would drop it.
    banner: { js: '"use client";' },
    external: ['react', 'react-dom', 'react/jsx-runtime', /^@neura-kit\//],
});
