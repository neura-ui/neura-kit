import { defineConfig } from 'tsup';

// The shared page code (../shared/src) is bundled in; Vue and the other kit packages are not.
export default defineConfig({
    entry: ['src/index.ts'],
    format: ['esm'],
    target: 'es2020',
    dts: true,
    clean: true,
    sourcemap: true,
    external: ['vue', /^@neura-kit\//],
});
