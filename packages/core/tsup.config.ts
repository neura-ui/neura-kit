import { defineConfig } from 'tsup';

export default defineConfig({
    entry: ['src/index.ts', 'src/lang/en.ts', 'src/lang/fr.ts'],
    format: ['esm'],
    target: 'es2020',
    dts: true,
    clean: true,
    sourcemap: true,
    treeshake: true,
});
