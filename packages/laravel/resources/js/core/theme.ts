import { generateColorScale, TAILWIND_COLORS } from './colors.ts';
import { DEFAULT_THEME } from './defaults.ts';
import { typographyRules, typographyVars } from './typography.ts';
import type { NeuraKitConfig, NeuraKitTheme, SemanticColorName, TailwindColorName } from './types.ts';

export function generateThemeCSS(userConfig: NeuraKitConfig = {}): string {
  const config: NeuraKitTheme = {
    colors: { ...DEFAULT_THEME.colors, ...userConfig.colors },
    radius: { ...DEFAULT_THEME.radius, ...userConfig.radius },
    font: { ...DEFAULT_THEME.font, ...userConfig.font },
  };

  let css = '@theme {\n';

  for (const [name, value] of Object.entries(config.font)) {
    if (value) {
      css += `  --font-${name}: ${value};\n`;
    }
  }

  css += '\n';

  for (const [semantic, color] of Object.entries(config.colors)) {
    const scale = generateColorScale(color as TailwindColorName);
    for (const [step, value] of Object.entries(scale)) {
      css += `  --color-${semantic}-${step}: ${value};\n`;
    }
    css += '\n';
  }

  for (const [name, value] of Object.entries(config.radius)) {
    css += `  --radius-${name}: var(--radius-${value});\n`;
  }

  return css + '}\n';
}

export function generateSemanticColors(
  colors: Partial<Record<SemanticColorName, TailwindColorName>> = {}
): Record<string, string> {
  const defaults: Record<SemanticColorName, TailwindColorName> = {
    primary: 'neutral',
    secondary: 'slate',
    success: 'green',
    warning: 'amber',
    danger: 'red',
    info: 'blue',
  };

  const merged = { ...defaults, ...colors };
  const cssVars: Record<string, string> = {};

  for (const [semantic, colorName] of Object.entries(merged)) {
    const scale = generateColorScale(colorName);
    for (const [step, value] of Object.entries(scale)) {
      cssVars[`--color-${semantic}-${step}`] = value;
    }
  }

  return cssVars;
}

export function cssVarsToString(
  vars: Record<string, string>,
  selector = ':root'
): string {
  let css = `${selector} {\n`;
  for (const [name, value] of Object.entries(vars)) {
    css += `  ${name}: ${value};\n`;
  }
  css += '}\n';
  return css;
}

export function getAvailableColors(): TailwindColorName[] {
  return Object.keys(TAILWIND_COLORS) as TailwindColorName[];
}

export function isValidColor(colorName: string): colorName is TailwindColorName {
  return colorName in TAILWIND_COLORS;
}

/**
 * The settings of `typography`, for the end of the app's sheet: a new Laravel app names its own
 * `--font-sans` in app.css, and a setting written on purpose has to win over it. A family
 * written out in `font` wins over the one a preset pairs.
 */
export function generateFontCSS(config: NeuraKitConfig = {}): string {
  const own = Object.entries(config.font ?? {}).filter(([, value]) => value).map(([name]) => `--font-${name}`);
  const vars = Object.entries(typographyVars(config.typography)).filter(([name]) => !own.includes(name));
  const theme = vars.length ? `@theme static {\n${vars.map(([name, value]) => `  ${name}: ${value};\n`).join('')}}\n` : '';

  return [theme, typographyRules(config.typography)].filter(Boolean).join('\n');
}
