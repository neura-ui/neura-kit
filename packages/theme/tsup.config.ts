import { defineConfig } from 'tsup';

export default defineConfig({
    entry: ['src/vite.ts'],
    format: ['esm'],
    target: 'node18',
    platform: 'node',
    dts: true,
    clean: true,
    sourcemap: true,
    external: ['vite', '@neura-kit/tokens'],
});
