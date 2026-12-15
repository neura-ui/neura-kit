import { defineConfig } from 'tsup';

export default defineConfig({
    entry: ['src/index.ts'],
    format: ['esm'],
    target: 'es2020',
    dts: true,
    clean: true,
    sourcemap: true,
    // Every component holds state or effects: mark the bundle for React Server Components.
    // esbuild keeps the directive; tsup's rollup tree-shaking pass would drop it.
    banner: { js: '"use client";' },
    external: ['react', 'react-dom', 'react/jsx-runtime', /^@neura-kit\//],
});
