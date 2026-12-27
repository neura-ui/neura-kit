import type {Plugin} from 'vite';
import {generateThemeCSS} from '../core/theme.ts';
import {generateSurfaceCSS} from '../core/surfaces.ts';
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
    let withLivewire = false;

    return {
        name: 'neura-kit',
        enforce: 'pre',

        async configResolved() {
            withLivewire = livewire ?? livewireInstalled();
            const merged = mergeNeuraConfig(await loadNeuraConfig(), themeConfig);
            themeCSS = generateThemeCSS(merged);
            surfaceCSS = generateSurfaceCSS(merged);
        },

        config(config) {
            configureOptimizeDeps(config);
            return config;
        },

        transform(code: string, id: string): TransformResult | null {
            const [pathOnly] = id.split('?', 1);
            const normalized = pathOnly.replace(/\\/g, '/');

            if (normalized.endsWith('/resources/css/app.css')) {
                return transformCss(code, themeCSS, surfaceCSS);
            }

            if (normalized.endsWith('/resources/js/app.js')) {
                return transformJs(code, {livewire: withLivewire});
            }

            return null;
        },
    };
}
