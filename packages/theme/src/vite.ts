/**
 * The Neura Kit theme in a Vite app without Laravel.
 *
 * In the app's CSS:
 *
 *     @import "tailwindcss";
 *     @import "@neura-kit/theme";
 *
 * Without this plugin that import brings the stock theme. With it, the import is swapped
 * for the kit CSS plus a theme generated from the options and neura-kit.config.js: the
 * same generator the Laravel plugin (resources/js/vite/plugin.ts) uses, so both stacks
 * get the same colours, radii, font and surfaces from the same config.
 */
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import { loadNeuraConfig, mergeNeuraConfig } from '../../../resources/js/core/config.ts';
import { generateSurfaceCSS } from '../../../resources/js/core/surfaces.ts';
import { generateThemeCSS } from '../../../resources/js/core/theme.ts';
import type { NeuraKitConfig } from '../../../resources/js/core/types.ts';

export type { NeuraKitConfig };

export interface NeuraKitThemeOptions extends NeuraKitConfig {
    /** Read neura-kit.config.{js,mjs,json} from the Vite root (default true). */
    configFile?: boolean;
}

/** `@import "@neura-kit/theme"` or `@import '@neura-kit/theme/index.css'`, with its semicolon. */
const THEME_IMPORT = /@import\s+(["'])@neura-kit\/theme(?:\/index\.css)?\1\s*;?/;

/** The component packages whose classes live in their own code, not in the tokens. */
export const COMPONENT_PACKAGES = ['@neura-kit/react', '@neura-kit/vue'] as const;

/**
 * The CSS that replaces the theme import: the kit CSS, then the generated theme (which wins
 * over the kit's stock surfaces), then what Tailwind must scan: the token class lists, and
 * the component packages the app has installed (`sources`).
 */
export function themeCSS(config: NeuraKitConfig = {}, options: { tokens?: string | null; sources?: string[] } = {}): string {
    const tokens = options.tokens === undefined ? tokensDirectory() : options.tokens;
    const surfaces = generateSurfaceCSS(config);
    const scanned = [tokens, ...(options.sources ?? [])].filter((dir): dir is string => !!dir);

    return [
        '@import "@neura-kit/theme/base.css";',
        '',
        '/* Neura Kit theme, generated from the plugin options and neura-kit.config.js */',
        generateThemeCSS(config).trim(),
        surfaces.trim() ? `\n/* Neura Kit surfaces, generated from appearance */\n${surfaces.trim()}` : '',
        scanned.length ? `\n${scanned.map((dir) => `@source "${dir.replace(/\\/g, '/')}";`).join('\n')}` : '',
        '',
    ].join('\n');
}

/** Where @neura-kit/tokens is installed, so Tailwind sees the classes it hands out. */
function tokensDirectory(): string | null {
    try {
        // ESM resolution: the package only exports an `import` condition.
        return dirname(fileURLToPath(import.meta.resolve('@neura-kit/tokens')));
    } catch {
        return null;
    }
}

/**
 * The dist of each component package the app depends on, found from the app's root (the
 * app depends on them, not this package), so their JSX classes get generated.
 */
export function componentSources(root: string): string[] {
    const require = createRequire(join(root, 'package.json'));

    return COMPONENT_PACKAGES.flatMap((name) => {
        try {
            return [join(dirname(require.resolve(`${name}/package.json`)), 'dist')];
        } catch {
            return [];
        }
    });
}

export function neuraKitTheme(options: NeuraKitThemeOptions = {}): Plugin {
    const { configFile = true, ...inline } = options;
    let css = '';

    return {
        name: 'neura-kit-theme',
        enforce: 'pre',

        async configResolved(config) {
            const fromFile = configFile ? await loadNeuraConfig(config.root) : {};
            css = themeCSS(mergeNeuraConfig(fromFile, inline), { sources: componentSources(config.root) });
        },

        // Before Tailwind's own transform, wherever the app lists it: Tailwind inlines the
        // import otherwise, and the stock theme would ship without a word.
        transform: {
            order: 'pre',
            handler(code, id) {
                const [path] = id.split('?', 1);
                if (!path.endsWith('.css') || !THEME_IMPORT.test(code)) return null;

                return { code: code.replace(THEME_IMPORT, () => css), map: null };
            },
        },
    };
}

export default neuraKitTheme;
