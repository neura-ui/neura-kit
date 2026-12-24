import { FONT_FAMILIES, FONT_PRESETS, FONT_SIZES, FONT_SYSTEM, FONT_WEIGHTS } from './font-presets.ts';

/**
 * The kit's fonts: which families, at which sizes and weights, and how they load.
 *
 * Every component writes its text with the variables set here, so a setting reaches all of
 * them. The same settings give the theme at build time (the Vite plugins) and a style sheet
 * for the page at run time (React, Vue, plain HTML). Laravel does the latter in PHP, with
 * Services/FontService: tests/fixtures/typography.json holds the two to the same CSS.
 */

export type FontFamilyName = keyof typeof FONT_FAMILIES;
export type FontPresetName = keyof typeof FONT_PRESETS;
export type TextSize = keyof typeof FONT_SIZES;
export type FontWeightName = keyof typeof FONT_WEIGHTS;
/** What a family is used for. `heading` follows `sans` when it is not set. */
export type FontRole = 'sans' | 'serif' | 'mono' | 'heading';

/** A font of the app's own, from its files. */
export interface FontFace {
  family: string;
  /** The file's address: `/fonts/brand.woff2`. */
  src: string;
  /** A weight, or a variable font's range: `100 900`. */
  weight?: number | string;
  style?: 'normal' | 'italic';
}

export interface NeuraKitTypography {
  /** A pairing of the kit's; `neura`, its own look, by default. */
  preset?: FontPresetName;
  /** A family of the kit's (`geist`), `system`, or a CSS list (`'Brand', sans-serif`). */
  sans?: FontFamilyName | 'system' | (string & {});
  serif?: FontFamilyName | 'system' | (string & {});
  mono?: FontFamilyName | 'system' | (string & {});
  heading?: FontFamilyName | 'system' | (string & {});
  /** All the sizes at once: 0.95 is denser, 1.05 roomier. */
  scale?: number;
  /** One size, in any CSS unit: `{ ui: '0.8rem' }`. */
  sizes?: Partial<Record<TextSize, string>>;
  weights?: Partial<Record<FontWeightName, number>>;
  /** Letter spacing of the text: `-0.006em`. */
  tracking?: string;
  /** Letter spacing of the headings. */
  headingTracking?: string;
  /** OpenType features: `'cv11', 'ss03'`. */
  features?: string;
  /** Thinner strokes on macOS. */
  smoothing?: 'auto' | 'antialiased';
  /** The app's own font files. */
  faces?: FontFace[];
  /**
   * Who brings the files of the kit's families: `files`, the app itself, from their npm
   * packages; `bunny`, fonts.bunny.net, a host that keeps no trace of the visitors; or
   * nobody, by default: the app does, or the visitor's own copy is used.
   */
  load?: 'files' | 'bunny' | false;
}

const ROLES: readonly FontRole[] = ['sans', 'serif', 'mono', 'heading'];

/** A value goes into a style sheet: nothing in it may end its line. */
function plain(value: string | number, name: string): string {
  const text = String(value).trim();
  if (text === '' || /[;{}<>\\]|\/\*|url\s*\(|@import/i.test(text)) throw new Error(`[neura-kit] typography.${name}: "${text}" is not a CSS value.`);

  return text;
}

function address(value: string): string {
  if (!/^(?!\s*(?:javascript|data):)[\w./:@%?=&~+-]+$/i.test(value)) throw new Error(`[neura-kit] typography.faces: "${value}" is not the address of a font.`);

  return value;
}

const number = (value: number): string => String(Math.round(value * 10000) / 10000);

const known = (value: string): value is FontFamilyName => Object.hasOwn(FONT_FAMILIES, value);

/** The settings with the preset's under them. */
function settled(config: NeuraKitTypography): NeuraKitTypography {
  if (config.preset !== undefined && !Object.hasOwn(FONT_PRESETS, config.preset)) {
    throw new Error(`[neura-kit] typography.preset: no "${config.preset}". There are ${Object.keys(FONT_PRESETS).join(', ')}.`);
  }

  const given = Object.fromEntries(Object.entries(config).filter(([, value]) => value !== undefined && value !== null));

  // Files asked for with no family named: those of the kit's own look.
  const preset = config.preset ?? (config.load ? 'neura' : undefined);

  return { ...(preset ? FONT_PRESETS[preset] : {}), ...given };
}

/** The kit's families the settings use, each once. */
export function typographyFamilies(config: NeuraKitTypography = {}): FontFamilyName[] {
  const { load: _, ...settings } = settled(config);

  return [...new Set(ROLES.map((role) => settings[role]).filter((value): value is FontFamilyName => typeof value === 'string' && known(value)))];
}

function stack(value: string, role: FontRole): string {
  if (value === 'system') return FONT_SYSTEM[role === 'heading' ? 'sans' : role];
  if (!known(value)) return plain(value, role);

  const { name, kind, adjust } = FONT_FAMILIES[value];

  // The files name a variable font apart. Its stand-in is declared with `load`, and passed over without.
  return [`"${name} Variable"`, `"${name}"`, ...(adjust ? [`"${name} Fallback"`] : []), FONT_SYSTEM[kind]].join(', ');
}

/**
 * The settings as the variables of the theme. Only what they change. `over` another setting, a
 * preset is whole: it takes back the headings, the code font and the spacing it does not name.
 */
export function typographyVars(config: NeuraKitTypography = {}, over = false): Record<string, string> {
  const settings = settled(config);
  const whole = over && !!settings.preset;
  const vars: Record<string, string> = {};

  for (const role of ROLES) {
    const value = settings[role] ?? (whole && role === 'mono' ? 'system' : undefined);
    if (value) vars[`--font-${role}`] = stack(value, role);
    else if (whole && role === 'heading') vars['--font-heading'] = 'initial';
  }

  const scale = settings.scale ?? 1;
  if (!(typeof scale === 'number' && scale >= 0.75 && scale <= 1.5)) throw new Error(`[neura-kit] typography.scale: ${scale} is not between 0.75 and 1.5.`);

  if (scale !== 1 || (over && settings.scale !== undefined)) {
    vars['--nk-text-scale'] = number(scale);
    for (const [size, rem] of Object.entries(FONT_SIZES)) vars[`--text-${size}`] = `${number(rem * scale)}rem`;
  }

  for (const [size, value] of Object.entries(settings.sizes ?? {})) {
    if (!Object.hasOwn(FONT_SIZES, size)) throw new Error(`[neura-kit] typography.sizes: no "${size}". There are ${Object.keys(FONT_SIZES).join(', ')}.`);
    vars[`--text-${size}`] = plain(value, `sizes.${size}`);
  }

  for (const [weight, value] of Object.entries(settings.weights ?? {})) {
    if (!Object.hasOwn(FONT_WEIGHTS, weight)) throw new Error(`[neura-kit] typography.weights: no "${weight}". There are ${Object.keys(FONT_WEIGHTS).join(', ')}.`);
    vars[`--font-weight-${weight}`] = plain(value, `weights.${weight}`);
  }

  if (settings.headingTracking) vars['--tracking-heading'] = plain(settings.headingTracking, 'headingTracking');

  // The text with no style of its own takes the page's (resources/css/typography.css).
  const tracking = settings.tracking ?? (whole ? 'normal' : undefined);
  if (vars['--text-base']) vars['--nk-page-size'] = 'var(--text-base)';
  if (vars['--font-weight-normal']) vars['--nk-page-weight'] = 'var(--font-weight-normal)';
  if (tracking) vars['--nk-page-tracking'] = plain(tracking, 'tracking');
  if (settings.features) vars['--nk-page-features'] = plain(settings.features, 'features');
  if (settings.smoothing) {
    const antialiased = settings.smoothing === 'antialiased';
    vars['--nk-page-smoothing'] = antialiased ? 'antialiased' : 'auto';
    vars['--nk-page-smoothing-moz'] = antialiased ? 'grayscale' : 'auto';
  }

  return vars;
}

/** What is not a variable: the font files and their stand-ins. */
export function typographyRules(config: NeuraKitTypography = {}): string {
  const settings = settled(config);
  const rules: string[] = [];

  for (const face of settings.faces ?? []) {
    rules.push(`@font-face {\n  font-family: "${plain(face.family, 'faces').replace(/"/g, '')}";\n  font-style: ${face.style === 'italic' ? 'italic' : 'normal'};\n  font-weight: ${plain(face.weight ?? 400, 'faces')};\n  font-display: swap;\n  src: url("${address(face.src)}")${/\.woff2$/i.test(face.src) ? ' format("woff2")' : ''};\n}`);
  }

  if (settings.load) {
    for (const family of typographyFamilies(config)) {
      const { name, kind, adjust } = FONT_FAMILIES[family];
      if (!adjust) continue;

      const [size, ascent, descent] = adjust;
      rules.push(`@font-face {\n  font-family: "${name} Fallback";\n  src: local("${kind === 'serif' ? 'Times New Roman' : 'Arial'}");\n  size-adjust: ${number(size)}%;\n  ascent-override: ${number(ascent)}%;\n  descent-override: ${number(descent)}%;\n  line-gap-override: 0%;\n}`);
    }
  }

  return rules.length ? `${rules.join('\n\n')}\n` : '';
}

/** The settings as a style sheet for a page already built. */
export function typographyCSS(config: NeuraKitTypography = {}): string {
  const vars = Object.entries(typographyVars(config, true));

  return [vars.length ? `:root {\n${vars.map(([name, value]) => `  ${name}: ${value};\n`).join('')}}\n` : '', typographyRules(config)].filter(Boolean).join('\n');
}

/** The npm packages that hold the files, with `load: 'files'`. */
export function typographyPackages(config: NeuraKitTypography = {}): string[] {
  return settled(config).load === 'files' ? typographyFamilies(config).map((family) => `@fontsource-variable/${family}`) : [];
}

/** The style sheet to link, with `load: 'bunny'`. */
export function typographyLink(config: NeuraKitTypography = {}): string | null {
  const families = settled(config).load === 'bunny' ? typographyFamilies(config) : [];
  const weights = [...new Set(Object.values({ ...FONT_WEIGHTS, ...settled(config).weights }))].sort((a, b) => a - b).join(',');

  return families.length ? `https://fonts.bunny.net/css?family=${families.map((family) => `${family}:${weights}`).join('|')}&display=swap` : null;
}

/** Two settings laid one over the other: the lists of sizes and weights add up. */
export function mergeTypography(under: NeuraKitTypography = {}, over: NeuraKitTypography = {}): NeuraKitTypography {
  return {
    ...under,
    ...over,
    ...(under.sizes || over.sizes ? { sizes: { ...under.sizes, ...over.sizes } } : {}),
    ...(under.weights || over.weights ? { weights: { ...under.weights, ...over.weights } } : {}),
  };
}
