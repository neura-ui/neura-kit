import type {Plugin} from 'vite';
import {generateFontCSS, generateThemeCSS} from '../core/theme.ts';
import {generateSurfaceCSS} from '../core/surfaces.ts';
import {fontImports} from './fonts.ts';
import {loadNeuraConfig, mergeNeuraConfig} from '../core/config.ts';
import {transformCss} from './css-transform.ts';
import {livewireInstalled, transformJs} from './js-transform.ts';
import {configureOptimizeDeps} from './optimize.ts';
import type {NeuraKitUserConfig, TransformResult} from '../core/types.ts';

export function neuraKitPlugin(
    userConfig: NeuraKitUserConfig = {}
): Plugin {
    const {livewire, ...themeConfig} = userConfig;
    let themeCSS = '';
    let surfaceCSS = '';
    let fontCSS = '';
    let withLivewire = false;

    return {
        name: 'neura-kit',
        enforce: 'pre',

        async configResolved(config) {
            withLivewire = livewire ?? livewireInstalled();
            const merged = mergeNeuraConfig(await loadNeuraConfig(), themeConfig);
            themeCSS = generateThemeCSS(merged);
            surfaceCSS = [generateSurfaceCSS(merged), generateFontCSS(merged)].filter((css) => css.trim()).join('\n');
            fontCSS = fontImports(merged.typography, config.root);
        },

        config(config) {
            configureOptimizeDeps(config);
            return config;
        },

        transform(code: string, id: string): TransformResult | null {
            const [pathOnly] = id.split('?', 1);
            const normalized = pathOnly.replace(/\\/g, '/');

            if (normalized.endsWith('/resources/css/app.css')) {
                return transformCss(code, themeCSS, surfaceCSS, fontCSS);
            }

            if (normalized.endsWith('/resources/js/app.js')) {
                return transformJs(code, {livewire: withLivewire});
            }

            return null;
        },
    };
}
